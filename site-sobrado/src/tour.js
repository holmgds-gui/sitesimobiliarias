// scroll tour: the whole guided tour as one fixed camera path, so the mouse wheel (or a finger) can scrub it back
// and forth like a drone. trilha(g, paradas) plans it once; pose(trilha, t) gives the camera at t seconds, always
// the same for the same t. Every stop sits on its photo's exact eye, view direction and fov.
import * as THREE from 'three'
import { rota, sacada, visivel } from './caminho'

const PARADA = 0.8 // seconds of path spent standing on each stop
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const cima = (p, h) => p.clone().add(new THREE.Vector3(0, h, 0))
const plano = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// blend two view directions by yaw and pitch: a straight vector lerp of near-opposite directions collapses and snaps
const angulos = (d) => [Math.atan2(d.x, d.z), Math.asin(Math.max(-1, Math.min(1, d.y / (d.length() || 1))))]
function mistura(a, b, w) {
  const [ya, pa] = angulos(a), [yb, pb] = angulos(b)
  let dy = yb - ya; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI
  const y = ya + dy * w, p = pa + (pb - pa) * w
  return new THREE.Vector3(Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p))
}

// photo cameras stand in corners: before turning, slide out along the view (up to 1.5 m, as far as the floor is
// clear), so the turn happens in the open instead of with the nose against the wall behind. The first 0.3 m is not
// checked: some photo eyes float over a bench or a vanity, and a failed slide left the walk ending against the wall
function frente(g, eye, dir, max = 1.5) {
  const h = new THREE.Vector3(dir.x, 0, dir.z).normalize(), p0 = eye.clone().addScaledVector(h, 0.3)
  let melhor = eye
  for (let m = 0.3; m <= max + 1e-6; m += 0.3) { const p = eye.clone().addScaledVector(h, m); if (!visivel(g, p0, p)) break; melhor = p }
  return melhor
}

const giraY = (h, a) => new THREE.Vector3(h.x * Math.cos(a) + h.z * Math.sin(a), 0, -h.x * Math.sin(a) + h.z * Math.cos(a))
// how far the floor stays clear (up to 6 m) over a 50° fan around h: a rough score of how open the view is
function aberto(g, p, h) {
  let s = 0
  for (let a = -25; a <= 25; a += 5) {
    const d = giraY(h, a * Math.PI / 180); let m = 0.2
    while (m < 6 && visivel(g, p, p.clone().addScaledVector(d, m))) m += 0.2
    s += m / 11
  }
  return s
}
// arriving: the walk ends near the photo eye and the camera backs into it holding the photo's view. It ends 0.6 m in
// front of the eye, unless the view from there is mostly wall (Sala de estar: the sofa wall); then it ends 0.6-1.2 m
// off to the side, up to 60°, where the same view looks into the room
function chegada(g, eye, dir) {
  const h = new THREE.Vector3(dir.x, 0, dir.z).normalize()
  let melhor = frente(g, eye, dir, 0.6), nota = aberto(g, melhor, h)
  if (nota >= 1.5) return melhor
  for (const t of [-30, 30, -60, 60]) for (const m of [0.6, 1.2]) {
    const d = giraY(h, t * Math.PI / 180), q = eye.clone().addScaledVector(d, m)
    if (!visivel(g, eye.clone().addScaledVector(d, 0.3), q)) continue
    const n = aberto(g, q, h)
    if (n > nota) { melhor = q; nota = n }
  }
  return melhor
}

function perna(pts, estilo, extra) {
  pts = pts.filter((p, i) => !i || p.distanceTo(pts[i - 1]) > 0.02)
  if (pts.length < 2) return null
  const curva = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), L = curva.getLength()
  const dur = estilo === 'reto' ? Math.max(0.5, L / 1.5) : Math.min(10, Math.max(1.6, L / (estilo === 'andar' ? 1.8 : 9)))
  return { curva, L, estilo, dur, ...extra }
}

// walking: look at the farthest point of the walk still in sight (1-5 m ahead), sampled every 5 cm and averaged
// over ±0.6 m so corners turn smoothly. Near the end the walk goes on, for the look, along the final view: aiming at
// the end point itself faced whatever stands past it (Sala de estar: entering from the garage faced the sofa wall)
function olhares(g, w) {
  const n = Math.max(2, Math.ceil(w.L / 0.05)), cru = [], fim = w.curva.getPointAt(1)
  const dB = new THREE.Vector3(w.dirB.x, 0, w.dirB.z).normalize()
  const ponto = (v) => v <= 1 ? w.curva.getPointAt(v) : fim.clone().addScaledVector(dB, (v - 1) * w.L)
  for (let i = 0; i <= n; i++) {
    const s = i / n, olho = w.curva.getPointAt(s)
    let alvo = ponto(s + 1 / w.L)
    for (let m = 1.5; m <= 5; m += 0.5) { const q = ponto(s + m / w.L); if (g && !visivel(g, olho, q)) break; alvo = q }
    const d = alvo.distanceTo(olho) > 1e-3 ? alvo.sub(olho) : w.dirB.clone()
    d.y *= 0.3
    cru.push(d.normalize())
  }
  const r = Math.round(0.6 / (w.L / n))
  return cru.map((_, i) => { const v = new THREE.Vector3(); for (let k = Math.max(0, i - r); k <= Math.min(n, i + r); k++) v.add(cru[k]); return v.normalize() })
}

// where a walk starts turning into its final view: as soon as its end is in sight and the final view is clear for
// 0.8 m, within the last 3 m (never later than the last 1.5 m). Turning only at the end left the eye facing the corner
// a stop stands in (Sala de estar); turning before a door would face the wall beside it
function giro(g, w) {
  const fim = w.curva.getPointAt(1), cedo = Math.max(0, 1 - 3 / w.L), tarde = Math.max(0, 1 - 1.5 / w.L)
  const vista = new THREE.Vector3(w.dirB.x, 0, w.dirB.z).normalize().multiplyScalar(0.8)
  for (let s = cedo; s < tarde; s += 0.05 / w.L) {
    const p = w.curva.getPointAt(s)
    if (!g || (visivel(g, p, fim) && visivel(g, p, p.clone().add(vista)))) return s
  }
  return tarde
}

// legs from stop a to stop b (each { eye, alvo, fov, dentro }), mirroring the old animated flights
function pernas(g, a, b, entradas) {
  const dA = a.alvo.clone().sub(a.eye).normalize(), dB = b.alvo.clone().sub(b.eye).normalize()
  const out = [], add = (w) => w && out.push(w)
  const anda = (de, ate, dirA, dirB, fovA, fovB) => {
    const r = g && rota(g, de, ate)
    if (!r) return add(perna([de, ate], 'voo', { tA: de.clone().add(dirA), tB: ate.clone().add(dirB), fovA, fovB }))
    add(perna(r, 'andar', { dirA, dirB, fovA, fovB }))
  }
  const porta = (perto) => entradas.slice().sort((x, y) => plano(x, perto) - plano(y, perto))[0]
  if (a.dentro && b.dentro) {
    const sA = g ? frente(g, a.eye, dA) : a.eye
    let sB = g ? chegada(g, b.eye, dB) : b.eye
    // a sharp last corner (a door) right beside the stop, opening onto a wall within 1.5 m: walk up to it still
    // looking ahead, then slide through it to the eye turning into the photo's view; turning while still walking faced the wall beside the door, and then the
    // blank wall opposite it (Banho master)
    const r = g && rota(g, sA, sB)
    let porta = null
    if (r && r.length > 2) {
      const [o, c, f] = r.slice(-3), plana = (u, v) => new THREE.Vector3(v.x - u.x, 0, v.z - u.z).normalize()
      if (plano(c, b.eye) <= 1 && plana(o, c).dot(plana(c, f)) < 0.5 && !visivel(g, c, c.clone().addScaledVector(plana(c, f), 1.5))) {
        for (let k = 1; k <= 10 && !porta; k++) { // the first spot past the corner from which the eye is in sight
          const q = c.clone().lerp(f, k / 10), d = plano(q, b.eye)
          if (d > 0.3 && visivel(g, q, b.eye.clone().lerp(q, 0.3 / d))) porta = { c, q, h: plana(o, c), ate: r.slice(0, -1) }
        }
      }
    }
    add(perna([a.eye, sA], 'reto', { dir: dA, fovA: a.fov, fovB: a.fov }))
    if (porta) {
      add(perna(porta.ate, 'andar', { dirA: dA, dirB: porta.h, fovA: a.fov, fovB: b.fov }))
      add(perna([porta.c, porta.q, b.eye], 'reto', { dir: porta.h, dirB: dB, fovA: b.fov, fovB: b.fov }))
    } else {
      anda(sA, sB, dA, dB, a.fov, b.fov)
      add(perna([sB, b.eye], 'reto', { dir: dB, fovA: b.fov, fovB: b.fov }))
    }
  } else if (!a.dentro && b.dentro) {
    const p = porta(a.eye), sB = g ? chegada(g, b.eye, dB) : b.eye
    const r = g && rota(g, p, sB), olhar = r ? r[Math.min(2, r.length - 1)] : sB
    add(perna([a.eye, cima(p, 6), cima(p, 1.5), p], 'voo', { tA: a.alvo, tB: olhar, fovA: a.fov, fovB: 35 }))
    anda(p, sB, olhar.clone().sub(p).normalize(), dB, 35, b.fov)
    add(perna([sB, b.eye], 'reto', { dir: dB, fovA: b.fov, fovB: b.fov }))
  } else if (a.dentro && !b.dentro) {
    // from an upper floor, step out through the glass onto a balcony and glide out level before rising: the enclosed
    // stair flight ends facing a blank wall, and the balcony has a roof
    const alto = g && a.eye.y - porta(b.eye).y > 2 && sacada(g, a.eye, b.eye)
    const p = alto ? alto.eye : porta(b.eye), sA = g ? frente(g, a.eye, dA) : a.eye
    const fora = alto ? alto.dir : new THREE.Vector3(b.eye.x - p.x, 0, b.eye.z - p.z).normalize()
    add(perna([a.eye, sA], 'reto', { dir: dA, fovA: a.fov, fovB: a.fov }))
    anda(sA, p, dA, fora, a.fov, 35)
    const sobe = alto ? p.clone().addScaledVector(fora, 4).add(new THREE.Vector3(0, 1, 0)) : cima(p, 3)
    add(perna([p, sobe, b.eye], 'voo', { tA: p.clone().addScaledVector(fora, 6), tB: b.alvo, fovA: 35, fovB: b.fov }))
  } else { // outside to outside: arc around the house above the roofs instead of a straight line through it
    const pol = (p) => [Math.hypot(p.x, p.z), Math.atan2(p.z, p.x), p.y]
    const [r0, a0, y0] = pol(a.eye), [r1, a1i, y1] = pol(b.eye)
    let a1 = a1i; while (a1 - a0 > Math.PI) a1 -= 2 * Math.PI; while (a0 - a1 > Math.PI) a1 += 2 * Math.PI
    const pts = [a.eye]
    for (const t of [0.33, 0.66]) {
      const r = r0 + (r1 - r0) * t, an = a0 + (a1 - a0) * t, y = Math.max(y0 + (y1 - y0) * t, Math.abs(a1 - a0) > 0.6 ? 10 : 0)
      pts.push(new THREE.Vector3(Math.cos(an) * r, y, Math.sin(an) * r))
    }
    pts.push(b.eye)
    add(perna(pts, 'voo', { tA: a.alvo, tB: b.alvo, fovA: a.fov, fovB: b.fov }))
  }
  for (const w of out) if (w.estilo === 'andar') { w.olhar = olhares(g, w); w.giro = giro(g, w) }
  // leaving a room's photo spot: start turning (at most 90°) during the slide out, so the eye is not left on the
  // stop's own framing, which on a phone held upright can be a plain wall
  if (a.dentro && out[0]?.estilo === 'reto' && out[1]?.estilo === 'andar') {
    const sai = out[0], w = out[1], d0 = w.olhar[0], h = (v) => new THREE.Vector2(v.x, v.z).normalize()
    const ang = Math.acos(Math.max(-1, Math.min(1, h(dA).dot(h(d0)))))
    const meio = mistura(dA, d0, ang > 1e-3 ? Math.min(1, Math.PI / 2 / ang) : 1)
    sai.dirB = meio; w.dirA = meio
  }
  return out
}

export function trilha(g, paradas, entradas) {
  const blocos = [], tempos = []
  let t = 0
  paradas.forEach((p, i) => {
    tempos.push(t + PARADA / 2)
    blocos.push({ t0: t, dur: PARADA, parada: p }); t += PARADA
    if (i < paradas.length - 1) for (const w of pernas(g, p, paradas[i + 1], entradas)) { blocos.push({ t0: t, ...w }); t += w.dur }
  })
  return { blocos, tempos, total: t }
}

// camera at t seconds: { eye, dir, fov }
export function pose(tr, t) {
  t = Math.min(tr.total, Math.max(0, t))
  let lo = 0, hi = tr.blocos.length - 1
  while (lo < hi) { const m = (lo + hi + 1) >> 1; if (tr.blocos[m].t0 <= t) lo = m; else hi = m - 1 }
  const b = tr.blocos[lo]
  if (b.parada) return { eye: b.parada.eye.clone(), dir: b.parada.alvo.clone().sub(b.parada.eye).normalize(), fov: b.parada.fov }
  const k = Math.min(1, (t - b.t0) / b.dur), s = sm(0, 1, k), eye = b.curva.getPointAt(s)
  const fov = b.fovA + (b.fovB - b.fovA) * s
  if (b.estilo === 'reto') return { eye, dir: b.dirB ? mistura(b.dir, b.dirB, sm(0.3, 1, s)) : b.dir.clone(), fov }
  if (b.estilo === 'voo') return { eye, dir: b.tA.clone().lerp(b.tB, sm(0, 0.85, s)).sub(eye).normalize(), fov }
  // walking: turn from the start view to the walk within the first 1.2 m, and into the final view from b.giro on
  const n = b.olhar.length - 1, f = s * n, i = Math.min(n - 1, Math.floor(f))
  let d = b.olhar[i].clone().lerp(b.olhar[i + 1], f - i).normalize()
  d = mistura(b.dirA, d, sm(0, Math.min(1, 1.2 / b.L), s))
  d = mistura(d, b.dirB, sm(b.giro, 1, s))
  return { eye, dir: d, fov }
}
