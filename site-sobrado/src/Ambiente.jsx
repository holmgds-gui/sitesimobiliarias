import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { DESC, DIFERENCIAIS, IMOVEL, brl, fotoUrl, idDe, m2, zap } from './dados'
import { posNa } from './PlantaInterativa'
import { Icon } from './Secoes'

// full-screen room viewer: photo, carousel of the floor's rooms, minimap and a frosted-glass card with the house's data.
// Closes with Esc, ×, "Planta" or the browser's back gesture (it adds one history entry).
export default function Ambiente({ planta, lista, inicio, onClose, onGaleria, on3D }) {
  const [i, setI] = useState(inicio)
  const [folha, setFolha] = useState(false) // phone: bottom sheet expanded
  const raiz = useRef(), depois = useRef(null), x0 = useRef(null)
  const n = lista.length, c = lista[i], id = idDe(c.nome)
  const mover = (d) => setI((v) => (v + d + n) % n)
  const sair = (acao) => { depois.current = acao; history.back() } // popstate below closes, then runs the action

  useEffect(() => {
    const antes = document.activeElement
    history.pushState({ ambiente: true }, '')
    const pop = () => { onClose(); depois.current?.() }
    const tecla = (e) => {
      if (e.key === 'Escape') sair()
      else if (e.key === 'ArrowRight') mover(1)
      else if (e.key === 'ArrowLeft') mover(-1)
      else if (e.key === 'Tab') { // focus stays inside the dialog
        const f = [...raiz.current.querySelectorAll('button, a[href]')].filter((el) => el.offsetParent)
        const [a, z] = [f[0], f[f.length - 1]]
        if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus() }
        else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus() }
      }
    }
    addEventListener('popstate', pop)
    addEventListener('keydown', tecla)
    document.documentElement.classList.add('amb-aberto')
    raiz.current.querySelector('.amb-fechar').focus()
    return () => {
      removeEventListener('popstate', pop)
      removeEventListener('keydown', tecla)
      document.documentElement.classList.remove('amb-aberto')
      antes?.focus?.({ preventScroll: true })
    }
  }, [])

  return createPortal( // on <body>: no section styles leak in
    <div className="amb" ref={raiz} role="dialog" aria-modal="true" aria-label={`${c.nome}, ${planta.andar}`}>
      <div className="amb-foto"
        onTouchStart={(e) => { x0.current = e.touches[0].clientX }}
        onTouchEnd={(e) => { const d = e.changedTouches[0].clientX - x0.current; if (Math.abs(d) > 40) mover(d < 0 ? 1 : -1) }}>
        <picture key={id}>
          <source media="(max-width: 760px) and (orientation: portrait)" srcSet={fotoUrl(id, true)} />
          <img src={fotoUrl(id)} alt={`${c.nome}: imagem realista do ambiente`} />
        </picture>
      </div>

      <button className="amb-fechar" onClick={() => sair()} aria-label="Fechar e voltar à planta">×</button>
      <button className="amb-seta l" onClick={() => mover(-1)} aria-label="Ambiente anterior">‹</button>
      <button className="amb-seta r" onClick={() => mover(1)} aria-label="Ambiente seguinte">›</button>
      <p className="amb-legenda" aria-live="polite">{c.nome} <small>{i + 1}/{n}</small></p>

      <figure className="amb-mapa" aria-hidden="true">
        <img src={planta.src} alt="" />
        {lista.map((x) => <i key={x.nome} className={x === c ? 'on' : ''} style={posNa(planta, x)} />)}
      </figure>

      <aside className={'amb-card' + (folha ? ' aberta' : '')}>
        <button className="amb-puxador" onClick={() => setFolha(!folha)} aria-expanded={folha} aria-label={folha ? 'Recolher detalhes' : 'Ver detalhes'}><i /></button>
        <p className="amb-trilha">{IMOVEL.nome} · {planta.andar} · <b>{IMOVEL.status}</b></p>
        <h2>{IMOVEL.tipo}</h2>
        <p className="amb-preco">{brl(IMOVEL.preco)} <small>exemplo</small></p>
        <div className="amb-mais">
          <span className="amb-rot">Ambientes do {planta.andar.toLowerCase()}</span>
          <div className="amb-pilulas">
            {lista.map((x, k) => (
              <button key={x.nome} className={k === i ? 'on' : ''} aria-pressed={k === i} onClick={() => setI(k)}>{x.nome}</button>
            ))}
          </div>
          <dl className="amb-dados">
            <div><dt>Suítes</dt><dd>{IMOVEL.suites}</dd></div>
            <div><dt>Vagas</dt><dd>{IMOVEL.vagas}</dd></div>
            <div><dt>{c.nome}</dt><dd>{m2(c.area)} m²</dd></div>
            <div><dt>Terreno</dt><dd>{IMOVEL.terreno} m²</dd></div>
          </dl>
          <ul className="amb-tags">{DIFERENCIAIS.map(([, t]) => <li key={t}>{t}</li>)}</ul>
          {DESC[c.nome] && <p className="amb-desc">{DESC[c.nome]}</p>}
          <div className="amb-botoes">
            <button onClick={() => sair()}><Icon n="area" size={16} /> Planta</button>
            <button onClick={() => sair(onGaleria)}><Icon n="lote" size={16} /> Galeria</button>
            <button onClick={() => sair(() => on3D(c.nome))}><Icon n="cubo" size={16} /> Ver em 3D</button>
          </div>
        </div>
        <a className="amb-zap" href={zap(c.nome)} target="_blank" rel="noreferrer"><Icon n="zap" size={18} /> Perguntar no WhatsApp</a>
      </aside>
    </div>,
    document.body,
  )
}
