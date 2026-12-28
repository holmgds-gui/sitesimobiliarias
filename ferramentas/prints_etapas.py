# headless Edge via CDP: screenshot each stage as a real phone (cel 390x844, cel360 360x780, both @2x) and desktop (pc 1440x900)
#   python prints_etapas.py http://localhost:5173/ saida.jpg cel|cel360|pc
import asyncio, base64, json, subprocess, sys, tempfile, time, urllib.request, aiohttp, io
from PIL import Image
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
BASE, OUT, MODO = sys.argv[1], sys.argv[2], sys.argv[3]
ETAPAS = ['visao', 'plantas/terreo', 'ambiente/sala-de-estar', 'detalhes']
async def main():
    p = subprocess.Popen([EDGE, '--headless=new', '--remote-debugging-port=9342', f'--user-data-dir={tempfile.mkdtemp()}', '--hide-scrollbars', 'about:blank'])
    for _ in range(200):  # a cold Edge can take over 10 s
        try: tabs = json.load(urllib.request.urlopen('http://127.0.0.1:9342/json')); break
        except Exception: time.sleep(0.2)
    ws = next(t for t in tabs if t['type'] == 'page')['webSocketDebuggerUrl']
    ims = []
    async with aiohttp.ClientSession() as s, s.ws_connect(ws, max_msg_size=0) as w:
        n = [0]
        async def cmd(m, **pa):
            n[0] += 1; i = n[0]; await w.send_json({'id': i, 'method': m, 'params': pa})
            while True:
                r = json.loads((await w.receive()).data)
                if r.get('id') == i: return r.get('result')
        cel = MODO != 'pc'; W, H = {'cel': (390, 844), 'cel360': (360, 780), 'pc': (1440, 900)}[MODO]
        await cmd('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=2 if cel else 1, mobile=cel)
        if cel: await cmd('Emulation.setTouchEmulationEnabled', enabled=True)
        for e in ETAPAS:
            await cmd('Page.navigate', url='about:blank'); await asyncio.sleep(0.3)
            await cmd('Page.navigate', url=BASE + '#' + e); await asyncio.sleep(6)
            img = await cmd('Page.captureScreenshot', format='png')
            ims.append(Image.open(io.BytesIO(base64.b64decode(img['data']))).convert('RGB'))
    p.kill()
    w0, h0 = ims[0].size; k = 0.5
    ims = [i.resize((int(w0 * k), int(h0 * k))) for i in ims]
    if cel: sheet = Image.new('RGB', (ims[0].width * len(ims), ims[0].height)); [sheet.paste(i, (j * i.width, 0)) for j, i in enumerate(ims)]
    else: sheet = Image.new('RGB', (ims[0].width * 2, ims[0].height * 2)); [sheet.paste(i, ((j % 2) * i.width, (j // 2) * i.height)) for j, i in enumerate(ims)]
    sheet.save(OUT, quality=85)
asyncio.run(main())
