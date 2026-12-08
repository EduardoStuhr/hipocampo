# Primeira pintura de Relatos

Ao reter o módulo 3D, a revisão base `4018c84` mostrou o envelope de HTML com o selo amarelo nas duas larguras. O estágio antigo o exibia antes de qualquer sinal do WebGL. No ensaio sem falha, o primeiro quadro WebGL observado já estava aberto ao avançar no scroll durante a carga. A ordem antiga deixava a primeira solicitação de desenho sob controle do renderer antes que o chamador lhe entregasse o progresso. Isso era uma condição de corrida possível, distinta do flash HTML efetivamente capturado.

O estágio começa com fundo e título. O HTML decorativo só aparece quando o carregamento ou a renderização falha. Ao revelar o canvas, a rotina lê a geometria atual do track, desenha uma vez no canvas transparente e troca o estado visual na mesma tarefa. Em scroll normal, o progresso continua vindo do ScrollTrigger existente. Redimensionar e redesenhar acontecem no mesmo quadro. A montagem cancelada libera os recursos, e a recuperação de contexto volta a ler a pose antes de mostrar o canvas.

A posição dentro do track é registrada no histórico quando o scroll termina. Nas navegações que remontam o documento, o navegador restaura primeiro a posição nativa. A seção só corrige a discrepância causada pelo layout remontado quando existe um progresso salvo. A entrada direta por fragmento continua a usar a navegação existente, e a visita mantida pelo bfcache conserva o DOM.

## Quadros e medições

[Desktop antes e depois](desktop.jpg) · [iPhone 11 emulado antes e depois](iphone11.jpg)

Os quadros com módulo retido mostram a mesma trajetória a partir de `#relatos`. Nas visitas Chromium com rede limitada a 240 kB/s e latência de 120 ms, as oito requisições amostradas de CSS, módulos e fontes totalizaram 1.215.191 bytes transferidos a frio, 1.800 bytes na revisita desktop e 1.200 na revisita mobile. O ensaio de cache usa o mesmo contexto do navegador contra o servidor local. Essas transferências não medem hits na borda da Cloudflare. [Dados do navegador](navegador.json).

No perfil desktop, a posição aproximada de 94% foi recuperada após reload e Back/Forward. No iPhone 11 emulado em Chromium, o primeiro desenho após recarregar registrou o progresso 0,9398. No teste que reteve o módulo e avançou o scroll, o primeiro quadro visível registrou a abertura em torno de 65%, com uma única pintura até a troca. Os cenários de falha cobrem WebGL2 ausente, falha no módulo e falha no construtor. A suíte também verifica a perda e recuperação de contexto quando a extensão está disponível.

A auditoria HTTP da primeira prévia do PR e de `hipocampo.pages.dev` encontrou cache imutável nos módulos com hash e revalidação para HTML e fontes. Os pedidos condicionais registram ETag quando disponível. `Age` e `CF-Cache-Status` não apareceram nas respostas observadas. O domínio oficial retornou 503 no executor. [Respostas HTTP](http.json).

## Reprodução e limites

Execute `python scripts/test-relatos-first-paint.py` com o build servido em localhost:4173. Use `TEST_ENGINE=webkit` para WebKit e `ENVELOPE_EVIDENCE` para escolher onde salvar os traces. Os traces de Playwright incluem os quadros de aproximação, primeira pintura e estabilização, capturados em navegadores executáveis.

O iPhone 11 foi emulado. A mudança de altura da viewport foi simulada por redimensionamento. As barras reais do Safari e a GPU de um iPhone físico não foram verificadas. O teste registra separadamente se o navegador retornou via `pageshow.persisted` ou se remontou o documento durante Back/Forward.
