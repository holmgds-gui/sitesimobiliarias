import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { CALMO, MOBILE } from './midia'

// T27: 360° view of a room (equirectangular Cycles render from blender/render_ambientes.py -- pano).
// The image centre (yaw 0) faces the room photo's direction. Drag to look, wheel/pinch to zoom; it turns slowly on its
// own until the visitor touches it. Plain three.js (no R3F): this chunk stays small and loads only with the room stage.
export default function Pano({ id, onPronto }) {
  const caixa = useRef(null)

  useEffect(() => {
    const el = caixa.current
    let renderer
    try { renderer = new THREE.WebGLRenderer({ antialias: false }) } catch { onPronto?.(false); return } // no WebGL: the photo stays
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.outputColorSpace = THREE.SRGBColorSpace
    el.appendChild(renderer.domElement)
    const cena = new THREE.Scene()
    const alto = el.clientHeight > el.clientWidth // phone upright: a wider vertical fov, or the room shows as a slit
    const cam = new THREE.PerspectiveCamera(alto ? 95 : 75, 1, 0.1, 100)
    const geo = new THREE.SphereGeometry(10, 64, 32); geo.scale(-1, 1, 1) // seen from inside
    const mat = new THREE.MeshBasicMaterial()
    const esfera = new THREE.Mesh(geo, mat); cena.add(esfera)
    // SphereGeometry puts u = 0.5 at -x; turning it -90° puts the image centre straight ahead (-z)
    esfera.rotation.y = -Math.PI / 2

    let yaw = 0, pitch = 0, vYaw = 0, vPitch = 0, mexeu = CALMO, raf = 0, vivo = true, antes = performance.now()
    const tam = () => { const { clientWidth: w, clientHeight: h } = el; renderer.setSize(w, h); cam.aspect = w / h; cam.updateProjectionMatrix() }
    tam(); const ro = new ResizeObserver(tam); ro.observe(el)

    new THREE.TextureLoader().load(`/ambientes/pano/${MOBILE ? 'm/' : ''}${id}.jpg`, (t) => {
      if (!vivo) return t.dispose()
      t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy()
      mat.map = t; mat.needsUpdate = true; onPronto?.(true)
    }, undefined, () => onPronto?.(false))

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
    const zoom = (d) => { cam.fov = THREE.MathUtils.clamp(cam.fov + d, 35, alto ? 105 : 90); cam.updateProjectionMatrix() }
    const roda = (e) => { e.preventDefault(); zoom(e.deltaY * 0.03); mexeu = true }
    el.addEventListener('pointerdown', baixo); el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', cima); el.addEventListener('pointercancel', cima)
    el.addEventListener('wheel', roda, { passive: false })

    const olhar = new THREE.Vector3()
    const quadro = (agora) => {
      const q = Math.min(4, Math.max(0, (agora - antes) / 16.7)); antes = agora // 1 at 60 Hz: same speed on every screen
      if (!dedos.size) { yaw += vYaw * q; pitch += vPitch * q } // inertia after the drag
      const freio = (dedos.size ? 0.75 : 0.92) ** q // a finger that stops before letting go leaves the view still
      vYaw *= freio; vPitch *= freio
      if (!mexeu) yaw -= 0.0006 * q // slow turn until the first touch
      pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35)
      olhar.set(-Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))
      cam.lookAt(olhar); renderer.render(cena, cam); raf = requestAnimationFrame(quadro)
    }
    raf = requestAnimationFrame(quadro)

    return () => {
      vivo = false; cancelAnimationFrame(raf); ro.disconnect()
      el.removeEventListener('wheel', roda)
      mat.map?.dispose(); mat.dispose(); geo.dispose(); renderer.dispose()
      renderer.forceContextLoss(); renderer.domElement.remove() // one context per room, and a page may only hold about 16
    }
  }, [id])

  return <div className="pano" ref={caixa} role="img" aria-label="Vista 360° do ambiente: arraste para olhar em volta" />
}
