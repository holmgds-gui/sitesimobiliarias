# T22 — Site no estilo do reel (app de tela cheia em etapas) (dono: C, front)
Branch: `tarefa/T22-estilo-reel`, a partir do `main`. Referência: `referencias/folha_wearebrand.jpg`, `quadros_wearebrand.jpg`, `zoom_wearebrand.jpg` e o vídeo `referencias/wearebrand_Dgw22Q9ugTc.mp4`. Abra e estude antes de codar.

## O dono não quer mais a página longa com seções
Hoje o site é uma landing page que rola (hero, O imóvel, Tour, Plantas, Galeria, Ficha, Financiamento, Contato). O reel é um **app de tela cheia em etapas**, sem rolagem de página, com transições de vídeo entre elas. Refaça a apresentação assim.

## Visual (copie o espírito do reel, não marca nem textos)
- **Barra do topo branca e fina:**
  - logo "Aurora" à esquerda;
  - no centro, pílulas: **Visão geral · Plantas · Ambientes · Tour 3D · Detalhes**, com a ativa preta e texto branco;
  - à direita, botão "Agendar visita" (WhatsApp).
- **Tipografia:** sans-serif limpa (Inter ou Geist, auto-hospedada; sem fonte do Google em tempo de execução).
- **Cores e superfícies:**
  - cartões de vidro: branco 85% com blur e cantos de 20 px;
  - card da planta em navy `#0f1a3a`;
  - azul de destaque `#2f6bff` nos pontos.
- Tira o terracota e a serifada atuais.
- **Movimento:** transições de 300 a 600 ms com easing suave; nada pula.

## Etapas (cada uma ocupa 100dvh; voltar do navegador funciona: hash `#visao`, `#plantas/terreo`, `#ambiente/sala-de-estar`, `#tour`, `#detalhes`)
1. **Abertura:**
   - toca sozinho (mudo) o vídeo de aproximação aérea e termina exatamente no quadro do herói;
   - botão "Pular" discreto;
   - até a T23 entregar `aproximacao.mp4`, use `drone.mp4` e faça crossfade para o herói;
   - com `prefers-reduced-motion`, vai direto ao herói.
2. **Visão geral (herói):**
   - imagem de pôr do sol em tela cheia; hoje `video/corte.jpg`, depois `video/heroi.jpg` e `heroi_celular.jpg` da T23;
   - **etiquetas de vidro flutuando presas na casa:** "Superior · 3 suítes", "Térreo · living integrado", "Piscina e deck", cada uma com uma linha fina até o ponto;
   - posições pela câmera do herói com `projetar()`; a T23 grava a câmera `heroi` em `cameras.json`, e até lá posições fixas em %;
   - no canto inferior esquerdo, título grande "Residência Aurora" + linha com os números de `IMOVEL` em `dados.js` (450 m² de terreno · 4 suítes · 3 vagas; nunca invente números) e o botão "Explorar plantas";
   - clicar numa etiqueta de andar leva às Plantas daquele andar.
3. **Plantas:**
   - ao entrar no Térreo vindo do herói, toca `corte.mp4` por tempo (não por rolagem) e termina sobre a planta;
   - no Superior, toca `corte_superior.mp4` quando existir (T23); até lá, crossfade;
   - layout de 3 colunas no PC:
     - à esquerda, cartão de vidro com dados do andar (área, cômodos), "Valor sob consulta" e o botão "Perguntar no WhatsApp";
     - no centro, card navy com a planta isométrica e os pontos (reaproveite `posNa`/`projetar`);
     - à direita, lista dos cômodos com **barrinhas horizontais proporcionais ao m²** (como as barras do reel);
   - pílulas Térreo/Superior acima do card;
   - passar o mouse num cômodo da lista acende o ponto na planta, e vice-versa.
4. **Ambiente:**
   - foto em tela cheia (`ambientes/*.jpg`, H no PC e V no celular, como já faz o `Ambiente.jsx`);
   - à esquerda, cartão de vidro: nome, m², andar, 1 frase, "Perguntar no WhatsApp sobre este ambiente" e "Ver no tour 3D";
   - **minimapa no canto inferior direito:** planta pequena com o ponto do cômodo atual pulsando; os outros pontos são clicáveis;
   - nome do cômodo embaixo no centro;
   - setas ‹ › nas laterais, teclado ←/→/Esc e swipe no celular;
   - pré-carrega a foto seguinte.
5. **Tour 3D:**
   - o `Palco` atual (lazy) em tela cheia;
   - o tour guiado por rolagem/roda **continua dentro desta etapa**: a rolagem move a câmera pela trilha, sem rolar a página;
   - mantenha o sem-paredes;
   - botão "Sair do tour" volta para onde estava.
6. **Detalhes:** gaveta lateral (bottom sheet no celular) com Ficha técnica, Simulador, Localização e Contato, reaproveitando os componentes de `Secoes.jsx` restilizados. Galeria vira a etapa Ambientes (não precisa de lightbox separada).

## Celular
- Mesmas etapas.
- Os cartões da esquerda viram bottom sheet recolhível.
- A barra do topo vira logo + menu de pílulas roláveis.
- A lista de m² fica embaixo do card da planta.
- Toques de 44 px.
- Teste em 390×844 e 360×800.

## Não mexer
- `tour.js`, `caminho.js`, `caminhos.json`, GLB, `public/luz`, as fotos e os vídeos (só a T23 mexe).
- `build.py` e `D:\bp3d-venv` (outro projeto).
- Mantenha as meta tags OG, `robots.txt` e o link do WhatsApp atuais.

## Validação
- `npm run build` ok.
- Adapte `gravar_apresentacao.py` e `gravacoes/gravar_roda.py` à etapa Tour 3D (entrar por `#tour`) e rode `paredes.py`: 0 trechos.
- Lighthouse mobile: desempenho ≥ 90 e o resto ≥ 95.
- Prints de PC (1440×900) e celular (390×844) de cada etapa, numa folha `gravacoes/T22_etapas.png`, ao lado do quadro equivalente do reel.
- Handoff em `orientacao/handoff/T22.md`. Sem merge nem deploy.
