# Guia de design: referências dos 26 reels

Analisado em 08/12/2026 a partir de 10 quadros de cada vídeo, mais a legenda.
Dos 26: 4 mostram só o processo (Blender cinza → Higgsfield) e 3 não são de imóveis (carro, teclado, energia solar), mas servem de referência de tipografia e animação.

## 1. Os 4 estilos que aparecem

| Estilo | Visual | Reels | Melhor para |
|---|---|---|---|
| **A. Noite cinematográfica** | Fundo escuro, hora azul, janelas acesas, texto branco fino, botões em pílula branca | avi_vashishta29 (torre azul), lumen_studio (Rivermere), karam.mahaan (prédio de tijolo e casa nas colinas), arch_ai_lab, wearebrand.w (Tower One) | Lançamento de prédio, alto padrão |
| **B. Pôr do sol de luxo** | Luz dourada, céu com nuvens, painel de vidro desfocado flutuando na lateral | omnyalab (torres na névoa, Burj Al Waha, vilas de Dubai), wearebrand.w (resort na mata) | Condomínio de casas, resort, cobertura |
| **C. Editorial claro** | Fundo creme ou branco, título com serifa, foto grande, muito espaço em branco | craftai247, builtby.santhosh (Saori Zen), sujeitoprogramador, _byomid | Construtora que quer passar sofisticação; sobrado; casas |
| **D. Plataforma de vendas (Brasil)** | Escuro com **amarelo** de destaque, foco em função: entorno real, estudo solar, unidades, proposta | studiovislum (Gramado, 2 reels) | Corretor e construtora brasileira; é o que mais vende função |

## 2. Elementos que se repetem (o "vocabulário")

1. **Abertura aérea:** a câmera desce do céu até o prédio (drone). Aparece em quase todos.
2. **Andar que acende ao passar o mouse:** mostra nome, metragem e preço. Ao clicar, o andar **sai da torre** ou o prédio **abre em corte** (casa de bonecas vista de cima).
3. **Cartão da unidade:** número grande (ex.: **404**), metragem, preço e botão em pílula. Fica no canto inferior esquerdo.
4. **Unidades coloridas por situação:** verde = disponível. Lista lateral com miniatura da planta (wearebrand.w). **É a tabela que justifica a mensalidade.**
5. **Passeio por dentro:** cômodo a cômodo, com etiquetas flutuantes ("Sky terrace", "Living").
6. **Dia/noite e estudo solar:** controle de horário e estação (studiovislum).
7. **Entorno real:** cidade, ruas e terreno de verdade em volta (studiovislum, karam.mahaan).
8. **Proposta → WhatsApp** do corretor ou da construtora.
9. **Obra que se monta:** do terreno vazio à casa pronta, rolando a página (lynamupmedia, avi_vashishta29).

## 3. Tipografia vista

- **Sans fina e grande** (estilo A): "Tower One". Elegante e discreta.
- **Serifa editorial** (estilo C): "Saori — Zen", "Welcome to...". Ar de luxo e revista.
- **Sans pesada, maiúscula e condensada** (carro e teclado): "DRIVE THE DUBAI NIGHT". Forte demais para imóvel; use só em números (ex.: "404", "001").

## 4. Cores vistas

- **A:** azul-marinho quase preto + branco + luz quente das janelas.
- **B:** dourado do pôr do sol + vidro branco translúcido + um botão laranja.
- **C:** creme, branco, verde-oliva ou terracota, texto quase preto.
- **D:** preto + amarelo vivo.

## 5. Recomendação para o primeiro site (sobrado)

Misturar **C ou A no visual** com **D na função**:
- Abertura aérea → casa com o telhado se abrindo (corte) → cartão de cada cômodo → passeio interno → botão de WhatsApp.
- Uma cor de destaque só, uma família de fonte para títulos e uma para o texto.
- Não copiar o layout de nenhum desses perfis: usar como referência e criar uma identidade própria.

## 6. Limites desta análise

- Vi 10 quadros por vídeo, em tamanho pequeno. Detalhes de fonte (nome exato) e animações entre os quadros não foram vistos.
- Os sites são mostrados filmando a tela; cores podem estar alteradas pela câmera e pela luz do ambiente.

---

# Rodada 2 (28/12/2026): 6 reels novos
Vídeos, legendas e folhas de quadros ficam em `referencias/reels2812/`.

## O que é cada um
| Reel | Perfil | O que ensina |
|---|---|---|
| DhObxR5x8Ul, DhRJ4aVAPUE, DhRKM4Co17F | Vexos (plataforma de pré-venda, demo numa tela touch em feira) | **O modelo a seguir.** Resort e torre: abertura aérea fotorrealista ao pôr do sol, transições de câmera com desfoque de movimento, casas coloridas por disponibilidade, popup de vidro com miniatura, "Loading…" e passeio interno em 360°. |
| DhYAcN0BPSK | three.js "só código" | As 10 técnicas que tiram o ar de plástico: displacement, texturas procedurais, folhagem com alpha, instancing, sombras suaves, SSS, reflexo planar, normais animadas na água, névoa volumétrica, emissivo + bloom. |
| DhYRcUPMYfr | 17 dicas de polimento | Checklist de acabamento, aplicada na T25. |
| DhZXD0vvDLz | Otimização de jogos | Frustum culling e LOD (árvore vira plano de longe): desempenho do 3D. |

## Como a Vexos consegue resolução alta e esse visual
1. **Não é 3D em tempo real.** As vistas aéreas e internas são renders offline (Unreal ou Cycles), mostrados como imagem ou vídeo em alta resolução. Por isso parecem foto. O borrão ao trocar de vista é um vídeo de transição pré-renderizado com motion blur.
2. **Interior = panorama 360°** (equirretangular) por cômodo, com pontos para pular para o próximo. Isso dá a sensação de "entrar" sem pagar o custo do 3D ao vivo.
3. **A interface é mínima e flutua:** pílula de vidro no topo, doca embaixo, nada de faixa branca. A imagem ocupa a tela inteira.

## Como aplicamos (Residência Aurora)
- T25: interface imersiva (vidro sobre imagem de borda a borda) + polimento.
- T26/T27: panoramas 360° do Cycles por cômodo + visualizador.
- Próximos: vídeos de transição entre vistas aéreas com motion blur (Cycles), névoa e bloom no 3D ao vivo.
