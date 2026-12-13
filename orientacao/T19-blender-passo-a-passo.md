# T19 — Modelo do Blender, passo a passo (ordem do dono)

Ordem definida pelo dono, que não pode mudar: **Blockout → Model → Color → Texture → Materials → Objects → Sky → Sun → Air → Shadows → Details → Realism**.

Referências de nível:
- `referencias/quadros_wearebrand.jpg`: pôr do sol dramático, interiores com cara de foto, maquete com fundo desfocado;
- o `Guia de design - referencias dos reels.md`.

## Como trabalhar
- Arquivo: `blender/sobrado.blend`. Antes da etapa 1, copie-o para `blender/sobrado_antes_T19.blend`.
- Cada etapa ganha um script idempotente: `blender/t19/NN_nome.py`. Rodando os scripts em ordem sobre o backup, o resultado tem de ser o `.blend` final.
- Ao terminar cada etapa:
  1. Salve o `.blend` e faça commit e push na branch `tarefa/T19-blender`.
  2. Renderize uma prévia rápida: Cycles na GPU, 64 amostras, 960 px, 3 câmeras fixas (vista-fachada, sala-de-estar e vista-aerea), lado a lado: antes da etapa | depois. Salve em `gravacoes/T19_NN_nome.png`.
  3. Mande `orca orchestration send` de **status** ao A, com 2–3 linhas sobre o que mudou e o caminho da imagem. Não use worker_done. Siga para a próxima etapa sem esperar resposta, a não ser que o A peça ajuste.
- Ao final das 12 etapas:
  - re-renderize todas as fotos (`render_ambientes.py`, H e V);
  - re-asse a luz (`assar_luz.py`);
  - exporte o GLB;
  - rode `caminhos.py` se a geometria de paredes mudou;
  - valide: build, `gravar_apresentacao.py` + `gravar_roda.py` + `paredes.py` com 0 trechos, e GLB + mapas ≤ ~7 MB.
  - Depois: handoff `orientacao/handoff/T19.md` e worker_done.

## O que cada etapa significa aqui
1. **Blockout:** confira proporções e escala reais. Pé-direito ~2,8 m (sala com pé-direito duplo ~5,8 m); portas 0,8–0,9 × 2,1 m; guarda-corpo 1,1 m; degraus 17–18 cm por 28 cm; lajes de 15–20 cm; bancadas a 0,9 m; camas a ~0,45 m. Corrija massas erradas e o que flutua ou atravessa.
2. **Model:** chanfros (bevel 0,5–2 cm) em todas as arestas visíveis, para a luz pegar nas quinas; espessura real de esquadrias, peitoris, pingadeiras e rufos; vidro com espessura; platibandas com rufo.
3. **Color:** paleta coerente e albedos físicos. Nada de branco puro: reboco branco com albedo ~0,75–0,8 e tom quente. Madeiras em 2–3 tons consistentes, esquadrias grafite, piso de pedra quente.
4. **Texture:** texturas PBR CC0 do Poly Haven (madeira, reboco, pedra, concreto, grama, asfalto) em escala do mundo real (tábua de ~20 cm, por exemplo). Sem repetição visível: misture ruído e variação. Resolução ≤ 2K no Blender; no site, como hoje.
5. **Materials:** roughness e normal corretos. Vidro com IOR 1,5 e reflexo; metal das esquadrias; água da piscina com cáustica falsa ou absorção; tecidos com sheen. Corrija o displacement que causou o problema da T17.
6. **Objects:** CC0 do Poly Haven e Poly Pizza (só o que não exige chave). Itens a acrescentar:
   - cortinas, tapetes, almofadas, mantas, quadros, livros, vasos com plantas, objetos de cozinha, toalhas;
   - fora de casa: espreguiçadeiras, luminárias de jardim, vasos.
   - Sem exagero: o estilo é revista de arquitetura.
7. **Sky:** HDRI do Poly Haven de pôr do sol com nuvens, dramático como a referência (rosa e laranja). Deixe também uma variante de dia, porque o site tem Dia/Noite.
8. **Sun:** luz de sol alinhada com o sol do HDRI, na hora dourada, com ângulo de 0,5–1° para sombras levemente suaves.
9. **Air:** perspectiva aérea: névoa leve no volume do mundo ou névoa de profundidade no compositor, para os vizinhos distantes ficarem mais claros e azulados.
10. **Shadows:** portais de luz nas janelas; luzes internas quentes (2700 K) em pendentes, arandelas e sancas; sombras de contato coerentes.
11. **Details:** rodapés, tomadas e interruptores, maçanetas, trilhos de cortina, juntas de piso, ralos, variação na grama, pequenas imperfeições (sujeira sutil no pé das paredes externas, desgaste).
12. **Realism:** câmera fotográfica (lente de 24–35 mm no interior, f/5,6 e foco no assunto; no exterior, desfoque leve no fundo), AgX com contraste médio, exposição certa, vinheta e aberração muito sutis. Por fim, passe a IA (ComfyUI img2img com denoise baixo) só se a RAM permitir e se melhorar.

## Regras do PC (obrigatórias)
- Só GPU, nunca CPU.
- Blender desacoplado com `Start-Process`, um trabalho pesado por vez. O vigia de 86 °C pode pausar; se pausar, espere.
- Se faltar RAM (< 4,5 GB livres), espere 10 min e tente de novo.
