import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Detalhes, Espera, Icon } from './Secoes'
import Plantas from './PlantaInterativa'
import { Abertura, Visao } from './Heroi'
import { IMOVEL, zap } from './dados'
import { CALMO } from './midia'

const Ambiente = lazy(() => import('./Ambiente'))

// T22: a full-screen app in stages, no page scroll. The hash is the router, so the browser's Back works:
// #visao, #plantas/terreo, #ambiente/sala-de-estar #detalhes (a drawer over the stage the visitor was on)
// [hash, label, shorter label for the phone's tab bar]
const PILULAS = [['visao', 'Visão geral', 'Início'], ['plantas/terreo', 'Plantas'], ['ambiente/sala-de-estar', 'Ambientes'], ['detalhes', 'Detalhes']]
const VISAO = { nome: 'visao', arg: '' }
const lerHash = () => {
  const [nome, arg = ''] = decodeURIComponent(location.hash.slice(1)).split('/')
  return PILULAS.some(([h]) => h.split('/')[0] === nome) ? { nome, arg } : VISAO
}

export default function App() {
  const [rota, setRota] = useState(lerHash)
  const [tela, setTela] = useState(() => (rota.nome === 'detalhes' ? VISAO : rota)) // the stage on screen (under the drawer)
  const [saindo, setSaindo] = useState(null) // the stage leaving under the new one
  const [gaveta, setGaveta] = useState(rota.nome === 'detalhes') // the details drawer stays mounted while it slides out
  const [corte, setCorte] = useState(null) // the cut video to play when entering the plans from the hero
  const [abertura, setAbertura] = useState(() => !location.hash && !CALMO)
  const [pontos, setPontos] = useState(true) // the "Pontos" switch: markers and minimap over the photos
  const telaRef = useRef(tela), noApp = useRef({})

  useEffect(() => {
    const mudou = () => {
      const r = lerHash(), antes = telaRef.current
      setRota(r); setAbertura(false)
      // entered from inside the app: leaving can go Back (a room swapped with replace() leaves nothing behind it)
      if (r.nome !== antes.nome) noApp.current[r.nome] = true
      if (r.nome === 'detalhes') return
      if (r.nome === antes.nome && r.arg === antes.arg) return // the drawer closed: the stage under it stays as it was
      setCorte(r.nome === 'plantas' && antes.nome === 'visao' && !CALMO ? (r.arg === 'superior' ? 'corte_superior' : 'corte') : null)
      if (r.nome !== antes.nome) setSaindo(antes)
      telaRef.current = r; setTela(r)
    }
    addEventListener('hashchange', mudou)
    return () => removeEventListener('hashchange', mudou)
  }, [])
  useEffect(() => { if (saindo) { const t = setTimeout(() => setSaindo(null), 650); return () => clearTimeout(t) } }, [saindo])
  const detalhes = rota.nome === 'detalhes'
  useEffect(() => { if (detalhes) return setGaveta(true); const t = setTimeout(() => setGaveta(false), 400); return () => clearTimeout(t) }, [detalhes])
  // leave a stage the visitor may have deep-linked into: Back if it was opened in the app, else replace with a fallback
  const sair = (nome, para) => (noApp.current[nome] ? history.back() : location.replace(`#${para}`))
  const fecharDetalhes = useCallback(() => sair('detalhes', tela.nome === 'visao' ? 'visao' : `${tela.nome}/${tela.arg}`), [tela])
  const voltar = () => (detalhes ? fecharDetalhes() : sair(rota.nome, rota.nome === 'ambiente' ? 'plantas/terreo' : 'visao'))

  const ativa = PILULAS.findIndex(([h]) => h.split('/')[0] === rota.nome)

  const conteudo = (r) => {
    if (r.nome === 'visao') return <><Visao abertura={abertura} />{abertura && <Abertura onFim={() => setAbertura(false)} />}</>
    if (r.nome === 'plantas') return <Plantas andar={r.arg || 'terreo'} corte={r === tela ? corte : null} />
    if (r.nome === 'ambiente') return <Suspense fallback={<Espera />}><Ambiente id={r.arg} /></Suspense>
    return null
  }

  return (
    <div className={'app' + (pontos ? '' : ' sem-pontos')}>
      <header className="barra">
        <div className="barra-pilula">
          {/* same slot on every stage, so the name and the tabs never shift: the house mark at home, Back elsewhere */}
          {rota.nome === 'visao'
            ? <span className="redondo sinal"><Icon n="casa" size={20} /></span>
            : <button className="redondo" onClick={voltar} aria-label="Voltar"><Icon n="voltar" size={20} /></button>}
          <a className="marca" href="#visao" aria-label={`${IMOVEL.marca[0]}: visão geral`}>{IMOVEL.marca[0]}</a>
          <nav className="abas pilulas" aria-label="Etapas" style={{ '--i': ativa }}>
            <i className="abas-ind" />
            {PILULAS.map(([h, l, curto], i) => (
              <a key={h} href={`#${h}`} className={i === ativa ? 'on' : ''} aria-current={i === ativa ? 'page' : undefined}>
                <span className="so-pc">{l}</span><span className="so-cel">{curto || l}</span>
              </a>
            ))}
          </nav>
        </div>
        <div className="barra-acoes">
          <button className="vidro chave" role="switch" aria-checked={pontos} onClick={() => setPontos(!pontos)}>Pontos<i /></button>
          <a className="btn btn-claro agendar" href={zap('uma visita')} target="_blank" rel="noreferrer" aria-label="Agendar visita pelo WhatsApp">
            <Icon n="zap" size={18} /><span>Agendar visita</span>
          </a>
        </div>
      </header>

      {/* only a change of stage animates: the first one paints at once (it holds the LCP image). From the hero to the plans the
          cut video starts on the hero's own frame, so that change is a plain fade */}
      <main className="etapas">
        {[saindo, tela].filter(Boolean).map((r) => (
          <section key={r.nome} className={`etapa e-${r.nome}` + (r !== tela ? ' sai' : saindo ? ' entra' : '') + (corte ? ' corta' : '')} aria-hidden={r === tela ? undefined : true}>
            {conteudo(r)}
          </section>
        ))}
      </main>

      {(detalhes || gaveta) && <Detalhes onFechar={fecharDetalhes} saindo={!detalhes} />}

    </div>
  )
}
