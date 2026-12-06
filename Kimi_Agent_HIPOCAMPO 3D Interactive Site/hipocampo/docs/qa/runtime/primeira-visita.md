# Primeira visita à casa e aberturas

A main `34ab2ae` continha o merge do PR #78. O commit `e64d713` do #79 estava na sua base intermediária. Esta branch incorpora o commit original como ancestral. A pausa na saída branca e a reativação ao reverter continuam verificadas pelo teste da casa.

## Casa

O avanço rápido até 0,74 durante uma espera injetada de 4 s deixou a imagem de fachada de 214 × 176 ocupando uma área com escala CSS de 15,76 no desktop e 16,85 no perfil mobile. Quando a cena terminou de preparar, a projeção exterior deu lugar ao enquadramento interno diretamente.

Na aproximação, a camada lê a versão de 1712 × 1408 da fachada já usada pelo WebGL. Só faz a troca após decodificação. A projeção mantém a trajetória da aproximação com um limite de ampliação dependente da resolução efetivamente disponível. O uso da imagem HD fica restrito à aproximação e reaproveita o mesmo URL do renderizador. Quando um avanço ultrapassa a porta enquanto o WebGL ainda está indisponível, a camada mostra o fundo branco existente. Isso evita simular o interior ampliando a fachada. A composição interna usa a posição atual da rolagem. O canvas é revelado após o primeiro desenho, com transição de 180 ms, removida em movimento reduzido. A transição não pretende reproduzir visualmente a geometria do interior antes de ela estar disponível.

| Visita fria com textura atrasada | Antes | Depois |
|---|---:|---:|
| Escala e opacidade da colagem em 0,74 · desktop | 15,76 / 1 | 1 / 0 |
| Escala e opacidade da colagem em 0,74 · mobile emulado | 16,85 / 1 | 1 / 0 |
| Primeiro quadro observado · desktop | 5,76 s | 5,80 s |
| Primeiro quadro observado · mobile emulado | 5,56 s | 5,42 s |

Uma visita por combinação em Chromium 149 com SwiftShader e atraso artificial de 4 s em `foto-1.webp`. Não são medições de aceleração do preparo. As marcas `hipocampo:house-*` registram manifesto, início, módulos, renderer, fachada, upload, materiais e primeiro quadro com pose e posição de scroll. A regressão atrasa a textura, avança e reverte durante a preparação e verifica pose inicial, continuidade da posição do documento e repouso da saída.

## Aberturas

Tereza tem H.264 High nível 5.0, yuv420p, 1920 × 1080, 24 fps, 8 s e 3.703.023 bytes. O átomo `moov` está no byte 32, antes do `mdat` no byte 3251. SHA-256 `163d3eb3cdd50b7a7b6ababce19bc31815430f06e9a41a069c439ebe812a7144`.

| Tereza · laboratório local | Requisição → playing antes | Requisição → playing depois |
|---|---:|---:|
| Desktop 1366 × 768 | 139 ms | 197 ms |
| Mobile emulado 390 × 844 | 111 ms | 97 ms |

A requisição começou antes do `play()` explícito, a promessa resolveu e o vídeo avançou sem interação. Nenhuma das visitas solicitou `/media/tereza.mp4`. A diferença entre amostras não estabelece regressão ou ganho. O controlador e os MP4s permanecem idênticos. Um GET Range 0–31 com `Accept-Encoding: identity` a partir deste executor recebeu HTTP 200 e 3.703.023 bytes anunciados em hipocampo.pages.dev. O domínio oficial retornou 503. A observação não isola CDN, cache e intermediários.

| Fotofilme | Desktop | Mobile | Arquivo de abertura disponível |
|---|---|---|---|
| Ioiô | abertura-desktop.mp4, 1920 × 1080 | abertura.mp4, 1280 × 720 | Diferenciação existente |
| Jo | abertura.mp4, 1280 × 720 | Mesmo arquivo | Original disponível em 720p |
| Marta, Clarisse | abertura.mp4, 1280 × 720 | Mesmo arquivo | Original disponível em 720p |
| Neuza | abertura.mp4, 1280 × 720 | Mesmo arquivo | Original disponível em 720p |
| Tereza | abertura.mp4, 1920 × 1080 | Mesmo arquivo | Original disponível em 1080p |

Sem novas variantes obtidas por upscale. Ioiô usa o branco da regra comum. O teste parametrizado de abertura verifica a cor computada em contextos novos.

A cobertura disponível é de laboratório. Tempo de frame durante a transição, comparação completa nas resoluções solicitadas, iPhone físico e GPU física continuam sem medição conclusiva.
