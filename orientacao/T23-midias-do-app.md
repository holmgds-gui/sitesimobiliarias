# T23 — Mídias para o site em etapas (dono: B, Blender)
Branch: `tarefa/T23-midias-app`, a partir do `main`. Tudo no visual da T19/T20 (pôr do sol). Só GPU, um job por vez, Blender destacado, RAM ≥ 4,5 GB, vigia de temperatura.

## Fazer, em ordem (prévia de 6 quadros a 64 amostras antes de cada render final; mande a prévia para A e espere OK)
1. **Herói:**
   - a câmera do 1º quadro do `corte.mp4`;
   - `public/video/heroi.jpg` (2560×1440, 256 amostras) e `public/video/heroi_celular.jpg` (1080×1920, mesma posição e alvo, fov maior para caber a casa);
   - grave essa câmera como `heroi` em `site-sobrado/src/cameras.json` (eye, alvo, fov; e `retrato` para a vertical), para as etiquetas usarem `projetar()`.
2. **Aproximação** (`aproximacao.mp4`): vista quase de satélite (~400 m de altura, olhando reto para baixo) que desce e inclina até a câmera `heroi`.
   - O último quadro tem que ser igual ao `heroi.jpg`.
   - ~5 s a 30 fps.
   - 1280×720 ≤ 3 MB e `aproximacao_celular.mp4` 720×1280 ≤ 2 MB (último quadro = `heroi_celular.jpg`).
   - A vizinhança tem que aguentar a vista de cima: se faltar chão nas bordas, aumente o terreno e a grama de longe só no render.
3. **Corte do andar de cima** (`corte_superior.mp4` e `corte_superior_celular.mp4`, 16:9 como o `corte.mp4`): da câmera `heroi`, só o telhado/laje sobe e some; a câmera termina na câmera `planta-superior`, e o último quadro bate com `ambientes/planta-superior.jpg`.

## Não mexer
`src/` (fora de `cameras.json`), GLB, luz assada e as outras fotos.

## Entrega
MP4 são ignorados pelo git: liste no handoff para A copiar. Folhas `gravacoes/T23_*.png`. Handoff em `orientacao/handoff/T23.md`. Sem merge nem deploy.
