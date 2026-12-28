import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Html, useGLTF } from '@react-three/drei'
import { use, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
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
// T28: haze. The camera fog (140-420 m) never hid where the lot's 200 m of ground ends; this one grows with the distance
// from the house, so the far neighbours melt into the horizon from any camera and the house itself stays clean.
// vMundo (world position) also feeds the water, the windows and the wind below
const CHUNK = THREE.ShaderChunk
const troca = (chunk, de, para) => {
  if (import.meta.env.DEV && !CHUNK[chunk].includes(de)) console.error(`Cena.jsx: ${chunk} mudou, o patch da T28 não pegou`)
  CHUNK[chunk] = CHUNK[chunk].replace(de, para)
}
if (!CHUNK.fog_vertex.includes('vMundo')) { // once, also under hot reload
  troca('fog_pars_vertex', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vMundo;')
  troca('fog_pars_fragment', 'varying float vFogDepth;', 'varying float vFogDepth;\n\tvarying vec3 vMundo;')
  troca('fog_vertex', 'vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z;\n\tvMundo = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;')
  troca('fog_fragment', 'gl_FragColor.rgb = mix', 'fogFactor = max( fogFactor, smoothstep( 42.0, 96.0, length( vMundo.xz ) ) );\n\tgl_FragColor.rgb = mix')
  // T28: sun shadows whose edge softens with the distance to what casts them (PCSS). Drei's <SoftShadows> samples the depth
  // map in a way three r182+ no longer allows, so this reads the plain depth map (Canvas shadows="basic", desktop only).
  // Metres: 80 = width of the shadow camera, 199.5 = its depth range, both set in <Sun>
  if (!LEVE) CHUNK.shadowmap_pars_fragment = `
		vec2 disco( int i, float n, float giro ) { float a = float( i ) * 2.399963 + giro; return sqrt( ( float( i ) + 0.5 ) / n ) * vec2( cos( a ), sin( a ) ); }
		float sombraSuave( sampler2D m, vec3 c ) {
			float giro = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853;
			float soma = 0.0, n = 0.0;
			for ( int i = 0; i < 8; i ++ ) {
				vec2 o = disco( i, 8.0, giro ) * 0.2;
				float d = ( c.z - textureLod( m, c.xy + o / 80.0, 0.0 ).r ) * 199.5;
				if ( d > length( o ) * 1.2 ) { soma += d; n += 1.0; }
			}
			if ( n < 0.5 ) return 1.0;
			float raio = clamp( soma / n * 0.016, 0.03, 0.2 ), luz = 0.0;
			for ( int i = 0; i < 16; i ++ ) {
				vec2 o = disco( i, 16.0, giro ) * raio;
				luz += step( c.z - length( o ) * 1.2 / 199.5, textureLod( m, c.xy + o / 80.0, 0.0 ).r );
			}
			return luz / 16.0;
		}\n` + CHUNK.shadowmap_pars_fragment
  if (!LEVE) troca('shadowmap_pars_fragment', 'float depth = texture2D( shadowMap, shadowCoord.xy ).r;', 'float depth = sombraSuave( shadowMap, shadowCoord.xyz );')
  // the line after it compared that depth with the receiver's: the soft result is already the answer
  if (!LEVE) troca('shadowmap_pars_fragment', 'shadow = step( shadowCoord.z, depth );', 'shadow = depth;')
}

// T28: pool water. Tileable ripples made here (rgb = normal, a = height), read at three scales that slide in different directions;
// the floor tiles are seen through them, refracted; the house is mirrored on desktop, phones mirror the sky only
const CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches
const relogio = { value: 0 } // seconds, shared by water and wind; stands still with reduced motion
function ondas(n = 128) {
  const f = [[1, 2, 1], [-2, 1, 0.9], [3, 1, 0.55], [-1, 4, 0.45], [4, -3, 0.3], [5, 2, 0.24], [-3, -6, 0.18], [7, -2, 0.13]], px = new Uint8Array(n * n * 4)
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let h = 0, dx = 0, dy = 0
    f.forEach(([a, b, p], i) => { const t = (a * x + b * y) / n * 2 * Math.PI + i * 1.7; h += p * Math.sin(t); dx += p * a * Math.cos(t); dy += p * b * Math.cos(t) })
    const k = 1 / Math.hypot(dx * 0.12, dy * 0.12, 1)
    px.set([128 - dx * 0.12 * k * 127, 128 - dy * 0.12 * k * 127, 128 + k * 127, 128 + h * 34], (y * n + x) * 4)
  }
  const t = new THREE.DataTexture(px, n, n)
  return Object.assign(t, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, magFilter: THREE.LinearFilter, minFilter: THREE.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true })
}
const PISCINA = new THREE.Vector3(-11.5, -0.015, 4.65) // centre of the water's surface, in the world
function agua() {
  const u = { ondas: { value: ondas() }, tempo: relogio, reflexo: { value: null }, reflexoM: { value: new THREE.Matrix4() }, reflexoK: { value: 0 }, noite: { value: 0 } }
  const m = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, ior: 1.33 })
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u)
    sh.fragmentShader = 'uniform sampler2D ondas, reflexo; uniform mat4 reflexoM; uniform float tempo, reflexoK, noite;\n' + sh.fragmentShader
      .replace('#include <normal_fragment_maps>', `
        vec4 o1 = texture2D( ondas, vMundo.xz * 0.21 + tempo * vec2( 0.016, 0.011 ) ), o2 = texture2D( ondas, vMundo.zx * 0.37 - tempo * vec2( 0.013, 0.021 ) );
        vec4 o3 = texture2D( ondas, vMundo.xz * 1.1 - tempo * vec2( 0.05, 0.03 ) );
        vec2 onda = ( o1.xy + o2.yx - 1.0 ) * 0.11 + ( o3.xy - 0.5 ) * 0.09;
        vec3 nMundo = normalize( vec3( onda.x, 1.0, onda.y ) );
        normal = normalize( ( viewMatrix * vec4( nMundo, 0.0 ) ).xyz );
        // the floor 1.3 m down, where the refracted eye ray meets it: 30 cm tiles, bluer the longer the way through the water
        vec3 raio = refract( normalize( vMundo - cameraPosition ), nMundo, 0.752 );
        float caminho = 1.3 / max( - raio.y, 0.3 );
        vec2 chao = vMundo.xz + raio.xz * caminho, junta = abs( fract( chao / 0.3 ) - 0.5 ), larg = fwidth( chao ) / 0.3;
        float rejunte = max( smoothstep( 0.47 - larg.x, 0.49, junta.x ), smoothstep( 0.47 - larg.y, 0.49, junta.y ) ) * ( 1.0 - smoothstep( 0.15, 0.5, max( larg.x, larg.y ) ) );
        // light gathered by the ripples into bright threads on the floor
        float rede = texture2D( ondas, chao * 0.62 + tempo * 0.02 ).a + texture2D( ondas, chao.yx * 0.81 - tempo * 0.024 ).a - 1.0;
        float fios = pow( 1.0 - min( abs( rede ) * 2.2, 1.0 ), 5.0 );
        vec3 fundo = mix( vec3( 0.21, 0.55, 0.62 ), vec3( 0.12, 0.38, 0.47 ), rejunte * 0.6 ) * ( 0.84 + 0.6 * fios * ( 1.0 - 0.5 * noite ) );
        diffuseColor.rgb = fundo * exp( - caminho * vec3( 0.55, 0.14, 0.09 ) );
        totalEmissiveRadiance += diffuseColor.rgb * vec3( 0.55, 0.9, 1.0 ) * noite * 0.4; // the pool's own lamps`)
      .replace('#include <lights_fragment_maps>', CHUNK.lights_fragment_maps.replace('radiance += iblRadiance;', `
        vec4 rq = reflexoM * vec4( vMundo, 1.0 );
        radiance += mix( iblRadiance, texture2D( reflexo, rq.xy / rq.w + onda * 0.16 ).rgb, reflexoK );`))
  }
  m.userData.u = u
  return m
}
// the mirror image of the house, drawn only while the pool is on screen and near. Layer 1 = what is worth mirroring (walls,
// roofs, neighbours, plants): ~500 small indoor meshes stay out
const noEspelho = (o) => { const n = o.name; for (; o; o = o.parent) if (/^(Entorno|Telhado|Terreno)$/.test(o.name)) return true; return /^(Terreo|Superior)_|^outdoor/.test(n) }
function espelhoDagua() {
  const e = new Reflector(new THREE.PlaneGeometry(), { textureWidth: 1024, textureHeight: 576, clipBias: 0.003, multisample: 0 })
  e.position.copy(PISCINA); e.rotation.x = -Math.PI / 2; e.updateMatrixWorld()
  const volta = e.matrixWorld.clone().invert(), tronco = new THREE.Frustum(), vp = new THREE.Matrix4()
  const caixa = new THREE.Box3().setFromCenterAndSize(PISCINA, new THREE.Vector3(5, 0.1, 3.5))
  let luzes = false
  return (u, gl, scene, camera) => {
    const perto = 1 - THREE.MathUtils.smoothstep(camera.position.distanceTo(PISCINA), 30, 42)
    u.reflexoK.value = perto
    if (!perto) return
    camera.updateMatrixWorld()
    if (!tronco.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)).intersectsBox(caixa)) return
    e.getReflectionCamera(camera).layers.set(1)
    if (!luzes) { luzes = true; scene.traverse((o) => { if (o.isLight) o.layers.enable(1) }) }
    const sombra = gl.shadowMap.needsUpdate // left for the main pass: from here only layer 1 would cast
    gl.shadowMap.needsUpdate = false
    e.onBeforeRender(gl, scene, camera)
    gl.shadowMap.needsUpdate = sombra
    u.reflexo.value = e.getRenderTarget().texture
    u.reflexoM.value.multiplyMatrices(e.material.uniforms.textureMatrix.value, volta)
  }
}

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
  // neighbours' windows: not one flat glow but rooms, some bright, some nearly dark, brighter towards the ceiling lamp
  const janela = m.name === 'janela'
  if (janela) {
    const antes = m.onBeforeCompile
    m.onBeforeCompile = (sh) => {
      antes(sh)
      sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `
        float quarto = fract( sin( dot( floor( vMundo / vec3( 7.0, 3.1, 7.0 ) ), vec3( 12.99, 78.23, 37.72 ) ) ) * 43758.5 );
        totalEmissiveRadiance *= mix( 0.1, 2.8, quarto * quarto ) * ( 0.55 + 0.9 * fract( vMundo.y / 3.1 ) );`)
    }
  }
  m.customProgramCacheKey = () => janela ? 'luz-janela' : 'luz'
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
  const water = agua()
  const light = new THREE.MeshStandardMaterial({ color: '#fff3e0', emissive: '#ffd197', emissiveIntensity: 0.2, toneMapped: false })
  scene.traverse((o) => {
    if (!o.isMesh || isRoom(o)) return
    o.castShadow = o.receiveShadow = true
    if (noEspelho(o)) o.layers.enable(1)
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
        // T28: wind. The crown leans and rustles by a few centimetres, more the higher it is; the trunk's foot stays put
        sh.uniforms.tempo = relogio
        sh.vertexShader = 'uniform float tempo;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
          vec3 pe = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
          float fase = modelMatrix[ 3 ].x * 0.7 + modelMatrix[ 3 ].z * 0.4, alto = clamp( pe.y * 0.2, 0.0, 1.0 );
          vec3 vento = vec3( sin( tempo * 0.9 + fase ) + 0.35 * sin( tempo * 2.7 + pe.z * 1.3 ), 0.0, 0.6 * sin( tempo * 0.7 + fase * 1.7 ) + 0.35 * sin( tempo * 3.1 + pe.x * 1.1 ) );
          transformed += ( vento * 0.06 * alto * alto ) * mat3( modelMatrix ) / dot( modelMatrix[ 0 ].xyz, modelMatrix[ 0 ].xyz );`)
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
      if (n === 'janela') o.material.emissive.set('#ffb566')
    }
    const grupo = grupoDe(o), mapa = mapas[grupo]
    if (mapa && o.geometry.attributes.uv1 && o.material !== glass && o.material !== water && o.material !== light) {
      const chave = o.material.uuid + grupo
      if (!baked.has(chave)) { const b = assado(o.material, mapa, grupo); baked.set(chave, b); lit.push({ m: b, grupo }) }
      o.material = baked.get(chave)
    }
    if (o.material.name === 'janela') made.janela = o.material // after the lightmap clone: the clone is what is drawn
  })
  return { glass, light, water, lit, ...made }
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
  const gl = useThree((s) => s.gl)
  useEffect(() => { gl.shadowMap.needsUpdate = true; onReady(rooms) }, [rooms])

  const espelho = useMemo(() => !LEVE && espelhoDagua(), [])
  useFrame(({ gl, scene: cena, camera }, dt) => {
    const k = 1 - Math.exp(-dt * 4)
    if (!CALMO) relogio.value += Math.min(dt, 0.1)
    // the shadow map is redrawn only when something that casts moves (floors here, the sun in <Sun>): it was a full extra
    // pass over ~700 meshes every frame, and that time now pays for the water
    const alturas = roof.position.y + upper.position.y
    // floors lift away and disappear: roof for "superior", roof + upper floor for "terreo"
    for (const [g, out] of [[roof, mode !== 'casa'], [upper, mode === 'terreo']]) {
      g.position.y += ((out ? 14 : 0) - g.position.y) * k
      g.visible = g.position.y < 13
    }
    if (Math.abs(roof.position.y + upper.position.y - alturas) > 1e-4) gl.shadowMap.needsUpdate = true
    for (const r of rooms) {
      const target = interior ? 0 : r === selected ? 0.45 : highlight.includes(r.userData.nome) ? 0.32 : r === hovered ? 0.22 : 0
      r.material.opacity += (target - r.material.opacity) * k
    }
    // lights come on as the sky gets darker
    const g = TIMES[time].glow
    mats.glass.emissiveIntensity += (g * 0.55 - mats.glass.emissiveIntensity) * k
    mats.light.emissiveIntensity += ((0.3 + g * 8) - mats.light.emissiveIntensity) * k
    if (mats.janela) mats.janela.emissiveIntensity += (g * 1.1 - mats.janela.emissiveIntensity) * k
    mats.water.userData.u.noite.value += (Math.max(0, g * 1.5 - 0.5) - mats.water.userData.u.noite.value) * k
    espelho && espelho(mats.water.userData.u, gl, cena, camera)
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
  const ref = useRef(), desenhada = useRef(new THREE.Vector3()) // where the sun was when its shadows were last drawn
  const t = TIMES[time]
  useFrame(({ gl }, dt) => {
    const k = 1 - Math.exp(-dt * 3), l = ref.current
    // by day, the very sun the lightmap left out (same direction, colour and strength as the Cycles photos)
    const sol = time === 'dia' && LUZ.sol ? { sun: LUZ.sol.pos, color: LUZ.sol.cor, sunI: LUZ.sol.forca * EXPO } : t
    l.position.lerp(new THREE.Vector3(...sol.sun), k)
    gl.shadowMap.autoUpdate = false
    // against the last drawn place, not the last frame: on a new time of day React puts the light there in one go
    if (l.position.distanceTo(desenhada.current) > 0.01) { desenhada.current.copy(l.position); gl.shadowMap.needsUpdate = true }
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
