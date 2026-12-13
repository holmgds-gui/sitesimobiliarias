# before|after sheet of a T19 step: python montar.py <pasta_previas> <prefixo_antes> <prefixo_depois> <saida.png> "<titulo>"
import os, sys
from PIL import Image, ImageDraw, ImageFont

pasta, antes, depois, saida, titulo = sys.argv[1:6]
CAMS = ('vista-fachada', 'sala-de-estar', 'vista-aerea')
W, H, TOPO, ROT = 960, 540, 60, 40
folha = Image.new('RGB', (2 * W, TOPO + 3 * (H + ROT)), 'white')
d = ImageDraw.Draw(folha)
try: f = ImageFont.truetype('arial.ttf', 30); fp = ImageFont.truetype('arial.ttf', 22)
except OSError: f = fp = ImageFont.load_default()
d.text((20, 14), titulo, fill='black', font=f)
for i, cid in enumerate(CAMS):
    y = TOPO + i * (H + ROT)
    for j, (p, rot) in enumerate(((antes, 'antes'), (depois, 'depois'))):
        d.text((j * W + 10, y + 8), f'{cid} - {rot}', fill='black', font=fp)
        folha.paste(Image.open(os.path.join(pasta, f'{p}_{cid}.jpg')).convert('RGB').resize((W, H)), (j * W, y + ROT))
folha.save(saida, optimize=True)
print(saida)
