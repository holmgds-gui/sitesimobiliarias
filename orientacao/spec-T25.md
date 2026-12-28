# T25 — Interface imersiva no estilo Vexos + polimento (dono: B, Claude)

Repo: `F:\Projetos\Imobiliarias\Site para imobiliarias` (sua worktree, branch `tarefa/T25-imersivo` a partir da `main`). Leia antes `PROXIMA-SESSAO.md`, `orientacao/TASKS.md` (regras) e `orientacao/handoff/T22.md` (como o app funciona hoje).

## Por quê
O dono acha o site "cru, com cara de modelo pronto". A referência que ele quer igualar é a plataforma de pré-venda Vexos (reels em `referencias/reels2812/`, folhas `*_folha.jpg`; veja `60987851933_DhObxR5x8Ul_folha.jpg`, `..._DhRJ4aVAPUE_folha.jpg` e `..._DhRKM4Co17F_folha.jpg`). Prints do site atual: `C:\Users\guigu\AppData\Local\Temp\claude\s\695351224072\scratchpad\prints\folha_pc.jpg` e `folha_cel.jpg`.

O que a Vexos faz e nós não:
1. **A imagem é tudo.** Em todas as etapas a mídia (foto/vídeo) ocupa a tela inteira, de borda a borda, inclusive atrás da barra do topo. Não existe faixa branca no topo nem fundo cinza-claro com cartão no meio.
2. **Interface flutuante de vidro escuro/claro translúcido sobre a imagem:**
   - topo: uma pílula de vidro (blur forte, borda fina 1px branca a ~25%) com: botão voltar redondo, logo/nome do imóvel, abas em pílula (a ativa preenchida), e à direita um controle (no deles, "Availability" com toggle) e o botão primário "Book Presentation" (no nosso: "Agendar visita");
   - rodapé: uma doca de vidro centralizada com os controles da etapa (andar, horário etc.) e uma pílula pequena no canto inferior esquerdo (no deles, "Masterplan").
3. **Transições de cinema:** troca de vista com zoom suave + leve desfoque (blur) de movimento, nunca corte seco nem só fade.
4. **Cartão popup** ao tocar um ponto: pequeno, de vidro, com miniatura da foto, nome, m² e um botão; aparece ancorado perto do ponto, com escala de 0,96 → 1 e fade.
5. **Tela de carregamento** sóbria ("Carregando…" sobre a imagem desfocada) em vez de tela vazia.

## O que fazer
Redesenhar a casca do app (`App.jsx` barra/etapas, `styles.css`, `Heroi.jsx`, `PlantaInterativa.jsx`, `Ambiente.jsx`, `Secoes.jsx`) para esse padrão imersivo, mantendo as etapas, os hashes, o Voltar do navegador e todas as funções que já existem (WhatsApp, tour 3D, detalhes, planta com pontos, minimapa, etc.).
- **Visão geral:** herói de borda a borda, barra de vidro flutuando por cima; título grande em fonte com personalidade (pode trocar a Inter dos títulos por uma serifa ou sans display **auto-hospedada**, OFL, woff2 em `public/fonts/`; nada de Google Fonts); etiquetas dos andares viram pontos com o popup do item 4.
- **Plantas:** a planta (imagem) ocupa a etapa inteira sobre fundo escuro com vinheta, sem o cartão azul-marinho emoldurado; ficha e lista de cômodos viram painéis de vidro flutuantes (no celular: uma gaveta inferior que não cobre a planta ao abrir, com puxador). Tocar um ponto abre o popup com miniatura (`fotoUrl`).
- **Ambientes:** foto de borda a borda; card de vidro menor e mais discreto; setas de vidro; troca de foto com zoom 1.04→1 + blur 8px→0 em ~600 ms.
- **Detalhes:** gaveta de vidro escuro coerente com o resto.
- **Movimento:** uma curva só (`cubic-bezier(.22,.61,.36,1)` já usada), 400–700 ms; troca de etapa com zoom+blur leve; respeitar `prefers-reduced-motion` (sem nada disso).
- **Paleta:** escolha uma só identidade e documente no topo do `styles.css` (variáveis CSS). Sugestão: vidro `rgba(18,20,24,.45)` com blur 20px e texto branco, botão primário claro (branco/creme) e um acento quente só para estado ativo. Contraste AA em tudo (texto sobre foto precisa de sombra ou do vidro).

## Polimento obrigatório (checklist do reel `57028269859_DhYRcUPMYfr`, aplique e marque no handoff)
1. Menos linhas de alinhamento: tudo alinhado aos mesmos eixos/margens.
2. Meta tags + imagem de prévia (já existe, confira se continua certa).
3. Animações a 60 fps (só `transform`/`opacity`/`filter`; nada de animar `top/left/width`).
4. Todas as sombras/cinzas do mesmo matiz.
5. Botões com rótulo numa linha só no celular (texto mais curto se precisar).
6. Degradês suavizados (easing, sem linha dura) nos véus sobre as fotos.
7. Zeros/números: `font-variant-numeric: tabular-nums` nos m² e valores.
8. Sobreposições fazem fade como grupo.
9. Destaque da aba ativa não pula de lugar (indicador que desliza).
10. Use um sistema de design (variáveis de espaço, raio, cor).
11. Anel de foco visível (`:focus-visible`).
12. **Nada rola para o lado** no celular (hoje a barra do topo corta "Aurora | geral" e a etapa Plantas transborda: corrija).
13. Nenhum texto pequeno/fino demais (mín. 12 px, peso ≥ 400 sobre foto).
14. Urgência em palavras ("Lançamento", "Últimas unidades"), não só em cor.
15. Telas cheias em `svh`/`dvh`, não `vh`.
16. Sombras tingidas da cor do fundo, não cinza puro.
17. Aspas "penduradas" em citações (se houver).

## Pode alterar
`site-sobrado/src/App.jsx` (casca, barra, roteador; **não** a lógica do Palco), `site-sobrado/src/styles.css`, `site-sobrado/src/Heroi.jsx`, `site-sobrado/src/PlantaInterativa.jsx`, `site-sobrado/src/Ambiente.jsx`, `site-sobrado/src/Secoes.jsx`, textos de `site-sobrado/src/dados.js`, `site-sobrado/index.html`, `site-sobrado/public/fonts/` (fonte nova), `orientacao/handoff/T25.md`, status da T25 em `orientacao/TASKS.md`.

## NÃO tocar
`Palco.jsx` (salvo a classe/estilo da interface do tour, se indispensável: explique), `Cena.jsx`, `tour.js`, `caminho.js`, `cameras.json`, `comodos.json`, `public/` (exceto fontes), `blender/`, `gravar_apresentacao.py` (só se um seletor mudar; ajuste o mínimo). Não faça merge na `main` e não rode `npm run deploy`.

## Validação (cole as saídas no handoff `orientacao/handoff/T25.md`)
1. `cd site-sobrado; npm run build` sem erro; diga o tamanho do JS inicial gzip (hoje ~79 KB; não pode passar de ~95 KB).
2. Prints antes/depois de cada etapa no PC (1440×900) e no celular (390×844) com o Edge headless (`"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --hide-scrollbars --virtual-time-budget=9000 --window-size=390,844 --screenshot=<arq> "http://localhost:5173/#visao"`), montados em `gravacoes/T25_antes_depois.png`. Olhe os prints você mesmo e corrija o que estiver feio antes de entregar.
3. No celular: `document.documentElement.scrollWidth <= innerWidth` em todas as etapas (diga como verificou).
4. `gravar_apresentacao.py http://localhost:5173/ gravacoes/T25.mp4` roda até o fim sem erro de console.
5. Commit na branch, `git push -u origin tarefa/T25-imersivo`, status `review` no TASKS.md.
