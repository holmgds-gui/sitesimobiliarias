import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CAMS, COMODOS, ETIQUETAS, IMOVEL, camDe, m2 } from './dados'
import { CALMO, FADE, MOBILE, RETRATO, carregarVideo, decodificada, pontas } from './midia'
import { Popup, areaInterna, centro, projetar } from './PlantaInterativa'
import { Icon } from './Secoes'

// 1. Opening: the aerial approach plays by itself (muted) and ends on the hero frame. Until T23 delivers aproximacao.mp4,
// the old drone video plays and crossfades into the hero. Starts after `load`, so the poster stays the first paint.
export function Abertura({ onFim }) {
  const v = useRef(), poster = useRef()
  const [some, setSome] = useState(0) // fade-out length in ms, 0 = still showing
  const [andou, setAndou] = useState(false) // the video is moving: the poster over it fades
  const fim = useRef(null)
  fim.current = (ms) => { if (!some) { setSome(ms); setTimeout(onFim, ms) } }
  useEffect(() => {
    let vivo = true, parar
    const heroi = () => decodificada(poster.current?.closest('.etapa').querySelector('.heroi-caixa img'))
    const tocar = ([url, exato]) => {
      const el = v.current
      if (!vivo || !el) return
      el.src = url
      const chegou = () => heroi().then(() => vivo && fim.current(exato ? FADE : 600))
      el.onended = chegou
      // the approach ends on the hero itself: the sharp photo comes in over the last frames
      parar = pontas(el, () => { setAndou(true); heroi() }, () => exato && chegou())
      el.play().catch(() => fim.current(600))
    }
    // the poster paints first: it is the LCP, and a video frame shown before it would take that place
    const comecar = () => poster.current.decode().catch(() => {})
      .then(() => carregarVideo('aproximacao').then((u) => [u, true], () => carregarVideo('drone').then((u) => [u, false])))
      .then(tocar, () => vivo && fim.current(600))
    if (document.readyState === 'complete') comecar()
    else addEventListener('load', comecar, { once: true })
    const limite = setTimeout(() => vivo && !v.current?.currentTime && fim.current(600), 9000) // slow network: don't hold the visitor
    return () => { vivo = false; parar?.(); clearTimeout(limite); removeEventListener('load', comecar) }
  }, [])
  return (
    <div className={'abertura' + (some ? ' some' : '')} style={{ '--dur': `${some}ms` }}>
      {/* the poster is its own image (the first paint and LCP); it stays over the video until that one moves */}
      <video ref={v} muted playsInline preload="none" aria-hidden="true" />
      <img ref={poster} className={andou ? 'some' : ''} src={MOBILE ? '/video/inicio_celular.jpg' : '/video/inicio.jpg'} alt="" fetchPriority="high" /> {/* = 1st frame of the video carregarVideo picks */}
      <button className="vidro pilula pular" onClick={() => fim.current(400)}>Pular</button>
    </div>
  )
}

// 2. Overview: the sunset hero photo full screen, points pinned to the house (each opens a popup) and the title at the bottom left.
// heroi.jpg / heroi_celular.jpg come from T23; until then the first frame of corte.mp4 (same camera) stands in.
const FOTOS = RETRATO ? ['/video/heroi_celular.jpg', '/video/heroi.jpg', '/video/corte.jpg'] : ['/video/heroi.jpg', '/video/corte.jpg']
export function Visao({ abertura }) {
  const [k, setK] = useState(0)
  const [asp, setAsp] = useState(16 / 9)
  const src = FOTOS[k]
  // the points follow the `heroi` camera (cameras.json, from T23) through projetar(); without it, fixed spots on the 16:9 photo
  const cam = CAMS.heroi && camDe('heroi', asp < 1)
  const ponto = (e) => (cam ? projetar(cam, e.p, asp) : e.pos)
  // the cover crop hides the sides of a wide photo on a phone: drop the points that are cut off
  const [tela, setTela] = useState([innerWidth, innerHeight])
  useEffect(() => { const f = () => setTela([innerWidth, innerHeight]); addEventListener('resize', f); return () => removeEventListener('resize', f) }, [])
  const W = Math.max(tela[0], tela[1] * asp), naTela = (l) => (l / 100) * W - (W - tela[0]) / 2
  // and never over the title: one that falls below the top of the text block is dropped (stage px)
  const caixa = useRef(), txt = useRef()
  const [geo, setGeo] = useState(null)
  useLayoutEffect(() => {
    const c = caixa.current
    if (txt.current) setGeo({ topo: (c.parentElement.clientHeight - c.offsetHeight) / 2, alto: c.offsetHeight, limite: txt.current.offsetTop - 16 })
  }, [tela, asp, abertura])

  useEffect(() => { // while the visitor looks at the hero, fetch the cut videos so "Plantas" starts at once
    if (abertura || CALMO) return
    const t = setTimeout(() => { carregarVideo('corte').catch(() => {}); carregarVideo('corte_superior').catch(() => {}); new Image().src = '/video/heroi.jpg' }, 1200) // the cut starts on this photo, on phones too
    return () => clearTimeout(t)
  }, [abertura])

  const [aberto, setAberto] = useState(null) // point whose popup is open: { e, em }
  const pontos = useRef({})
  const abrir = (e, el) => setAberto(aberto?.e === e ? null : { e, em: centro(pontos.current[e.nome] || el) })
  const info = (e) => (e.andar ? `${areaInterna(e.andar)} m² internos · ${e.texto}` : `${m2(COMODOS.find((c) => c.nome === e.comodo).area)} m² · ${e.texto}`)

  return (
    <>
      {/* photo and points share one box with the photo's own aspect, covering the stage: the points stay on the house */}
      <div ref={caixa} className="heroi-caixa" style={{ '--asp': asp }}>
        <img className="midia" src={src} alt={`${IMOVEL.nome} ao pôr do sol, vista do alto`} fetchPriority={abertura ? 'low' : 'high'}
          onLoad={(e) => setAsp(e.target.naturalWidth / e.target.naturalHeight)}
          onError={() => setK((i) => Math.min(i + 1, FOTOS.length - 1))} />
        {!abertura && ETIQUETAS.map((e) => {
          const [l, t] = ponto(e), x = naTela(l)
          if (x < 12 || x > tela[0] - 12 || !geo || geo.topo + (t / 100) * geo.alto > geo.limite) return null
          return (
            <button key={e.nome} data-ponto ref={(el) => { pontos.current[e.nome] = el }} className={'hot' + (aberto?.e === e ? ' on' : '')} style={{ left: `${l}%`, top: `${t}%` }}
              aria-label={e.nome} aria-expanded={aberto?.e === e} onClick={(ev) => abrir(e, ev.currentTarget)}><span>{e.nome}</span></button>
          )
        })}
      </div>
      <div className="veu-baixo heroi-veu" />
      {!abertura && <>
        <div ref={txt} className="heroi-txt">
          <p className="trilha"><b>{IMOVEL.status}</b> · {IMOVEL.tipo}<span className="so-pc"> · {IMOVEL.bairro}</span></p>
          <h1>{IMOVEL.nome}</h1>
          <p className="heroi-num">{IMOVEL.terreno} m² de terreno · {IMOVEL.suites} suítes · {IMOVEL.vagas} vagas</p>
          <a className="btn btn-claro" href="#plantas/terreo">Explorar plantas <Icon n="seta" size={18} /></a>
        </div>
        <div className="vidro abas doca heroi-doca" role="group" aria-label="Pontos da casa">
          {ETIQUETAS.map((e) => <button key={e.nome} data-ponto className={aberto?.e === e ? 'on' : ''} aria-expanded={aberto?.e === e} onClick={(ev) => abrir(e, ev.currentTarget)}>{e.curto}</button>)}
        </div>
      </>}
      {aberto && <Popup key={aberto.e.nome} em={aberto.em} foto={aberto.e.foto} nome={aberto.e.nome} info={info(aberto.e)} ir={aberto.e.ir} botao={aberto.e.botao} onFechar={() => setAberto(null)} />}
    </>
  )
}
