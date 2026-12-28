// videos of the stage transitions (Blender renders in public/video). The host ignores Range requests, and iOS won't play a
// streamed MP4 without them, so each video loads whole into a blob, once. A missing file comes back as index.html with
// status 200, so only a video content-type counts: callers fall back to their provisional video or a crossfade.
export const MOBILE = matchMedia('(max-width: 760px)').matches
export const CALMO = matchMedia('(prefers-reduced-motion: reduce)').matches
export const RETRATO = matchMedia('(max-width: 760px) and (orientation: portrait)').matches

const cache = {}
export const carregarVideo = (nome) => (cache[nome] ??= fetch(`/video/${nome}${MOBILE ? '_celular' : ''}.mp4`)
  .then((r) => (r.ok && r.headers.get('content-type')?.startsWith('video/') ? r.blob() : Promise.reject(new Error(`sem ${nome}`))))
  .then((b) => URL.createObjectURL(b)))

// T32: the sharp photo covers both ends of a video. Calls `andou` once the picture starts to move and `quase` 0.3 s before
// the end (frame by frame: timeupdate only fires every 250 ms); returns the function that stops watching
export const FADE = 300
export function pontas(el, andou, quase) {
  let raf = requestAnimationFrame(function ver() {
    if (el.currentTime > 0.05) { andou?.(); andou = null }
    if (el.duration - el.currentTime <= FADE / 1000) return quase()
    raf = requestAnimationFrame(ver)
  })
  return () => cancelAnimationFrame(raf)
}
// the photo is decoded, so the video can fade out over it without a blank frame; a slow or broken one holds the last frame 1.5 s at most
export const decodificada = (img) => Promise.race([img ? img.decode().catch(() => {}) : null, new Promise((r) => setTimeout(r, 1500))])
