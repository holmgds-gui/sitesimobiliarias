# Records a phone-sized demo of the site, as if someone were using it (scroll, gallery, 3D tour, simulator).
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
window.botao = txt => [...document.querySelectorAll('button')].find(b => b.offsetParent && b.textContent.includes(txt));
'''

ROTEIRO = r'''(async () => {
  for (let i = 0; i < 240 && !document.querySelector('.palco.pronto'); i++) await esperar(250); // 3D loaded, page idle
  await esperar(1500);
  const hero = document.querySelector('.hero'); const vv = document.querySelector('.filme'), amostras = []; const iv = setInterval(() => amostras.push(vv.currentTime.toFixed(2) + (vv.seeking ? 's' : '') + '@' + Math.round(scrollY) + ':' + hero.style.getPropertyValue('--voo') + ':' + vv.readyState), 700); await rolar(hero.offsetHeight - innerHeight, 7000); clearInterval(iv); await esperar(800);
  const vid = document.querySelector('.filme'), tv = amostras.join(' ') + (vid ? ` video ${vid.currentTime.toFixed(2)}/${vid.duration} src=${vid.src.slice(0, 5)}` : '');
  await ate('#imovel'); await esperar(2600);
  await ate('#tour'); await esperar(1800);
  await ate('#plantas'); await esperar(2600);
  await ate('#galeria'); await esperar(1200);
  await tocar('.foto.f0'); await esperar(2200);
  for (let i = 0; i < 4; i++) { await tocar('.lightbox .nav-r'); await esperar(2000) }
  await tocar('.lightbox .fechar'); await esperar(800);
  await ate('#tour'); await esperar(600);
  await tocar(botao('Começar tour guiado')); await esperar(1500);
  for (let i = 0; i < 80 && document.querySelector('.exp-carregando'); i++) await esperar(250);
  await esperar(2500);
  for (let i = 0; i < 12; i++) {
    const b = botao('Próximo'); if (!b) break
    const antes = document.querySelector('.palco').dataset.chegada
    await tocar(b)
    for (let t = 0; t < 200 && document.querySelector('.palco').dataset.chegada === antes; t++) await esperar(100) // the camera walks there
    await esperar(2800)
  }
  await tocar(botao('Voltar ao site')); await esperar(1000);
  await ate('#ficha'); await esperar(2200);
  await ate('#financiamento'); await esperar(3000);
  await ate('#localizacao'); await esperar(2200);
  await ate('#contato'); await esperar(3000);
  return 'fim · ' + tv;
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
            tarefa = asyncio.ensure_future(ouvir())
            await cdp('Page.enable'); await cdp('Runtime.enable')
            await cdp('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=ESCALA, mobile=True)
            await cdp('Emulation.setTouchEmulationEnabled', enabled=True, maxTouchPoints=5)
            await cdp('Page.addScriptToEvaluateOnNewDocument', source=AJUDA)
            await cdp('Page.navigate', url=URL)
            await cdp('Runtime.evaluate', expression="new Promise(async r => { for (let i = 0; i < 240 && !document.querySelector('.palco.pronto'); i++) await new Promise(q => setTimeout(q, 250)); setTimeout(r, 2000) })", awaitPromise=True)
            await cdp('Page.startScreencast', format='jpeg', quality=82, maxWidth=W * ESCALA, maxHeight=H * ESCALA, everyNthFrame=1)
            t0 = time.time()
            r = await cdp('Runtime.evaluate', expression=ROTEIRO, awaitPromise=True, returnByValue=True)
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
