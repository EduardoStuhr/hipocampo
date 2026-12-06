# Auditoria de execução do Hipocampo

A revisão pública em `hipocampo.pages.dev` respondeu com o identificador `49f9eca6b274`, igual ao build local da main `8e3052e`. O domínio oficial devolveu 503 pelo caminho de rede do executor. O PR #69 foi integrado na main. Os PRs #70–#74 foram integrados em suas respectivas bases intermediárias. O PR #78 prepara a integração dessas mudanças sem perder os ajustes #75–#77.

A auditoria anterior está em [otimizacao/README.md](../otimizacao/README.md). O controle de qualidade já usa três níveis de resolução com histerese. A Instalação tem renderização sob demanda e a série reintroduz o isolamento da montagem editorial. A revisão combinada preserva a abertura e a foto sem bordas de Marta, Clarisse. O vídeo decorativo publicado em #76 foi mantido byte a byte.

## Saída da casa

Em `public/assets/page3-house.js`, `frame` agendava o quadro seguinte enquanto a casa permanecia visível. Com progresso acima de 0,995, o canvas já mostrava apenas a cor de saída. O caminho chamava `renderer.clear()` em todo quadro, embora a imagem estivesse estática. O contador de quadros renderizados do Three.js não captura limpezas avulsas. A auditoria contou as chamadas WebGL `clear` no canvas da casa e conferiu `framePending`.

A correção encerra o agendamento após a limpeza que consolida o quadro. Scroll, redimensionamento e mudanças de visibilidade continuam podendo solicitar um quadro. O ponteiro pode atualizar suas coordenadas em repouso, e o retorno pelo scroll retoma a cena.

### Cinco janelas por revisão e perfil

Chromium 149 com SwiftShader. Visita fria por perfil e revisão, seguida por cinco alternâncias entre a porta e a saída. Amostragem de 650 ms após estabilização. O perfil mobile usou viewport de 390 × 844, toque emulado, DPR 1 e CPU 4×. Os rótulos 1 e 3 nos dados brutos identificam os perfis. O número de FPS mede a cadência da página em repouso sobre o quadro de saída.

| Saída estabilizada | FPS | p95 / p99 (ms) | Maior tarefa / bloqueio (ms) | Quadros acima de 50 ms | Limpezas WebGL |
|---|---:|---:|---:|---:|---:|
| Desktop 900 × 650 antes | 15,0 | 99,9 / 99,9 | 0 / 0 | 4 | 10 |
| Desktop 900 × 650 depois | 60,0 | 16,7 / 16,8 | 0 / 0 | 0 | 0 |
| Mobile emulado 4× antes | 21,3 | 100,0 / 100,0 | 0 / 0 | 5 | 17 |
| Mobile emulado 4× depois | 60,0 | 16,7 / 16,8 | 0 / 0 | 0 | 0 |

Amostras, dados de heap e resumo do trace estão em [medicoes.json](medicoes.json). Sem medição de VRAM. Esses resultados representam apenas o ponto estático da saída. Uma coleta separada, instrumentada com CDP a 6× durante abertura e percurso da casa, registrou 21,4 FPS, p95 de 183,4 ms, p99 de 616,6 ms, maior tarefa de 1.043 ms e bloqueio acumulado de 3.997 ms. LCP de laboratório de 6.060 ms e CLS de 0,001. Sem dados de campo de INP. Permanecem pendentes a comparação das 17 experiências, a medição com GPU física e a validação em aparelhos físicos.

## Retornos à galeria e busca

O build combinado completou vinte retornos a partir dos cinco filmes. A mediana de heap pós-GC por volta variou de 6,94 a 7,06 MB e voltou a 6,94 MB na última volta. O fallback forçado de Jo criou um Blob de 15.398.578 bytes e revogou sua URL ao sair. O teste de busca nativa passou nos cinco filmes pelo servidor local. O comportamento de Range no domínio oficial continua pendente.

Para repetir o ensaio de memória, use `tools/profile-film-returns.py` com `FILM_CYCLES=4`. O roteiro `tools/profile-gallery-and-house.py` aceita `CPU=6` e `TRACE=1` para gerar uma captura CDP. Para verificar a saída da casa e a reversão, execute `scripts/test-house-preparation.py` com `CHROMIUM_PATH` e `BASE_URL`.
