import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { CALMO, MOBILE } from './midia'
import { COMODOS, idDe } from './dados'
import { carregarMapa, rota } from './caminho'
import PANOS from './panos.json'
import { Icon } from './Secoes'

// T32: the rooms one can walk to from here, at most 3, nearest first: { id, nome, yaw }. panos.json gives the eye (three.js
// coords) and the direction of the image centre (`yaw`, from -Z, anticlockwise seen from above). The walking map drops rooms
// that are close but behind a wall (long way round), and the point sits where the middle of the walk is: at the door
const OLHOS = Object.fromEntries(PANOS.map((p) => [p.id, new THREE.Vector3(...p.eye)]))
const YAW = Object.fromEntries(PANOS.map((p) => [p.id, p.yaw]))
const NOME = Object.fromEntries(COMODOS.map((c) => [idDe(c.nome), c.nome]))
const SEM_PISO = 'suite-03' // the map has no connected floor there: its routes start in the garage, through the window
const volta = (a) => Math.atan2(Math.sin(a), Math.cos(a)) // to -π..π
const rumo = (de, para) => Math.atan2(de.x - para.x, de.z - para.z)
function vizinhos(g, id) {
  const de = OLHOS[id], lista = []
  if (!g || !de || id === SEM_PISO) return lista
  const perto = PANOS.map((p) => ({ id: p.id, d: de.distanceTo(OLHOS[p.id]) }))
    .filter((p) => p.id !== id && p.id !== SEM_PISO && p.d < 8 && Math.abs(OLHOS[p.id].y - de.y) < 0.5).sort((a, b) => a.d - b.d)
  for (const p of perto) {
    const r = rota(g, de, OLHOS[p.id])
    if (!r) continue
    const ate = [0]
    for (let k = 1; k < r.length; k++) ate.push(ate[k - 1] + r[k].distanceTo(r[k - 1]))
    const total = ate[ate.length - 1], k = ate.findIndex((x) => x >= total / 2)
    if (total > p.d * 1.45) continue
    const meio = r[k - 1].clone().lerp(r[k], (total / 2 - ate[k - 1]) / (ate[k] - ate[k - 1]))
    const yaw = volta(rumo(de, meio) - YAW[id])
    if (lista.some((q) => Math.abs(volta(q.yaw - yaw)) < 0.17)) continue // 10°: same door, one would cover the other
    // on arrival the visitor keeps looking the way they were walking
    if (lista.push({ id: p.id, nome: NOME[p.id], yaw, chega: volta(rumo(meio, OLHOS[p.id]) - YAW[p.id]) }) === 3) break
  }
  return lista
}
const ALTURA = -0.16 // rad: the points float a little under the horizon
const arquivo = (id) => `/ambientes/pano/${MOBILE ? 'm/' : ''}${id}.jpg`

// T27: 360° view of a room (equirectangular Cycles render from blender/render_ambientes.py -- pano).
// The image centre (yaw 0) faces the room photo's direction. Drag to look, wheel/pinch to zoom; it turns slowly on its
// own until the visitor touches it. Plain three.js (no R3F): this chunk stays small and loads only with the room stage.
// The view stays mounted from room to room: the old picture stays up until the next one is ready and dissolves into it.
export default function Pano({ id, onPronto, onIr }) {
  const caixa = useRef(null), api = useRef(null), chega = useRef(null), botoes = useRef({})
  const [pontos, setPontos] = useState([])

  useEffect(() => {
    const el = caixa.current
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: false }) } catch { return } // no WebGL: the photo stays
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    const cena = new THREE.Scene()
    const alto = el.clientHeight > el.clientWidth // phone upright: a wider vertical fov, or the room shows as a slit
    const FOV = alto ? 95 : 75
    const cam = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100)
    const geo = new THREE.SphereGeometry(10, 64, 32); geo.scale(-1, 1, 1) // seen from inside
    const mat = new THREE.MeshBasicMaterial()
    const esfera = new THREE.Mesh(geo, mat); cena.add(esfera)
    // SphereGeometry puts u = 0.5 at -x; turning it -90° puts the image centre straight ahead (-z)
    esfera.rotation.y = -Math.PI / 2

    let yaw = 0, pitch = 0, vYaw = 0, vPitch = 0, mexeu = CALMO, raf = 0, antes = performance.now(), voo = null, espera = 0
    const tam = () => { const { clientWidth: w, clientHeight: h } = el; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
    tam(); const ro = new ResizeObserver(tam); ro.observe(el)

    // drag: pointer events cover mouse, pen and one finger; two fingers pinch the fov
    const dedos = new Map(); let pinca = 0
    const baixo = (e) => { el.setPointerCapture(e.pointerId); dedos.set(e.pointerId, [e.clientX, e.clientY]); mexeu = true; vYaw = vPitch = 0 }
    const move = (e) => {
      const p = dedos.get(e.pointerId); if (!p) return
      if (dedos.size === 2) {
        const [a, b] = [...dedos.values()], d0 = Math.hypot(a[0] - b[0], a[1] - b[1])
        dedos.set(e.pointerId, [e.clientX, e.clientY])
        const [c, d] = [...dedos.values()], d1 = Math.hypot(c[0] - d[0], c[1] - d[1])
        if (pinca) zoom((d0 - d1) * 0.15); pinca = 1; return
      }
      const k = cam.fov / el.clientHeight * Math.PI / 180 // one pixel = one pixel of the image, at any zoom
      vYaw = (e.clientX - p[0]) * k; vPitch = (e.clientY - p[1]) * k
      yaw += vYaw; pitch += vPitch; dedos.set(e.pointerId, [e.clientX, e.clientY])
    }
    const cima = (e) => { dedos.delete(e.pointerId); pinca = 0 }
    const lente = (fov) => { cam.fov = fov; cam.updateProjectionMatrix() }
    const zoom = (d) => { voo = null; lente(THREE.MathUtils.clamp(cam.fov + d, 35, alto ? 105 : 90)) }
    const roda = (e) => { e.preventDefault(); zoom(e.deltaY * 0.03); mexeu = true }
    el.addEventListener('pointerdown', baixo); el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', cima); el.addEventListener('pointercancel', cima)
    el.addEventListener('wheel', roda, { passive: false })

    const olhar = new THREE.Vector3(), direcao = (y, p) => olhar.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p))
    const desenha = () => { cam.lookAt(direcao(yaw, pitch)); renderer.render(cena, cam) }
    const quadro = (agora) => {
      const q = Math.min(4, Math.max(0, (agora - antes) / 16.7)); antes = agora // 1 at 60 Hz: same speed on every screen
      if (!dedos.size) { yaw += vYaw * q; pitch += vPitch * q } // inertia after the drag
      const freio = (dedos.size ? 0.75 : 0.92) ** q // a finger that stops before letting go leaves the view still
      vYaw *= freio; vPitch *= freio
      if (!mexeu) yaw -= 0.0006 * q // slow turn until the first touch
      if (voo) {
        const t = Math.min(1, (agora - voo.t0) / voo.ms), e = t * t * (3 - 2 * t)
        lente(voo.fov[0] + (voo.fov[1] - voo.fov[0]) * e)
        if (voo.yaw) { yaw = voo.yaw[0] + (voo.yaw[1] - voo.yaw[0]) * e; pitch = voo.pitch[0] + (voo.pitch[1] - voo.pitch[0]) * e }
        if (t === 1) voo = null
      }
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35)
      desenha()
      cam.updateMatrixWorld()
      const { clientWidth: w, clientHeight: h } = el; let fila = 0
      for (const b of Object.values(botoes.current)) {
        if (!b) continue
        const p = direcao(+b.dataset.yaw, ALTURA).project(cam)
        let x = (p.x + 1) / 2 * w, y = (1 - p.y) / 2 * h, lado = ''
        // out of view: it waits at the edge of the side to turn to (a phone sees only 50° at a time)
        if (p.z > 1 || x < 60 || x > w - 60 || y < 60 || y > h - 60) {
          lado = volta(b.dataset.yaw - yaw) > 0 ? 'e' : 'd'
          x = lado === 'e' ? 40 : w - 40; y = h * 0.36 + 52 * fila++
        }
        b.dataset.lado = lado; b.style.visibility = 'visible'
        b.style.transform = `translate(${x}px, ${y}px)`
      }
      raf = requestAnimationFrame(quadro)
    }
    raf = requestAnimationFrame(quadro)

    api.current = {
      // walk towards a point: turn to it, zoom in and blur, then `fim`
      ir: (y, fim) => {
        mexeu = true; vYaw = vPitch = 0
        if (CALMO) return fim()
        voo = { t0: performance.now(), ms: 450, fov: [cam.fov, Math.max(30, cam.fov * 0.5)], yaw: [yaw, yaw + volta(y - yaw)], pitch: [pitch, ALTURA] }
        el.classList.add('indo'); espera = setTimeout(fim, 420)
      },
      mostrar: (t, y) => {
        if (mat.map && !CALMO) { // the picture on screen dissolves over the new one
          const c = document.createElement('canvas'), de = renderer.domElement
          desenha(); c.width = de.width; c.height = de.height; c.getContext('2d').drawImage(de, 0, 0)
          c.className = 'pano-antes' + (el.classList.contains('indo') ? ' foi' : ''); el.appendChild(c); c.addEventListener('animationend', () => c.remove())
        }
        mat.map?.dispose(); mat.map = t; mat.needsUpdate = true
        vYaw = vPitch = 0; yaw = y ?? 0; pitch = 0
        voo = y === null || CALMO ? null : { t0: performance.now(), ms: 600, fov: [FOV + 14, FOV] } // arrives still moving forward
        lente(voo ? FOV + 14 : FOV); el.classList.remove('indo')
      },
      falhou: () => { mat.map?.dispose(); mat.map = null; mat.needsUpdate = true; voo = null; lente(FOV); el.classList.remove('indo') },
      aniso: renderer.capabilities.getMaxAnisotropy(),
    }

    return () => {
      api.current = null; clearTimeout(espera); cancelAnimationFrame(raf); ro.disconnect()
      el.removeEventListener('pointerdown', baixo); el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', cima); el.removeEventListener('pointercancel', cima)
      el.removeEventListener('wheel', roda)
      mat.map?.dispose(); mat.dispose(); geo.dispose(); renderer.dispose()
      renderer.forceContextLoss(); renderer.domElement.remove() // a page may only hold about 16 contexts
    }
  }, [])

  useEffect(() => {
    let vivo = true
    setPontos([])
    const y = chega.current?.id === id ? chega.current.yaw : null // null: came by the arrows or the map, look at the room's own view
    chega.current = null
    if (!api.current) return onPronto?.(false)
    new THREE.TextureLoader().load(arquivo(id), (t) => {
      if (!vivo || !api.current) return t.dispose()
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = api.current.aniso
      api.current.mostrar(t, y); onPronto?.(true)
      carregarMapa().then((g) => vivo && setPontos(vizinhos(g, id)))
    }, undefined, () => { if (vivo) { api.current?.falhou(); onPronto?.(false) } })
    return () => { vivo = false }
  }, [id])

  const ir = (p) => {
    const daqui = location.hash
    setPontos([]); new Image().src = arquivo(p.id) // downloads during the walk
    api.current.ir(p.yaw, () => { if (location.hash !== daqui) return; chega.current = { id: p.id, yaw: p.chega }; onIr(p.id) })
  }
  return (
    <>
      <div className="pano" ref={caixa} role="img" aria-label="Vista 360° do ambiente: arraste para olhar em volta" />
      {pontos.map((p) => (
        <button key={p.id} className="passo" ref={(b) => { botoes.current[p.id] = b }} data-yaw={p.yaw} style={{ visibility: 'hidden' }} onClick={() => ir(p)} aria-label={`Ir para ${p.nome}`}>
          <i className="vidro"><Icon n="seta" size={20} /></i><span>{p.nome}</span>
        </button>
      ))}
    </>
  )
}
