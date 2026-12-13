import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { CAMS, COMODOS, PLANTAS, idDe, m2 } from './dados'
import { Titulo } from './Secoes'

const Ambiente = lazy(() => import('./Ambiente')) // only downloaded when a room is opened

// where a point of the model (three.js coords) lands on a 16:9 render of camera `cam` (eye, alvo, vertical fov), in %
export function projetar({ eye, alvo, fov }, p, asp = 16 / 9) {
  const sub = (a, b) => a.map((v, i) => v - b[i])
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const unit = (a) => a.map((v) => v / Math.hypot(...a))
  const f = unit(sub(alvo, eye)), r = unit([-f[2], 0, f[0]]) // right = forward × up(0,1,0)
  const u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]
  const d = sub(p, eye), t = Math.tan((fov * Math.PI) / 360), z = dot(d, f)
  return [(dot(d, r) / (z * t * asp) + 1) * 50, (1 - dot(d, u) / (z * t)) * 50]
}
export const posNa = (planta, c) => {
  const [l, t] = planta.pos?.[c.nome] ?? projetar(CAMS[planta.cam], c.c)
  return { left: `${l}%`, top: `${t}%` }
}
// rooms of a floor, biggest first; only those with a photo open the viewer (the laundry has none)
export const comodosDe = (andar) => COMODOS.filter((c) => c.andar === andar)
const temFoto = (c) => !!CAMS[idDe(c.nome)]

// T21: the house "opens" over the ground-floor plan. A video rendered in Blender (roof and upper floor rise and fade, the camera
// lands on the planta-terreo camera) scrubs with the scroll while the card comes up; its last frame is the plan photo, so at the
// end it fades out over the identical image and the room points appear. Only downloaded near the section; skipped with reduced motion.
const CALMO = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches
const MOBILE = typeof matchMedia !== 'undefined' && matchMedia('(max-width: 760px)').matches
let corteBlob // fetched once, reused when the visitor switches floors and back
function Corte({ onFim }) {
  const v = useRef()
  useEffect(() => {
    const el = v.current, fig = el.parentElement
    let raf = 0, atual = -1, fim = null, url, vivo = true
    const quadro = () => {
      if (el.hidden) return // the video failed to load: the plain plan stays
      const r = fig.getBoundingClientRect(), h = innerHeight
      const alvo = Math.min(1, Math.max(0, (h - r.top) / (h * 0.75))) // 0 when the card enters, 1 when its top is at 25% of the screen
      if (Math.abs(alvo - atual) > 0.0005) {
        atual = atual < 0 ? alvo : atual + (alvo - atual) * 0.18
        if (el.duration && !el.seeking) el.currentTime = atual * (el.duration - 0.05)
      }
      const f = atual > 0.995
      if (f !== fim) { fim = f; el.classList.toggle('fim', f); onFim(f) }
      raf = requestAnimationFrame(quadro)
    }
    const io = new IntersectionObserver(([e]) => {
      cancelAnimationFrame(raf)
      if (!e.isIntersecting) return
      if (!el.poster) {
        el.poster = '/video/corte.jpg'
        corteBlob ??= fetch(MOBILE ? '/video/corte_celular.mp4' : '/video/corte.mp4').then((r) => (r.ok ? r.blob() : Promise.reject()))
        corteBlob.then((b) => {
          if (!vivo) return
          url = URL.createObjectURL(b); el.src = url
          el.onloadedmetadata = () => { atual = -1 }
          el.play().then(() => el.pause()).catch(() => {}) // iOS only seeks a video after it has played once
        }).catch(() => { if (vivo) { el.hidden = true; cancelAnimationFrame(raf); onFim(true) } }) // no video: the plain plan, as before
      }
      raf = requestAnimationFrame(quadro)
    }, { rootMargin: '600px 0px' })
    io.observe(fig)
    return () => { vivo = false; io.disconnect(); cancelAnimationFrame(raf); if (url) URL.revokeObjectURL(url) }
  }, [onFim])
  return <video ref={v} className="corte" muted playsInline preload="none" aria-hidden="true" />
}

export default function PlantaInterativa({ onGaleria, on3D }) {
  const [aba, setAba] = useState(0)
  const [aberto, setAberto] = useState(null) // index in `fotos`
  const [aberta, setAberta] = useState(CALMO) // the house has opened: the points show
  const planta = PLANTAS[aba], corte = aba === 0 && !CALMO
  const todos = comodosDe(planta.andar), fotos = todos.filter(temFoto)
  return (
    <section id="plantas" className="sec">
      <div className="wrap">
        <Titulo n="03" eyebrow="Planta interativa">Toque num cômodo e entre nele.</Titulo>
        <div className="planta-grid">
          <div>
            <div className="abas" role="tablist" aria-label="Pavimento">
              {PLANTAS.map((p, i) => (
                <button key={p.andar} role="tab" aria-selected={aba === i} className={aba === i ? 'on' : ''} onClick={() => setAba(i)}>{p.andar}</button>
              ))}
            </div>
            <div className="planta-cartao">
              <figure className={`planta${corte && !aberta ? ' fechada' : ''}`}>
                <img src={planta.src} alt={`Planta 3D do ${planta.andar.toLowerCase()}, mobiliada`} loading="lazy" width="1920" height="1080" />
                {corte && <Corte onFim={setAberta} />}
                {fotos.map((c, i) => (
                  <button key={c.nome} className="hot" style={posNa(planta, c)} onClick={() => setAberto(i)} aria-label={`Ver ${c.nome}`}>
                    <span>{c.nome}</span>
                  </button>
                ))}
              </figure>
            </div>
            <p className="planta-dica">Toque num ponto para ver o ambiente</p>
          </div>
          <ul className="areas">
            {todos.map((c) => (
              <li key={c.nome}>
                {temFoto(c)
                  ? <button onClick={() => setAberto(fotos.indexOf(c))}><span>{c.nome}</span><span>{m2(c.area)} m²</span></button>
                  : <div className="sem-foto"><span>{c.nome}</span><span>{m2(c.area)} m²</span></div>}
              </li>
            ))}
            <li className="nota">Áreas aproximadas, medidas na planta.</li>
          </ul>
        </div>
      </div>
      {aberto !== null && (
        <Suspense fallback={null}>
          <Ambiente planta={planta} lista={fotos} inicio={aberto} onClose={() => setAberto(null)} onGaleria={onGaleria} on3D={on3D} />
        </Suspense>
      )}
    </section>
  )
}
