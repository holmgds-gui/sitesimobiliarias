# Records a phone-sized demo of the site, as if someone were using it: the stages of the app: overview, plans, rooms with the 360° view, details.
# Chrome (separate profile) via DevTools screencast; frames encoded with PyAV. Reusable for any property site.
#   D:\Claude\ComfyUI\venv\Scripts\python gravar_apresentacao.py [url] [saida.mp4]
import asyncio, base64, json, os, shutil, subprocess, sys, tempfile, time, urllib.request
import aiohttp, av
from PIL import Image
import io

URL = sys.argv[1] if len(sys.argv) > 1 else 'https://site-sobrado.site-sobrado.workers.dev/'
SAIDA = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), 'apresentacao.mp4')
CHROME = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'  # Chrome here asks for admin rights
W, H, ESCALA, FPS, PORTA = 390, 844, 2, 30, 9333

# page-side helpers: eased scroll, a "finger" dot that taps an element, waits
AJUDA = r'''
window.esperar = ms => new Promise(r => setTimeout(r, ms));
window.rolar = (y, ms) => new Promise(r => { const y0 = scrollY, t0 = performance.now();
  const f = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2*k*k : 1 - (-2*k + 2)**2 / 2;
    scrollTo(0, y0 + (y - y0) * e); k < 1 ? requestAnimationFrame(f) : r() }; requestAnimationFrame(f) });
window.ate = (sel, ms = 1600, folga = 70) => { const el = document.querySelector(sel); return rolar(el.getBoundingClientRect().top + scrollY - folga, ms) };
window.tocar = async el => { if (typeof el === 'string') el = document.querySelector(el);
  const r = el.getBoundingClientRect(), d = document.createElement('div');
  d.style.cssText = `position:fixed;z-index:99999;left:${r.left + r.width/2 - 22}px;top:${r.top + r.height/2 - 22}px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.25);pointer-events:none;transition:transform .35s,opacity .35s`;
  document.body.appendChild(d); await esperar(450); d.style.transform = 'scale(.7)'; el.click(); await esperar(250); d.style.opacity = 0; setTimeout(() => d.remove(), 400) };
// a dot under the real touches of the 360° drag (sent from Python: setPointerCapture refuses events made in the page)
let dedo;
addEventListener('pointerdown', e => { if (!e.isTrusted) return; dedo = document.createElement('div');
  dedo.style.cssText = 'position:fixed;z-index:99999;left:-22px;top:-22px;width:44px;height:44px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.25);pointer-events:none';
  dedo.style.transform = `translate(${e.clientX}px,${e.clientY}px)`; document.body.appendChild(dedo) }, true);
addEventListener('pointermove', e => { if (dedo) dedo.style.transform = `translate(${e.clientX}px,${e.clientY}px)` }, true);
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { dedo?.remove(); dedo = null }, true);
window.botao = txt => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.includes(txt));
'''

ROTEIRO = r'''(async () => {
  for (let i = 0; i < 240 && !document.querySelector('.abertura') && !document.querySelector('.heroi-txt'); i++) await esperar(250);
  for (let i = 0; i < 60 && document.querySelector('.abertura'); i++) await esperar(250); // the opening plays to the hero
  await esperar(3000);
  await tocar('.heroi-txt .btn'); await esperar(7000); // the house opens over the ground-floor plan
  await tocar(document.querySelectorAll('.pilulas-andar a')[1]); await esperar(2500);
  await tocar('.planta .hot'); await esperar(1500); // the point opens its popup
  await tocar('.popup .btn'); await esperar(2500);
  for (let i = 0; i < 3; i++) { await tocar('.amb-seta.r'); await esperar(1800) }
  await tocar('.amb-360');
  for (let i = 0; i < 80 && !document.querySelector('.amb-pano.on'); i++) await esperar(250);
  if (!document.querySelector('.amb-pano.on')) throw new Error('a vista 360° não abriu');
  await esperar(1500);
  return 'fim';
})()'''
# from here Python drags the 360° view (GIROS), then the script goes on
GIROS = [(300, 90, 330), (300, 110, 300), (100, 290, 340)]  # x from, x to, y
ROTEIRO_2 = r'''(async () => {
  await tocar('.amb-360'); await esperar(1500);
  await tocar(document.querySelector('.pilulas a[href="#detalhes"]')); await esperar(2500);
  for (const p of ['Simulador', 'Localização', 'Contato']) { await tocar(botao(p)); await esperar(2200) }
  return 'fim';
})()'''

async def main():
    perfil = tempfile.mkdtemp(prefix='chrome-rec-')
    proc = subprocess.Popen([CHROME, f'--remote-debugging-port={PORTA}', f'--user-data-dir={perfil}', f'--window-size={W + 40},{H + 160}',
                             '--headless=new', '--use-angle=d3d11', '--no-first-run', '--no-default-browser-check', '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding', '--disable-background-timer-throttling', '--disable-accelerated-video-decode', '--autoplay-policy=no-user-gesture-required', 'about:blank'])
    try:
        for _ in range(60):
            try:
                alvos = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{PORTA}/json/list').read()); break
            except Exception: await asyncio.sleep(0.5)
        ws_url = next(t['webSocketDebuggerUrl'] for t in alvos if t['type'] == 'page')
        async with aiohttp.ClientSession() as s, s.ws_connect(ws_url, max_msg_size=0) as ws:
            pend, quadros, n = {}, [], [0]
            async def cdp(metodo, **params):
                n[0] += 1; f = asyncio.get_event_loop().create_future(); pend[n[0]] = f
                await ws.send_json({'id': n[0], 'method': metodo, 'params': params}); return await f
            async def ouvir():
                async for m in ws:
                    d = json.loads(m.data)
                    if 'id' in d and d['id'] in pend:
                        f = pend.pop(d['id'])
                        if 'error' in d: f.set_exception(RuntimeError(d['error']))
                        else: f.set_result(d.get('result'))
                    elif d.get('method') == 'Page.screencastFrame':
                        p = d['params']; quadros.append((p['metadata']['timestamp'], p['data']))
                        asyncio.ensure_future(ws.send_json({'id': 0, 'method': 'Page.screencastFrameAck', 'params': {'sessionId': p['sessionId']}}))
                    elif d.get('method') == 'Runtime.consoleAPICalled' and d['params']['type'] in ('error', 'warning'):  # e.g. React's "Maximum update depth"
                        print('console.' + d['params']['type'], ' '.join(str(a.get('value', a.get('description', '')))[:200] for a in d['params']['args']))
            tarefa = asyncio.ensure_future(ouvir())
            await cdp('Page.enable'); await cdp('Runtime.enable')
            await cdp('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=ESCALA, mobile=True)
            await cdp('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
            await cdp('Page.addScriptToEvaluateOnNewDocument', source=AJUDA)
            await cdp('Page.navigate', url=URL)
            await asyncio.sleep(1)  # the new document must be attached before evaluating in it
            await cdp('Runtime.evaluate', expression="new Promise(async r => { for (let i = 0; i < 240 && !document.querySelector('.barra'); i++) await new Promise(q => setTimeout(q, 100)); r() })", awaitPromise=True)
            await cdp('Page.startScreencast', format='jpeg', quality=82, maxWidth=W * ESCALA, maxHeight=H * ESCALA, everyNthFrame=1)
            t0 = time.time()
            r = await cdp('Runtime.evaluate', expression=ROTEIRO, awaitPromise=True, returnByValue=True)
            if 'exceptionDetails' not in r:
                for x0, x1, y in GIROS:
                    await cdp('Input.dispatchTouchEvent', type='touchStart', touchPoints=[{'x': x0, 'y': y}])
                    for k in range(1, 61):  # 1 s, eased
                        x = x0 + (x1 - x0) * (k / 60) ** 2 * (3 - k / 30)
                        await cdp('Input.dispatchTouchEvent', type='touchMove', touchPoints=[{'x': x, 'y': y}]); await asyncio.sleep(1 / 60)
                    await cdp('Input.dispatchTouchEvent', type='touchEnd', touchPoints=[]); await asyncio.sleep(0.9)
                r = await cdp('Runtime.evaluate', expression=ROTEIRO_2, awaitPromise=True, returnByValue=True)
            await asyncio.sleep(0.5); await cdp('Page.stopScreencast')
            print('roteiro:', r.get('result', {}).get('value'), r.get('exceptionDetails', {}).get('exception', {}).get('description', ''), f'{time.time() - t0:.0f}s', len(quadros), 'quadros')
            tarefa.cancel()
    finally:
        proc.terminate(); time.sleep(1); shutil.rmtree(perfil, ignore_errors=True)

    # constant 30 fps: each output frame shows the latest captured frame
    quadros.sort(key=lambda q: q[0])
    ini, fim = quadros[0][0], quadros[-1][0]
    saida = av.open(SAIDA, 'w'); st = saida.add_stream('libx264', rate=FPS)
    st.width, st.height, st.pix_fmt = W * ESCALA, H * ESCALA, 'yuv420p'; st.options = {'crf': '24', 'preset': 'slow'}
    j, img = 0, None
    for k in range(int((fim - ini) * FPS) + 1):
        t = ini + k / FPS; mudou = img is None
        while j < len(quadros) and quadros[j][0] <= t: j += 1; mudou = True
        if mudou:
            img = Image.open(io.BytesIO(base64.b64decode(quadros[j - 1][1]))).convert('RGB')
            if img.size != (st.width, st.height): img = img.resize((st.width, st.height))
        for p in st.encode(av.VideoFrame.from_image(img)): saida.mux(p)
    for p in st.encode(): saida.mux(p)
    saida.close()
    print('VIDEO', SAIDA, os.path.getsize(SAIDA) // 1024, 'KB', f'{fim - ini:.0f}s')

asyncio.run(main())
