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
