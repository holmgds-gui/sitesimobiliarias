import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { ChamadaTour, Contato, Ficha, Galeria, Icon, Lightbox, Localizacao, OImovel, Rodape, Simulador } from './Secoes'
import PlantaInterativa from './PlantaInterativa'
import { IMOVEL, brl, zap } from './dados'

// the 3D (three.js, R3F, drei, postprocessing, Cena, tour) is its own chunk: the landing shows without waiting for it
const Palco = lazy(() => import('./Palco').catch(() => ({ default: () => null }))) // a failed download must not blank the landing
const MOBILE = matchMedia('(max-width: 760px)').matches
const CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches
const LINKS = [['#imovel', 'O imóvel'], ['#plantas', 'Plantas'], ['#galeria', 'Galeria'], ['#ficha', 'Ficha técnica'], ['#financiamento', 'Financiamento'], ['#contato', 'Contato']]

function Carregando({ pronto, progress }) {
  return pronto ? null : (
    <div className="carregando" role="status"><i style={{ '--p': `${progress}%` }} />Carregando a casa em 3D · {Math.round(progress)}%</div>
  )
}

// cover: the drone video (rendered in Blender) moves forward as the visitor scrolls the first screen
function Filme() {
  const v = useRef()
  useEffect(() => {
    const el = v.current, pista = el.closest('.hero')
    let alvo = 0, atual = -1, raf
    const medir = () => { const r = pista.getBoundingClientRect(); alvo = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))) }
    const quadro = () => {
      medir() // every frame: scroll events arrive late with touch/momentum scrolling
      if (Math.abs(alvo - atual) > 0.0005) {
        atual = atual < 0 ? alvo : atual + (alvo - atual) * 0.14
        // a new seek before the last one finishes cancels it, and nothing paints until scrolling stops
        if (el.duration && !el.seeking) el.currentTime = atual * (el.duration - 0.05)
        pista.style.setProperty('--voo', atual.toFixed(3))
      }
      raf = requestAnimationFrame(quadro)
    }
    // the host ignores Range requests, so a streamed video can't seek: load it whole into a blob
    let url
    fetch(MOBILE ? '/video/drone_celular.mp4' : '/video/drone.mp4').then(r => r.blob()).then(b => {
      url = URL.createObjectURL(b); el.src = url
      el.onloadedmetadata = () => { atual = -1 } // re-sync with a scroll that happened while loading
      el.play().then(() => el.pause()).catch(() => {}) // iOS only seeks a video after it has played once
    }).catch(() => {})
    raf = requestAnimationFrame(quadro)
    return () => { if (url) URL.revokeObjectURL(url); cancelAnimationFrame(raf) }
  }, [])
  return <video ref={v} className="filme" poster="/video/inicio.jpg" muted playsInline preload="none" aria-hidden="true" />
}

export default function App() {
  const [explorar, setExplorar] = useState(false)
  const [time, setTime] = useState('dia') // the photos are daylight renders
  const [rooms, setRooms] = useState([])
  const [progresso, setProgresso] = useState(0)
  const [carregar, setCarregar] = useState(false) // mount the 3D chunk
  const [pedido, setPedido] = useState(null) // last "open the tour" click, carried out by Palco once its camera exists
  const [lightbox, setLightbox] = useState(null)
  const [menu, setMenu] = useState(false)
  const [rolou, setRolou] = useState(false)
  const [toast, setToast] = useState('')

  const abrir = (como = 'tour', r = null) => { setMenu(false); setLightbox(null); setExplorar(true); setCarregar(true); setPedido({ como, r }) }
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2500) }
  const compartilhar = async () => {
    const url = location.href.split('#')[0]
    try {
      if (navigator.share) await navigator.share({ title: IMOVEL.nome, text: IMOVEL.resumo, url })
      else { await navigator.clipboard.writeText(url); flash('Link copiado') }
    } catch { /* the visitor closed the share sheet */ }
  }

  useEffect(() => { document.documentElement.classList.toggle('travado', explorar) }, [explorar])
  useEffect(() => {
    const onScroll = () => setRolou(scrollY > 40)
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  // start loading the 3D after initial load settles (7s idle), when nearing #tour, or on click
  useEffect(() => {
    let idleId
    const ir = () => setCarregar(true)
    const id = setTimeout(() => { idleId = window.requestIdleCallback ? requestIdleCallback(ir) : ir() }, 7000)
    const io = new IntersectionObserver((es) => es.some((e) => e.isIntersecting) && ir(), { rootMargin: '100% 0px' })
    const sec = document.getElementById('tour')
    if (sec) io.observe(sec)
    return () => { clearTimeout(id); if (idleId && window.cancelIdleCallback) cancelIdleCallback(idleId); io.disconnect() }
  }, [])

  const pronto = rooms.length > 0

  return (
    <div className={'app t-' + time + (explorar ? ' explorando' : '')}>
      <header className={'nav' + (rolou ? ' solida' : '') + (menu ? ' aberta' : '')}>
        <a className="marca" href="#inicio" onClick={() => setMenu(false)}><b>{IMOVEL.marca[0]}</b><span>{IMOVEL.marca[1]}</span></a>
        <nav className="links" aria-label="Principal">
          <button onClick={() => abrir('tour')}>Tour 3D</button>
          {LINKS.map(([h, l]) => <a key={h} href={h} onClick={() => setMenu(false)}>{l}</a>)}
        </nav>
        <div className="nav-acoes">
          <button className="icone" onClick={compartilhar} aria-label="Compartilhar"><Icon n="share" size={18} /></button>
          <a className="cta pequeno" href={zap('uma visita')} target="_blank" rel="noreferrer">Agendar visita</a>
          <button className="burger" onClick={() => setMenu(!menu)} aria-label="Menu" aria-expanded={menu}><i /><i /></button>
        </div>
      </header>

      <section id="inicio" className={'hero' + (CALMO ? ' calmo' : '')}>
       <div className="hero-cena">
        <div className="poster" style={{ backgroundImage: 'url(/galeria/capa.jpg)' }} />
        {!CALMO && <Filme />}
        <div className="hero-veu" />
        <div className="hero-txt">
          <span className="eyebrow claro">{IMOVEL.status} · {IMOVEL.bairro}</span>
          <h1>{IMOVEL.nome}</h1>
          <p>{IMOVEL.resumo}</p>
          <ul className="fatos">
            <li><Icon n="cama" size={18} />{IMOVEL.suites} suítes</li>
            <li><Icon n="carro" size={18} />{IMOVEL.vagas} vagas</li>
            <li><Icon n="lote" size={18} />{IMOVEL.terreno} m² de terreno</li>
            <li><Icon n="piscina" size={18} />Piscina</li>
          </ul>
          <div className="preco"><span>Valor</span><b>{brl(IMOVEL.preco)}</b><small>exemplo</small></div>
          <div className="acoes">
            <button className="cta grande" onClick={() => abrir('tour')}><Icon n="cubo" size={20} /> Fazer o tour 3D guiado</button>
            <button className="ghost-claro" onClick={() => abrir('livre')}>Explorar livremente</button>
          </div>
          <Carregando pronto={pronto} progress={progresso} />
        </div>
        <a className="rolar" href="#imovel">Role para conhecer<i /></a>
       </div>
      </section>

      <main>
        <OImovel rooms={rooms} />
        <ChamadaTour onTour={() => abrir('tour')} onLivre={() => abrir('livre')} />
        <PlantaInterativa onGaleria={() => setLightbox(0)} on3D={(nome) => abrir('livre', rooms.find((r) => r.userData.nome === nome))} />
        <Galeria onOpen={setLightbox} />
        <Ficha />
        <Simulador />
        <Localizacao />
        <Contato />
      </main>
      <Rodape />

      <a className="zap-flutua" href={zap('o imóvel')} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp"><Icon n="zap" size={26} /></a>


      {/* outside the sticky hero: a sticky ancestor would trap it under later sections */}
      <Suspense fallback={<div className={'palco' + (explorar ? ' cheio' : '')} />}>
        {carregar && <Palco explorar={explorar} setExplorar={setExplorar} time={time} setTime={setTime} rooms={rooms} setRooms={setRooms} setProgresso={setProgresso} pedido={pedido} />}
      </Suspense>
      {explorar && !pronto && <div className="exp"><div className="painel exp-carregando"><Carregando pronto={pronto} progress={progresso} /></div></div>}

      {lightbox !== null && <Lightbox start={lightbox} onClose={() => setLightbox(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
