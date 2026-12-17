import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CAMS, ETIQUETAS, IMOVEL, camDe } from './dados'
import { CALMO, RETRATO, carregarVideo } from './midia'
import { projetar } from './PlantaInterativa'
import { Icon } from './Secoes'

// 1. Opening: the aerial approach plays by itself (muted) and ends on the hero frame. Until T23 delivers aproximacao.mp4,
// the old drone video plays and crossfades into the hero. Starts after `load`, so the poster stays the first paint.
export function Abertura({ onFim }) {
  const v = useRef(), poster = useRef()
  const [some, setSome] = useState(0) // fade-out length in ms, 0 = still showing
  const fim = useRef(null)
  fim.current = (ms) => { if (!some) { setSome(ms); setTimeout(onFim, ms) } }
  useEffect(() => {
    let vivo = true
    const tocar = ([url, exato]) => {
      const el = v.current
      if (!vivo || !el) return
      el.src = url
      el.onended = () => fim.current(exato ? 300 : 600) // the approach ends on the hero itself: a short fade is enough
      el.play().catch(() => fim.current(600))
    }
    // the poster paints first: it is the LCP, and a video frame shown before it would take that place
    const comecar = () => poster.current.decode().catch(() => {})
      .then(() => carregarVideo('aproximacao').then((u) => [u, true], () => carregarVideo('drone').then((u) => [u, false])))
      .then(tocar, () => vivo && fim.current(600))
    if (document.readyState === 'complete') comecar()
    else addEventListener('load', comecar, { once: true })
    const limite = setTimeout(() => vivo && !v.current?.currentTime && fim.current(600), 9000) // slow network: don't hold the visitor
    return () => { vivo = false; clearTimeout(limite); removeEventListener('load', comecar) }
  }, [])
  return (
    <div className={'abertura' + (some ? ' some' : '')} style={{ '--dur': `${some}ms` }}>
      {/* the poster is its own image (the first paint and LCP); the video plays over it once downloaded */}
      <img ref={poster} src="/video/inicio.jpg" alt="" fetchPriority="high" />
      <video ref={v} muted playsInline preload="none" aria-hidden="true" />
      <button className="pular" onClick={() => fim.current(400)}>Pular</button>
    </div>
  )
}

// 2. Overview: the sunset hero photo full screen, glass labels pinned to the house and the title at the bottom left.
// heroi.jpg / heroi_celular.jpg come from T23; until then the first frame of corte.mp4 (same camera) stands in.
const FOTOS = RETRATO ? ['/video/heroi_celular.jpg', '/video/heroi.jpg', '/video/corte.jpg'] : ['/video/heroi.jpg', '/video/corte.jpg']
export function Visao({ abertura }) {
  const [k, setK] = useState(0)
  const [asp, setAsp] = useState(16 / 9)
  const src = FOTOS[k]
  // the labels follow the `heroi` camera (cameras.json, from T23) through projetar(); without it, fixed spots on the 16:9 photo
  const cam = CAMS.heroi && camDe('heroi', asp < 1)
  const ponto = (e) => (cam ? projetar(cam, e.p, asp) : e.pos)
  // the cover crop hides the sides of a wide photo on a phone: drop labels whose point is cut off, keep the pills on screen
  const [tela, setTela] = useState([innerWidth, innerHeight])
  useEffect(() => { const f = () => setTela([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const W = Math.max(tela[0], (tela[1] - 60) * asp), naTela = (l) => (l / 100) * W - (W - tela[0]) / 2
  // and never over the title: a label whose point falls below the top of the text block is dropped (stage px)
  const caixa = useRef(), txt = useRef()
  const [geo, setGeo] = useState(null)
  useLayoutEffect(() => {
    const c = caixa.current
    setGeo({ topo: (c.parentElement.clientHeight - c.offsetHeight) / 2, alto: c.offsetHeight, limite: txt.current.offsetTop - 16 })
  }, [tela, asp])

  useEffect(() => { // while the visitor looks at the hero, fetch the cut videos so "Plantas" starts at once
    if (abertura || CALMO) return
    const t = setTimeout(() => { carregarVideo('corte').catch(() => {}); carregarVideo('corte_superior').catch(() => {}) }, 1200)
    return () => clearTimeout(t)
  }, [abertura])

  return (
    <>
      {/* photo and labels share one box with the photo's own aspect, covering the stage: the labels stay on the house */}
      <div ref={caixa} className="heroi-caixa" style={{ '--asp': asp }}>
        <img src={src} alt={`${IMOVEL.nome} ao pôr do sol, vista do alto`} fetchPriority={abertura ? 'low' : 'high'}
          onLoad={(e) => setAsp(e.target.naturalWidth / e.target.naturalHeight)}
          onError={() => setK((i) => Math.min(i + 1, FOTOS.length - 1))} />
        {!abertura && ETIQUETAS.map((e, i) => {
          const [l, t] = ponto(e), x = naTela(l)
          if (x < 12 || x > tela[0] - 12 || !geo || geo.topo + (t / 100) * geo.alto > geo.limite) return null
          const dx = Math.min(Math.max(x, 100), tela[0] - 100) - x // half a pill from the edges
          return (
            <div key={e.texto} className="etq" style={{ left: `${l}%`, top: `${t}%`, '--i': i, '--dx': `${dx}px` }}>
              <i className="etq-linha" /><i className="etq-ponto" />
              <a className="etq-btn" href={`#${e.ir}`}>{e.texto}</a>
            </div>
          )
        })}
      </div>
      <div className="heroi-veu" />
      <div ref={txt} className="heroi-txt">
        <p className="trilha claro">{IMOVEL.tipo} · {IMOVEL.bairro}</p>
        <h1>{IMOVEL.nome}</h1>
        <p className="heroi-num">{IMOVEL.terreno} m² de terreno · {IMOVEL.suites} suítes · {IMOVEL.vagas} vagas</p>
        <a className="btn btn-claro" href="#plantas/terreo">Explorar plantas <Icon n="seta" size={18} /></a>
      </div>
    </>
  )
}
