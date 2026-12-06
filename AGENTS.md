# HIPOCAMPO — instruções do agente

Trabalhe no repositório `santosrangelbeatriz/hipocampo`. Leia a skill correspondente em `.agents/skills/` antes de tarefas de layout, tipografia, scroll, instalação 3D, build, QA ou Git.

**Fase atual:** priorizar correção **estática** da hero azul a partir do screenshot: pontos sutis, uma única marca Hipocampo em branco, links superiores brancos sem faixa, texto amarelo centralizado sem contorno e círculo amarelo inferior. Não iniciar ou modificar a animação enquanto não solicitado.

Identifique a entrada real da aplicação e preserve todas as outras seções. Não confunda os arquivos do repositório remoto inicial com o workspace local atualizado. Nunca afirme que testou algo sem executar o teste.

Keep the opening photo trail isolated and pointer-transparent, with each photo paired with its silhouette; use transparent assets for subject cutouts and CSS clipping for paper shapes to preserve the official opening without modifying bundled application code.

Keep per-frame scroll progress local to its consumer and cache document geometry between layout refreshes; this avoids page-wide style invalidation while preserving all visible motion.

Keep the house camera driven by the bounded current ScrollTrigger progress; asynchronous preparation and fast reverse scrolling must resolve to the same pose.
Prepare WebGL resources near their preceding chapter in yielding slices, promoting work only when visible; this prevents GPU work from blocking the opening.
Use three hysteretic renderer quality tiers and preserve original source textures and composition; sustained measured load, not a single hitch, selects a lower drawing buffer.
Preserve mounted DOM and animation state on persisted pagehide, suspending invisible work instead; bfcache restoration must not return a torn-down page.

## Primeira inicialização obrigatória

Toda funcionalidade deve operar corretamente desde sua primeira inicialização. Isso vale para vídeos de abertura, autoplay, animações GSAP e ScrollTrigger, casa 3D, bola branca, scroll infinito, galerias, transições, controles de mídia e novos fotofilmes.

Todo PR deve incluir testes de primeira abertura com cache vazio em contextos novos. Verifique o comportamento antes de atualizar a página, voltar a visitá-la, rolar novamente ou fazer uma interação que a funcionalidade não prevê. Testes executados apenas após a inicialização anterior não satisfazem este requisito.

Teste também a primeira rolagem rápida enquanto scripts e mídias ainda estão em trânsito. A entrada no percurso deve funcionar sem pausa, segunda tentativa ou centralização manual.
