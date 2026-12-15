import { useEffect, useRef, useState } from 'react'
import { DESC, IMOVEL, PLANTAS, fotoUrl, idDe, m2, zap } from './dados'
import { RETRATO } from './midia'
import { comodosDe, posNa, slugAndar, temFoto } from './PlantaInterativa'
import { Icon } from './Secoes'

// every room with a photo, ground floor first: the arrows go through both floors
const LISTA = ['Térreo', 'Superior'].flatMap((a) => comodosDe(a).filter(temFoto))
const hash = (c) => `#ambiente/${idDe(c.nome)}`

// 4. Room: full-screen photo, glass card, minimap with the room pulsing. Arrows, ←/→ and swipe replace the hash (Back returns
// to where the visitor came from, not through every photo); Esc goes to the floor plan.
export default function Ambiente({ id, on3D }) {
  const i = Math.max(0, LISTA.findIndex((c) => idDe(c.nome) === id))
  const c = LISTA[i], n = LISTA.length, cid = idDe(c.nome)
  const planta = PLANTAS.find((p) => p.andar === c.andar)
  const [folha, setFolha] = useState(false)
  const [fotos, setFotos] = useState([cid]) // the previous photo stays under the new one while it fades in
  const x0 = useRef(null)
  const vizinho = (d) => LISTA[(i + d + n) % n]
  const mover = (d) => location.replace(hash(vizinho(d)))

  useEffect(() => {
    setFotos((f) => (f[f.length - 1] === cid ? f : [f[f.length - 1], cid]))
    new Image().src = fotoUrl(idDe(vizinho(1).nome), RETRATO) // the next one is ready when the arrow is pressed
  }, [cid])
  useEffect(() => {
    const tecla = (e) => {
      if (document.querySelector('.gaveta-fundo')) return // the details drawer is open over this stage
      if (e.key === 'ArrowRight') mover(1)
      else if (e.key === 'ArrowLeft') mover(-1)
      else if (e.key === 'Escape') location.hash = `plantas/${slugAndar(c.andar)}`
    }
    addEventListener('keydown', tecla)
    return () => removeEventListener('keydown', tecla)
  })

  return (
    <div className="amb">
      <div className="amb-foto"
        onTouchStart={(e) => { x0.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 40) mover(d < 0 ? 1 : -1) }}>
        {fotos.map((f) => (
          <picture key={f}>
            <source media="(max-width: 760px) and (orientation: portrait)" srcSet={fotoUrl(f, true)} />
            <img src={fotoUrl(f)} alt={f === cid ? `${c.nome}: imagem realista do ambiente` : ''} />
          </picture>
        ))}
      </div>

      <a className="amb-seta l" href={hash(vizinho(-1))} onClick={(e) => { e.preventDefault(); mover(-1) }} aria-label={`Anterior: ${vizinho(-1).nome}`}>‹</a>
      <a className="amb-seta r" href={hash(vizinho(1))} onClick={(e) => { e.preventDefault(); mover(1) }} aria-label={`Seguinte: ${vizinho(1).nome}`}>›</a>
      <p className="amb-legenda" aria-live="polite">{c.nome} <small>{i + 1}/{n}</small></p>

      <figure className="amb-mapa">
        <img src={planta.src} alt={`Planta do ${c.andar.toLowerCase()}`} />
        {comodosDe(c.andar).filter(temFoto).map((x) => (x === c
          ? <i key={x.nome} className="on" style={posNa(planta, x)} />
          : <a key={x.nome} href={hash(x)} onClick={(e) => { e.preventDefault(); location.replace(hash(x)) }} style={posNa(planta, x)} aria-label={`Ver ${x.nome}`} />))}
      </figure>

      <aside className={'vidro amb-card folha' + (folha ? ' aberta' : '')}>
        <button className="puxador" onClick={() => setFolha(!folha)} aria-expanded={folha} aria-label={folha ? 'Recolher detalhes' : 'Ver detalhes'}><i /></button>
        <p className="trilha">{IMOVEL.nome} · {c.andar}</p>
        <h2>{c.nome}</h2>
        <p className="amb-m2">{m2(c.area)} m² <span>· {c.andar}</span></p>
        <div className="folha-mais">{DESC[c.nome] && <p className="amb-desc">{DESC[c.nome]}</p>}</div>
        <a className="btn btn-zap" href={zap(`o ambiente ${c.nome}`)} target="_blank" rel="noreferrer"><Icon n="zap" size={18} /> Perguntar no WhatsApp sobre este ambiente</a>
        <button className="btn btn-linha" onClick={() => on3D(c.nome)}><Icon n="cubo" size={18} /> Ver no tour 3D</button>
      </aside>
    </div>
  )
}
