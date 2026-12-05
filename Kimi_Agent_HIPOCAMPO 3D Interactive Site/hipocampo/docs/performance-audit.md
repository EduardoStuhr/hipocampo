# Hipocampo — Auditoria de desempenho (05/12/2026)

Base: `1484ce5eecfb3aa361c10a6c7be6583741851935`. Alterações isoladas, sem merge e sem publicar no domínio oficial.

Prévia: https://id-preview--b49fb7b4-f5de-490d-836c-d9d6042e625d.lovable.app

## Causas e mudanças
- A casa carregava HD, renderer, iluminação e shaders durante a abertura. Agora inicia ao aproximar o capítulo anterior, com tarefas cedendo tempo ao visitante.
- A câmera acumulava atraso por interpolação dependente de frames. Agora usa a posição atual de scroll; descida, subida, inicialização tardia e recarga foram testadas.
- Warmup da instalação esperava a GPU após cada material. Agora agrupa submissões em fatias com uma drenagem final; mantém materiais, geometrias e composição.
- Três níveis gráficos internos com cooldown: casa até DPR 1,25 / 1 / 0,8; instalação 1 / 0,8 / 0,65 e sombras 1024 / 768 / 512. O DPR nunca supera o nativo. Texturas originais e antialiasing preservados.
- Corrigido teardown editorial em pagehide persistido; retorno via cache mantém a página. Trabalho oculto, vídeos e movimento reduzido respeitam visibilidade.
- Perda/restauração da instalação não recarrega a página inteira. Falhas de casa mantêm a representação fotográfica; o acervo permanece acessível sem WebGL.

## Métricas comparativas
Chrome headless com WebGL por software, CPU 4x e 6x, rede 8 Mbps/80 ms, cache frio/quente; mobile 390×844. São medições de laboratório, não garantia de FPS em hardware real. Long tasks: >50 ms.

| Caso | Long tasks Home antes → depois | Maior tarefa Home (ms) | LCP (ms) | Preparação instalação (ms) | Espera casa após salto direto (ms) |
|---|---:|---:|---:|---:|---:|
| final-cpu1-True-False | 5 → 1 | 148 → 153 | 568 → 564 | 4049 → 3620 | 597 → 4918 |
| final-cpu4-False-False | 27 → 12 | 986 → 314 | 996 → 736 | 6095 → 4475 | 3961 → 6449 |
| final-cpu4-False-True | 21 → 9 | 295 → 301 | 192 → 228 | 6400 → 4837 | 177 → 6123 |
| final-cpu6-False-False | 19 → 15 | 440 → 380 | 664 → 616 | 6590 → 6167 | 2583 → 7887 |
| final-cpu6-False-True | 21 → 10 | 430 → 443 | 240 → 228 | 7009 → 6103 | 698 → 6349 |

**Tradeoff:** a casa não é mais preparada enquanto a abertura está visível; saltar diretamente para ela exige maior espera, durante a qual o mapa existente permanece visível. Os testes não comprovam eliminação de todos os congelamentos: CPU/GPU e shaders ainda geram tarefas longas. A melhoria da instalação varia por execução.

## Modelos e peso
Não há GLB/GLTF/OBJ na aplicação atual: as cenas usam geometrias procedurais e planos fotográficos, já com batching estático. Portanto Draco/Meshopt/KTX2 não foram introduzidos sem benefício demonstrado. Casa: aproximadamente 39.850 triângulos / 67 draw calls no interior; instalação: 51.786 triângulos / 255 draw calls e 79 objetos. Geometrias, fotografias e vídeos não foram recomprimidos nem removidos. 142 imagens: 8.223.927 bytes comprimidos, 201,98 MiB RGBA se todas fossem decodificadas juntas (inventário total, não memória GPU ativa).

## Evidências e comandos
- `node scripts/test-render-budget.mjs`: três níveis, limites, cooldown, pausa, recuperação.
- `node scripts/test-house-scroll-state.mjs`: subida/descida e posições restauradas.
- `node scripts/test-house-work-progress.mjs` e `node scripts/test-house-static-lighting.mjs`: preparação real, cancelamento e iluminação.
- `python3 scripts/test-global-performance.py`: desktop, mobile, movimento reduzido, WebGL indisponível, erro de textura; objetos, reset, vista superior, retorno, recarga, pausa e vídeos.
- `HOUSE_TEST_URL=http://localhost:8872 HOUSE_TEST_CASES=normal,unexpected-abort,timeout,texture-once,persistent-fallback,loss-warmup,loss-runtime,mobile,reduced,cpu4x python3 scripts/test-house-startup.py`: 10 cenários aprovados, sem erros e um único trigger da casa.
- Prévia testada ponta a ponta em 1366×768 e 390×844: casa, seleção na instalação, abertura de Ioiô e retorno à galeria, sem 404 ou erros. Desktop mantém vídeo 1920×1080 e mobile 1280×720 original.
- `node scripts/build.mjs`: aprovado.

## Limitações / aprovação pendente
- Hardware real, Safari, sensação de fluidez e 60 FPS não verificados: abrir a prévia em um computador fraco e celular, rolar rapidamente para a casa, retornar e manipular objetos.
- LCP capturado por PerformanceObserver; a introdução artística influencia a leitura. INP de campo não disponível; amostras sintéticas não equivalem a CrUX. CLS desktop manteve ~0,0117; ver comparação JSON para mobile. Memória JS/quadros medidos em laboratório constam nas amostras; não representam consumo GPU real.
- Lighthouse não executado; nenhuma nota de Lighthouse alegada.
- `test-static-mesh-batch.mjs` já falha na base por esperar uma fotografia antiga em vez de `bastidores-quadro-entrada`; não alterado para mascarar falha pré-existente.
- Uma leitura imediata de progresso em uma amostra pode anteceder o próximo frame; os testes comportamentais aguardam o estado desenhado e verificam a posição corrente.
- PR em rascunho: não realizar merge sem aprovação visual e validação em hardware real.
