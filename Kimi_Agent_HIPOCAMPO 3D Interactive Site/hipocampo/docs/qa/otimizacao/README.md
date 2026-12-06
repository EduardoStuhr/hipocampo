# Desempenho do HIPOCAMPO

O build do commit `0d24602` (PR #68) reproduziu exatamente a identificação `dbee98fd0217` publicada em hipocampo.pages.dev. O navegador do Work abriu a Home nesse endereço. O domínio personalizado devolveu erro de conexão nesta sessão.

## Medições históricas do PR #68 ao #73

Mediana de três execuções por versão. Chromium 151 headless, SwiftShader, viewport de 1366 × 768, DPR 1 e CPU limitada em 4×. Servidor local com compressão e build estático. O roteiro abre uma Home em contexto novo, espera a galeria montar, mede a transferência inicial após dois segundos, avança diretamente para 46% da casa e aplica cinco mudanças de rolagem. O contador de quadros começa com a navegação. Uma execução separada registra o trace. A amostra histórica de 22,9 FPS usou outro roteiro. Os arquivos brutos e o roteiro desta rodada permitem repetir a comparação.

| Indicador | Antes | Depois |
|---|---:|---:|
| Transferência inicial (MB) | 3,04 | 2,30 |
| Requisições concluídas na abertura | 119 | 110 |
| FPS médio | 23,7 | 24,6 |
| Quadro p95 (ms) | 133,3 | 150,1 |
| Quadro p99 (ms) | 383,2 | 416,6 |
| Maior tarefa (ms) | 934 | 584 |
| Tarefas acima de 50 ms | 23 | 19 |
| Bloqueio acumulado (ms) | 3179 | 2776 |
| Heap JS ao fim do percurso (MB) | 14,41 | 12,25 |
| Execução de scripts (s) | 2,48 | 1,87 |
| Espera pela casa pronta (s) | 3,56 | 3,49 |
| LCP de laboratório (s) | 4,08 | 4,42 |
| CLS observado | 0,0010 | 0,0000 |
| Draw calls da casa no quadro amostrado | 32 | 32 |
| Triângulos nesse quadro | 39508 | 39508 |
| Build completo (MB) | 118,00 | 119,49 |
| Imagens (MB) | 20,88 | 22,38 |
| Vídeos (MB) | 92,47 | 92,47 |
| JavaScript publicado, incluindo cópias originais (MB) | 4,12 | 4,12 |
| Modelos ou texturas em arquivos 3D dedicados (MB) | 0,00 | 0,00 |
| INP de campo no percentil 75 | Indisponível | Indisponível |

O resultado mais consistente é a abertura mais leve. A meta de 30 FPS em gráficos por software segue em aberto. Os percentis de quadro e o LCP pioraram nesta amostra. O primeiro desenho da casa continua custoso. O heap é uma fotografia da memória JavaScript usada naquele instante. A ferramenta não mediu VRAM, memória total do processo ou tempo de GPU por shader.

## Dez pontos de custo em ordem de prioridade de investigação

1. **Montagem editorial e recálculo das seções fixas.** Na referência, uma tarefa de 921 ms incluiu 860 ms na função `flush` de `dom-ready.js`. Dentro dela, o trace registrou 87 layouts (257 ms) e 688 atualizações da árvore de estilos (239 ms). A equipe, a seção Projeto e o editorial agora compartilham um pedido de refresh por quadro. No trace final, o maior `flush` registrado durou 154 ms. O trace histórico da tarefa exata de 936 ms não está no repositório.
2. **Primeiro desenho e movimento da casa.** A chamada `frame` da casa atingiu 602 ms na referência e 482 ms no trace final. Esse tempo inclui esperas do renderer por software. O material, as luzes e a geometria da porta continuam no percurso.
3. **Pixels do canvas.** Uma superfície de 1366 × 768 contém 3,18 vezes os pixels de 390 × 844 em DPR 1. No DPR 1,25, o custo potencial de pixels sobe mais 56%. Os três perfis com histerese já existiam. A atualização passa a escrever o drawing buffer uma vez por mudança efetiva, inclusive na fotografia da instalação.
4. **Carregamento precoce de Three.js e instalação.** A implementação do motor tem 687.458 bytes sem compressão. O mapa da porta agora usa as coordenadas de referência da fotografia sem importar WebGL. Casa e sala iniciam os módulos de cena na aproximação. A sala acessível continua montada.
5. **Capas da galeria e filmes completos.** O atributo poster dos cinco vídeos iniciava pedidos mesmo além da viewport. A imagem lazy cobre o painel, e o jogador ativo recebe a mesma capa. O vídeo integral de cada página individual aguarda uso. O maior MP4 é Jo, com 23,34 MB.
6. **Resolução das fotografias.** As 17 imagens com variantes somavam 11,95 MB nas fontes. O conjunto das alternativas pequenas ocupa 1,50 MB. A seleção depende da largura e da densidade. O efeito da borda usa a mesma imagem que o navegador selecionou. Os originais continuam disponíveis. O inventário identifica dimensões, bytes e SHA-256, sem grupos de imagens idênticas byte a byte neste build.
7. **Geladeira da Simulação.** O enquadramento projetava oito vértices por malha a cada quadro de abertura. A projeção afim do centro e dos semieixos fornece os mesmos extremos horizontais numa operação por malha. O teste da porta aberta mediu 26.050 triângulos e extremos de −0,90 e +0,90, nas larguras 1440 e 390.
8. **Interação de ponteiro no desktop.** O cursor contextual adicionava observador de visibilidade, listener de ponteiro, leitura de contexto e ticker. Foi removido com seus estilos. A implementação antiga do bundle estava sem chamadas. O efeito fotográfico da abertura continua separado.
9. **Cache de visitas repetidas.** No Pages, o JS com hash respondeu em Brotli e com `max-age=0, must-revalidate`. O build agora gera regras de cache imutável exclusivamente para nomes com hash de conteúdo. HTML e URLs sem hash mantêm a política do provedor. O tamanho em disco aumenta porque o build conserva os originais das imagens.
10. **Entrega e busca em vídeo.** O servidor local implementa HTTP 206. Pelo caminho de rede desta sessão o Pages respondeu HTTP 200 com 23.340.687 bytes a um pedido de 32 bytes de Jo. A aplicação conserva o fallback limitado para busca quando a reprodução nativa não consegue buscar. Sem telemetria do provedor não há estimativa de cache hit nem fundamento para indicar migração paga.

## Decisões e limites

A decomposição experimental de todos os inicializadores em tarefas assíncronas levou a 155 requisições em duas de três execuções, contra 110 na versão escolhida. Ela antecipava trabalho antes da estabilização da página. Foi retirada. O processamento seletivo das cenas e o agrupamento dos pedidos de refresh permaneceram.

Os modelos da casa, da geladeira e das ilhas são construídos em JavaScript. Fotografias utilizadas como texturas estão incluídas no inventário de imagens. Não houve transcodificação dos filmes. As 11 mídias estão identificadas com codec, resolução, duração, bitrate e áudio no CSV. Não foi possível obter CrUX/RUM, INP representativo, memória da GPU, taxa de acertos agregada do CDN ou dados de iPhone/Android físicos.

## Evidência visual

Mesma viewport de 390 × 844 e DPR 1. A coluna esquerda mostra o PR #68 e a direita a implementação com o link de acesso. A captura do player fixa a reprodução em 0,5 segundo. A fotografia de Jo mantém a proporção e exibe a variante de 800 pixels à direita.

![Galeria de Jo antes e depois](comparativo-shot.webp)

![Fotografia de Jo antes e depois](comparativo-img.webp)

## Reprodução

O arquivo `medicoes.json` contém as amostras individuais e os cenários exploratórios em CPU normal, 4× e 6×. Para repetir a medição, sirva o build de cada revisão com a mesma configuração de compressão e execute `tools/profile-gallery-and-house.py` com `BASE_URL`, `OUTPUT` e `CHROMIUM_PATH`. Com `TRACE=1`, o script salva os eventos de DevTools. Para o teste de navegação, `FILM_CYCLES=20` percorre cada filme vinte vezes. `scripts/test-film-first-scroll.py` executa dez primeiras visitas independentes por valor de `FILM_SLUG`.

## Conexão limitada e retorno

Em viewport mobile de 390 × 844, com 100 ms de latência e download de 6 Mbit/s, o percurso até as fotografias de Jo transferiu 4,313,128 bytes na primeira visita à referência e 697,206 na implementação. Na segunda visita no mesmo contexto, foram 3,841 e 4,208 bytes, respectivamente. As requisições das imagens por visita estão em `medicoes.json`.

A rodada inicial de Chromium emulado completou 100 voltas com erro de centralização inferior a 3 px. A regressão de primeira rolagem completou dez contextos independentes para cada um dos cinco filmes e o retorno no terceiro gesto de toque. O teste da geladeira verificou abertura, fechamento, limites de projeção e repouso nas larguras 1440 e 390. O teste desktop percorreu galeria, abertura, câmera e casa em ambos os sentidos. Um teste de gestos consecutivos encontrou a barra de controles da Home bloqueando rolagem vertical. A regra de toque foi corrigida preservando a busca horizontal no controle de progresso.


## Continuação sobre o commit 652958f

A série #69 a #73 preserva a ordem de ancestralidade a partir de 0d24602, merge do #68. Os cinco commits de ponta passaram no workflow Retorno dos fotofilmes. A execução 47669080402 do #73 passou nos nove jobs, inclusive no de WebKit/macOS com perfil de iPhone que executa a abertura e o retorno de Neuza. A prévia cumulativa abriu no navegador do Work com os links e controles dos cinco filmes.

### Vídeos e fotografias

O build passou de 92.474.348 para 64.487.784 bytes de vídeo (−30,3%). Nove arquivos servidos mudaram. As duas recodificações de Neuza e Tereza integrais ficaram maiores que os originais tanto em CRF 22 quanto 25. Os originais desses filmes já tinham faststart. Continuam montados a partir das partes verificadas por SHA-256. Os originais de Jo, Neuza e Tereza permanecem em media-source. Para os demais, a cópia original e seu caminho em public/media estão preservados no commit 652958f1e9998268fe120b019226a675de4ca941, verificável com o SHA-256 do inventário. O build de entrega contém uma só versão por URL. O build e o servidor de desenvolvimento usam os mesmos MP4.

FFmpeg 7.1.5, libx264, preset slow, sem redimensionamento, com faststart. Antes da troca, para cada arquivo foram comparados dois segundos a partir de 3 s nos CRF 19 e 22. Outras amostras de Jo, Neuza e Tereza usaram 40 s e a abertura mobile de Ioiô usou 4 s. O SSIM mede esses trechos. O inventário videos-entrega.json traz os bytes, a resolução, o FPS nominal, o número de quadros, as durações, as faixas e os hashes. O quadro a seguir mostra o original e a entrega lado a lado, seguidos por dois recortes centrais em escala nativa. A comparação pontual mantém o enquadramento e a cor. A textura mais fina, em especial no filme de Jo, merece também avaliação artística em movimento.

![Quadros e recortes dos onze vídeos](quadros-video.webp)

As cinco faixas AAC foram copiadas ou preservadas e verificadas por hash dos pacotes. A abertura decorativa de Ioiô no desktop tinha uma faixa de áudio apesar de permanecer muda no player. A entrega contém os mesmos 240 quadros em 10 segundos. A remoção da cauda de áudio diminuiu a duração do contêiner de 10,0267 para 10 s. Os onze fluxos de imagem mantêm o número de quadros, duração, dimensões, FPS nominal e sinalização de cor. O player de Ioiô agora anuncia a fonte desktop antes da fonte mobile no HTML para o navegador selecionar um único vídeo na abertura.

Marta, Tereza e a maioria das fotos de Jo e Neuza já tinham alternativas. Foram adicionadas cinco versões de 800 px para as fotos restantes de Ioiô, Jo e Neuza. As três imagens do acervo utilizadas na trilha do ponteiro agora têm cópias limitadas a 450 px para os elementos de até 150 px CSS. As fontes para capítulos e texturas 3D continuam na resolução original.

### Casa e abertura

A trilha de fotografias importava o agendador de preparação, que por sua vez importava Three.js na abertura. A dependência do motor agora começa na função de aquecimento que realmente utiliza suas classes. A casa utiliza uma malha com espaçamento de 0,24 para a iluminação pré-calculada das superfícies planas. A porta, o estêncil, as fotografias e os objetos animados conservam sua geometria funcional. A amostra exploratória passou de 39.508 para 23.372 triângulos com 32 chamadas de desenho. O orçamento adaptativo mantém os três níveis do drawing buffer e das sombras.

### Entrega HTTP

O arquivo range.json registra dois GETs idênticos com Range bytes=0-31 para Jo, Tereza e a abertura móvel de Ioiô em cada origem. O servidor local do projeto retornou 206 e 32 bytes nos seis GETs. A prévia e1c3c3a0 do #73 retornou 200 e os arquivos completos, inclusive 23.340.687 bytes em Jo. O domínio hipocampooficina.com.br retornou 503 por este caminho. Os pedidos foram feitos por curl, fora do player. O primeiro e o segundo acesso não garantem MISS/HIT no CDN. A prévia não expôs CF-Cache-Status a este cliente. O controle de busca mantém o caminho nativo quando o intervalo já está disponível, o download sob demanda com limite de 25 MiB, cancelamento e revogação da URL de Blob no descarte. O volume carregado nesse fallback pode alcançar o tamanho integral do vídeo selecionado.

### Integração

Ordem prevista: #69 → #70 → #71 → #72 → #73 → complementar. Após cada integração, conferir a base e o diff do próximo PR contra a nova ponta integrada, conferir ancestralidade e repetir CI e prévia. Com squash ou rebase, a identidade dos commits muda e a comparação deve ser feita também por conteúdo. A publicação depende de revisão e integração explícitas.

## Homologação do PR #74

O checkout anterior disponível correspondia ao trabalho de retorno do PR #58. A ponta remota do #74 era `ed088b7`. Não foram encontrados o patch experimental nem as cinco amostras que originaram 21,4 e 28,0 FPS (p95 relatado de 150,1 e 100 ms). Não foi possível atribuir os 28 FPS a uma revisão. As medições abaixo são de uma nova comparação controlada. Todos os arquivos de mídia da ponta `ed088b7` foram preservados.

Em `73c6559`, a chegada tardia da Instalação passou a registrar apenas as animações da seção no contexto GSAP existente. A Oficina mantém os triggers dos cartões. A montagem atualiza os limites da navegação no quadro seguinte e a observação de layout existente acompanha alterações reais na altura da página. O teste `scripts/test-editorial-mount.py` retarda a entrega do módulo, compara a identidade dos triggers já ativos e alterna a preferência de movimento reduzido.

Em `50b34f6`, as letras aparecem desde a primeira pintura. A geometria individual é lida no primeiro movimento elegível e invalidada após fontes, resize ou saída da interação. Três aberturas frias por versão, em ordem alternada, deram mediana de **239,3 → 86,3 ms** na parte síncrona de inicialização da hero. Houve **1.128 → 0** leituras dos retângulos das letras em repouso. O teste separado exercitou o primeiro movimento no desktop, visibilidade sem movimento e rolagem por teclado. A visita mobile também registrou zero leituras em repouso. O intervalo instrumentado abrange JavaScript e layout. Ele não isola o tempo interno de recálculo de estilos.

### Home e preparação da casa

Mediana de cinco visitas frias por revisão no mesmo executor. As duas primeiras revisões foram alternadas. As cinco visitas finais ocorreram após a correção de descarte em `1f8577a`, com a mesma configuração. Chrome Headless Shell 151.0.7922.138 para Linux, SwiftShader, CPU 4×, 1366 × 768, DPR 1. Cada execução abriu um navegador novo. Os dois servidores locais usaram o algoritmo do `server.mjs` (Brotli, qualidade 5) sobre os arquivos de `dist`. O roteiro versionado foi idêntico nos dois lados. O patch exato do navegador e o servidor temporário da sessão interrompida não foram recuperados.

| Indicador | #73 · 652958f | #74 · 50b34f6 | #74 final · 1f8577a |
|---|---:|---:|---:|
| FPS médio de cada percurso, mediana | 26,6 | 27,3 | 27,3 |
| Frame time p95 / p99 (ms) | 150,0 / 466,7 | 116,7 / 416,7 | 133,4 / 466,6 |
| Maior tarefa (ms) | 569 | 545 | 630 |
| Tarefas longas / bloqueio acumulado (ms) | 22 / 2.409 | 18 / 1.714 | 20 / 1.917 |
| LCP (ms) / CLS do percurso | 4.168 / 0,0010 | 4.016 / 0 | 4.064 / 0 |
| Heap JS ao final (bytes) | 11.179.264 | 10.037.884 | 10.015.840 |
| Espera pela casa pronta (ms) | 3.716,6 | 3.320,7 | 3.331,6 |
| Transferência inicial (bytes) / requisições | 2.302.241 / 110 | 1.461.129 / 109 | 1.461.203 / 109 |
| Draw calls / triângulos no quadro amostrado | 32 / 39.508 | 32 / 23.372 | 32 / 23.372 |

Na revisão final, o bloqueio acumulado caiu 492 ms (20,4%) e o p95 caiu 16,6 ms frente ao #73. O p99 ficou praticamente igual e a mediana da maior tarefa subiu de 569 para 630 ms. Os cinco percursos finais variaram de 26,1 a 28,0 FPS. O FPS ainda ficou abaixo da meta de 30 neste renderizador por software. O contraste entre #73 e #74 inclui todas as mudanças da série após o #73. As cinco execuções por lado estão em [medicoes-pr74.json](medicoes-pr74.json), com SHAs completos, ordem, erros e valores sem arredondamento.

Para reproduzir, faça o build de cada SHA com `npm run build`. Sirva os builds em portas distintas com a mesma configuração Brotli. Para medir apenas a Home com o servidor do projeto, copie `server.mjs` para uma pasta temporária por revisão, vincule `public` a `dist`, `index.html` a `dist/index.html` e `scripts` ao diretório de scripts da revisão. Execute `PORT=<porta> node server.mjs` nessa pasta. Para cada visita, rode `CPU=4 BASE_URL=<origem> OUTPUT=<amostra.json> CHROMIUM_PATH=<headless-shell> python tools/profile-gallery-and-house.py`. Para isolar a abertura, use `tools/profile-hero-startup.py` com `BEFORE_URL`, `BASE_URL`, `OUTPUT` e `CHROMIUM_PATH`.

### Memória e descarte na revisão final

Em `1f8577a`, um único contexto Chromium mobile (390 × 844, DPR 1) completou vinte voltas por fotofilme. Cada volta abriu o filme pelo link da Home e usou “Voltar à galeria”. As cem saídas foram definitivas nesse ensaio. Após coleta de lixo, a mediana de heap dos cinco retornos da primeira volta foi 6.715.408 bytes e a da última foi 6.713.520. Nas voltas 5, 10 e 15, foram 6.718.196, 6.759.416 e 6.741.776 bytes. Não houve crescimento contínuo do heap observado.

| Recurso | Evidência |
|---|---|
| Listeners e DOM | CDP registrou 706–718 listeners, 3.377–3.390 nós e oito documentos após GC. Os contadores incluem instrumentação do navegador. |
| Timelines e triggers | Sete timelines, 32–33 triggers e três a quatro canvases nos retornos. |
| Vídeos e controles | Todos os vídeos do fotofilme estavam pausados no último listener de saída. Os controles da ficha já haviam sido desmontados nas cem saídas. |
| Blob de Jo | Forçar um destino fora de `seekable` acionou o fallback real. Duas buscas compartilharam um único Blob de **15.398.578 bytes**. A URL foi revogada na saída definitiva. |
| Casa e sala 3D | Na revisão anterior o contexto da sala ainda estava ativo no último listener da saída. Em `1f8577a`, ambos os contextos sinalizaram perda na saída definitiva e as duas APIs de cena foram removidas. Um par de eventos persistidos preservou a mesma sala. |
| Texturas, geometrias, observadores e frames | Na sala preparada, foram excluídos os 908 buffers que haviam sido criados e 33 de 37 texturas antes da perda do contexto. Na casa foram 45 de 49 texturas. O ensaio registrou desconexões dos observadores de tamanho e interseção. Ao repousar, ambas as cenas reportaram zero frame pendente. A perda do contexto encerra os recursos WebGL remanescentes. |

Os cem retornos cobrem descarte de documentos. O teste separado aproxima-se da casa e da sala, prepara os dois renderizadores e verifica a saída com WebGL ativo. O CI desktop também exige pelo menos um retorno nativo pelo bfcache. Os números de heap e os contadores WebGL não medem a VRAM nem o consumo total do processo.

As amostras de cada retorno e os contadores das cenas antes e depois estão em [memoria-pr74.json](memoria-pr74.json). Para repetir, execute `tools/profile-film-returns.py` com `FILM_CYCLES=20` e `tools/probe-scene-disposal.py`, com o mesmo `BASE_URL`, `CHROMIUM_PATH` e um `OUTPUT` distinto por teste.

### Reprodução e HTTP Range

Na prévia imutável da revisão final de código, o navegador abriu os cinco fotofilmes. Após o primeiro gesto, o controle de posição levou Jo a 48 s e os demais a cerca de 12 s. Nos cinco, o elemento de vídeo reproduziu a partir de uma URL `blob:`. Em Jo, a ficha técnica e a imagem do trecho apareceram lado a lado, e o link de volta levou a `/#galeria-jo`. Na Home foram inspecionados a abertura azul, a tipografia, o menu e a entrada da galeria. [Prévia do código homologado](https://fa28def5.hipocampo.pages.dev/)

| Origem e cliente | Resultado observado |
|---|---|
| Build local, cinco MP4 integrais | Dez GETs (início e deslocamento de 1 MiB) devolveram 206, 32 bytes e `Content-Range` correspondente. A busca nativa a 65% e 20% funcionou nos cinco, sem criar Blob. |
| Prévia `044944d8`, curl pelo executor | Os dez GETs devolveram 200 e anunciaram o comprimento total do MP4. A sonda interrompeu a leitura após 33 bytes. Os arquivos de mídia são idênticos aos de `1f8577a`. |
| Prévia e alias da branch, cliente Python | Resposta 403 neste caminho. O runner do GitHub também recebeu 403 ao sondar o alias da branch. Essas respostas não medem o suporte a intervalos para visitantes. |
| Domínio oficial | O executor recebeu 503 para os cinco MP4. O runner do GitHub registrou falha de resolução de nome. O comportamento de Range no domínio oficial continua sem verificação. |

O risco observado é baixar o filme inteiro para buscar um único trecho. Jo pode consumir 15,40 MB adicionais ao acionar o fallback. Os resultados não isolam a origem do HTTP 200 entre o cache, a configuração de entrega e os intermediários. O tipo de cliente e a origem alteraram a resposta. Dados por arquivo e cabeçalhos estão em [http-pr74.json](http-pr74.json).

**Alternativa para aprovação.** Pilotar Jo com uma playlist HLS VOD e segmentos estáticos curtos no mesmo Pages. A busca passaria a solicitar o segmento correspondente por GET comum. O piloto deve medir bytes até o primeiro quadro após a busca, avaliar o player nativo em Safari e o suporte via Media Source em Chromium, conferir o áudio e preservar o MP4 de fallback. O piloto está fora deste PR e não requer a contratação de outro serviço.

### Primeira visita e controles móveis

O #68, integrado em `0d24602`, permanece a referência funcional para o primeiro gesto. O workflow exercita a primeira abertura dos cinco filmes, autoplay, gestos com recursos em trânsito, galeria e retorno. Também cobre desktop Chromium, Android emulado, Firefox e WebKit em macOS com perfil de iPhone. Não houve validação em aparelhos físicos.

O teste de controles móveis chegou a acusar deslocamento de 663 px em `scrollY` enquanto a Instalação montava acima da galeria. No mesmo intervalo, o topo do player de Marta passou de 285,27 a 285,48 px na tela. O teste passou a medir a posição visível do player, com a mesma tolerância de 3 px. A primeira visita tem de chegar ao filme centralizado e reproduzindo sozinho antes de qualquer gesto no controle. Avanço e retrocesso continuam verificados pelo tempo real do vídeo. Um cenário independente retém o módulo da Instalação, pausa o filme, libera a montagem e toca no ponto da barra registrado antes da mudança. Ele confere o elemento sob o dedo e o tempo atingido. No ensaio geral, o toque usa coordenadas relativas à barra para evitar enviar um toque fora da viewport após a rolagem automática do navegador.

### Ordem de revisão e integração

A comparação local por `git merge-base --is-ancestor` confirmou cada base na história da ponta seguinte. O CI passou nas pontas de #69 a #73. Na tabela, a ponta do #74 identifica o código da aplicação sob teste. Os commits seguintes dessa branch registram testes e documentação.

| PR | Branch | Base atual | Ponta de código verificada |
|---|---|---|---|
| #69 | `perf/fotofilmes-acesso` | `main` | `9d314b9` |
| #70 | `perf/midia-seletiva` | `perf/fotofilmes-acesso` | `a98c4cc` |
| #71 | `perf/webgl-adaptativo` | `perf/midia-seletiva` | `49a9d68` |
| #72 | `perf/inicializacao-progressiva` | `perf/webgl-adaptativo` | `b7d5dd6` |
| #73 | `perf/homologacao-hipocampo` | `perf/inicializacao-progressiva` | `652958f` |
| #74 | `perf/entrega-midia-e-casa` | `perf/homologacao-hipocampo` | `1f8577a` |

Integrar manualmente **#69 → #70 → #71 → #72 → #73 → #74**. Usar commits de merge preserva a ancestralidade verificada. Após cada integração em `main`, manter a branch integrada enquanto ainda houver um PR apontando para ela, mudar a base do próximo PR para `main` e conferir o diff incremental, o CI e a prévia antes de aprovar. Com squash ou rebase, comparar também por conteúdo e reaplicar apenas os commits exclusivos do próximo PR sobre a nova base. Manter as branches da série até terminar a revisão dos dependentes.
