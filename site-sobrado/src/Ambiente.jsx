import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { DESC, PLANTAS, fotoUrl, idDe, m2, zap } from './dados'
import { Puxador, Troca, comodosDe, posNa, slugAndar, temFoto, useDeslize } from './PlantaInterativa'
import { Espera, Icon } from './Secoes'

// every room with a photo, ground floor first: the arrows go through both floors
const Pano = lazy(() => import('./Pano').catch(() => ({ default: () => null }))) // three.js loads only when the visitor asks for 360°

const LISTA = ['Térreo', 'Superior'].flatMap((a) => comodosDe(a).filter(temFoto))
const hash = (c) => `#ambiente/${idDe(c.nome)}`

// 4. Room: full-screen photo, a small glass card, minimap with the room pulsing. Arrows, ←/→ and swipe replace the hash (Back
// returns to where the visitor came from, not through every photo); Esc goes to the floor plan.
export default function Ambiente({ id }) {
  const i = Math.max(0, LISTA.findIndex((c) => idDe(c.nome) === id))
  const c = LISTA[i], n = LISTA.length, cid = idDe(c.nome)
  const planta = PLANTAS.find((p) => p.andar === c.andar)
  const daPlanta = `#plantas/${slugAndar(c.andar)}`
  const [folha, setFolha] = useState(false)
  const base = useDeslize(folha)
  const x0 = useRef(null)
  const [p360, setP360] = useState(false) // T27: 360° view on, kept while moving between rooms
  const [pano, setPano] = useState(null) // this room's pano: null loading, true shown, false missing
  useEffect(() => setPano((v) => v || null), [cid]) // shown: the old view stays until the next one is ready
  const vizinho = (d) => LISTA[(i + d + n) % n]
  const mover = (d) => location.replace(hash(vizinho(d)))

  useEffect(() => { new Image().src = fotoUrl(idDe(vizinho(1).nome), matchMedia('(orientation: portrait)').matches) }, [cid]) // the next one is ready when the arrow is pressed
  useEffect(() => {
    const tecla = (e) => {
      if (document.querySelector('.gaveta-fundo')) return // the details drawer is open over this stage
      if (e.key === 'ArrowRight') mover(1)
      else if (e.key === 'ArrowLeft') mover(-1)
      else if (e.key === 'Escape') location.hash = daPlanta
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  return (
    <div className="amb">
      <div className="amb-foto"
        onTouchStart={(e) => { x0.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x0.current; if (!(p360 && pano !== false) && Math.abs(d) > 40) mover(d < 0 ? 1 : -1) }}>
        <Troca chave={cid} vazio={<Espera />} foto={(f, p) => (
          <picture>
            <source media="(orientation: portrait)" srcSet={fotoUrl(f, true)} />
            <img {...p} src={fotoUrl(f)} alt={f === cid ? `${c.nome}: imagem realista do ambiente` : ''} />
          </picture>
        )} />
        {p360 && <Suspense fallback={null}><div className={'amb-pano' + (pano ? ' on' : '')}><Pano id={cid} onPronto={setPano} onIr={(para) => location.replace(`#ambiente/${para}`)} /></div></Suspense>}
        {p360 && pano === false && <p className="vidro amb-aviso" role="status">Este ambiente ainda não tem vista 360°</p>}
      </div>
      <div className="veu-baixo" />

      <figure className="vidro amb-mapa">
        <img src={planta.src} alt={`Planta do ${c.andar.toLowerCase()}`} />
        {comodosDe(c.andar).filter(temFoto).map((x) => (x === c
          ? <i key={x.nome} className="on" style={posNa(planta, x)} />
          : <a key={x.nome} href={hash(x)} onClick={(e) => { e.preventDefault(); location.replace(hash(x)) }} style={posNa(planta, x)} aria-label={`Ver ${x.nome}`} />))}
      </figure>

      <div className="base" ref={base}>
        <div className={'folha' + (folha ? ' aberta' : '')}>
          <Puxador aberta={folha} setAberta={setFolha} oque="descrição do ambiente" />
          <div className="linha-dock">
            <a className="vidro pilula" href={daPlanta}><Icon n="planta" size={18} /><span>Planta<span className="so-pc"> do {c.andar.toLowerCase()}</span></span></a>
            <nav className="vidro doca amb-doca" aria-label="Trocar de ambiente">
              <a className="redondo amb-seta l" href={hash(vizinho(-1))} onClick={(e) => { e.preventDefault(); mover(-1) }} aria-label={`Anterior: ${vizinho(-1).nome}`}><Icon n="voltar" size={20} /></a>
              <p>{i + 1} de {n}</p>
              <a className="redondo amb-seta r" href={hash(vizinho(1))} onClick={(e) => { e.preventDefault(); mover(1) }} aria-label={`Seguinte: ${vizinho(1).nome}`}><Icon n="seta" size={20} /></a>
              <button className={'amb-360' + (p360 ? ' on' : '')} onClick={() => { setPano(null); setP360(!p360) }} aria-pressed={p360} title="Vista 360°: arraste para olhar em volta">360°</button>
            </nav>
          </div>
          <aside className="vidro cartao">
            <div className="cartao-topo" aria-live="polite"><h2>{c.nome}</h2><p>{m2(c.area)} m² · {c.andar}</p></div>
            {DESC[c.nome] && <p className="folha-mais">{DESC[c.nome]}</p>}
            <div className="cartao-btns">
              <a className="btn btn-claro" href={zap(`o ambiente ${c.nome}`)} target="_blank" rel="noreferrer" aria-label={`Perguntar no WhatsApp sobre ${c.nome}`}><Icon n="zap" size={18} /> Perguntar no WhatsApp</a>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
