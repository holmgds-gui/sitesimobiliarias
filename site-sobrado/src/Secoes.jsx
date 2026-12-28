import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ACABAMENTOS, CONTATO, FICHA, IMOVEL, PROXIMIDADES, brl, whatsapp, zap,
} from './dados'

// simple line icons (24 × 24)
const PATHS = {
  pe: 'M5 21V3m14 18V3M5 8h14M9 21v-6h6v6',
  piscina: 'M3 17c2 0 2-1.5 4.5-1.5S9.5 17 12 17s2-1.5 4.5-1.5S19 17 21 17M3 21c2 0 2-1.5 4.5-1.5S9.5 21 12 21s2-1.5 4.5-1.5S19 21 21 21M8 14V5a2 2 0 0 1 4 0m-4 4h8m0 5V5a2 2 0 0 1 4 0',
  gourmet: 'M4 11h16M6 11v9m12-9v9M8 7c0-2 1-3 1-4m3 4c0-2 1-3 1-4m3 4c0-2 1-3 1-4',
  folha: 'M5 19c0-8 6-14 15-14 0 9-6 15-14 15M5 19l7-7',
  cama: 'M3 19v-8m18 8v-5a3 3 0 0 0-3-3H3m0 5h18M7 11V9a1 1 0 0 1 1-1h3a1 1 0 0 1 1 1v2',
  carro: 'M5 16h14M6 16l1.5-5h9L18 16m-12 0v3m12-3v3M8 13.5h.01M16 13.5h.01',
  area: 'M4 4h16v16H4zM4 9h5V4m11 11h-5v5',
  lote: 'M3 7l9-4 9 4-9 4-9-4zm0 5l9 4 9-4M3 17l9 4 9-4',
  mapa: 'M12 21s-7-6.5-7-12a7 7 0 0 1 14 0c0 5.5-7 12-7 12zm0-9a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  zap: 'M4 20l1.4-4A8 8 0 1 1 8 18.6L4 20zm5-12c0 4 3 7 7 7l1-2-2-1-1 1c-1.5-.5-2.5-1.5-3-3l1-1-1-2-2 1z',
  cubo: 'M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3zm0 0v18M4 7.5l8 4.5 8-4.5',
  seta: 'M5 12h14m-6-6 6 6-6 6',
  share: 'M16 6l-4-4-4 4m4-4v13M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7',
  check: 'M5 12l5 5 9-10',
  mais: 'M5.5 12a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0m5.75 0a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0m5.75 0a.75.75 0 1 0 1.5 0 .75.75 0 1 0-1.5 0',
  baixo: 'M6 9l6 6 6-6',
  voltar: 'M19 12H5m6-6-6 6 6 6',
  casa: 'M4 20v-9l8-6 8 6v9M10 20v-6h4v6',
  planta: 'M4 4h16v16H4zM4 13h7m0-9v5m0 11v-3m4-13v9h5',
  x: 'M6 6l12 12M18 6L6 18',
}
export const Icon = ({ n, size = 22 }) => (
  <svg className="ico" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={PATHS[n]} />
  </svg>
)

export const Titulo = ({ eyebrow, children }) => (
  <header className="sec-titulo">
    <span className="eyebrow">{eyebrow}</span>
    <h3>{children}</h3>
  </header>
)

export function Ficha() {
  return (
    <section id="ficha" className="sec">
      <div className="wrap ficha-grid">
        <div>
          <Titulo eyebrow="Ficha técnica">Especificações e acabamentos.</Titulo>
          <h4 className="sub">Acabamentos</h4>
          <ul className="lista-check">
            {ACABAMENTOS.map((a) => <li key={a}><Icon n="check" size={18} />{a}</li>)}
          </ul>
        </div>
        <dl className="ficha">
          {FICHA.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}
        </dl>
      </div>
    </section>
  )
}

const brlInput = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 0 })
export function Simulador() {
  const [valor, setValor] = useState(IMOVEL.preco)
  const [entrada, setEntrada] = useState(20)
  const [anos, setAnos] = useState(30)
  const [juros, setJuros] = useState(11)
  const r = useMemo(() => {
    const fin = valor * (1 - entrada / 100)
    const n = anos * 12
    const i = Math.pow(1 + juros / 100, 1 / 12) - 1 // taxa anual efetiva -> mensal
    const price = fin * i / (1 - Math.pow(1 + i, -n))
    const sacPrimeira = fin / n + fin * i
    const sacUltima = fin / n * (1 + i)
    return { fin, price, sacPrimeira, sacUltima, renda: sacPrimeira / 0.3 }
  }, [valor, entrada, anos, juros])
  return (
    <section id="financiamento" className="sec">
      <div className="wrap sim-grid">
        <div>
          <Titulo eyebrow="Financiamento">Simule as parcelas.</Titulo>
          <p>Ajuste entrada, prazo e juros nas duas tabelas mais usadas: SAC (parcelas decrescentes) e Price (parcelas fixas).</p>
          <div className="campos">
            <label><span>Valor do imóvel</span>
              <div className="moeda"><span>R$</span><input inputMode="numeric" value={brlInput(valor)}
                onChange={(e) => setValor(Number(e.target.value.replace(/\D/g, '')) || 0)} /></div>
            </label>
            <label><span>Entrada: <b>{entrada}%</b> ({brl(valor * entrada / 100)})</span>
              <input type="range" min="10" max="80" step="5" value={entrada} onChange={(e) => setEntrada(+e.target.value)} />
            </label>
            <label><span>Prazo: <b>{anos} anos</b></span>
              <input type="range" min="5" max="35" step="1" value={anos} onChange={(e) => setAnos(+e.target.value)} />
            </label>
            <label><span>Juros: <b>{juros.toLocaleString('pt-BR')}% ao ano</b></span>
              <input type="range" min="6" max="15" step="0.25" value={juros} onChange={(e) => setJuros(+e.target.value)} />
            </label>
          </div>
        </div>
        <div className="resultado">
          <div className="linha"><span>Valor financiado</span><b>{brl(r.fin)}</b></div>
          <div className="dupla">
            <div><span className="eyebrow">SAC · 1ª parcela</span><b className="grande">{brl(r.sacPrimeira)}</b><small>caindo até {brl(r.sacUltima)}</small></div>
            <div><span className="eyebrow">Price · parcela fixa</span><b className="grande">{brl(r.price)}</b><small>{anos * 12} parcelas</small></div>
          </div>
          <div className="linha"><span>Renda familiar sugerida (SAC)</span><b>{brl(r.renda)}</b></div>
          <a className="cta" target="_blank" rel="noreferrer"
            href={whatsapp(`Olá! Simulei o financiamento da ${IMOVEL.nome}: entrada de ${entrada}%, ${anos} anos, juros de ${juros}% a.a. Pode me ajudar com uma simulação oficial?`)}>
            Pedir simulação oficial
          </a>
          <small className="aviso">Simulação aproximada, sem seguros e taxas. O valor real depende da análise do banco.</small>
        </div>
      </div>
    </section>
  )
}

export function Localizacao() {
  return (
    <section id="localizacao" className="sec sec-compacta">
      <div className="wrap loc-grid">
        <div>
          <Titulo eyebrow="Localização">{IMOVEL.bairro}, {IMOVEL.cidade}.</Titulo>
          <p>Bairro residencial arborizado com serviços por perto. Endereço completo enviado no agendamento.</p>
          <a className="link-seta" href={zap('a localização')} target="_blank" rel="noreferrer">Perguntar sobre o endereço <Icon n="seta" size={18} /></a>
        </div>
        <ul className="prox">
          {PROXIMIDADES.map(([l, t]) => (<li key={l}><Icon n="mapa" size={18} /><span>{l}</span><b>{t}</b></li>))}
          <li className="nota">Tempos aproximados de carro.</li>
        </ul>
      </div>
    </section>
  )
}

const INTERESSES = ['Agendar uma visita', 'Receber a tabela de preços', 'Simulação de financiamento', 'Outras dúvidas']
export function Contato() {
  const [f, setF] = useState({ nome: '', tel: '', interesse: INTERESSES[0], dia: '', msg: '' })
  const [erro, setErro] = useState('')
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const enviar = (e) => {
    e.preventDefault()
    if (f.nome.trim().length < 2) return setErro('Escreva seu nome.')
    if (f.tel.replace(/\D/g, '').length < 10) return setErro('Escreva um telefone com DDD.')
    setErro('')
    const dia = f.dia ? `\nMelhor dia: ${new Date(f.dia + 'T12:00').toLocaleDateString('pt-BR')}` : ''
    const msg = f.msg.trim() ? `\n${f.msg.trim()}` : ''
    open(whatsapp(`Olá! Sou ${f.nome.trim()} (${f.tel}).\nInteresse na ${IMOVEL.nome}: ${f.interesse}.${dia}${msg}`), '_blank', 'noopener')
  }
  const hoje = new Date().toISOString().slice(0, 10)
  return (
    <section id="contato" className="sec contato">
      <div className="wrap contato-grid">
        <div>
          <Titulo eyebrow="Contato">Agende sua visita.</Titulo>
          <p>Preencha para abrir a mensagem pronta no WhatsApp do corretor.</p>
          <div className="corretor">
            <div className="avatar" aria-hidden="true">{CONTATO.corretor[0]}</div>
            <div><b>{CONTATO.corretor}</b><span>{CONTATO.creci}</span></div>
          </div>
        </div>
        <form className="form" onSubmit={enviar} noValidate>
          <label>Nome<input value={f.nome} onChange={set('nome')} autoComplete="name" required /></label>
          <label>Telefone (WhatsApp)<input value={f.tel} onChange={set('tel')} inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" required /></label>
          <label>Quero
            <select value={f.interesse} onChange={set('interesse')}>{INTERESSES.map((i) => <option key={i}>{i}</option>)}</select>
          </label>
          <label>Melhor dia para a visita<input type="date" min={hoje} value={f.dia} onChange={set('dia')} /></label>
          <label className="full">Mensagem (opcional)<textarea rows="3" value={f.msg} onChange={set('msg')} /></label>
          {erro && <p className="erro full" role="alert">{erro}</p>}
          <button className="cta full" type="submit"><Icon n="zap" size={18} /> Enviar pelo WhatsApp</button>
        </form>
      </div>
    </section>
  )
}

export function Rodape() {
  return (
    <footer className="rodape">
      <div>
        <p>{CONTATO.corretor} · {CONTATO.creci}</p>
        <p className="mini">Site de demonstração. Imagens, plantas e valores ilustrativos, sujeitos a alteração. Céus e texturas: Poly Haven (CC0).</p>
      </div>
    </footer>
  )
}

// 6. Details: a side drawer (bottom sheet on phones) with the data sheet, simulator, location and contact
const PARTES = [['ficha', 'Ficha técnica', 'Ficha'], ['financiamento', 'Simulador'], ['localizacao', 'Localização', 'Local'], ['contato', 'Contato']]
export function Detalhes({ onFechar, saindo }) {
  const raiz = useRef()
  useEffect(() => {
    if (saindo) return
    const antes = document.activeElement
    const tecla = (e) => e.key === 'Escape' && onFechar()
    addEventListener('keydown', tecla)
    raiz.current.querySelector('.gaveta-fechar').focus()
    return () => { removeEventListener('keydown', tecla); antes?.focus?.({ preventScroll: true }) }
  }, [onFechar, saindo])
  // the hash is the router: the index scrolls inside the drawer instead of following #ids
  const ver = (id) => raiz.current.querySelector('#' + id).scrollIntoView({ behavior: 'smooth' })
  return (
    <div className={'gaveta-fundo' + (saindo ? ' sai' : '')} onClick={onFechar}>
      <aside className="vidro gaveta" ref={raiz} role="dialog" aria-modal="true" aria-label="Detalhes do imóvel" onClick={(e) => e.stopPropagation()}>
        <header className="gaveta-topo">
          <h2>Detalhes</h2>
          <button className="redondo gaveta-fechar" onClick={onFechar} aria-label="Fechar detalhes"><Icon n="x" size={20} /></button>
        </header>
        <nav className="gaveta-indice" aria-label="Partes">
          {PARTES.map(([id, nome, curto]) => <button key={id} onClick={() => ver(id)} aria-label={nome}><span className="so-pc">{nome}</span><span className="so-cel">{curto || nome}</span></button>)}
        </nav>
        <div className="gaveta-corpo">
          <Ficha />
          <Simulador />
          <Localizacao />
          <Contato />
          <Rodape />
        </div>
      </aside>
    </div>
  )
}

// waiting screen: the opening photo (already downloaded) out of focus, never an empty screen
export const Espera = ({ children = 'Carregando…' }) => (
  <div className="espera" role="status"><img src="/video/inicio.jpg" alt="" /><p>{children}</p></div>
)
// the 3D download, over the tour stage (App while the chunk loads, then Palco with the real progress)
export const Carregando = ({ progress }) => (
  <Espera>Carregando a casa em 3D <span className="num">{Math.round(progress)}%</span><i style={{ '--p': progress / 100 }} /></Espera>
)
