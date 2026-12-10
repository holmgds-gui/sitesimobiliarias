import { useFrame } from '@react-three/fiber'
import { Environment, Html, useGLTF } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TIMES } from './dados'

const ACCENT = '#b5643c'

const isShown = (o) => { for (; o; o = o.parent) if (!o.visible) return false; return true }
export const isRoom = (o) => o.name.startsWith('room_')
// first visible wall/slab or room under the pointer; glass and furniture don't block
const roomHit = (e) => {
  const hit = e.intersections.find((i) => isShown(i.object) && (isRoom(i.object) || (/^(Terreo|Superior|Telhado)_/.test(i.object.name) && !i.object.material.transparent)))
  return hit && isRoom(hit.object) ? hit.object : null
}

// colours per material name from Blender; neighbours stay pale like an architectural model
const PALETTE = {
  parede: '#ece6dd', laje: '#e8e4dd', taupe: '#9c8a76', piso: '#d6cdbf', piso_ext: '#cec7bb', madeira: '#8a5636',
  madeira_viz: '#b9b2a8', tecido: '#ece8e1', muro: '#dedad3', viz_a: '#cfc8bc', viz_b: '#aba69e', copa: '#7f9a6a',
  copa2: '#97ab7c', tronco: '#6f5d4c', asfalto: '#56585d', calcada: '#ddd8cf', faixa: '#f4f4ee', poste: '#3b3c3f', janela: '#7c8a95', caixilho: '#2b2c2e',
}
const TINT = { viz_areia: '#e0d3bf', viz_concreto: '#a9a7a2', viz_grafite: '#4a4a4c' }
function styleMaterials(scene) {
  const made = {}
  const glass = new THREE.MeshPhysicalMaterial({
    color: '#b9cad3', transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.2, envMapIntensity: 1.8,
    emissive: '#ffc283', emissiveIntensity: 0, depthWrite: false,
  })
  const water = new THREE.MeshPhysicalMaterial({ color: '#2a95bf', roughness: 0.04, transparent: true, opacity: 0.9, envMapIntensity: 1.6, clearcoat: 1 })
  const light = new THREE.MeshStandardMaterial({ color: '#fff3e0', emissive: '#ffd197', emissiveIntensity: 0.2, toneMapped: false })
  scene.traverse((o) => {
    if (!o.isMesh || isRoom(o)) return
    o.castShadow = o.receiveShadow = true
    const n = o.material.name
    if (n === 'vidro') o.material = glass
    else if (n === 'agua') { o.material = water; o.castShadow = false }
    else if (n === 'luz') { o.material = light; o.castShadow = false }
    else if (n === 'arvore_card') {
      // cut-out trees (renders of a Poly Haven tree on crossed planes): hard alpha edge, both sides, lit softly
      Object.assign(o.material, { transparent: false, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, metalness: 0 })
      o.material.color.set('#e4e8dc')
      o.receiveShadow = false
    }
    else if (o.material.map) {
      // Poly Haven textures: keep their colours, stop the floor tiles from looking glossy
      o.material.map.anisotropy = 8; o.material.roughness = 0.85
      if (n === 'grama') o.material.color.set('#c4c9b6') // the recoloured lawn reads too saturated on screen
      if (TINT[n]) o.material.color.set(TINT[n]) // Blender tints these neighbour walls with a node the glTF export drops
    }
    else if (PALETTE[n]) {
      o.material.color.set(PALETTE[n])
      o.material.roughness = n === 'madeira' ? 0.6 : 0.92
      if (n === 'janela') { o.material.emissive.set('#ffcf96'); made.janela = o.material }
    }
  })
  return { glass, light, ...made }
}

export function House({ mode, time, selected, hovered, highlight, interactive, interior, setHovered, onSelect, onReady, onOpen }) {
  const { scene } = useGLTF('/sobrado.glb')
  const { roof, upper, rooms, mats } = useMemo(() => {
    const rooms = []
    scene.traverse((o) => {
      if (o.isMesh && isRoom(o)) {
        o.material = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, depthWrite: false })
        o.renderOrder = 2
        rooms.push(o)
      }
    })
    const mats = styleMaterials(scene)
    scene.position.set(-15, 0, 7.5) // our lot's centre at the origin
    scene.updateMatrixWorld(true)
    // centres and floor height taken once, while every floor is in place
    for (const r of rooms) {
      const box = new THREE.Box3().setFromObject(r)
      r.userData.center = box.getCenter(new THREE.Vector3())
      r.userData.size = box.getSize(new THREE.Vector3())
    }
    return { roof: scene.getObjectByName('Telhado'), upper: scene.getObjectByName('Superior'), rooms, mats }
  }, [scene])
  useEffect(() => onReady(rooms), [rooms])

  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 4)
    // floors lift away and disappear: roof for "superior", roof + upper floor for "terreo"
    for (const [g, out] of [[roof, mode !== 'casa'], [upper, mode === 'terreo']]) {
      g.position.y += ((out ? 14 : 0) - g.position.y) * k
      g.visible = g.position.y < 13
    }
    for (const r of rooms) {
      const target = interior ? 0 : r === selected ? 0.45 : highlight.includes(r.userData.nome) ? 0.32 : r === hovered ? 0.22 : 0
      r.material.opacity += (target - r.material.opacity) * k
    }
    // lights come on as the sky gets darker
    const g = TIMES[time].glow
    mats.glass.emissiveIntensity += (g * 1.8 - mats.glass.emissiveIntensity) * k
    mats.light.emissiveIntensity += ((0.3 + g * 5) - mats.light.emissiveIntensity) * k
    if (mats.janela) mats.janela.emissiveIntensity += (g * 0.7 - mats.janela.emissiveIntensity) * k
  })

  return (
    <primitive
      object={scene}
      onPointerMove={(e) => { if (!interactive) return; e.stopPropagation(); setHovered(roomHit(e)) }}
      onPointerLeave={() => setHovered(null)}
      onClick={(e) => {
        if (!interactive) return
        e.stopPropagation()
        const r = roomHit(e)
        if (r) onSelect(r); else if (mode === 'casa') onOpen()
      }}
    />
  )
}

export function Ceu({ time }) {
  const t = TIMES[time]
  return (
    <>
      <Environment files={t.luz} environmentIntensity={t.env} />
      <Environment files={t.fundo} background="only" backgroundIntensity={t.bg} />
    </>
  )
}

export function Sun({ time, small }) {
  const ref = useRef()
  const t = TIMES[time]
  useFrame((_, dt) => {
    const k = 1 - Math.exp(-dt * 3), l = ref.current
    l.position.lerp(new THREE.Vector3(...t.sun), k)
    l.color.lerp(new THREE.Color(t.color), k)
    l.intensity += (t.sunI - l.intensity) * k
  })
  const s = small ? 1024 : 2048
  return (
    <directionalLight
      ref={ref} position={t.sun} intensity={t.sunI} castShadow shadow-mapSize={[s, s]} shadow-bias={-0.0004} shadow-normalBias={0.04}
      shadow-radius={4}
      shadow-camera-left={-40} shadow-camera-right={40} shadow-camera-top={40} shadow-camera-bottom={-40} shadow-camera-far={200}
    />
  )
}

export function Pins({ rooms, mode, selected, onSelect }) {
  if (mode === 'casa') return null
  const andar = mode === 'superior' ? 'Superior' : 'Térreo'
  return rooms
    .filter((r) => r.userData.andar === andar && r !== selected)
    .map((r) => (
      <Html key={r.name} position={r.userData.center} center zIndexRange={[4, 0]}>
        <button className="pin" onClick={() => onSelect(r)}><i />{r.userData.nome}</button>
      </Html>
    ))
}

useGLTF.preload('/sobrado.glb')
