import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { AREA_EXTERNA, CAMS, COMODOS, IMOVEL, PLANTAS, fotoUrl, idDe, m2, zap } from './dados'
import { CALMO, FADE, RETRATO, carregarVideo, decodificada, pontas } from './midia'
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
export const areaInterna = (andar) => m2(Math.round(comodosDe(andar).filter((c) => !AREA_EXTERNA.includes(c.nome)).reduce((s, c) => s + c.area, 0)))
export const temFoto = (c) => !!CAMS[idDe(c.nome)]
export const slugAndar = (andar) => (andar === 'Superior' ? 'superior' : 'terreo')

// a picture that never cuts: the previous one stays under the new one, which comes in with zoom + blur once it has loaded.
// foto(chave, props) draws the picture; `vazio` shows until the first one is there
export function Troca({ chave, foto, vazio }) {
  const [pilha, setPilha] = useState([{ k: chave, n: 0 }])
  const [ok, setOk] = useState(-1) // n of the newest picture already loaded
  const topo = pilha[pilha.length - 1]
  if (topo.k !== chave) setPilha([topo, { k: chave, n: topo.n + 1 }])
  return (
    <div className="troca midia">
      {ok < 0 && vazio}
      {pilha.map(({ k, n }) => (
        <div key={n} className={(n <= ok ? 'ok' : '') + (n ? ' nova' : '')}>{foto(k, { onLoad: () => setOk((v) => Math.max(v, n)) })}</div>
      ))}
    </div>
  )
}

// the glass card of a point: thumbnail, name, m² and one button, next to the point (`em` = its centre on screen, px)
const PW = 272
export const centro = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } }
export function Popup({ em, foto, nome, info, ir, botao, onFechar }) {
  const raiz = useRef()
  useEffect(() => {
    const antes = document.activeElement
    const fora = (e) => !raiz.current.contains(e.target) && !e.target.closest('[data-ponto]') && onFechar()
    const tecla = (e) => { if (e.key === 'Escape') { onFechar(); antes?.focus?.({ preventScroll: true }) } }
    addEventListener('pointerdown', fora); addEventListener('keydown', tecla); addEventListener('resize', onFechar)
    raiz.current.querySelector('a').focus({ preventScroll: true })
    return () => { removeEventListener('pointerdown', fora); removeEventListener('keydown', tecla); removeEventListener('resize', onFechar) }
  }, [])
  const PH = innerHeight > 640 || innerHeight > innerWidth ? 288 : 154 // short windows drop the thumbnail (styles.css)
  const acima = em.y - PH - 28 > 76 // above the point if it fits under the top bar, else below it
  const lista = document.querySelector('.areas')?.getBoundingClientRect().left // on a PC the room list is a column on the right: stay off it
  const x = Math.min(Math.max(em.x - PW / 2, 20), (lista > innerWidth / 2 ? lista + 8 : innerWidth) - PW - 20)
  const y = acima ? em.y - PH - 28 : Math.min(em.y + 28, innerHeight - PH - 100)
  return (
    <div ref={raiz} className="vidro popup" role="dialog" aria-label={nome} style={{ left: x, top: y, width: PW, height: PH, transformOrigin: `${em.x - x}px ${acima ? '100%' : '0'}` }}>
      <img src={fotoUrl(foto, RETRATO)} alt="" />
      <button className="redondo popup-x" onClick={onFechar} aria-label="Fechar"><Icon n="x" size={16} /></button>
      <h3>{nome}</h3>
      <p>{info}</p>
      <a className="btn btn-claro" href={`#${ir}`}>{botao} <Icon n="seta" size={16} /></a>
    </div>
  )
}

// phone drawer: the handle opens it by tap or drag, and the whole base slides (transform only) to its new height
export function Puxador({ aberta, setAberta, oque }) {
  const y = useRef(0)
  return (
    <button className="puxador" onClick={() => setAberta(!aberta)} aria-expanded={aberta} aria-label={`${aberta ? 'Recolher' : 'Ver'} ${oque}`}
      onTouchStart={(e) => { y.current = e.touches[0].clientY }}
      onTouchEnd={(e) => { const d = e.changedTouches[0].clientY - y.current; if (Math.abs(d) > 24) setAberta(d < 0) }}><i /></button>
  )
}
export function useDeslize(aberta) {
  const base = useRef(), alto = useRef(0)
  useLayoutEffect(() => {
    const h = base.current.offsetHeight, d = h - alto.current
    if (alto.current && d && !CALMO) base.current.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 450, easing: 'cubic-bezier(.22,.61,.36,1)' })
    alto.current = h
  }, [aberta])
  return base
}

// T21/T22: coming from the hero, the house "opens" (corte.mp4: roof and upper floor rise and fade, the camera lands on the
// plan camera). It plays exactly over the plan image, whose photo is its last frame, and fades out over it in the last
// 0.3 s; the hero photo (same camera as the first frame) covers it until it moves, so both ends are as sharp
// as the photos. Not downloaded in time, or missing: the stage just crossfades
function Corte({ nome, onSome, onFim }) {
  const v = useRef()
  const [some, setSome] = useState(false), [andou, setAndou] = useState(false)
  useEffect(() => {
    const el = v.current
    let vivo = true, parar
    const planta = () => decodificada(el.closest('.planta').querySelector('.troca img'))
    const fim = () => { if (vivo) { vivo = false; setSome(true); onSome(); setTimeout(onFim, FADE) } }
    const chegou = () => planta().then(fim)
    const desiste = setTimeout(fim, 1500)
    carregarVideo(nome).then((url) => {
      if (!vivo) return
      el.src = url
      el.onplaying = () => clearTimeout(desiste)
      el.onended = chegou
      parar = pontas(el, () => { setAndou(true); planta() }, chegou)
      el.play().catch(fim)
    }, fim)
    return () => { vivo = false; parar?.(); clearTimeout(desiste) }
  }, [])
  return (
    <>
      <video ref={v} className={'corte-tela' + (some ? ' some' : '')} muted playsInline aria-hidden="true" />
      <img className={'corte-tela' + (andou || some ? ' some' : '')} src="/video/heroi.jpg" alt="" />
    </>
  )
}

// 3. Floor plans: the plan fills the stage; the floor's data, the room list and the floor switch float over it in glass
export default function Plantas({ andar, corte }) {
  const planta = PLANTAS.find((p) => slugAndar(p.andar) === andar) || PLANTAS[0]
  const todos = comodosDe(planta.andar)
  const [foco, setFoco] = useState(null) // room lit in both the list and the plan
  const [aberto, setAberto] = useState(null) // room whose popup is open: { c, em }
  const [fase, setFase] = useState(corte ? 'video' : 'pronto') // video → encaixe (video fading, panels coming in) → pronto
  const [folha, setFolha] = useState(false) // phone: drawer open
  const base = useDeslize(folha)
  useEffect(() => { setAberto(null) }, [planta])
  const suites = todos.filter((c) => c.nome.startsWith('Suíte')).length
  const max = Math.max(...todos.map((c) => c.area))
  const luz = (c) => ({ onMouseEnter: () => setFoco(c.nome), onMouseLeave: () => setFoco(null), onFocus: () => setFoco(c.nome), onBlur: () => setFoco(null) })
  const aceso = (c) => foco === c.nome || aberto?.c === c

  return (
    <div className={`plantas fase-${fase}` + (folha ? ' folha-aberta' : '')}>
      <img className="planta-fundo" src={planta.src} alt="" aria-hidden="true" />
      <figure className="planta">
        <Troca chave={planta.src} foto={(src, p) => <img {...p} src={src} alt={`Planta 3D do ${planta.andar.toLowerCase()}, mobiliada`} width="1920" height="1080" />} />
        {fase !== 'pronto' && <Corte nome={corte} onSome={() => setFase('encaixe')} onFim={() => setFase('pronto')} />}
        <div className="planta-veu" />
        {todos.filter(temFoto).map((c) => (
          <button key={c.nome} data-ponto className={'hot' + (aceso(c) ? ' on' : '')} style={posNa(planta, c)} aria-label={`${c.nome}, ${m2(c.area)} m²`} aria-expanded={aberto?.c === c}
            onClick={(e) => setAberto(aberto?.c === c ? null : { c, em: centro(e.currentTarget) })} {...luz(c)}>
            <span>{c.nome}</span>
          </button>
        ))}
      </figure>

      <div className="base" ref={base}>
        <div className={'folha' + (folha ? ' aberta' : '')}>
          <Puxador aberta={folha} setAberta={setFolha} oque="dados e cômodos do andar" />
          <div className="linha-dock">
            <a className="vidro pilula" href="#visao"><Icon n="casa" size={18} />Vista aérea</a>
            <nav className="vidro abas doca pilulas-andar" aria-label="Pavimento" style={{ '--i': PLANTAS.indexOf(planta) }}>
              <i className="abas-ind" />
              {PLANTAS.map((p) => (
                <a key={p.andar} href={`#plantas/${slugAndar(p.andar)}`} className={p === planta ? 'on' : ''} aria-current={p === planta ? 'page' : undefined}>{p.andar}</a>
              ))}
            </nav>
          </div>
          <aside className="vidro cartao">
            <div className="cartao-topo"><h2>{planta.andar}</h2><p>Valor sob consulta</p></div>
            <dl className="dados folha-mais">
              <div><dt>Área interna</dt><dd>{areaInterna(planta.andar)} m²</dd></div>
              <div><dt>Cômodos</dt><dd>{todos.length}</dd></div>
              <div><dt>Suítes</dt><dd>{suites}</dd></div>
              <div><dt>Terreno</dt><dd>{IMOVEL.terreno} m²</dd></div>
            </dl>
            <a className="btn btn-linha" href={zap(`o ${planta.andar.toLowerCase()}`)} target="_blank" rel="noreferrer"><Icon n="zap" size={18} /> Perguntar no WhatsApp</a>
          </aside>
          <ul className="vidro areas folha-mais" aria-label={`Cômodos do ${planta.andar.toLowerCase()}, áreas aproximadas`}>
            {todos.map((c) => {
              const dentro = <><span>{c.nome}</span><span>{m2(c.area)} m²</span><i style={{ '--w': c.area / max }} /></>
              return (
                <li key={c.nome} className={aceso(c) ? 'on' : ''}>
                  {temFoto(c) ? <a href={`#ambiente/${idDe(c.nome)}`} {...luz(c)}>{dentro}</a> : <div {...luz(c)}>{dentro}</div>}
                </li>
              )
            })}
            <li className="nota">Áreas aproximadas, medidas na planta.</li>
          </ul>
        </div>
      </div>

      {aberto && <Popup key={aberto.c.nome} em={aberto.em} foto={idDe(aberto.c.nome)} nome={aberto.c.nome} info={`${m2(aberto.c.area)} m² · ${planta.andar}`}
        ir={`ambiente/${idDe(aberto.c.nome)}`} botao="Ver ambiente" onFechar={() => setAberto(null)} />}
    </div>
  )
}
