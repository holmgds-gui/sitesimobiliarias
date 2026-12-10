// Walking routes inside the house: A* over the walkable grid made by blender/caminhos.py (public/caminhos.json).
// The grid is in Blender coords; the site's three.js coords are x = bx - 15, y = bz, z = 7.5 - by.
import * as THREE from 'three'

const OLHO = 1.55 // eye height above the floor
let mapa = null
export const carregarMapa = () => (mapa ??= fetch('/caminhos.json').then((r) => r.json()).catch(() => null))

// node = cell index * 2 + layer (each cell holds up to two floor heights, cm, -1 = none)
const alt = (g, n) => g.alt[n]
const celula = (g, bx, by) => {
  const i = Math.floor((bx - g.x0) / g.c), j = Math.floor((by - g.y0) / g.c)
  return i >= 0 && j >= 0 && i < g.w && j < g.h ? j * g.w + i : -1
}
// nodes linked to each other (8 neighbours, steps up to 30 cm); only the biggest group counts, so a route never
// starts on top of a bed or a toilet lid that happens to be flat
function principal(g) {
  if (g.principal) return g.principal
  const grupo = new Int32Array(g.alt.length).fill(-1)
  let maior = -1, tam = 0
  for (let s = 0; s < g.alt.length; s++) {
    if (g.alt[s] < 0 || grupo[s] >= 0) continue
    const pilha = [s]; grupo[s] = s; let n = 0
    while (pilha.length) {
      const a = pilha.pop(); n++
      const c = a >> 1, i = c % g.w, j = (c / g.w) | 0, h = g.alt[a]
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj
        if ((!di && !dj) || ii < 0 || jj < 0 || ii >= g.w || jj >= g.h) continue
        for (let k = 0; k < 2; k++) {
          const m = (jj * g.w + ii) * 2 + k
          if (g.alt[m] >= 0 && grupo[m] < 0 && Math.abs(g.alt[m] - h) <= 30) { grupo[m] = s; pilha.push(m) }
        }
      }
    }
    if (n > tam) { tam = n; maior = s }
  }
  g.principal = (n) => grupo[n] === maior
  return g.principal
}
// the walkable node nearest to a three.js eye position, on the floor that eye stands on
function noPerto(g, p) {
  const ligado = principal(g)
  const bx = p.x + 15, by = 7.5 - p.z, chao = (p.y - OLHO) * 100
  let melhor = -1, dmin = Infinity
  for (let r = 0; r <= 15 && melhor < 0; r++) { // up to 3 m: a garden behind glass still gets a route to the glass
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const c = celula(g, bx + di * g.c, by + dj * g.c)
      if (c < 0) continue
      for (let k = 0; k < 2; k++) {
        const h = alt(g, c * 2 + k)
        if (h < 0 || Math.abs(h - chao) > 80 || !ligado(c * 2 + k)) continue
        const d = di * di + dj * dj + ((h - chao) / 100) ** 2
        if (d < dmin) { dmin = d; melhor = c * 2 + k }
      }
    }
  }
  return melhor
}
const posicao = (g, n) => {
  const c = n >> 1, i = c % g.w, j = (c / g.w) | 0
  return new THREE.Vector3(g.x0 + (i + 0.5) * g.c - 15, alt(g, n) / 100 + OLHO, 7.5 - (g.y0 + (j + 0.5) * g.c))
}

// distance in cells (1..4) to the nearest spot the walker can't stand at this height: keeps walks off walls and corners
function folga(g, n) {
  g.folga ??= new Map()
  if (g.folga.has(n)) return g.folga.get(n)
  const c = n >> 1, i = c % g.w, j = (c / g.w) | 0, h = alt(g, n)
  let f = 4
  for (let r = 1; r <= 3 && f === 4; r++) {
    for (let dj = -r; dj <= r && f === 4; dj++) for (let di = -r; di <= r; di++) {
      if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue
      const ii = i + di, jj = j + dj
      const ok = ii >= 0 && jj >= 0 && ii < g.w && jj < g.h && [0, 1].some((k) => { const hm = alt(g, (jj * g.w + ii) * 2 + k); return hm >= 0 && Math.abs(hm - h) <= 30 })
      if (!ok) { f = r; break }
    }
  }
  g.folga.set(n, f)
  return f
}

function aEstrela(g, a, b) {
  const pb = posicao(g, b), custo = new Map([[a, 0]]), veio = new Map()
  const aberta = [[posicao(g, a).distanceTo(pb), a]]
  while (aberta.length) {
    // shortcut: linear-scan open list, fine for a ~15k-node grid; swap for a heap if plots get much bigger
    let mi = 0
    for (let k = 1; k < aberta.length; k++) if (aberta[k][0] < aberta[mi][0]) mi = k
    const [, n] = aberta.splice(mi, 1)[0]
    if (n === b) {
      const r = [n]
      while (veio.has(r[0])) r.unshift(veio.get(r[0]))
      return r
    }
    const c = n >> 1, i = c % g.w, j = (c / g.w) | 0, h = alt(g, n)
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue
      const ii = i + di, jj = j + dj
      if (ii < 0 || jj < 0 || ii >= g.w || jj >= g.h) continue
      for (let k = 0; k < 2; k++) {
        const m = (jj * g.w + ii) * 2 + k, hm = alt(g, m)
        if (hm < 0 || Math.abs(hm - h) > 30) continue
        const perto = [0, 2.5, 1, 0.3, 0][folga(g, m)] // walk down the middle of doors and corridors
        const novo = custo.get(n) + (di && dj ? 1.414 : 1) * g.c * (1 + perto) + Math.abs(hm - h) / 100
        if (novo < (custo.get(m) ?? Infinity)) {
          custo.set(m, novo); veio.set(m, n)
          aberta.push([novo + posicao(g, m).distanceTo(pb), m])
        }
      }
    }
  }
  return null
}

// can the walker go straight from a to b? every 10 cm must be walkable at about the interpolated height
function reto(g, a, b) {
  const pa = posicao(g, a), pb = posicao(g, b), passos = Math.ceil(pa.distanceTo(pb) / 0.1)
  const minimo = Math.min(3, folga(g, a), folga(g, b)) // a straight cut may not hug walls more than its ends do
  for (let s = 1; s < passos; s++) {
    const p = pa.clone().lerp(pb, s / passos), c = celula(g, p.x + 15, 7.5 - p.z), chao = (p.y - OLHO) * 100
    if (c < 0) return false
    if (![0, 1].some((k) => { const h = alt(g, c * 2 + k); return h >= 0 && Math.abs(h - chao) < 25 && folga(g, c * 2 + k) >= minimo })) return false
  }
  return true
}

// can an eye at a see an eye at b? the floor between them must be walkable at about the interpolated height
// (walls, furniture and the stairwell's sides break the line); sampled every 10 cm
export function visivel(g, a, b) {
  const passos = Math.ceil(a.distanceTo(b) / 0.1)
  for (let s = 1; s < passos; s++) {
    const p = a.clone().lerp(b, s / passos), c = celula(g, p.x + 15, 7.5 - p.z), chao = (p.y - OLHO) * 100
    if (c < 0 || ![0, 1].some((k) => { const h = alt(g, c * 2 + k); return h >= 0 && Math.abs(h - chao) < 25 })) return false
  }
  return true
}

// eye positions (three.js) from one eye to another along the floor, or null when there is no route
export function rota(g, de, ate) {
  const a = noPerto(g, de), b = noPerto(g, ate)
  if (a < 0 || b < 0) return null
  const nos = aEstrela(g, a, b)
  if (!nos) return null
  const fio = [nos[0]] // string pulling: keep only the corners
  for (let k = 1; k < nos.length; k++) {
    if (!reto(g, fio[fio.length - 1], nos[k])) fio.push(nos[k - 1])
  }
  fio.push(nos[nos.length - 1])
  const pts = fio.map((n) => posicao(g, n))
  // the photo cameras stand in corners: the nearest grid node can lie behind them, so a first or last step under
  // 0.6 m would turn the walker to face the wall; start and end at the real eye instead
  if (pts.length > 1 && pts[0].distanceTo(de) < 0.6) pts.shift()
  if (pts.length > 1 && pts[pts.length - 1].distanceTo(ate) < 0.6) pts.pop()
  // stairs: string pulling cuts the flight into one ramp, keep a point every metre so the eye follows the treads
  const out = [de.clone()]
  for (const p of pts) {
    const q = out[out.length - 1], d = q.distanceTo(p), n = Math.floor(d / 1.0)
    for (let s = 1; s < n; s++) out.push(q.clone().lerp(p, s / n))
    if (d > 0.3) out.push(p)
  }
  if (out[out.length - 1].distanceTo(ate) > 0.05) out.push(ate.clone())
  return out
}

// a balcony to step out onto from the eye's floor, as { eye, dir }: floor at the same height 0.6 m beyond a glass
// door, cut off from the rest of the house. Picks the balcony nearest (in plan) to a point outside and the spot facing
// its middle, so the camera leaves through the glass instead of down an enclosed stair flight; null when there is none
export function sacada(g, olho, fora) {
  const ligado = principal(g), chao = (olho.y - OLHO) * 100
  const piso = (i, j) => {
    if (i < 0 || j < 0 || i >= g.w || j >= g.h) return -1
    for (let k = 0; k < 2; k++) { const m = (j * g.w + i) * 2 + k; if (alt(g, m) >= 0 && Math.abs(alt(g, m) - chao) <= 30) return m }
    return -1
  }
  const portas = [] // [inside node, balcony node, direction]
  for (let n = 0; n < g.alt.length; n++) {
    if (alt(g, n) < 0 || Math.abs(alt(g, n) - chao) > 30 || !ligado(n)) continue
    const c = n >> 1, i = c % g.w, j = (c / g.w) | 0
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const m = piso(i + 3 * di, j + 3 * dj)
      if (m >= 0 && !ligado(m)) portas.push([n, m, new THREE.Vector3(di, 0, -dj)])
    }
  }
  if (!portas.length) return null
  const plano = (n) => { const p = posicao(g, n); return Math.hypot(p.x - fora.x, p.z - fora.z) }
  const m0 = portas.reduce((a, b) => (plano(b[0]) < plano(a[0]) ? b : a))[1]
  const varanda = new Set([m0]), pilha = [m0] // the whole balcony, for its middle
  while (pilha.length) {
    const c = pilha.pop() >> 1, i = c % g.w, j = (c / g.w) | 0
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const m = piso(i + di, j + dj)
      if (m >= 0 && !ligado(m) && !varanda.has(m)) { varanda.add(m); pilha.push(m) }
    }
  }
  const meio = new THREE.Vector3()
  for (const m of varanda) meio.add(posicao(g, m))
  meio.divideScalar(varanda.size)
  const [n, , dir] = portas.filter((p) => varanda.has(p[1])).reduce((a, b) => (posicao(g, b[0]).distanceTo(meio) < posicao(g, a[0]).distanceTo(meio) ? b : a))
  return { eye: posicao(g, n), dir }
}
