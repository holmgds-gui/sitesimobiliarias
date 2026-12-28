# T26 — Blender: panoramas 360° dos cômodos (modo `pano`) (dono: AG, Antigravity)

Repo: `F:\Projetos\Imobiliarias\Site para imobiliarias` (sua worktree, branch `tarefa/T26-pano` a partir da `main`). Leia `orientacao/TASKS.md` (regras) antes.

## Por quê
A referência do dono (plataforma Vexos) deixa o comprador "entrar" no imóvel e girar a vista 360° em cada cômodo. Hoje só temos fotos fixas. Esta tarefa gera as imagens; o visualizador é outra tarefa (T27).

## REGRA DE HARDWARE (obrigatória)
O PC já chegou a 95 °C. **Só GPU (HIP), nunca `--cpu`, um único Blender por vez, nada de ComfyUI junto.** Rode o Blender desacoplado (em segundo plano) e espere terminar. Se o vigia `F:\Projetos\Ferramentas\pc-temp\vigia.ps1` estiver rodando, respeite as pausas dele.

## O que fazer
Em `blender/render_ambientes.py`, novo modo:
```
F:\Blender\blender.exe -b blender\sobrado.blend -P blender\render_ambientes.py -- pano [ids] [--amostras 128]
```
- Para cada câmera de `site-sobrado/src/cameras.json` **exceto** ids `planta-*`, `vista-*`, `heroi`, `suite-master-andar` e `noite` (só cômodos internos e áreas externas de pé, como piscina/gourmet/jardim):
  - câmera panorâmica equirretangular: `cd.type = 'PANO'` e `cd.panorama_type = 'EQUIRECTANGULAR'` (Blender 5.3; se o nome do atributo for outro, descubra pela API `bpy.types.Camera.bl_rna.properties` e escreva no handoff);
  - **olho = `eye` da câmera**, mas o olhar **nivelado**: alvo = `(alvo.x, eye.y, alvo.z)` em coordenadas three (mesma altura do olho), para o horizonte ficar reto. Assim o centro da imagem (yaw 0) é a direção da foto;
  - sem profundidade de campo (`cd.dof.use_dof = False`);
  - mesmo `andares(...)`, `hora(...)` e `exposicao` do modo `fotos`;
  - resolução 4096×2048, amostras padrão 128, denoise como já está;
  - saída `site-sobrado/public/ambientes/pano/<id>.jpg` (JPEG qualidade 82) **e** uma cópia reduzida 2048×1024 em `site-sobrado/public/ambientes/pano/m/<id>.jpg` (qualidade 80; pode reduzir com PIL do venv `F:\Projetos\Ferramentas\ComfyUI\venv\Scripts\python.exe` depois do render, ou com o `scale` do próprio Blender num segundo passe, o que for mais simples);
  - imprimir `PANO <id>: <s>s` como o modo fotos.
- Atualizar o comentário de uso no topo do script.
- Não salvar o `.blend`.

## Pode alterar
`blender/render_ambientes.py`, `site-sobrado/public/ambientes/pano/**` (novos), `orientacao/handoff/T26.md`, status da T26 em `orientacao/TASKS.md`.

## NÃO tocar
`site-sobrado/src/**`, `cameras.json`, `sobrado.blend`, as outras fotos de `public/ambientes/`, qualquer outro arquivo. Não faça merge na `main`, não rode deploy.

## Validação (no handoff `orientacao/handoff/T26.md`)
1. Primeiro só `pano sala-de-estar --amostras 32` → confira que existe, tem 4096×2048, o horizonte está reto e o centro da imagem mostra o que a foto `public/ambientes/sala-de-estar.jpg` mostra. Olhe a imagem você mesmo.
2. Depois todos com `--amostras 128` (em segundo plano, um Blender só). Liste arquivo, tamanho em KB e tempo de cada um. Meta: versão 4096 ≤ ~1,8 MB, versão `m/` ≤ ~500 KB; se passar, baixe a qualidade JPEG.
3. Folha de contato com as miniaturas de todos em `gravacoes/T26_panos.jpg` (pasta fora do git). Aponte no handoff qualquer pano com defeito (parede atravessada, preto, olho dentro de móvel).
4. Commit (inclua os jpg de `public/ambientes/pano/`), `git push -u origin tarefa/T26-pano`, status `review`.
