# T20 — Mídias do site com o visual da T19 (dono: B)
Branch: `tarefa/T20-midias`, criada a partir do `main` (e5757f4 ou mais novo). Não reaproveite o branch da T19.

## Por quê
As fotos e o GLB já têm o visual da T19. Plantas (`public/plantas/*.jpg`) e vídeo da capa (`public/video/drone.mp4`, `drone_celular.mp4`, `inicio.jpg`) ainda são de 9/12, com o visual antigo. O site fica misturado.

## Fazer, em ordem (uma coisa por vez, prévia antes de render final)
1. **Piscina vista de cima** (vista-piscina, piscina-e-deck): a água deve ler turquesa clara, não verde-escura. Mexa só na água ou no casco (cor do casco mais clara/azulada, menos reflexo especular do céu ou IOR/roughness). Refaça só essas 2 fotos (H e V).
2. **Reflexo na sala de estar** (painel claro em trapézio no vidro do mezanino): ache o objeto emissivo/plano que causa. Se for só de render, esconda dos raios de reflexo (`visible_glossy=False`). Refaça só a sala-de-estar (H e V).
3. **Plantas** `terreo.jpg` e `superior.jpg`: re-render com as MESMAS câmeras (as posições dos pontos em `PlantaInterativa` dependem delas, `projetar()`/`planta.pos`), 1920×1080, visual da T19. Confira se os pontos continuam em cima dos cômodos certos (print do site).
4. **Vídeo da capa**: re-render de `drone.mp4`, `drone_celular.mp4` e `inicio.jpg` com o MESMO caminho de câmera (`blender/render_video.py`), mesma duração, fps e resolução, com o pôr do sol da T19. Tamanho: drone.mp4 ≤ 4,5 MB, drone_celular ≤ 2 MB. Use amostras baixas e denoise (OIDN na GPU, se der). Se o tempo estimado passar de 3 h, avise A antes de rodar.

## Não mexer
`src/` (a não ser que uma câmera precise de ajuste em `cameras.json`), `tour.js`, `caminhos.json`, GLB e luz assada, `build.py` e `D:\bp3d-venv` (outro projeto).

## Regras do PC (obrigatórias)
Só GPU, um job pesado por vez, Blender iniciado destacado (Start-Process). Se a RAM livre ficar abaixo de 4,5 GB, espere 10 min. Respeite o vigia de temperatura (86 °C: pausa).

## Validação
- `npm run build` ok.
- Folha antes|depois das plantas e de 4 quadros do vídeo: `gravacoes/T20_*.png`.
- `gravar_apresentacao.py` com 0 trechos de parede.
- Handoff em `orientacao/handoff/T20.md`. Sem merge nem deploy.
