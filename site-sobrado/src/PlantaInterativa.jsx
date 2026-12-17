import { useEffect, useRef, useState } from 'react'
import { AREA_EXTERNA, CAMS, COMODOS, IMOVEL, PLANTAS, idDe, m2, zap } from './dados'
import { RETRATO, carregarVideo } from './midia'
import { Icon } from './Secoes'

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
// rooms of a floor, biggest first; only those with a photo open a room stage (the laundry has none)
export const comodosDe = (andar) => COMODOS.filter((c) => c.andar === andar)
export const temFoto = (c) => !!CAMS[idDe(c.nome)]
export const slugAndar = (andar) => (andar === 'Superior' ? 'superior' : 'terreo')

// T21/T22: coming from the hero, the house "opens" (corte.mp4: roof and upper floor rise and fade, the camera lands on the
// plan camera). It plays full screen from the hero's own frame; its last frame is the plan photo, which then shrinks into the
// navy card. Not downloaded in time, or missing (corte_superior.mp4 until T23): the stage just crossfades.
// `dentro` (phone in portrait): the stage crossfades in and the 16:9 video plays inside the plan card, then fades out;
// a portrait hero cut straight to a cropped 16:9 video would jump
function Corte({ nome, alvo, dentro, onEncaixe, onFim }) {
  const v = useRef()
  const [caixa, setCaixa] = useState(null)
  useEffect(() => {
    const el = v.current, palco = el.parentElement
    let vivo = true
    const fim = () => vivo && onFim()
    if (!dentro) {
      const w = palco.clientWidth, h = palco.clientHeight, W = Math.max(w, (h * 16) / 9), H = (W * 9) / 16
      setCaixa({ left: (w - W) / 2, top: (h - H) / 2, width: W, height: H, clipPath: 'inset(0px 0px 0px 0px round 0px)' }) // covers the stage like the hero photo
    }
    const desiste = setTimeout(fim, 1500)
    carregarVideo(nome).then((url) => {
      if (!vivo) return
      el.src = url
      el.onplaying = () => clearTimeout(desiste)
      el.onended = () => {
        onEncaixe()
        if (dentro) { setCaixa({ some: true }); setTimeout(fim, 450); return }
        // shrink onto the plan image; on a PC the card crops that image, so the video is clipped to the card as it lands
        const img = alvo.current, cartao = img.closest('.planta-cartao')
        const a = img.getBoundingClientRect(), p = palco.getBoundingClientRect(), c = cartao.getBoundingClientRect()
        const d = (x) => `${Math.max(0, x)}px`, raio = getComputedStyle(a.width > c.width ? cartao : img).borderTopLeftRadius
        setCaixa({ left: a.left - p.left, top: a.top - p.top, width: a.width, height: a.height, encaixe: true,
          clipPath: `inset(${d(c.top - a.top)} ${d(a.right - c.right)} ${d(a.bottom - c.bottom)} ${d(c.left - a.left)} round ${raio})` })
        setTimeout(fim, 650)
      }
      el.play().catch(fim)
    }, fim)
    return () => { vivo = false; clearTimeout(desiste) }
  }, [])
  const { encaixe, some, ...estilo } = caixa || {}
  return <video ref={v} className={'corte-tela' + (dentro ? ' dentro' : '') + (encaixe ? ' encaixe' : '') + (some ? ' some' : '')} style={estilo}
    poster="/video/corte.jpg" muted playsInline aria-hidden="true" />
}

// 3. Floor plans: glass card with the floor's data, the navy plan card with room points, and the rooms with m² bars
export default function Plantas({ andar, corte }) {
  const planta = PLANTAS.find((p) => slugAndar(p.andar) === andar) || PLANTAS[0]
  const todos = comodosDe(planta.andar)
  const [foco, setFoco] = useState(null) // room lit in both the list and the plan
  const [fase, setFase] = useState(corte ? 'video' : 'pronto') // video → encaixe (shrinking into the card) → pronto
  const [folha, setFolha] = useState(false) // phone: bottom sheet expanded
  const img = useRef()
  const corteEl = fase !== 'pronto' && <Corte nome={corte} alvo={img} dentro={RETRATO} onEncaixe={() => setFase('encaixe')} onFim={() => setFase('pronto')} />
  const internos = todos.filter((c) => !AREA_EXTERNA.includes(c.nome))
  const area = internos.reduce((s, c) => s + c.area, 0)
  const suites = todos.filter((c) => c.nome.startsWith('Suíte')).length
  const max = Math.max(...todos.map((c) => c.area))
  const luz = (c) => ({ onMouseEnter: () => setFoco(c.nome), onMouseLeave: () => setFoco(null), onFocus: () => setFoco(c.nome), onBlur: () => setFoco(null) })

  return (
    <div className={`plantas fase-${fase}` + (RETRATO ? ' corte-dentro' : '')}>
      <aside className={'vidro plantas-info folha' + (folha ? ' aberta' : '')}>
        <button className="puxador" onClick={() => setFolha(!folha)} aria-expanded={folha} aria-label={folha ? 'Recolher dados do andar' : 'Ver dados do andar'}><i /></button>
        <p className="trilha">{IMOVEL.nome} · <b>{IMOVEL.status}</b></p>
        <h2>{planta.andar}</h2>
        <p className="valor">Valor sob consulta</p>
        <div className="folha-mais">
          <dl className="dados">
            <div><dt>Área interna</dt><dd>{m2(Math.round(area))} m²</dd></div>
            <div><dt>Cômodos</dt><dd>{todos.length}</dd></div>
            <div><dt>Suítes</dt><dd>{suites}</dd></div>
            <div><dt>Terreno</dt><dd>{IMOVEL.terreno} m²</dd></div>
          </dl>
          <p className="nota">Áreas aproximadas, medidas na planta.</p>
        </div>
        <a className="btn btn-zap" href={zap(`o ${planta.andar.toLowerCase()}`)} target="_blank" rel="noreferrer"><Icon n="zap" size={18} /> Perguntar no WhatsApp</a>
      </aside>

      <div className="plantas-centro">
        <nav className="pilulas-andar" aria-label="Pavimento">
          {PLANTAS.map((p) => (
            <a key={p.andar} href={`#plantas/${slugAndar(p.andar)}`} className={p === planta ? 'on' : ''} aria-current={p === planta ? 'page' : undefined}>{p.andar}</a>
          ))}
        </nav>
        <div className="planta-cartao">
          <figure className="planta">
            <img key={planta.src} ref={img} src={planta.src} alt={`Planta 3D do ${planta.andar.toLowerCase()}, mobiliada`} width="1920" height="1080" />
            {todos.filter(temFoto).map((c) => (
              <a key={c.nome} href={`#ambiente/${idDe(c.nome)}`} className={'hot' + (foco === c.nome ? ' on' : '')} style={posNa(planta, c)} aria-label={`Ver ${c.nome}`} {...luz(c)}>
                <span>{c.nome}</span>
              </a>
            ))}
            {RETRATO && corteEl}
          </figure>
        </div>
        <p className="planta-dica">Toque num ponto para ver o ambiente</p>
      </div>

      <ul className="areas" aria-label={`Cômodos do ${planta.andar.toLowerCase()}`}>
        {todos.map((c) => {
          const dentro = <><span>{c.nome}</span><span>{m2(c.area)} m²</span><i style={{ '--w': c.area / max }} /></>
          return (
            <li key={c.nome} className={foco === c.nome ? 'on' : ''}>
              {temFoto(c) ? <a href={`#ambiente/${idDe(c.nome)}`} {...luz(c)}>{dentro}</a> : <div {...luz(c)}>{dentro}</div>}
            </li>
          )
        })}
      </ul>

      {!RETRATO && corteEl}
    </div>
  )
}
