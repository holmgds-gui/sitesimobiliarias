import { useFrame } from '@react-three/fiber'
import { Environment, Html, useGLTF } from '@react-three/drei'
import { use, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { TIMES } from './dados'

const ACCENT = '#ffb27d' // T25: the app's warm accent (--acento)

// Cycles lighting baked into lightmaps (blender/assar_luz.py): sky, lamps and bounced light. The sun's direct light stays
// real-time. Phones and weak machines (same test as App.jsx) get the 1024 px maps.
const LEVE = matchMedia('(max-width: 760px)').matches || (navigator.hardwareConcurrency || 8) <= 4
// no bake yet (no luz.json): the house keeps the old real-time look
const LUZ_P = fetch('/luz/luz.json').then((r) => r.json()).catch(() => null)
const LUZ = {} // filled when luz.json arrives: the Sun reads it without suspending
LUZ_P.then((j) => j && Object.assign(LUZ, j))
const EXPO = 1 // brightness of the baked light + its sun, matched by eye to the photos
// which map each time of day uses, and how strong
const MAPA = { dia: ['dia', 1], por: ['dia', 0.55], azul: ['noite', 1] }
const mapaUrl = (nome) => `/luz/${nome}${LEVE ? '_1k' : ''}.webp`
const lerMapa = (url) => new THREE.TextureLoader().loadAsync(url).then((t) => Object.assign(t, {
  flipY: false, channel: 1, colorSpace: THREE.SRGBColorSpace, generateMipmaps: false, minFilter: THREE.LinearFilter,
}))
// the baked map replaces hemisphere, ambient and sky-diffuse light (all already in it); sky reflections fade where the map
// says the sky is hidden, so rooms stop mirroring a bright sky
const LUZ_CHUNK = THREE.ShaderChunk.lights_fragment_maps
  .replace('irradiance += lightMapIrradiance;', 'irradiance = lightMapIrradiance;')
  .replace('iblIrradiance += getIBLIrradiance( geometryNormal );', '')
  .replace('radiance += iblRadiance;', 'radiance += iblRadiance * clamp( dot( lightMapIrradiance, vec3( 0.2126, 0.7152, 0.0722 ) ) * ceuInv, 0.0, 1.0 );')
// a three.js update that renames these lines would silently undo the patch
if (import.meta.env.DEV && LUZ_CHUNK.includes('irradiance += lightMapIrradiance') + LUZ_CHUNK.includes('iblIrradiance +=') + !LUZ_CHUNK.includes('ceuInv')) console.error('Cena.jsx: lights_fragment_maps mudou, o patch do lightmap não pegou')
// two atlases: the house, and the neighbourhood (everything under "Entorno": neighbours, street, cars) with its own maps
const PREFIXO = { casa: '', entorno: 'entorno_' }
const grupoDe = (o) => { for (; o; o = o.parent) if (o.name === 'Entorno') return 'entorno'; return 'casa' }
const ceuInv = { casa: { value: 1 }, entorno: { value: 1 } }
function assado(m, mapa, grupo) {
  m = m.clone()
  m.lightMap = mapa; m.aoMap = null
  m.onBeforeCompile = (sh) => {
    sh.uniforms.ceuInv = ceuInv[grupo]
    sh.fragmentShader = 'uniform float ceuInv;\n' + sh.fragmentShader.replace('#include <lights_fragment_maps>', LUZ_CHUNK)
  }
  m.customProgramCacheKey = () => 'luz'
  return m
}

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
function styleMaterials(scene, mapas) {
  const made = {}, baked = new Map(), lit = []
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
    if (n === 'vidro') { o.material = glass; o.castShadow = false } // the real-time sun must reach the rooms
    else if (n === 'agua') { o.material = water; o.castShadow = false }
    else if (n === 'luz') { o.material = light; o.castShadow = false }
    else if (n === 'arvore_card' || n === 'arbusto_card') {
      // cut-out trees and shrubs (renders of Poly Haven models on crossed planes): hard alpha edge, both sides, lit softly.
      // The shrub's leaves are sparse: in the far mipmaps their alpha averages below 0.45, so it gets a lower cut.
      // depthWrite: the glTF BLEND mode turns it off, and then the ground drawn later paints over the cards
      Object.assign(o.material, { transparent: false, depthWrite: true, alphaTest: n === 'arbusto_card' ? 0.2 : 0.45, side: THREE.DoubleSide, roughness: 1, metalness: 0 })
      o.material.color.set(n === 'arbusto_card' ? '#aec68e' : '#b6c79c') // a touch greener than the render's grey olive
      o.receiveShadow = false
      // foliage trick: every card lit as an upward canopy, from both sides (otherwise the horizontal card seen from below,
      // with its flipped normal, is a dark streak)
      const nrm = o.geometry.attributes.normal
      for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0)
      nrm.needsUpdate = true
      o.material.onBeforeCompile = (sh) => {
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('normal *= faceDirection;', ''))
          // a card seen edge-on is a flat streak (the top card of a shrub from the street): drop it, the crossed ones cover
          .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\nif (abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition))) < 0.25) discard;')
          // leaves have no gloss; with the canopy normal up, a level view is grazing and its Fresnel washed every card grey
          .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.0); reflectedLight.indirectSpecular = vec3(0.0);')
      }
      o.material.customProgramCacheKey = () => 'folhagem'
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
      // neighbours' windows: dark glass that mirrors the sky, glowing warm at night
      if (n === 'janela') Object.assign(o.material, { roughness: 0.08, metalness: 0.4 }).color.set('#56636c')
      if (n === 'janela') o.material.emissive.set('#ffcf96')
    }
    const grupo = grupoDe(o), mapa = mapas[grupo]
    if (mapa && o.geometry.attributes.uv1 && o.material !== glass && o.material !== water && o.material !== light) {
      const chave = o.material.uuid + grupo
      if (!baked.has(chave)) { const b = assado(o.material, mapa, grupo); baked.set(chave, b); lit.push({ m: b, grupo }) }
      o.material = baked.get(chave)
    }
    if (o.material.name === 'janela') made.janela = o.material // after the lightmap clone: the clone is what is drawn
  })
  return { glass, light, lit, ...made }
}

export function House({ mode, time, selected, hovered, highlight, interactive, interior, setHovered, onSelect, onReady, onOpen }) {
  const { scene } = useGLTF('/sobrado.glb')
  const luz = use(LUZ_P)
  const dia = luz ? use(mapaP('dia')) : null
  const diaE = luz?.entorno_dia ? use(mapaP('entorno_dia')) : null
  const { roof, upper, rooms, mats } = useMemo(() => {
    const rooms = []
    scene.traverse((o) => {
      if (o.isMesh && isRoom(o)) {
        o.material = new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0, depthWrite: false })
        o.renderOrder = 2
        rooms.push(o)
      }
    })
    const mats = styleMaterials(scene, { casa: dia, entorno: diaE })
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
    if (!luz) return
    // baked light: the night map once it has loaded (the day map dimmed meanwhile), the day map dimmed at sunset
    const [nome, forca] = MAPA[time], quer = {}
    for (const [grupo, pre] of Object.entries(PREFIXO)) {
      if (!luz[pre + 'dia']) continue
      if (nome === 'noite') mapaP(pre + 'noite')
      const pronto = MAPAS[pre + nome]?.pronto, usa = pronto ? pre + nome : pre + 'dia'
      const f = pronto ? forca : nome === 'dia' ? forca : 0.15, info = luz[usa]
      quer[grupo] = { mapa: MAPAS[usa].pronto, alvo: Math.PI * info.escala * EXPO * f }
      ceuInv[grupo].value = 1 / (Math.PI * info.ceu * EXPO * f + 1e-4)
    }
    for (const { m, grupo } of mats.lit) {
      m.lightMap = quer[grupo].mapa
      m.lightMapIntensity += (quer[grupo].alvo - m.lightMapIntensity) * k
    }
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
    // by day, the very sun the lightmap left out (same direction, colour and strength as the Cycles photos)
    const sol = time === 'dia' && LUZ.sol ? { sun: LUZ.sol.pos, color: LUZ.sol.cor, sunI: LUZ.sol.forca * EXPO } : t
    l.position.lerp(new THREE.Vector3(...sol.sun), k)
    l.color.lerp(new THREE.Color(sol.color), k)
    l.intensity += (sol.sunI - l.intensity) * k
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

// each map is fetched once; `pronto` is set when it has loaded
const MAPAS = {}
function mapaP(nome) {
  if (!MAPAS[nome]) {
    const p = lerMapa(mapaUrl(nome))
    MAPAS[nome] = { p }
    p.then((t) => { MAPAS[nome].pronto = t })
  }
  return MAPAS[nome].p
}

useGLTF.preload('/sobrado.glb')
