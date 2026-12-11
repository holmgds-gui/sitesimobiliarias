# Prints of the live 3D (no photo, no UI) at tour stops, plus the FPS there. Used to compare the 3D with the Cycles photos.
#   D:\Claude\ComfyUI\venv\Scripts\python ferramentas\capturar_3d.py <url> <pasta> [prefixo]
#   -> <pasta>/<prefixo>_<parada>.png (1600x900) and the FPS per stop on stdout
#   ... <url> <pasta> <prefixo> vistas vista-aerea,vista-fachada,vista-rua  -> the "Explorar" views (photo poses), by day
import asyncio, base64, json, os, shutil, subprocess, sys, tempfile, time, urllib.request
import aiohttp

URL, PASTA = sys.argv[1], sys.argv[2]
PREFIXO = sys.argv[3] if len(sys.argv) > 3 else 'cap'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
W, H, PORTA = 1600, 900, 9334
VISTAS = sys.argv[5].split(',') if len(sys.argv) > 5 and sys.argv[4] == 'vistas' else None
PARADAS = {1: 'vista-fachada', 2: 'sala-de-estar', 4: 'cozinha', 7: 'suite-master', 10: 'noite'}  # TOUR index -> name

ROTEIRO = r'''(async (i) => {
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const palco = document.querySelector('.palco');
  if (!document.querySelector('.explorando')) {
    [...document.querySelectorAll('button')].find(b => b.textContent.includes('Fazer o tour 3D guiado')).click();
    for (let k = 0; k < 120 && document.querySelector('.exp-carregando'); k++) await esperar(250);
    await esperar(3000);
  }
  const antes = palco.dataset.chegada;
  document.querySelectorAll('.trilha-prog button')[i].click();
  for (let k = 0; k < 400 && palco.dataset.chegada === antes; k++) await esperar(100);
  await esperar(4000); // sun, sky and lights ease into the stop's time of day
  let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 4000) requestAnimationFrame(f) };
  await new Promise(r => { requestAnimationFrame(f); setTimeout(r, 4100) });
  return (n / ((performance.now() - t0) / 1000)).toFixed(1);
})'''
VISTA = r'''(async (rotulo, hora) => {  // the "Explorar" dock buttons fly to the photo pose of each view; hora: label of a time-of-day button
  const esperar = ms => new Promise(r => setTimeout(r, ms));
  const palco = document.querySelector('.palco');
  if (!document.querySelector('.explorando')) {
    [...document.querySelectorAll('button')].find(b => b.textContent.includes('Explorar livremente')).click();
    for (let i = 0; i < 120 && document.querySelector('.exp-carregando'); i++) await esperar(250);
    await esperar(3000);
  }
  const antes = palco.dataset.chegada;
  [...document.querySelectorAll('.dock button')].find(b => b.textContent.trim() === rotulo).click();
  for (let k = 0; k < 400 && palco.dataset.chegada === antes; k++) await esperar(100);
  await esperar(4000);
  if (hora) {  // the time of day sits in the tour menu
    const menu = document.querySelector('[aria-controls="menu-tour"]'); menu.click(); await esperar(600);
    [...document.querySelectorAll('.seg.tempo button')].find(b => b.textContent.trim() === hora).click();
    await esperar(300); menu.click(); await esperar(8000);
  }
  let n = 0; const t0 = performance.now(); const f = () => { n++; if (performance.now() - t0 < 3000) requestAnimationFrame(f) };
  await new Promise(r => { requestAnimationFrame(f); setTimeout(r, 3100) });
  return (n / ((performance.now() - t0) / 1000)).toFixed(1);
})'''
ROTULO = {'vista-aerea': 'Aérea', 'vista-fachada': 'Fachada', 'vista-rua': 'Rua', 'vista-piscina': 'Piscina'}
ESCONDER = "document.head.insertAdjacentHTML('beforeend', '<style>.exp,.foto-3d,.chip-foto,.zap-flutua{display:none!important}</style>')"
GPU = "(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : '?' })()"

async def main():
    os.makedirs(PASTA, exist_ok=True)
    perfil = tempfile.mkdtemp(prefix='edge-cap-')
    proc = subprocess.Popen([EDGE, f'--remote-debugging-port={PORTA}', f'--user-data-dir={perfil}', f'--window-size={W},{H}', '--headless=new',
                             '--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist', '--no-first-run', '--disable-renderer-backgrounding',
                             '--disable-background-timer-throttling', 'about:blank'])
    try:
        for _ in range(60):
            try: alvos = json.loads(urllib.request.urlopen(f'http://127.0.0.1:{PORTA}/json/list').read()); break
            except Exception: await asyncio.sleep(0.5)
        ws_url = next(t['webSocketDebuggerUrl'] for t in alvos if t['type'] == 'page')
        async with aiohttp.ClientSession() as s, s.ws_connect(ws_url, max_msg_size=0) as ws:
            n = [0]
            async def cdp(metodo, **params):
                n[0] += 1; i = n[0]
                await ws.send_json({'id': i, 'method': metodo, 'params': params})
                async for m in ws:
                    d = json.loads(m.data)
                    if d.get('id') == i:
                        if 'error' in d: raise RuntimeError(d['error'])
                        return d.get('result')
            async def js(expr):
                r = await cdp('Runtime.evaluate', expression=expr, awaitPromise=True, returnByValue=True)
                if 'exceptionDetails' in r: raise RuntimeError(r['exceptionDetails'])
                return r['result'].get('value')
            await cdp('Page.enable')
            await cdp('Emulation.setDeviceMetricsOverride', width=W, height=H, deviceScaleFactor=1, mobile=False)
            await cdp('Page.navigate', url=URL)
            for _ in range(3):  # Vite may reload the page once while it bundles dependencies
                try: await js("new Promise(async r => { for (let i = 0; i < 480 && !document.querySelector('.palco.pronto'); i++) await new Promise(q => setTimeout(q, 250)); setTimeout(r, 1500) })"); break
                except RuntimeError: await asyncio.sleep(3)
            print('GPU:', await js(GPU))
            for i, nome in (enumerate(VISTAS) if VISTAS else PARADAS.items()):
                fps = await js(f'{VISTA}({json.dumps(ROTULO[nome.split("@")[0]])}, {json.dumps(nome.split("@")[1] if "@" in nome else "")})' if VISTAS else f'{ROTEIRO}({i})')
                await js(ESCONDER); await asyncio.sleep(0.6)
                img = await cdp('Page.captureScreenshot', format='png')
                caminho = os.path.join(PASTA, f'{PREFIXO}_{nome}.png')
                open(caminho, 'wb').write(base64.b64decode(img['data']))
                await js("document.head.lastElementChild.remove()")
                print(f'{nome}: {fps} fps -> {caminho}', flush=True)
    finally:
        proc.terminate(); time.sleep(1); shutil.rmtree(perfil, ignore_errors=True)

asyncio.run(main())
