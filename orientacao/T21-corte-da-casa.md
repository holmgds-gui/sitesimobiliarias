# T21 — Transição de corte da casa (como no reel da wearebrand) (dono: B)
Branch: `tarefa/T21-corte`, criada a partir do `main` atualizado.

## O que é
No reel, a casa é vista de fora e "abre": o telhado e o andar de cima sobem e somem, e aparece a planta mobiliada do térreo vista de cima. Aqui é a mesma coisa: um vídeo curto pré-renderizado que liga a casa inteira à planta interativa.

## Fazer
1. **Blender** (`blender/render_corte.py`, novo):
   - Começa numa vista aérea 3/4 da casa no pôr do sol da T19.
   - A câmera vai suavemente até a câmera `planta-terreo` (a mesma de `ambientes/planta-terreo.jpg`). O último quadro tem que bater com essa foto.
   - No caminho, a laje, o telhado e o andar superior sobem uns 4 m e somem (fade por alpha ou escala 0, sem "pop").
   - Duração ~4 s a 30 fps. Quadros extras não.
   - Prévia de 6 quadros (64 amostras) para A aprovar antes do render final.
   - Saídas:
     - `public/video/corte.mp4`: 1280×720, ≤ 2,5 MB;
     - `public/video/corte_celular.mp4`: 720×1280 ou 720×720, enquadramento vertical, ≤ 1,5 MB;
     - `public/video/corte.jpg`: 1º quadro, para poster.
   - Os MP4 são ignorados pelo git: avise A no handoff para copiá-los.
2. **Site:**
   - Em `PlantaInterativa.jsx`, antes do card da planta do térreo, entra um bloco com o vídeo que avança com a rolagem (scrub), igual ao vídeo da capa em `App.jsx` (blob, `currentTime` pelo scroll, poster `corte.jpg`, `preload="none"` e só baixa perto da seção).
   - No fim do vídeo, a imagem da planta assume sem salto.
   - Com `prefers-reduced-motion`, mostra só a imagem final.
   - Não pode deixar o site mais lento: Lighthouse mobile continua ≥ 95 em desempenho.

## Não mexer
`tour.js`, `caminhos.json`, GLB, luz assada, as fotos, `build.py` e `D:\bp3d-venv` (outro projeto).

## Regras do PC (obrigatórias)
Só GPU, um job pesado por vez, Blender iniciado destacado. RAM livre ≥ 4,5 GB. Respeite o vigia de temperatura.

## Validação
- `npm run build` ok.
- `gravar_apresentacao.py` com 0 trechos de parede.
- Lighthouse mobile ≥ 95 nos 4.
- Folha com 6 quadros do vídeo final e prints PC e celular do bloco em `gravacoes/T21_*.png`.
- Handoff em `orientacao/handoff/T21.md`. Sem merge nem deploy.
