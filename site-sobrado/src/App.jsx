import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Detalhes, Icon } from './Secoes'
import Plantas from './PlantaInterativa'
import { Abertura, Visao } from './Heroi'
import { IMOVEL, zap } from './dados'
import { CALMO } from './midia'

// the 3D (three.js, R3F, drei, postprocessing, Cena, tour) is its own chunk: the app shows without waiting for it
const Palco = lazy(() => import('./Palco').catch(() => ({ default: () => null }))) // a failed download must not blank the app
const Ambiente = lazy(() => import('./Ambiente'))

// T22: a full-screen app in stages, no page scroll. The hash is the router, so the browser's Back works:
// #visao, #plantas/terreo, #ambiente/sala-de-estar, #tour, #detalhes (a drawer over the stage the visitor was on)
const PILULAS = [['visao', 'Visão geral'], ['plantas/terreo', 'Plantas'], ['ambiente/sala-de-estar', 'Ambientes'], ['tour', 'Tour 3D'], ['detalhes', 'Detalhes']]
const VISAO = { nome: 'visao', arg: '' }
const lerHash = () => {
  const [nome, arg = ''] = decodeURIComponent(location.hash.slice(1)).split('/')
  return PILULAS.some(([h]) => h.split('/')[0] === nome) ? { nome, arg } : VISAO
}

function Carregando({ progress }) {
  return <div className="carregando" role="status"><i style={{ '--p': `${progress}%` }} />Carregando a casa em 3D · {Math.round(progress)}%</div>
}

export default function App() {
  const [rota, setRota] = useState(lerHash)
  const [tela, setTela] = useState(() => (rota.nome === 'detalhes' ? VISAO : rota)) // the stage on screen (under the drawer)
  const [saindo, setSaindo] = useState(null) // the stage fading out under the new one
  const [corte, setCorte] = useState(null) // the cut video to play when entering the plans from the hero
  const [abertura, setAbertura] = useState(() => !location.hash && !CALMO)
  const [time, setTime] = useState('dia') // the photos are daylight renders
  const [rooms, setRooms] = useState([])
  const [progresso, setProgresso] = useState(0)
  const [carregar, setCarregar] = useState(false) // mount the 3D chunk
  const [pedido, setPedido] = useState(null) // "open the tour" request, carried out by Palco once its camera exists
  const telaRef = useRef(tela), noApp = useRef({}), pedidoProx = useRef(null)

  useEffect(() => {
    const mudou = () => {
      const r = lerHash(), antes = telaRef.current
      setRota(r); setAbertura(false)
      noApp.current[r.nome] = true // entered from inside the app: leaving can go Back
      if (r.nome === 'detalhes') return
      if (r.nome === antes.nome && r.arg === antes.arg) return // the drawer closed: the stage under it (a tour stop, too) stays as it was
      setCorte(r.nome === 'plantas' && antes.nome === 'visao' && !CALMO ? (r.arg === 'superior' ? 'corte_superior' : 'corte') : null)
      if (r.nome !== antes.nome) setSaindo(antes)
      telaRef.current = r; setTela(r)
    }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])
  useEffect(() => { if (saindo) { const t = setTimeout(() => setSaindo(null), 650); return () => clearTimeout(t) } }, [saindo])
  // leave a stage the visitor may have deep-linked into: Back if it was opened in the app, else replace with a fallback
  const sair = (nome, para) => (noApp.current[nome] ? history.back() : location.replace(`#${para}`))
  const fecharDetalhes = useCallback(() => sair('detalhes', tela.nome === 'visao' ? 'visao' : `${tela.nome}/${tela.arg}`), [tela])

  // 3D: load after the first screen settles (7 s idle) or when the tour opens
  useEffect(() => {
    let idleId
    const ir = () => setCarregar(true)
    const id = setTimeout(() => { idleId = window.requestIdleCallback ? requestIdleCallback(ir) : ir() }, 7000)
    return () => { clearTimeout(id); if (idleId && window.cancelIdleCallback) cancelIdleCallback(idleId) }
  }, [])
  useEffect(() => {
    if (tela.nome !== 'tour') return
    setCarregar(true); setPedido(pedidoProx.current || { como: 'tour' }); pedidoProx.current = null
  }, [tela])
  const abrir3D = (nome) => { pedidoProx.current = { como: 'livre', nome }; location.hash = 'tour' }
  const pronto = rooms.length > 0
  const ativa = rota.nome
  // phones: the pills scroll sideways, keep the active one in view
  useEffect(() => { document.querySelector('.pilulas .on')?.scrollIntoView({ inline: 'center', block: 'nearest', behavior: CALMO ? 'auto' : 'smooth' }) }, [ativa])

  const conteudo = (r) => {
    if (r.nome === 'visao') return <><Visao abertura={abertura} />{abertura && <Abertura onFim={() => setAbertura(false)} />}</>
    if (r.nome === 'plantas') return <Plantas andar={r.arg || 'terreo'} corte={r === tela ? corte : null} />
    if (r.nome === 'ambiente') return <Suspense fallback={null}><Ambiente id={r.arg} on3D={abrir3D} /></Suspense>
    return null // tour: the 3D stage (Palco) fills it
  }

  return (
    <div className={'app t-' + time}>
      <header className="barra">
        <a className="marca" href="#visao" aria-label={`${IMOVEL.marca[0]}: visão geral`}>{IMOVEL.marca[0]}</a>
        <nav className="pilulas" aria-label="Etapas">
          {PILULAS.map(([h, l]) => (
            <a key={h} href={`#${h}`} className={ativa === h.split('/')[0] ? 'on' : ''} aria-current={ativa === h.split('/')[0] ? 'page' : undefined}>{l}</a>
          ))}
        </nav>
        <a className="btn btn-escuro agendar" href={zap('uma visita')} target="_blank" rel="noreferrer" aria-label="Agendar visita pelo WhatsApp">
          <Icon n="zap" size={18} /><span>Agendar visita</span>
        </a>
      </header>

      {/* only a change of stage fades in: the first one paints at once (it holds the LCP image) */}
      <main className="etapas">
        {[saindo, tela].filter(Boolean).map((r) => (
          <section key={r.nome} className={`etapa e-${r.nome}` + (r !== tela ? ' sai' : saindo ? ' entra' : '')} aria-hidden={r === tela ? undefined : true}>
            {conteudo(r)}
          </section>
        ))}
      </main>

      {rota.nome === 'detalhes' && <Detalhes onFechar={fecharDetalhes} />}

      <Suspense fallback={null}>
        {carregar && <Palco explorar={tela.nome === 'tour'} setExplorar={(v) => !v && sair('tour', 'visao')} time={time} setTime={setTime}
          rooms={rooms} setRooms={setRooms} setProgresso={setProgresso} pedido={pedido} />}
      </Suspense>
      {tela.nome === 'tour' && !pronto && <div className="exp"><div className="painel exp-carregando"><Carregando progress={progresso} /></div></div>}
    </div>
  )
}
