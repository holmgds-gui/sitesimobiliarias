// scroll tour: the whole guided tour as one fixed camera path, so the mouse wheel (or a finger) can scrub it back
// and forth like a drone. trilha(g, paradas) plans it once; pose(trilha, t) gives the camera at t seconds, always
// the same for the same t. Every stop sits on its photo's exact eye, view direction and fov.
import * as THREE from 'three'
import { rota, visivel } from './caminho'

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
// clear), so the turn happens in the open instead of with the nose against the wall behind
function frente(g, eye, dir) {
  const h = new THREE.Vector3(dir.x, 0, dir.z).normalize()
  let melhor = eye
  for (let m = 0.3; m <= 1.5; m += 0.3) { const p = eye.clone().addScaledVector(h, m); if (!visivel(g, eye, p)) break; melhor = p }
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
// over ±0.6 m so corners turn smoothly
function olhares(g, w) {
  const n = Math.max(2, Math.ceil(w.L / 0.05)), cru = []
  for (let i = 0; i <= n; i++) {
    const s = i / n, olho = w.curva.getPointAt(s)
    let u = Math.min(1, s + 1 / w.L)
    for (let m = 1.5; m <= 5; m += 0.5) { const v = s + m / w.L; if (v > 1 || (g && !visivel(g, olho, w.curva.getPointAt(v)))) break; u = v }
    const d = u > s + 1e-4 ? w.curva.getPointAt(u).sub(olho) : w.dirB.clone()
    d.y *= 0.3
    cru.push(d.normalize())
  }
  const r = Math.round(0.6 / (w.L / n))
  return cru.map((_, i) => { const v = new THREE.Vector3(); for (let k = Math.max(0, i - r); k <= Math.min(n, i + r); k++) v.add(cru[k]); return v.normalize() })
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
    const sA = g ? frente(g, a.eye, dA) : a.eye, sB = g ? frente(g, b.eye, dB) : b.eye
    add(perna([a.eye, sA], 'reto', { dir: dA, fovA: a.fov, fovB: a.fov }))
    anda(sA, sB, dA, dB, a.fov, b.fov)
    add(perna([sB, b.eye], 'reto', { dir: dB, fovA: b.fov, fovB: b.fov }))
  } else if (!a.dentro && b.dentro) {
    const p = porta(a.eye), sB = g ? frente(g, b.eye, dB) : b.eye
    const r = g && rota(g, p, sB), olhar = r ? r[Math.min(2, r.length - 1)] : sB
    add(perna([a.eye, cima(p, 6), cima(p, 1.5), p], 'voo', { tA: a.alvo, tB: olhar, fovA: a.fov, fovB: 35 }))
    anda(p, sB, olhar.clone().sub(p).normalize(), dB, 35, b.fov)
    add(perna([sB, b.eye], 'reto', { dir: dB, fovA: b.fov, fovB: b.fov }))
  } else if (a.dentro && !b.dentro) {
    const p = porta(b.eye), sA = g ? frente(g, a.eye, dA) : a.eye
    const fora = new THREE.Vector3(b.eye.x - p.x, 0, b.eye.z - p.z).normalize()
    add(perna([a.eye, sA], 'reto', { dir: dA, fovA: a.fov, fovB: a.fov }))
    anda(sA, p, dA, fora, a.fov, 35)
    add(perna([p, cima(p, 3), b.eye], 'voo', { tA: p.clone().addScaledVector(fora, 6), tB: b.alvo, fovA: 35, fovB: b.fov }))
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
  for (const w of out) if (w.estilo === 'andar') w.olhar = olhares(g, w)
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
  // walking: turn from the start view to the walk within the first 1.2 m, and into the final view over the last 1.5 m
  const n = b.olhar.length - 1, f = s * n, i = Math.min(n - 1, Math.floor(f))
  let d = b.olhar[i].clone().lerp(b.olhar[i + 1], f - i).normalize()
  d = mistura(b.dirA, d, sm(0, Math.min(1, 1.2 / b.L), s))
  d = mistura(d, b.dirB, sm(1 - Math.min(1, 1.5 / b.L), 1, s))
  return { eye, dir: d, fov }
}
