# Casa 3D no mobile e cache

A comparação parte da última revisão da main no dia 7 de dezembro (`c4063b7`), da main após o PR #85 (`f81d53d`) e do build deste PR (identificador no HTML `327381990a39`). O HTML de produção em `hipocampo.pages.dev` apresentou a versão `55ebd9bab6b0` da main. O HTML servido pela prévia coincidiu byte a byte com o build local deste PR. O acesso ao domínio personalizado retornou 503 a partir do executor.

## Resultado antes e depois

| Cinco visitas frias por cenário | Primeiro quadro da casa | FPS em movimento |
|---|---:|---:|
| Chromium de toque, 414 × 896, DPR 2 | 2,12 → 1,68 s | 26,9 → 35,3 |
| Mesmo perfil, CPU 4× e rede limitada | 5,83 → 5,94 s | 24,7 → 28,6 |
| Perfil de entrada, 360 × 800, CPU 6× e rede lenta | 8,78 → 8,45 s | 24,0 → 30,5 |
| WebKit macOS, perfil de toque | 1,67 → 1,17 s | 59,3 → 57,1 |
| Chromium desktop | 2,06 → 2,15 s | 25,0 → 25,7 |
| WebKit desktop | 1,60 → 1,66 s | 60,2 → 57,8 |

Com cache quente, o WebKit de toque passou de 58,9 para 60,0 FPS e o primeiro quadro de 1,53 para 0,98 s. Em desktop, o Chromium ficou em 26,5 FPS nas duas revisões e o WebKit mediu 59,4 → 55,5 FPS. Os números WebKit arquivados aqui são da execução que mediu a base e depois o PR no mesmo runner. A CI final também alterna qual revisão roda primeiro a cada par. Há melhora na preparação em toque e nos desenhos submetidos. Os perfis lentos ainda apresentam esperas de vários segundos e há variação relevante nas caudas e no desktop. A aprovação no iPhone 11 físico segue pendente.

## Diagnóstico

O diff de 7/12 até a main inclui os ajustes de navegação na galeria e autoplay nos fotofilmes. Os módulos da casa, preparação e orçamento de renderização são idênticos entre as duas revisões. As medições reproduzem custos na aproximação e no carregamento, mas não isolam um commit desses dois dias como causador da experiência relatada no iPhone 11.

- **Preparação.** A partir de `96a92e6`, a preparação aguardava a iluminação antes de submeter as texturas exteriores e cedia um quadro por textura, mesmo para os fragmentos pequenos. O perfil de toque agora pode sobrepor as duas etapas e submeter até quatro texturas por fatia. Após 3 ms ou quatro submissões, ele devolve o controle ao navegador. Uma única operação WebGL ainda pode ultrapassar 3 ms.
- **Primeiro acesso.** A fachada HD de 617.848 bytes tinha preload global desde `6de1022`. Agora a aproximação dispara a solicitação e a imagem do DOM e o Three.js usam o mesmo modo CORS. A cena continua acompanhando o scroll durante a preparação. A barra mede unidades de trabalho concluídas, com intervalos de 0–15% para texturas, 15–40% para iluminação, 40–80% para materiais e 80–99% para aquecimento. Os 100% dependem da entrega da cena. Quando já visível, ela submete o primeiro quadro antes de concluir. O visitante pode rolar durante todo o processo.
- **Pixels e desenhos.** Em um viewport de toque de 414 × 896, o limite superior passou de 517 × 1.120 para 414 × 896 pixels internos. A adaptação existente conserva os três patamares e a histerese. Na aproximação, o stencil ocultava fotos das paredes depois de o renderer já ter submetido suas malhas. Agora, no toque, os limites conservadores da abertura e do balanço descartam os grupos inteiramente encobertos. Ao entrar, os grupos voltam a ser elegíveis. Na posição 24%, as chamadas caíram de 79 para 49. As sete comparações do framebuffer, na ida e na volta, foram idênticas na mesma resolução. Essa verificação isola o descarte. A mudança do limite de resolução deve ser avaliada visualmente no aparelho.
- **Concorrência e repouso.** A urgência da preparação usa o estado do observador da casa. A iluminação estática e os uploads continuam fracionados. A compilação de materiais continua limitada a duas solicitações por lote. No Three.js usado no projeto, `compileAsync` submete trabalho síncrono antes de aguardar a disponibilidade dos programas. A preparação evita o aquecimento sintético quando a casa entra na área visível. O orçamento de desktop, o arranjo das fotos e os controles de navegação foram preservados.
- **Viewport.** A seção usa a altura longa da viewport no mobile. O orçamento ignora dimensões idênticas. A atualização das medidas dos quadros depende de mudança na largura da sala. Os testes não demonstraram que a barra de endereço física do Safari dispara o problema relatado. Não foi necessário acrescentar um loop de animação ou um refresh global.

## Cache observado

| Recurso | Comportamento na prévia |
|---|---|
| HTML inicial e página de Ioiô | `max-age=0, must-revalidate`. Sem ETag visível na resposta observada. |
| JS em URL estável e fonte WOFF2 | Revalidação e 304 ao reenviar ETag. O servidor de desenvolvimento também deixou de tratar um simples parâmetro de versão como prova de imutabilidade. |
| JS com hash | `max-age=31536000, immutable`. A URL muda quando o conteúdo muda. |
| Manifesto, miniaturas e texturas HD do mapa | Namespace derivado dos nomes e bytes das imagens. Na prévia, manifesto e textura responderam com cache de um ano e 304 diante de pedido condicional explícito. Na main, os caminhos estáveis revalidavam. |
| Invalidação do deploy | O build gera `dist/_headers`. Confere as imagens com hash e falha explicitamente se ultrapassar as 100 regras. O endereço antigo do mapa continua disponível para referências prévias. |
| Disco, memória e módulos | No Chromium contra o build servido em loopback, 618.148 bytes de transferência inicial para a fachada (corpo de 617.848). Repetição e novo processo mantendo o perfil registraram zero transferência e `fromDiskCache`. O módulo importado duas vezes no documento manteve a identidade. A API não discrimina todos os hits de memória do navegador. No contexto testado, havia zero registros de Service Worker e zero entradas no Cache Storage. |
| Vídeo com HTTP Range | A prévia respondeu 200 ao pedido parcial de MP4 e 304 à revalidação. O caminho testado não demonstrou entrega parcial 206. Essa limitação continua relevante para busca e transferência de vídeos. |
| Borda Cloudflare | `Age` e `CF-Cache-Status` não estavam visíveis nas amostras. Não se pode deduzir um HIT de borda a partir de um 304 ou de um hit no disco do navegador. |

Os arquivos [http.json](http.json), [preview-final-http.json](preview-final-http.json) e [browser-cache.json](browser-cache.json) registram os cabeçalhos, as repetições e o ensaio com reinício. O 503 no domínio oficial limita a conclusão sobre regras específicas dessa zona.

## Medições

As [tabelas e os dados por cenário](medicoes.md) separam visita fria e repetida. Cada célula de desempenho usa a mediana de cinco visitas. Em cada contexto independente o navegador se aproxima após 0, 1, 3, 5 ou 10 segundos e repete a visita com o mesmo cache. O percurso medido sincroniza 30 passos para a frente e para trás com o controlador real da casa. A contagem do renderer verifica que os quadros são efetivamente submetidos. A mediana dos FPS usa a média dos intervalos dentro de cada percurso. Os percentis são calculados por visita e depois agregados por mediana. Cinco visitas por perfil cobrem cinco tempos de entrada, sem cinco repetições de cada atraso individual.

Os tempos de barra e primeiro quadro começam na marca de início da preparação para excluir a espera intencional antes da aproximação. Os JSONL também guardam os instantes relativos à navegação. Primeiro quadro é a submissão pelo renderer. Intervalos de rAF em movimento medem a cadência da aplicação e incluem a composição da página. No repouso final, a verificação consulta se o renderer tem um novo quadro agendado. Esse estado não equivale a uma taxa de FPS durante movimento.

As sondas temporárias de API em cinco contextos frios registraram 759 → 328 ms do renderer pronto aos uploads do exterior. Foram 834 → 941 ms dos uploads exteriores até os materiais prontos. Essas sondas medem também decodificação e submissões de textura e de shader. Os dados incluem os recursos individuais e suas durações. Para repetir, use `python scripts/profile-house-stages.py URL arquivo.jsonl` com `CHROMIUM_PATH` definido.

O Chromium local usa SwiftShader e perfis de toque. Os cenários 4× e 6× combinam limitação de CPU com, respectivamente, latências de 90 e 150 ms e download de 800 e 512 kB/s. O WebKit roda em macOS no GitHub Actions. O servidor local dos ensaios Chromium reproduz as diretivas do build; o servidor de CI do WebKit tem outra política de cache. Compare as revisões dentro do mesmo ambiente. Temperatura, bateria, memória da GPU, decodificador do sistema e sincronização com a tela do iPhone físico permanecem fora do alcance das medições.

## Reprodução e evidências

- `npm run build` e `node scripts/test-map-cache.mjs` verificam os arquivos exportados e os hashes. Os testes de progresso, iluminação e orçamento gráfico estão em `scripts/test-house-*.mjs` e `scripts/test-render-budget.mjs`. O teste de compressão usa o servidor Node na porta 4173.
- `python scripts/measure-house-mobile.py URL arquivo.jsonl` mede desktop e toque. As opções `--constrained`, `--entry-phone` e `--webkit` selecionam cenários adicionais. O arquivo é aberto em modo de acréscimo, use um novo nome para uma nova execução.
- `python scripts/test-house-portal.py` compara as imagens realmente renderizadas em sete poses. [Resultado por pose](portal.json).
- A CI salva traces Chromium da base e do PR em `retorno-fotofilmes/runtime` e medições do WebKit em `editorial-webkit`. Os traços detalhados introduzem overhead próprio e são separados das amostras de FPS.

## Trace da aproximação

No trace Chromium com CPU 4×, a maior chamada de `frame` da casa caiu de 882 para 797 ms. O bloqueio da thread no percurso completo caiu de 2.782 para 2.450 ms, com 22 e 23 tarefas longas respectivamente. Ainda há um pico significativo ao renderizar. Trata-se de uma captura com instrumentação por revisão. As cinco visitas independentes de cada perfil estão nas tabelas. [Resumo do trace](trace-comparison.json) · [Traces CDP completos](https://github.com/EduardoStuhr/hipocampo/actions/runs/48099027353/artifacts/16186146880).

## Referências técnicas

[WebKit — Rendering Frames Timeline](https://webkit.org/blog/3996/introducing-the-rendering-frames-timeline/) · [Three.js — WebGLRenderer](https://threejs.org/docs/pages/WebGLRenderer.html) · [GSAP — ScrollTrigger.config](https://gsap.com/docs/v3/Plugins/ScrollTrigger/static.config%28%29/) · [Cloudflare Pages — Headers](https://developers.cloudflare.com/pages/configuration/headers/) · [Cloudflare Pages — Serving Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/)

## Homologação final

- **Preparação e movimento.** As tabelas agora incluem os cinco intervalos da barra e da preparação, calculados a partir das marcas e amostras já registradas. O início da preparação e o primeiro quadro usam as marcas do runtime. O fim da iluminação está disponível pela medida correspondente. Os 100% vêm da alteração observada da barra. O fim do upload exterior e os materiais têm marcas próprias. Não há marca separada de início dos uploads exteriores ou fim do aquecimento. Em aproximações visíveis, o primeiro quadro pode cumprir a função do aquecimento. O script exporta p50, p95 e p99 por interpolação, FPS do percurso, quadros acima de 50 ms e bloqueio. [Tabelas, perfis e metodologia](medicoes.md).
- **Headers publicados.** Na nova consulta, a prévia `f8894125` e `hipocampo.pages.dev` responderam 200. O JS com hash usou um ano de cache nas duas origens. Manifesto, miniatura e textura HD usaram um ano na prévia, com namespace de conteúdo. As URLs equivalentes da produção ainda revalidavam. A Home e Ioiô responderam sem validador visível, e as demais respostas condicionais dos recursos responderam 304. O Range de bytes 0–1023 em `yolanda.mp4` respondeu 200 nas duas origens. `Age` e `CF-Cache-Status` continuaram ausentes. O domínio oficial retornou 503 duas vezes no executor. O ensaio Chromium em loopback registrou zero transferência nas repetições. Contra a prévia via proxy do executor, a fachada transferiu 618.148 bytes na primeira visita, na repetição e após reiniciar com o mesmo perfil, mesmo com a diretiva `immutable`. A reutilização no navegador fora do ambiente local segue sem confirmação. [Respostas HTTP](preview-final-http.json) · [Cache local](browser-cache.json) · [Cache na prévia](browser-cache-preview.json).
- **Fotofilmes.** Os jobs Chromium de Ioiô, Marta, Clarisse, Jo, Tereza e Neuza passaram no commit `53a01e4`. O job WebKit em macOS executou a mesma suíte de abertura nos cinco filmes, em viewport desktop e perfil iPhone, inclusive com bloqueio de autoplay simulado. A suíte cobre a abertura muda, inline e sem controles ou botão de reprodução, primeiro quadro em autoplay e preservação do pôster quando bloqueado. O workflow também aprovou os controles mobile. [GitHub Actions](https://github.com/EduardoStuhr/hipocampo/actions/runs/48103647499).
- **Desktop pareado.** Na nova rodada WebKit em Linux, cinco visitas frias mediram 22,9 → 22,0 FPS e cinco repetidas 22,5 → 21,6 FPS. O p95 caiu de 73,8 → 68,6 ms a frio e de 70,1 → 64,8 ms no retorno. A redução do FPS médio apareceu também nesse ambiente, junto com caudas menores. As duas pilhas gráficas e a variância da execução ainda impedem atribuir essa diferença a um gargalo desktop específico. [Rodada pareada](medicoes.md#nova-rodada-pareada-em-webkit-linux).
- **Resolução touch.** Comparei os builds nas poses de 12%, 24% e 70%, com viewport de 414 × 896 e DPR 2. O buffer interno inicial observado passou de 517 × 1.120 para 414 × 896. As bordas finas, a fachada, a porta e os quadros continuam distinguíveis na captura. A histerese selecionou outras dimensões ao longo do trajeto, anotadas na imagem. [Capturas lado a lado](resolucao-touch.jpg).
- **Validação física pendente.** iPhone 11 com Safari, GPU física, resposta térmica, gesto com barra de endereço e legibilidade da resolução touch em aparelho real dependem de acesso ao dispositivo. Os resultados de WebKit em macOS são de runner. O Chromium local usa SwiftShader. A homologação física é o critério em aberto antes de decidir o merge.

Os 16 traces novos cobrem toque normal, CPU 4×, entrada 6× e desktop. Cada perfil compara uma visita fria e uma repetida a cada revisão, com entrada imediata. Foram capturados nos builds de `f81d53d` e `53a01e4`. As mudanças desta homologação são de teste e documentação, e a CI recaptura os traces do head no artefato `retorno-fotofilmes`. O resumo preserva a coleta anterior sob as chaves `main` e `pr`.

No par frio 4×, a maior tarefa caiu de 731 para 499 ms, mas o bloqueio acumulado foi de 2.394 para 2.663 ms. No retorno 4×, o bloqueio caiu de 1.935 para 1.869 ms. O resumo registra `frame()` da casa, layout, recálculo e pintura. As contagens do perfil V8 apontam pilhas associadas a submissão de texturas e compilação de materiais, sem medir a duração de execução na GPU. As cinco visitas sem tracing de cada perfil continuam sendo a referência para FPS e percentis. [Comparativo CDP](trace-comparison.json).
