# Texto responsivo nas páginas de fotofilmes

A abertura posicionava o título de forma absoluta dentro de uma capa com altura limitada e `overflow: clip`. Ao aumentar o texto, a capa conservava a mesma altura. Em janelas baixas, parte de Ioiô ficava abaixo do recorte. O avanço usado pelo CSS também era menor que o desenho dos caracteres. Em Chromium com texto ampliado, os traços iniciais de Tereza e Jo ultrapassavam a borda. A ficha técnica tinha palavras que excediam a coluna de 320 px em ampliação, e o link de retorno podia sobrepor nomes na composição em duas colunas em paisagem.

A capa mantém a altura prevista como mínimo. O título fica no fluxo e pode quebrar em linhas. A fotografia e o vídeo continuam preenchendo a capa atrás do título. Os espaçamentos levam em conta os traços de Aquiline Two, a largura da tela e os insets seguros disponíveis. Ficha, navegação e retorno quebram quando precisam. O layout em duas colunas reserva espaço abaixo dos créditos em paisagem touch. A mudança usa o CSS compartilhado e a medição de layout existente da cortina.

## Evidência visual

- [Antes e depois em 320 px com ampliação](antes-depois-320-ampliado.jpg)
- [Antes e depois em 414 px](antes-depois-414.jpg)

Capturas com o pôster estático e a fonte carregada. Em 320 px, o cenário de estresse definiu o tamanho raiz e o ajuste de texto em 200%. Em Chromium, as cinco capas desktop foram comparadas pixel a pixel em 1366 × 768. As capturas foram iguais à base `a1478f5`.

## Reprodução

Com o build servido em localhost:4173, execute `python scripts/test-film-responsive.py` para Chromium e `TEST_ENGINE=webkit python scripts/test-film-responsive.py` para WebKit. Use `BASE_URL` para outro servidor e `TEXT_EVIDENCE` para escolher o diretório de capturas. A suíte salva capas, fichas e navegação em 320, 414 e 1366 px.

Os cinco filmes passam por 12 larguras em cada motor. O teste verifica linhas de texto, o desenho das letras por métricas de fonte, sobreposição de créditos e retorno, e largura rolável da página. Os cenários adicionais usam o perfil iPhone 11 com requisições de fonte retidas, revisita, ampliação, retrato e paisagem, viewport curta e variação de altura. A cortina é aberta e fechada em todas as páginas. Os testes existentes cobrem a primeira rolagem, a navegação para a galeria e o autoplay.

O teste de altura reduzida simula a mudança de espaço disponível com as barras do navegador. A interface do Safari e as áreas seguras de um iPhone físico dependem de homologação no aparelho.
