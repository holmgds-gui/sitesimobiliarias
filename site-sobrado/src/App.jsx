import { Canvas } from '@react-three/fiber'
import { CameraControls, CameraControlsImpl, useEnvironment, useProgress } from '@react-three/drei'
import { Bloom, EffectComposer, N8AO, ToneMapping, Vignette } from '@react-three/postprocessing'
import { ToneMappingMode } from 'postprocessing'
import { Suspense, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { carregarMapa, rota, visivel } from './caminho'
import { pose, trilha } from './tour'
import { Ceu, House, Pins, Sun } from './Cena'
import { ChamadaTour, Contato, Ficha, Galeria, Icon, Lightbox, Localizacao, OImovel, Plantas, Rodape, Simulador } from './Secoes'
import { CAMS, DESC, ENTRADAS, FOTO_VISTA, checarRetratos, fotoUrl, fovRetrato, IMOVEL, MODES, SEM_INTERIOR, TIMES, TOUR, VIEWS, VIEW_LABELS, brl, idDe, m2, zap } from './dados'

const A = CameraControlsImpl.ACTION
// phones and weak machines: no ambient occlusion, smaller shadows
const LEVE = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4
const MOBILE = matchMedia('(max-width: 760px)').matches
const CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches

const camQuarto = (r) => { const c = r.userData.center; return [c.x + 12, c.y + 18, c.z + 14, c.x, c.y, c.z] }
// eye height inside the room, standing at one end and looking along its longest side
const camInterior = (r) => {
  const c = r.userData.center, s = r.userData.size, y = c.y + 1.55
  const lx = s.x >= s.z, off = (lx ? s.x : s.z) * 0.4
  const e = lx ? [c.x + off, y, c.z] : [c.x, y, c.z + off]
  return lx ? [...e, e[0] - 0.1, y - 0.01, e[2]] : [...e, e[0], y - 0.01, e[2] - 0.1]
}
// tour stops as cameras: a photo's exact eye, target and fov (inside rooms too), or a plain view
const PARADAS = TOUR.map((p) => {
  const k = CAMS[p.foto || (p.interior && idDe(p.interior))]
  const V = (a) => new THREE.Vector3(...a)
  return k ? { eye: V(k.eye), alvo: V(k.alvo), fov: k.fov, dentro: !p.foto, foto: k.id }
    : { eye: V(p.cam.slice(0, 3)), alvo: V(p.cam.slice(3)), fov: 35, dentro: false, foto: null }
})
// loads every time of day's sky (light + backdrop) into the loader cache, so switching to "Noite" does not suspend
// <Ceu> and blank the whole scene for a frame; in its own Suspense, so it never holds up the first view
function PreCeu() {
  for (const t of Object.values(TIMES)) { useEnvironment({ files: t.luz }); useEnvironment({ files: t.fundo }) }
  return null
}
const LINKS = [['#imovel', 'O imóvel'], ['#plantas', 'Plantas'], ['#galeria', 'Galeria'], ['#ficha', 'Ficha técnica'], ['#financiamento', 'Financiamento'], ['#contato', 'Contato']]

function Carregando({ pronto }) {
  const { progress } = useProgress()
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
  return <video ref={v} className="filme" poster="/video/inicio.jpg" muted playsInline preload="auto" aria-hidden="true" />
}

export default function App() {
  const cam = useRef()
  const voo = useRef(0)
  const aberto = useRef(false)
  const [explorar, setExplorar] = useState(false)
  const [nav, setNav] = useState('tour') // tour | livre
  const [passo, setPasso] = useState(0)
  const [auto, setAuto] = useState(false)
  const [mode, setMode] = useState('casa')
  const [time, setTime] = useState('dia') // the photos are daylight renders
  const [foto, setFoto] = useState(null) // id of the photo shown over the 3D, see voar()
  const [fotoSrc, setFotoSrc] = useState('')
  const [view, setView] = useState('aerea')
  const [rooms, setRooms] = useState([])
  const [selected, setSelected] = useState(null)
  const [hovered, setHovered] = useState(null)
  const [interior, setInterior] = useState(null)
  const [chegada, setChegada] = useState(0) // counts camera arrivals: autoplay waits for the walk to end
  const dentroRef = useRef(false), modoRef = useRef('casa'), passoRef = useRef(0)
  // scroll tour: trRef = the planned path, rolo = where the camera is (cur) and where scrolling wants it (alvo), in seconds
  // upright phone (decided when the tour opens): ids whose upright photo exists, used with its wider fov
  const ret = useRef(new Set()), retP = useRef(Promise.resolve(ret.current))
  const fovDe = (id, fov) => ret.current.has(id) ? fovRetrato(fov) : fov
  const trRef = useRef(null), rolo = useRef({ cur: 0, alvo: 0, vel: 0, max: 1, toque: 0, parado: -1 })
  const [lista, setLista] = useState(false)
  const [mais, setMais] = useState(false)
  const [cardAberto, setCardAberto] = useState(false)
  const [dicaTour, setDicaTour] = useState(false)
  const viuDicaTour = useRef(false)
  const [lightbox, setLightbox] = useState(null)
  const [menu, setMenu] = useState(false)
  const [rolou, setRolou] = useState(false)
  const [dica, setDica] = useState(false)
  const [toast, setToast] = useState('')

  // camera limits: outside = orbit only (no panning), inside a room = look around from where you stand
  const limites = (dentro) => {
    const c = cam.current
    if (!c) return
    c.mouseButtons.right = c.mouseButtons.middle = A.NONE
    c.touches.three = A.NONE
    if (dentro) {
      Object.assign(c, { minDistance: 0.05, maxDistance: 0.3, minPolarAngle: Math.PI * 0.28, maxPolarAngle: Math.PI * 0.72, azimuthRotateSpeed: -0.35, polarRotateSpeed: -0.35 })
      c.mouseButtons.wheel = A.NONE; c.touches.two = A.NONE
    } else {
      Object.assign(c, { minDistance: 9, maxDistance: 90, minPolarAngle: 0.12, maxPolarAngle: Math.PI / 2.05, azimuthRotateSpeed: 1, polarRotateSpeed: 1 })
      c.mouseButtons.wheel = A.DOLLY; c.touches.two = A.TOUCH_DOLLY
    }
  }
  // fly the camera; limits are relaxed during the flight so they can't cut it short
  // hybrid tour: the camera lands exactly on a Blender photo's viewpoint (same eye, target and fov), then the photo fades in
  const fovPara = (alvo) => {
    const c = cam.current?.camera
    if (!c || Math.abs(c.fov - alvo) < 0.01) return
    const f0 = c.fov, t0 = performance.now()
    const passo = (t) => { const k = Math.min(1, (t - t0) / 1400), e = 1 - (1 - k) ** 3; c.fov = f0 + (alvo - f0) * e; c.updateProjectionMatrix(); if (k < 1) requestAnimationFrame(passo) }
    requestAnimationFrame(passo)
  }
  // move the camera along points: 'andar' looks where it walks, 'voo' keeps turning towards the destination's target
  const percorrer = (pts, alvoF, fovF, estilo, id, g = null) => new Promise((fim) => {
    const c = cam.current, cc = c.camera
    pts = pts.filter((p, i) => !i || p.distanceTo(pts[i - 1]) > 0.02)
    if (pts.length < 2) { cc.fov = fovF; cc.updateProjectionMatrix(); return fim(true) }
    const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curva.getLength()
    const t0 = c.getTarget(new THREE.Vector3()), e0 = c.getPosition(new THREE.Vector3())
    const dir0 = t0.clone().sub(e0).normalize(), dirF = alvoF.clone().sub(pts[pts.length - 1]).normalize()
    const dir = dir0.clone(), fov0 = cc.fov
    const dur = Math.min(10, Math.max(1.6, L / (estilo === 'andar' ? 1.8 : 9))) * 1000
    const ini = performance.now(); let antes = ini
    const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
    const quadro = (agora) => {
      if (id !== voo.current) return fim(false)
      const k = Math.min(1, (agora - ini) / dur), s = sm(0, 1, k), dt = (agora - antes) / 1000; antes = agora
      const olho = curva.getPointAt(s)
      let quer
      if (estilo === 'andar') {
        // aim at the farthest point of the walk still in sight (1-5 m ahead): a fixed distance put the aim behind the
        // jamb right after a door or up a stairwell, so the eye stared at the wall. Past the end: along the final view
        let u = s + 3 / L
        if (g && u <= 1) {
          u = s + 1 / L
          for (let m = 1.5; m <= 5; m += 0.5) { const v = s + m / L; if (v > 1 || !visivel(g, olho, curva.getPointAt(v))) break; u = v }
        }
        quer = (u <= 1 ? curva.getPointAt(u) : pts[pts.length - 1].clone().addScaledVector(dirF, (u - 1) * L)).sub(olho); quer.y *= 0.3
        if (quer.lengthSq() < 1e-6) quer.copy(dirF)
        quer.normalize().lerp(dir0, 1 - sm(0, 0.18, s)).normalize().lerp(dirF, sm(0.6, 1, s)).normalize()
        dir.lerp(quer, k >= 1 ? 1 : 1 - Math.exp(-dt * 9)).normalize() // eased turns: no snapping at corners
        c.setLookAt(olho.x, olho.y, olho.z, olho.x + dir.x, olho.y + dir.y, olho.z + dir.z, false)
      } else if (estilo === 'descer') { // dropping in or rising out: turn the gaze, don't stare at the floor on the way
        const d = dir0.clone().lerp(dirF, sm(0.1, 0.6, s)).normalize()
        c.setLookAt(olho.x, olho.y, olho.z, olho.x + d.x, olho.y + d.y, olho.z + d.z, false)
      } else {
        const alvo = t0.clone().lerp(alvoF, sm(0, 0.85, s))
        c.setLookAt(olho.x, olho.y, olho.z, alvo.x, alvo.y, alvo.z, false)
      }
      cc.fov = fov0 + (fovF - fov0) * s; cc.updateProjectionMatrix()
      if (k < 1) requestAnimationFrame(quadro); else fim(true)
    }
    requestAnimationFrame(quadro)
  })
  // where the camera goes between two places: walk inside, drop in or rise out of a cut-away floor, arc around outside
  const trajeto = async (ate, alvo, dentro, fov, modo, id, aoEntrar) => {
    const c = cam.current, g = await carregarMapa()
    if (id !== voo.current) return false
    const de = c.getPosition(new THREE.Vector3()), V = (a) => new THREE.Vector3(...a)
    const cima = (p, h) => p.clone().add(new THREE.Vector3(0, h, 0))
    const estava = dentroRef.current
    const plano = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
    // the way in or out nearest to where the camera is coming from (going in) or going to (going out)
    const porta = ENTRADAS.map(V).sort((a, b) => plano(a, estava ? ate : de) - plano(b, estava ? ate : de))[0]
    if (estava && dentro) {
      const r = g && rota(g, de, ate)
      return r ? percorrer(r, alvo, fov, 'andar', id, g) : percorrer([de, ate], alvo, fov, 'voo', id)
    }
    if (!estava && dentro) {
      if (modoRef.current !== 'casa') { // cut-away plan: drop straight into the room, the roof comes back on landing
        const ok = await percorrer([de, cima(ate, 9), cima(ate, 2.5), ate], alvo, fov, 'descer', id)
        aoEntrar?.(); return ok
      }
      const r = g && rota(g, porta, ate)
      if (!r) return percorrer([de, ate], alvo, fov, 'voo', id)
      aoEntrar?.()
      if (!(await percorrer([de, cima(porta, 6), cima(porta, 1.5), porta], r[Math.min(2, r.length - 1)], 35, 'voo', id))) return false
      return percorrer(r, alvo, fov, 'andar', id, g)
    }
    if (estava && !dentro) {
      if (modo !== 'casa') return percorrer([de, cima(de, 2.5), cima(de, 9), ate], alvo, fov, 'voo', id) // rise out of the cut
      const r = g && rota(g, de, porta)
      if (r && !(await percorrer(r, cima(ate, -ate.y + 1.55), 35, 'andar', id, g))) return false
      return percorrer([c.getPosition(new THREE.Vector3()), cima(porta, 3), ate], alvo, fov, 'voo', id)
    }
    // outside to outside: arc around the house above the roofs instead of a straight line through it
    const pol = (p) => [Math.hypot(p.x, p.z), Math.atan2(p.z, p.x), p.y]
    const [r0, a0, y0] = pol(de), [r1, a1i, y1] = pol(ate)
    let a1 = a1i; while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a0 - a1 > Math.PI) a1 += 2 * Math.PI
    const pts = [de]
    for (const t of [0.33, 0.66]) {
      const r = r0 + (r1 - r0) * t, a = a0 + (a1 - a0) * t, y = Math.max(y0 + (y1 - y0) * t, Math.abs(a1 - a0) > 0.6 ? 10 : 0)
      pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r))
    }
    pts.push(ate)
    return percorrer(pts, alvo, fov, 'voo', id)
  }
  const voar = async (c6, dentro = false, fotoId = null, fov = 35, modo = 'casa', aoEntrar = null) => {
    const c = cam.current
    if (!c) return
    const id = ++voo.current
    setFoto(null)
    if (fotoId) new Image().src = fotoUrl(fotoId, ret.current.has(fotoId)) // preload during the flight
    Object.assign(c, { minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI })
    if (CALMO) { fovPara(fov); await c.setLookAt(...c6, true); aoEntrar?.() }
    else if (!(await trajeto(new THREE.Vector3(...c6.slice(0, 3)), new THREE.Vector3(...c6.slice(3)), dentro, fov, modo, id, aoEntrar))) return
    if (id !== voo.current) return
    c.setLookAt(...c6, false) // land exactly where we meant: the photo must line up
    dentroRef.current = dentro
    limites(dentro)
    setChegada((n) => n + 1)
    if (fotoId) { setFotoSrc(fotoUrl(fotoId, ret.current.has(fotoId))); setFoto(fotoId) }
  }
  // a stop given as a photo id flies to that photo's camera
  const voarFoto = (fotoId, dentro = false, aoEntrar = null) => {
    const k = CAMS[fotoId]
    if (!k) return false
    let alvo = k.alvo
    if (dentro) { // inside, the orbit target sits 10 cm ahead of the eye so the visitor turns in place
      const d = k.alvo.map((v, i) => v - k.eye[i]), n = Math.hypot(...d)
      alvo = k.eye.map((v, i) => v + (d[i] / n) * 0.1)
    }
    voar([...k.eye, ...alvo], dentro, fotoId, fovDe(fotoId, k.fov), k.modo, aoEntrar)
    return true
  }

  const ready = (rs) => {
    setRooms(rs)
    const c = cam.current
    if (import.meta.env.DEV) window.__cam = c
    // the first flight starts high above the neighbourhood (unless the visitor is already flying around)
    if (!aberto.current) c?.setLookAt(...VIEWS.intro, false)
  }

  const entrarInterior = (r) => {
    setInterior(r); setSelected(null)
    const casa = () => setMode('casa') // after dropping in through a cut-away floor, not before (it would fly through the roof)
    if (!voarFoto(idDe(r.userData.nome), true, casa)) voar(camInterior(r), true, null, 35, 'casa', casa)
  }
  const irPasso = (i) => {
    const p = TOUR[i]
    setPasso(i); setSelected(null); setHovered(null)
    if (p.time) setTime(p.time)
    else if (TOUR[passo]?.time) setTime('dia')
    if (p.interior) {
      const r = rooms.find((x) => x.userData.nome === p.interior)
      if (r) return entrarInterior(r)
    }
    setInterior(null); setMode(p.mode || 'casa')
    if (!(p.foto && voarFoto(p.foto))) voar(p.cam || VIEWS.aerea, false, null, 35, p.mode || 'casa') // interior stop before the model loads: stay outside
  }
  const go = (v, fotoId = FOTO_VISTA[v]) => { setView(v); if (!(fotoId && voarFoto(fotoId))) voar(VIEWS[v]) }
  const select = (r) => {
    setNav('livre'); setAuto(false); setInterior(null); setSelected(r)
    const m = r.userData.andar === 'Superior' ? 'superior' : 'terreo'
    setMode(m); voar(camQuarto(r), false, null, 35, m)
  }
  const livre = () => {
    setNav('livre'); setAuto(false); setInterior(null); setSelected(null); setMode('casa'); setMais(false); setDicaTour(false); go('aerea')
    setDica(true); setTimeout(() => setDica(false), 5000)
  }
  const tour = () => { setNav('tour'); setMais(false); irPasso(0); const tr = trRef.current; if (tr) Object.assign(rolo.current, { cur: tr.tempos[0], alvo: tr.tempos[0], vel: 0, parado: 0 }) }
  // scroll tour: glide to stop i (buttons, dots, keys, autoplay); before the path is planned, the old flight
  const ir = (i, max = 1.2) => {
    const tr = trRef.current
    if (!tr) return irPasso(i)
    Object.assign(rolo.current, { alvo: tr.tempos[i], max, toque: 0 })
    if (CALMO) rolo.current.cur = tr.tempos[i] - 1e-3 // reduced motion: jump
  }
  const abrir = (como = 'tour', r = null) => {
    setExplorar(true); setMenu(false); setMais(false); setCardAberto(false); setLightbox(null); aberto.current = true
    retP.current = innerHeight > innerWidth ? checarRetratos().then((s) => (ret.current = s)) : Promise.resolve(ret.current = new Set())
    if (r) select(r)
    else if (como === 'tour') {
      if (!viuDicaTour.current) { viuDicaTour.current = true; setDicaTour(true) }
      tour()
    } else livre()
  }
  const fechar = () => {
    setExplorar(false); setAuto(false); setSelected(null); setInterior(null); setMode('casa'); setLista(false); setMais(false); setCardAberto(false); setDicaTour(false)
    aberto.current = false
    cam.current?.setLookAt(...VIEWS.intro, false) // next visit starts with the same glide in
    setFoto(null); voo.current++; fovPara(35); dentroRef.current = false
  }
  const sairInterior = () => { const r = interior; setInterior(null); if (r) select(r) }
  const pickMode = (m) => { setInterior(null); setMode(m); setSelected(null); m === 'casa' ? go('aerea') : go('planta', 'planta-' + m) }
  const pickView = (v) => { setInterior(null); setMode('casa'); setSelected(null); go(v) }
  const flash = (t) => { setToast(t); setTimeout(() => setToast(''), 2500) }
  const compartilhar = async () => {
    const url = location.href.split('#')[0]
    try {
      if (navigator.share) await navigator.share({ title: IMOVEL.nome, text: IMOVEL.resumo, url })
      else { await navigator.clipboard.writeText(url); flash('Link copiado') }
    } catch { /* the visitor closed the share sheet */ }
  }

  // who may move the camera: nobody on the landing page, the visitor in free mode or inside a room
  useEffect(() => {
    const c = cam.current
    if (c) c.enabled = explorar && nav === 'livre' // the tour moves only by scrolling, never by dragging
  }, [explorar, nav, interior, rooms])
  useEffect(() => { document.documentElement.classList.toggle('travado', explorar) }, [explorar])
  useEffect(() => { // the visitor takes the camera: back to live 3D
    const c = cam.current
    if (!c) return
    const f = () => setFoto(null)
    c.addEventListener('controlstart', f)
    return () => c.removeEventListener('controlstart', f)
  }, [rooms])
  useEffect(() => {
    const onScroll = () => setRolou(scrollY > 40)
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  useEffect(() => {
    if (!dicaTour) return
    const sumir = () => setDicaTour(false)
    addEventListener('wheel', sumir, { passive: true, once: true })
    addEventListener('touchmove', sumir, { passive: true, once: true })
    return () => { removeEventListener('wheel', sumir); removeEventListener('touchmove', sumir) }
  }, [dicaTour])
  useEffect(() => {
    if (!explorar) return
    const k = (e) => {
      if (e.key === 'Escape') { if (mais) setMais(false); else if (interior && nav === 'livre') sairInterior(); else if (selected) setSelected(null); else fechar() }
      if (nav === 'tour' && e.key === 'ArrowRight' && passo < TOUR.length - 1) { setDicaTour(false); ir(passo + 1) }
      if (nav === 'tour' && e.key === 'ArrowLeft' && passo > 0) { setDicaTour(false); ir(passo - 1) }
    }
    addEventListener('keydown', k)
    return () => removeEventListener('keydown', k)
  })
  modoRef.current = mode; passoRef.current = passo
  // autoplay: next stop 5 s after the camera arrives, stops at the end
  useEffect(() => {
    if (!auto || !explorar || nav !== 'tour') return
    if (passoRef.current >= TOUR.length - 1) return setAuto(false)
    const t = setTimeout(() => ir(passoRef.current + 1), 5000)
    return () => clearTimeout(t)
  }, [auto, chegada, explorar, nav])

  // scroll tour: plan the path once, then the wheel (or a vertical finger drag) moves along it like a drone;
  // stopping near a stop glides onto it, where the photo fades in
  useEffect(() => {
    if (!explorar || nav !== 'tour') return
    let raf, vivo = true, antes = performance.now(), y0 = null
    Promise.all([carregarMapa(), retP.current]).then(([g, rs]) => {
      const chave = [...rs].sort().join()
      if (!vivo || trRef.current?.chave === chave) return // replanned only when the photo set (orientation) changed
      trRef.current = trilha(g, PARADAS.map((p) => ({ ...p, fov: fovDe(p.foto, p.fov) })), ENTRADAS.map((a) => new THREE.Vector3(...a)))
      trRef.current.chave = chave
      const t0 = trRef.current.tempos[passoRef.current]
      Object.assign(rolo.current, { cur: t0, alvo: t0, vel: 0, parado: passoRef.current })
      if (import.meta.env.DEV) window.__trilha = { tr: trRef.current, pose, rolo: rolo.current }
    })
    const perto = (tr, t) => tr.tempos.reduce((m, x, i) => Math.abs(x - t) < Math.abs(tr.tempos[m] - t) ? i : m, 0)
    const mover = (ds) => {
      const r = rolo.current, tr = trRef.current
      if (!tr) return
      r.alvo = Math.min(tr.total, Math.max(0, r.alvo + ds)); r.max = 3; r.toque = performance.now()
      if (CALMO) { const i = Math.min(tr.tempos.length - 1, Math.max(0, passoRef.current + Math.sign(ds))); r.alvo = tr.tempos[i]; r.cur = r.alvo - 1e-3 }
    }
    const roda = (e) => { e.preventDefault(); mover(e.deltaY * (e.deltaMode ? 33 : 1) * 0.012) } // a wheel notch = 1.2 s of path
    const fora = (e) => e.target.closest?.('.painel, .exp-topo, .dock, button, a')
    const tocaIni = (e) => { y0 = fora(e) ? null : e.touches[0].clientY }
    const tocaMove = (e) => { if (y0 === null) return; e.preventDefault(); const y = e.touches[0].clientY; mover((y0 - y) * 0.03); y0 = y }
    addEventListener('wheel', roda, { passive: false })
    addEventListener('touchstart', tocaIni, { passive: true })
    addEventListener('touchmove', tocaMove, { passive: false })
    const quadro = (agora) => {
      raf = requestAnimationFrame(quadro)
      const dt = Math.min(0.1, (agora - antes) / 1000), r = rolo.current, tr = trRef.current, c = cam.current; antes = agora
      if (!tr || !c) return
      if (r.toque && agora - r.toque > 700) { // stopped scrolling near a stop: settle on it (the photo shows); elsewhere stay put
        r.toque = 0; const k = perto(tr, r.alvo)
        if (Math.abs(tr.tempos[k] - r.alvo) < 1.5) { r.alvo = tr.tempos[k]; r.max = 1.6 }
      }
      const diff = r.alvo - r.cur
      if (Math.abs(diff) < 0.002) {
        r.vel = 0
        if (r.cur !== r.alvo) { r.cur = r.alvo; aplicar(tr, c) }
        const k = perto(tr, r.cur)
        if (r.parado !== k && Math.abs(tr.tempos[k] - r.cur) < 0.7) { // arrived: photo on, autoplay and the recorder may go on
          r.parado = k; dentroRef.current = PARADAS[k].dentro; limites(PARADAS[k].dentro); c.enabled = false
          if (PARADAS[k].foto) { setFotoSrc(fotoUrl(PARADAS[k].foto, ret.current.has(PARADAS[k].foto))); setFoto(PARADAS[k].foto) }
          setChegada((n) => n + 1)
        }
        return
      }
      const quer = Math.sign(diff) * Math.min(r.max, Math.abs(diff) * 3 + 0.05)
      r.vel += (quer - r.vel) * (1 - Math.exp(-dt * 5))
      let ds = r.vel * dt
      if (Math.sign(ds) !== Math.sign(diff)) ds = 0
      if (Math.abs(ds) > Math.abs(diff)) ds = diff
      r.cur += ds
      aplicar(tr, c)
    }
    const aplicar = (tr, c) => {
      const r = rolo.current
      voo.current++ // cancels a flight still running
      if (r.parado !== -1) { r.parado = -1; setFoto(null) }
      const q = pose(tr, r.cur), cc = c.camera
      Object.assign(c, { minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI })
      c.setLookAt(q.eye.x, q.eye.y, q.eye.z, q.eye.x + q.dir.x, q.eye.y + q.dir.y, q.eye.z + q.dir.z, false)
      cc.fov = q.fov; cc.updateProjectionMatrix()
      const k = perto(tr, r.cur)
      if (k !== passoRef.current) {
        passoRef.current = k; setPasso(k); setInterior(null); setSelected(null)
        setTime(TOUR[k].time || 'dia'); dentroRef.current = PARADAS[k].dentro
      }
    }
    raf = requestAnimationFrame(quadro)
    return () => { vivo = false; cancelAnimationFrame(raf); removeEventListener('wheel', roda); removeEventListener('touchstart', tocaIni); removeEventListener('touchmove', tocaMove) }
  }, [explorar, nav])

  const andares = ['Superior', 'Térreo'].map((a) => [a,
    rooms.filter((r) => r.userData.andar === a).sort((x, y) => x.userData.nome.localeCompare(y.userData.nome, 'pt-BR'))])
  const s = selected?.userData
  const t = TIMES[time]
  const p = TOUR[passo]
  const highlight = explorar && nav === 'tour' && !interior ? p.rooms || [] : []
  const pronto = rooms.length > 0

  return (
    <div className={'app t-' + time + (explorar ? ' explorando' : '')}>
      <header className={'nav' + (rolou ? ' solida' : '') + (menu ? ' aberta' : '')}>
        <a className="marca" href="#inicio" onClick={() => setMenu(false)}><b>{IMOVEL.marca[0]}</b><span>{IMOVEL.marca[1]}</span></a>
        <nav className="links">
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
          <Carregando pronto={pronto} />
        </div>
        <a className="rolar" href="#imovel">Role para conhecer<i /></a>
       </div>
      </section>

      <main>
        <OImovel rooms={rooms} />
        <ChamadaTour onTour={() => abrir('tour')} onLivre={() => abrir('livre')} />
        <Plantas rooms={rooms} onRoom={(r) => abrir('livre', r)} />
        <Galeria onOpen={setLightbox} />
        <Ficha />
        <Simulador />
        <Localizacao />
        <Contato />
      </main>
      <Rodape />

      <a className="zap-flutua" href={zap('o imóvel')} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp"><Icon n="zap" size={26} /></a>

      {/* outside the sticky hero: a sticky ancestor would trap it under later sections */}
      <div className={'palco' + (explorar ? ' cheio' : '') + (pronto ? ' pronto' : '')} data-chegada={chegada}>
        <Canvas
          shadows
          frameloop={explorar ? 'always' : 'never'}
          dpr={[1, LEVE ? 1.5 : 2]}
          camera={{ position: VIEWS.intro.slice(0, 3), fov: 35, near: 0.1, far: 1200 }}
          onPointerMissed={() => nav === 'livre' && setSelected(null)}
        >
          <fog attach="fog" args={[t.fog, 140, 420]} />
          <Suspense fallback={null}><PreCeu /></Suspense>
          <Suspense fallback={null}>
            <Ceu time={time} />
            <House mode={mode} time={time} selected={selected} hovered={hovered} highlight={highlight} interior={!!interior}
              interactive={explorar && nav === 'livre' && !interior}
              setHovered={setHovered} onSelect={select} onReady={ready} onOpen={() => pickMode('superior')} />
            {explorar && !interior && <Pins rooms={nav === 'tour' ? rooms.filter((r) => highlight.includes(r.userData.nome)) : rooms} mode={mode} selected={selected} onSelect={select} />}
          </Suspense>
          <hemisphereLight args={['#ffffff', '#cdbfa8']} intensity={t.hemi} />
          <Sun time={time} small={LEVE} />
          <CameraControls ref={cam} enabled={false} smoothTime={0.9} truckSpeed={0} draggingSmoothTime={0.15} />
          {LEVE ? (
            <EffectComposer multisampling={0}>
              <Bloom intensity={0.12 + t.glow * 0.8} luminanceThreshold={1} mipmapBlur />
              <ToneMapping mode={ToneMappingMode.AGX} />
              <Vignette offset={0.32} darkness={0.4} />
            </EffectComposer>
          ) : (
            <EffectComposer multisampling={4}>
              <N8AO aoRadius={1.4} intensity={2.4} distanceFalloff={0.7} halfRes />
              <Bloom intensity={0.12 + t.glow * 0.8} luminanceThreshold={1} mipmapBlur />
              <ToneMapping mode={ToneMappingMode.AGX} />
              <Vignette offset={0.32} darkness={0.4} />
            </EffectComposer>
          )}
        </Canvas>
        <img className={'foto-3d' + (foto && time === (CAMS[foto].hora || 'dia') ? ' on' : '')} src={fotoSrc || undefined} alt="" aria-hidden="true" />
      </div>

      {explorar && (
        <div className="exp">
          {nav === 'livre' && foto && time === (CAMS[foto].hora || 'dia') && <div className="chip-foto" role="status">Imagem realista · arraste para voltar ao 3D</div>}
          <header className="exp-topo">
            <button className="voltar" onClick={fechar}><span aria-hidden="true">←</span> Voltar ao site</button>
            <div className="exp-acoes">
              <a className="exp-zap" href={zap('uma visita')} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp">
                <Icon n="zap" size={18} /><span>WhatsApp</span>
              </a>
              <button className={'exp-mais' + (mais ? ' on' : '')} onClick={() => setMais(!mais)} aria-label="Mais opções do tour" aria-expanded={mais} aria-controls="menu-tour">
                <Icon n="mais" size={20} />
              </button>
            </div>
          </header>

          {mais && (
            <div id="menu-tour" className="painel exp-menu" role="dialog" aria-label="Opções do tour">
              <div className="menu-grupo">
                <span className="eyebrow">Modo</span>
                <div className="seg modo">
                  <button className={nav === 'tour' ? 'on' : ''} onClick={tour}>Tour guiado</button>
                  <button className={nav === 'livre' ? 'on' : ''} onClick={livre}>Explorar</button>
                </div>
              </div>
              <div className="menu-grupo">
                <span className="eyebrow">Horário</span>
                <div className="seg tempo" aria-label="Iluminação">
                  {Object.entries(TIMES).map(([k, v]) => (
                    <button key={k} className={time === k ? 'on' : ''} onClick={() => setTime(k)}>{v.label}</button>
                  ))}
                </div>
              </div>
              <button className={'menu-btn' + (lista ? ' on' : '')} onClick={() => { setLista(!lista); setMais(false) }}>
                <span>Ambientes da casa</span>
                <span>{rooms.length || ''}</span>
              </button>
            </div>
          )}

          {nav === 'livre' && (
            <div className="dock">
              <div className="seg">
                {VIEW_LABELS.map(([v, label]) => (
                  <button key={v} className={mode === 'casa' && !interior && view === v ? 'on' : ''} onClick={() => pickView(v)}>{label}</button>
                ))}
              </div>
              <div className="seg">
                {MODES.map(([m, label]) => (
                  <button key={m} className={!interior && mode === m ? 'on' : ''} onClick={() => pickMode(m)}>{label}</button>
                ))}
              </div>
            </div>
          )}

          {nav === 'tour' && dicaTour && (
            <div className="dica-tour" role="status" aria-live="polite">
              <span className={MOBILE ? 'gesto-toque' : 'gesto-mouse'} aria-hidden="true" />
              <span>{MOBILE ? 'Arraste para cima' : 'Role para caminhar pela casa'}</span>
            </div>
          )}

          {nav === 'tour' && (
            <aside className={'painel tour-card' + (cardAberto ? ' aberto' : '')} aria-live="polite">
              <div className="trilha-prog" role="navigation" aria-label="Etapas do tour">
                {TOUR.map((x, i) => (
                  <button
                    key={x.titulo}
                    type="button"
                    className={'trilha-item' + (i < passo ? ' feito' : '') + (i === passo ? ' on' : '')}
                    onClick={() => { setAuto(false); setDicaTour(false); ir(i, 2.5) }}
                    aria-label={`Parada ${i + 1}: ${x.titulo}`}
                    aria-current={i === passo ? 'step' : undefined}
                  >
                    <i />
                    <span className="trilha-tip">{i + 1}. {x.titulo}</span>
                  </button>
                ))}
              </div>
              <div className="tour-meta">
                <span className="eyebrow">Parada {passo + 1} de {TOUR.length}</span>
                <span className="tour-prox">{passo < TOUR.length - 1 ? `Próximo: ${TOUR[passo + 1].titulo}` : 'Fim do tour'}</span>
              </div>
              <button
                type="button"
                className="tour-resumo"
                onClick={() => setCardAberto(!cardAberto)}
                aria-expanded={cardAberto}
                aria-label={cardAberto ? 'Recolher descrição do ambiente' : 'Expandir descrição do ambiente'}
              >
                <span className="tour-titulo-linha">
                  <span className="tour-titulo" role="heading" aria-level="2">{p.titulo}</span>
                  <span className="tour-chev" aria-hidden="true"><Icon n="baixo" size={18} /></span>
                </span>
                <span className="tour-desc">{p.texto}</span>
              </button>
              {p.fim && <a className="cta" href={zap('uma visita')} target="_blank" rel="noreferrer">Agendar uma visita</a>}
              <div className="tour-nav">
                <button className="ghost" disabled={passo === 0} onClick={() => { setAuto(false); setDicaTour(false); ir(passo - 1) }}>Anterior</button>
                <button className="auto" onClick={() => { setDicaTour(false); setAuto(!auto) }} aria-label={auto ? 'Pausar reprodução automática' : 'Reproduzir automaticamente'}>{auto ? '❚❚' : '▶'}</button>
                {passo < TOUR.length - 1
                  ? <button className="cta" onClick={() => { setAuto(false); setDicaTour(false); ir(passo + 1) }}>Próximo</button>
                  : <button className="cta" onClick={livre}>Explorar livre</button>}
              </div>
            </aside>
          )}

          {nav === 'livre' && s && (
            <aside className="painel card">
              <span className="eyebrow">{s.andar === 'Térreo' ? 'Térreo' : 'Andar superior'}</span>
              <h2>{s.nome}</h2>
              <div className="area"><b>{m2(s.area)}</b> m² aproximados</div>
              {DESC[s.nome] && <p>{DESC[s.nome]}</p>}
              {!SEM_INTERIOR.includes(s.nome) && <button className="ghost-escuro" onClick={() => entrarInterior(selected)}>Ver por dentro</button>}
              <a className="cta" href={zap(s.nome)} target="_blank" rel="noreferrer">Perguntar no WhatsApp</a>
              <button className="ghost" onClick={() => setSelected(null)}>Fechar</button>
            </aside>
          )}

          {interior && nav === 'livre' && (
            <div className="painel interior-bar">
              <span><b>{interior.userData.nome}</b> · arraste para olhar em volta</span>
              <button className="cta pequeno" onClick={sairInterior}>Sair</button>
            </div>
          )}

          {lista && (
            <section className="painel lista">
              <header><h3>Ambientes</h3><button className="ghost" onClick={() => setLista(false)} aria-label="Fechar lista">✕</button></header>
              {andares.map(([andar, rs]) => (
                <div key={andar}>
                  <h4>{andar === 'Térreo' ? 'Térreo' : 'Andar superior'}</h4>
                  {rs.map((r) => (
                    <button key={r.name} className={'row' + (r === selected ? ' on' : '')} onClick={() => { select(r); if (MOBILE) setLista(false) }}>
                      <span>{r.userData.nome}</span><span>{m2(r.userData.area)} m²</span>
                    </button>
                  ))}
                </div>
              ))}
              <small>Áreas aproximadas, medidas da planta.</small>
            </section>
          )}

          {!pronto && <div className="painel exp-carregando"><Carregando pronto={pronto} /></div>}
          {dica && <div className="dica">{MOBILE ? 'Arraste para girar · Pinça para aproximar · Toque num cômodo' : 'Arraste para girar · Role para aproximar · Clique num cômodo'}</div>}
        </div>
      )}

      {lightbox !== null && <Lightbox start={lightbox} onClose={() => setLightbox(null)} />}
      {toast && <div className="toast" role="status">{toast}</div>}
    </div>
  )
}
