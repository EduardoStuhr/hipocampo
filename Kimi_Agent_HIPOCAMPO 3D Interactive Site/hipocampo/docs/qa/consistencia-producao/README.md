# Consistência de produção

## O que a evidência demonstra

O vídeo de 9 de dezembro mostra o envelope plano com a marca na frente e o selo amarelo. Os mesmos elementos existiam no DOM e na folha de estilo do fallback CSS de Relatos. A versão com WebGL usa papel claro, lacre vinho e uma frente sem assinatura. O fallback legado era uma origem comprovada da divergência visual e podia aparecer com a versão atual. O vídeo, sozinho, não identifica o commit servido à cliente ou o motivo exato de o fallback ter sido acionado na máquina dela.

A Home em `hipocampo.pages.dev` respondeu HTTP 200 e apresentou `801920c07254`, igual à identificação produzida pelo build da main `e80100212421d1c393874609be80609a3520d75d` antes deste PR. Seu HTML retornou `Cache-Control: public, max-age=0, must-revalidate`. O domínio oficial e o host www retornaram HTTP 503 com mensagem de falha de conexão no proxy desta sessão. A consulta pública por outro acesso também não produziu uma página inspecionável. Isso limita a verificação de DNS efetivo, redirecionamentos, regras de transformação e cache da zona do domínio oficial. A comparação no Pages não autoriza atribuir a discrepância da cliente a uma regra dessa zona.

## Correções

- O HTML da Home e dos cinco fotofilmes recebe regras explícitas de revalidação, com `X-Hipocampo-Build`. Os JS e CSS com hash, o mapa versionado e as imagens com hash verificado conservam o cache de um ano. Imagens, fontes e vídeos de URL estável conservam a política padrão do Pages. O repositório não registra Service Worker nem preenche Cache Storage.
- `/versao.json` usa `no-store`. Cada página carrega metadados do próprio build, incluindo SHA do Cloudflare Pages, identificador, instante do build em UTC e digest dos recursos. O instante do build antecede a publicação. A data efetiva do deploy é registrada no check do Cloudflare Pages.
- Acrescentar `?diagnostico` a uma página abre um painel de suporte. Em Relatos, usar `/?diagnostico#relatos`. O botão do painel compara a versão carregada com a publicada e atualiza, sob demanda, os estados de WebGL2, casa, envelope e Instalação. O painel também identifica movimento reduzido e um eventual Service Worker controlador. É possível enviar uma captura ou copiar os dados exibidos sem apagar o cache.
- O fallback CSS de Relatos passa a usar o papel claro, lacre vinho e frente sem assinatura do modelo atual. A sequência de abertura e leitura permanece disponível com WebGL indisponível, falha de importação ou perda de contexto.

## Outros caminhos de renderização

Inspeção do código da Home e das páginas individuais.

| Área | Alternativa inspecionada |
| --- | --- |
| Abertura, Projeto e Oficina | Conteúdo da mesma Home por movimento reduzido e recursos carregados a partir do import map. O mapa 2D da casa usa o mesmo manifesto versionado. |
| Casa | Prévia fotográfica existente durante preparo ou falha da cena. O diagnóstico mostra o estado da inicialização. |
| Sobre/Simulação | A geladeira usa a mídia de fallback do módulo atual quando a cena não pode ser construída ou perde contexto. |
| Instalação | Fluxo acessível e aviso de indisponibilidade para WebGL. |
| Fotofilmes | Pôster de abertura e player alternativo quando a reprodução não inicia. Os cinco HTMLs compartilham a mesma versão. |
| Relatos | Envelope CSS atualizado e leitura estática com movimento reduzido. |
| Informações | Conteúdo editorial no mesmo HTML/runtime da Home. |

A inspeção das alternativas de código foi feita separadamente dos testes de atualização. Ela não comprova equivalência visual em todos os dispositivos.

## Ensaio reproduzível

`python scripts/test-production-update.py DIST_ANTIGO DIST_INTERMEDIARIO DIST_FINAL`

O servidor troca o diretório publicado na mesma origem e aplica cache HTTP com ETag e as diretivas do build. O ensaio usa um perfil novo por formato de tela e conserva o cache durante toda a sequência. A primeira versão é a main de produção observada. A segunda acrescenta as regras e o diagnóstico. A terceira troca também os recursos de Relatos.

Em Chromium desktop e mobile emulado, ambos os perfis passaram da versão antiga `801920c07254` para a intermediária `b6ebd00ca072` e depois para `f6260a117c35`. A aba intermediária permaneceu aberta durante a troca e o diagnóstico identificou a discrepância. Uma recarga normal recebeu o SHA/digest do novo build e o novo CSS com hash de Relatos. Os cinco fotofilmes mostraram o mesmo identificador final em cada perfil. A verificação encontrou zero Cache Storage e nenhum Service Worker controlador.

Esses resultados são do servidor de ensaio. Eles não abrangem hardware Windows, macOS, iOS ou Android real, Edge instalado, aceleração gráfica real ou múltiplos pontos de presença do domínio oficial. Uma aba antiga permanece com o documento carregado até que ocorra navegação ou recarga. A política proposta serve a nova versão nessa próxima navegação, sem limpeza manual, desde que a zona do domínio respeite os cabeçalhos.

## Verificação depois da integração

Comparar o SHA de `/versao.json` com a produção no Cloudflare em ambos os hosts. Comparar `X-Hipocampo-Build`, `Cache-Control`, status, redirects e digest de recursos na Home e no fotofilme. Se o domínio ainda apresentar conteúdo antigo, inspecionar no painel da zona as regras que substituem cache do origin, Workers, transformações e vínculo do domínio ao projeto Pages. Priorizar invalidação das rotas HTML afetadas se uma regra anterior as tiver tornado imutáveis. Nenhuma configuração privada de zona foi alterada neste PR.
