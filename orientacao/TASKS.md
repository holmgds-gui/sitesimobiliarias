# Tarefas

Três agentes. Ninguém vê a conversa do outro; a comunicação é só por esta pasta.
- **A** (Claude, arquiteto): planeja, revisa, faz merge na `main` e push. Único que mexe na `main`.
- **B** (Claude, "claude2"): tarefas com julgamento (bugs difíceis, lógica nova).
- **AG** (Antigravity, Gemini): tarefas mecânicas e 100% especificadas.

Antes de começar qualquer sessão: leia `PROXIMA-SESSAO.md` (raiz) e este arquivo.

## Regras
0. **Cada agente trabalha na sua própria worktree** (`git worktree add D:\Claude\wt-<ID> <branch>`), nunca na pasta principal: ela é compartilhada e trocar a branch dela leva junto o trabalho dos outros. A pasta principal fica na `main` (só A).
1. Pegue só tarefa com `dono` = você e status `todo`, e cujo `depende de` já esteja `done`.
2. Crie a branch indicada a partir da `main` atualizada (`git pull`). Mude o status para `doing`.
3. Altere **só** os arquivos de "pode alterar". Precisou de outro? Pare e escreva no handoff, status `blocked`.
4. Rode o comando de validação. Escreva `handoff/<ID>.md` (modelo abaixo). Faça commit na sua branch e `git push -u origin <branch>`. Status `review`.
5. **Não** faça merge na `main`, **não** rode `npm run deploy`.
6. Status `changes`: leia o fim do seu handoff, corrija na mesma branch, volte para `review`.

Status: `todo` > `doing` > `review` > `done` | `changes` | `blocked`

## Modelo de handoff (`handoff/<ID>.md`)
```
# <ID> — <título>
Branch: <nome>   Commits: <hashes>
## O que fiz
## Validação (comando + saída resumida)
## Dúvidas / riscos
## Revisão (A escreve aqui)
```

## Modelo de tarefa
```
## <ID> — <título>
- dono: B | AG
- status: todo
- branch: tarefa/<ID>-<nome>
- depende de: — | <ID>
- pode alterar: <arquivos>
- NÃO tocar: <arquivos>
- comportamento esperado: ...
- validação: <comando> → <o que precisa sair>
```

---

## T1 — Detector de "câmera encarando parede" em vídeo
- dono: AG
- status: done
- branch: tarefa/T1-paredes
- depende de: —
- pode alterar: `ferramentas/paredes.py` (arquivo novo), `orientacao/handoff/T1.md`, status de T1 neste arquivo
- NÃO tocar: todo o resto (`site-sobrado/`, `blender/`, `gravar_apresentacao.py`)
- comportamento esperado:
  - Uso: `D:\Claude\ComfyUI\venv\Scripts\python.exe ferramentas\paredes.py <video.mp4> [--limite 9]`
  - Use só `av` (PyAV) e `numpy`, que já estão nesse venv. Nada de instalar pacote.
  - Para cada quadro: `frame.to_ndarray(format='gray')`, pegue as linhas de `int(0.18*h)` até `int(0.60*h)` e calcule `numpy.std`. Quadro "parede" = std < limite (padrão 9).
  - Junte quadros "parede" consecutivos em trechos, pelo tempo (`frame.time`). Dois trechos separados por menos de 0,5 s viram um. Descarte trechos com menos de 0,3 s.
  - Saída, uma linha por trecho: `76.2-78.9 s  (2.7 s, std min 4.1)`. Última linha: `<N> trechos, <total> s de parede em <duração> s de vídeo`.
  - Arquivo inexistente: mensagem clara e `exit 1`. Sem trechos: imprime só a última linha (`0 trechos ...`).
  - No topo do arquivo, um comentário de 2–3 linhas dizendo para que serve e como usar.
- validação: `D:\Claude\ComfyUI\venv\Scripts\python.exe ferramentas\paredes.py apresentacao.mp4` (o vídeo está na raiz, fora do git) → deve listar trechos que cubram aprox. 76, 95, 121, 126, 133 e 138 s (±2 s). Cole a saída inteira no handoff.

## T2 — Tour: câmera não pode encarar parede
- dono: B
- status: done (coberta pela T3)
- branch: tarefa/T2-camera-parede
- depende de: T1 (para validar; pode começar a investigar antes)
- pode alterar: `site-sobrado/src/App.jsx` (só `percorrer`, `trajeto` e funções auxiliares da câmera), `site-sobrado/src/caminho.js`, `orientacao/handoff/T2.md`, status de T2 neste arquivo
- NÃO tocar: `src/dados.js`, `src/cameras.json`, `src/Cena.jsx`, `src/Secoes.jsx`, `src/styles.css`, `public/` (inclusive `caminhos.json`), `blender/`, `gravar_apresentacao.py`, `ferramentas/`
- comportamento esperado:
  - Contexto: `PROXIMA-SESSAO.md`, "Pendências conhecidas (prioridade)" item 1. Causas prováveis: olhar fixo 3 m à frente (`const u = s + 3 / L`), giro `exp(-dt*9)` em curva logo após porta, chegada virando perto da parede, subida da escada.
  - Em nenhum momento do tour automático a tela fica tomada por parede lisa. Exceção aceitável: interior à noite escuro (justificar no handoff).
  - Continua andando na altura dos olhos (sem voltar ao zoom), passando por portas e escada, e cada parada termina no mesmo enquadramento de `cameras.json`.
  - Duração total do tour no máximo ~15% maior que hoje.
  - De quebra: diga no handoff se os trechos escuros da saída da noite (pendência 2) são parede ou só o interior escuro.
- validação:
  1. `cd site-sobrado; npm run build` sem erro.
  2. Com `npm run dev` rodando: `D:\Claude\ComfyUI\venv\Scripts\python.exe gravar_apresentacao.py http://localhost:5173/ gravacoes/T2.mp4` (rodar na raiz do projeto; a pasta `gravacoes/` fica fora do git, crie se não existir).
  3. `...python.exe ferramentas\paredes.py gravacoes\T2.mp4` → nenhum trecho dentro do tour, salvo a exceção justificada. Cole as saídas de antes e depois no handoff.

## T3 — Tour guiado pela rolagem do mouse (pedido direto do dono, 10/12/2026)
- dono: B
- status: done (merge 417ea8b, no ar na versão 8a21e408)
- branch: tarefa/T3-tour-scroll (sai de tarefa/T2-camera-parede e inclui o rascunho dela)
- depende de: T1
- pode alterar: `site-sobrado/src/tour.js` (novo), `site-sobrado/src/App.jsx`, `site-sobrado/src/dados.js` (só o texto da 1ª parada), `orientacao/handoff/T3.md`, status de T2/T3 neste arquivo
- foge do escopo da T2: o dono pediu para a pessoa não mover a câmera livremente no tour; a rolagem do mouse (ou o dedo) leva a câmera pelo caminho, como um drone, sem atravessar paredes
- NÃO tocar: `cameras.json`, `Cena.jsx`, `Secoes.jsx`, `styles.css`, `public/`, `blender/`, `gravar_apresentacao.py`, `ferramentas/`
- validação: `npm run build`; `gravar_apresentacao.py` + `ferramentas/paredes.py`; gravação só com a roda do mouse → 0 trechos

---
# Fase atual: fotos verticais para o celular (10/12/2026)
Problema: as fotos do tour são 1920×1080. No celular em pé, o site corta as laterais e mostra só ~30° de largura. A Sala de estar vira parede lisa.
Solução: para cada câmera, uma foto vertical com o mesmo olho e alvo e um fov vertical maior. Fórmula única, usada no Blender e no site:
`fovRetrato = min(80, 2·atan(tan(fov/2)·16/9))` em graus (fov = o vertical de `cameras.json`). Exemplos: 60 → 80, 35 → 58,6.

## T4 — Blender: modo `retrato` no render_ambientes.py
- dono: AG
- status: done (merge na main, 10/12/2026)
- branch: tarefa/T4-retrato-render
- depende de: —
- pode alterar: `blender/render_ambientes.py`, `orientacao/handoff/T4.md`, status de T4 neste arquivo
- NÃO tocar: `site-sobrado/` (exceto gerar os jpg em `site-sobrado/public/ambientes/retrato/`), `cameras.json`, `sobrado.blend` (não salvar o .blend)
- comportamento esperado:
  - Novo modo: `F:\Blender\blender.exe -b blender\sobrado.blend -P blender\render_ambientes.py -- retrato [ids] [--amostras 192]`.
  - Igual ao modo `fotos` (andares, exposição, mirar), mas com resolução 1080×1920 e fov = fovRetrato (fórmula acima).
  - Saída: `site-sobrado/public/ambientes/retrato/<id>.jpg`. Pule os ids `planta-*` e `suite-master-andar`.
  - Copie também cada jpg para `blender/renders_originais/retrato/` (originais, para a IA da T6).
  - Atualize o comentário de uso no topo do script com a linha do modo novo.
- validação:
  1. Rode só `retrato sala-de-estar --amostras 64` e confira: o arquivo existe e tem 1080×1920 (`python -c "from PIL import Image; print(Image.open(r'site-sobrado/public/ambientes/retrato/sala-de-estar.jpg').size)"` no python do venv do ComfyUI).
  2. Rode todos com `--amostras 192` (demora; pode rodar em segundo plano). Liste os arquivos e os tempos no handoff.
  - Faça commit dos jpg de `public/ambientes/retrato/` na branch. Os originais em `blender/` ficam fora do git, se o .gitignore já os exclui.

## T5 — Site: usar as fotos verticais no celular em pé
- dono: B
- status: done (merge na main, 10/12/2026)
- branch: tarefa/T5-retrato-site
- depende de: T4 (pode começar com a sala-de-estar da validação 1 da T4)
- pode alterar: `site-sobrado/src/App.jsx`, `site-sobrado/src/dados.js` (um helper de foto/fov, se preciso), `orientacao/handoff/T5.md`, status de T5
- NÃO tocar: `tour.js` (só se for indispensável; explique no handoff), `cameras.json`, `Cena.jsx`, `public/`, `blender/`
- comportamento esperado:
  - Tela em pé (`innerHeight > innerWidth`, decidido ao abrir o tour): cada parada usa o fovRetrato e a foto `/ambientes/retrato/<id>.jpg`. Vale para as `PARADAS` do tour por scroll e para o `voarFoto` do Explorar.
  - Tela deitada: igual a hoje.
  - Se a foto vertical não existir (404), cai na horizontal.
  - A foto vertical tem que encaixar no 3D (mesmo olho, alvo e fov).
- validação: `npm run build`. Grave com `gravar_apresentacao.py` (que já emula celular em pé) e rode `ferramentas/paredes.py` → 0 trechos (a Sala de estar era o último). Cole a saída no handoff.

## T6 — IA de realismo nas fotos verticais
- dono: AG
- status: done parcial (13/21; Antigravity pausado). Ver T6b
- branch: tarefa/T6-retrato-ia
- depende de: T4
- pode alterar: `site-sobrado/public/ambientes/retrato/*.jpg`, `D:\Claude\ComfyUI\rodar_retrato.sh` (novo, fora do git), `D:\Claude\ComfyUI\realismo.py` (só a altura, ver desbloqueio; fora do git), `orientacao/handoff/T6.md`, status de T6
- NÃO tocar: `site-sobrado/src/`, as fotos horizontais, o resto do workflow do `realismo.py` (denoise, ControlNet, prompt)
- desbloqueio (A): no nó `'4'` do `realismo.py`, troque a altura fixa `largura * 9 // 16 // 8 * 8` pela proporção da foto de entrada: `round(largura * h / w / 8) * 8` (abra a imagem com PIL para saber w e h). Para as horizontais o resultado continua 1280×720 (confira com uma horizontal antes). Para as verticais use `--largura 720` (ou o argumento que já existir) → 720×1280.
- comportamento esperado:
  - Copie `D:\Claude\ComfyUI\rodar_ambientes.sh` para `rodar_retrato.sh`, trocando a entrada por `blender/renders_originais/retrato` e a saída por `blender/ia/retrato`.
  - Rode-o (~10 min por foto, em segundo plano). Converta cada png para jpg qualidade 85, com o mesmo nome, em `public/ambientes/retrato/`.
  - Depois, feche o ComfyUI pelo PID (o `kill $SRV` não fecha): `taskkill //F //IM python.exe` só se não houver outro python seu rodando.
- validação: para 3 fotos (sala-de-estar, cozinha, suite-master), monte uma imagem lado a lado (original | IA) em `gravacoes/T6_comparacao.png` e diga no handoff se a IA melhorou ou deformou algo (móveis, linhas retas). Se deformou, não troque aquela foto.

---
# Próxima rodada (10/12/2026)

## T7 — Sala de estar: novo enquadramento
- dono: B (agente Claude via Orca; reatribuída do claude2 em 11/12)
- status: done (merge na main 11/12)
- branch: tarefa/T7-sala-estar
- depende de: — (T6 roda em paralelo; ela só mexe em `public/ambientes/retrato/`. Se a T6 já tiver trocado a `retrato/sala-de-estar.jpg`, a sua versão nova vence: avise no handoff para a T6 refazer só ela com a IA)
- pode alterar: o item `sala-de-estar` de `site-sobrado/src/cameras.json` (só ele), `site-sobrado/public/ambientes/sala-de-estar.jpg`, `site-sobrado/public/ambientes/retrato/sala-de-estar.jpg`, `orientacao/handoff/T7.md`, status de T7
- NÃO tocar: as outras câmeras, `src/*.jsx`, `tour.js`, `caminho.js`, `blender/*.py`, `sobrado.blend`
- comportamento esperado:
  - Hoje a câmera mira uma quina: no celular em pé, metade da foto é parede.
  - Escolha olho e alvo que mostrem o pé-direito duplo, o sofá e a escada (o texto da parada fala disso), em pé (y do olho ≈ chão + 1,55) e no máximo a 0,5 m do olho atual, para o caminho do tour continuar valendo.
  - Para escolher, use `render_ambientes.py -- previa`, ou o modo `fotos`/`retrato` com `--amostras 16` em `--saida` de rascunho.
  - Renderize a final nos dois formatos: `fotos sala-de-estar --amostras 192` e `retrato sala-de-estar --amostras 192`.
  - A horizontal no ar hoje passou pela IA; a nova sai crua. Rode a IA nela (`realismo.py`, como no `rodar_ambientes.sh`, só esta foto) e compare. Fica a que estiver melhor.
- validação:
  1. `npm run build`.
  2. `gravar_apresentacao.py` + `paredes.py` → 0 trechos.
  3. Uma imagem lado a lado (antes | depois, horizontal e vertical) em `gravacoes/T7.png`.

## T8 — Parada "À noite" com foto realista
- dono: B (agente Claude via Orca; reatribuída do claude2 em 11/12)
- status: done (merge na main 11/12)
- branch: tarefa/T8-noite
- depende de: T7 (as duas mexem em cameras.json: comece pela branch da T7 depois do merge)
- pode alterar: `site-sobrado/src/cameras.json` (só acrescentar o item `noite`), `site-sobrado/src/dados.js` (a parada "À noite"), `site-sobrado/src/App.jsx` (só a condição `time === 'dia'` da foto), `blender/render_ambientes.py` (opção de luz noturna), `site-sobrado/public/ambientes/noite.jpg` e `retrato/noite.jpg`, `orientacao/handoff/T8.md`, status de T8
- NÃO tocar: `tour.js`, `caminho.js`, `Cena.jsx`, `sobrado.blend` (não salvar), as outras câmeras e fotos
- comportamento esperado:
  - A última parada do tour ganha uma foto do Cycles à noite (céu da hora azul, `blender/ceu_originais/`, e as luzes internas acesas), no mesmo ponto do 3D, com a foto encaixando no 3D noturno.
  - Veja como o `render_fotos.py` monta a capa ao entardecer, e reaproveite.
  - A foto só aparece quando o horário do site for o da própria foto: o dia para as fotos de dia, a noite para `noite`. Hoje a condição é `time === 'dia'`.
  - Versões horizontal e vertical.
- validação: `npm run build`; a gravação passa no `paredes.py` (a exceção "interior escuro à noite" continua aceita); a foto noturna sobreposta ao 3D noturno, lado a lado, em `gravacoes/T8.png`.

---
# Pedido do dono (10/12/2026): 3D realista + site limpo e didático
Tarefas enviadas pelo A direto aos agentes, pelo Orca. Cada agente roda na própria worktree.

## T9 — 3D realista (iluminação do Cycles assada em lightmaps)
- dono: B (agente Claude via Orca)
- status: done (merge na main 11/12); T9b em review (branch tarefa/T9b-cama)
- branch: tarefa/T9-realismo-3d
- pode alterar: `blender/assar_luz.py` (novo), `src/Cena.jsx`, `public/sobrado.glb`, `public/luz/*`, `orientacao/handoff/T9.md`
- NÃO tocar: `App.jsx`, `tour.js`, `caminho.js`, `Secoes.jsx`, `styles.css`, `dados.js`, `cameras.json`, `public/ambientes/`
- validação: build; comparação foto | 3D antes | 3D depois em 4 pontos; tamanho ≤ ~8 MB; paredes.py

## T10 — Interface limpa e didática (pesquisa de sites + implementação)
- dono: AG (Antigravity via Orca)
- status: done (merge na main, 10/12/2026)
- branch: tarefa/T10-interface
- pode alterar: `App.jsx` (só a interface, não o tour por scroll), `Secoes.jsx`, `styles.css`, textos de `dados.js`, `orientacao/pesquisa-interface.md`, `orientacao/handoff/T10.md`
- NÃO tocar: `Cena.jsx`, `tour.js`, `caminho.js`, `cameras.json`, `public/`, `blender/`
- validação: build; prints antes/depois do celular (390×844) e do desktop (1440×900); contagem de elementos na tela do tour

## T11 — Entrada da casa sem corredor de parede lisa
- dono: B (agente Claude via Orca)
- status: done (merge na main); continuação T11b em review (branch tarefa/T11b-noite, handoff T11b.md)
- branch: tarefa/T11-entrada
- pode alterar: `src/tour.js`, `src/caminho.js`, `ENTRADAS` em `src/dados.js`, `orientacao/handoff/T11.md`
- NÃO tocar: `App.jsx`, `Cena.jsx` (T9), `Secoes.jsx`, `styles.css`, `cameras.json`, `public/`, `blender/`
- validação: build; gravação só pela roda e `gravar_apresentacao.py` + `paredes.py` → 0 trechos dentro do tour (exceção: rua à noite)

## Fila (A inicia depois que a T9 entrar na main, porque mexem no 3D ou no App.jsx)
- T12 — Site mais leve. status: done (11/12): JS inicial 510 → 79 KB gzip; 3D em `src/Palco.jsx`, carregado sob demanda.
- T13 — Vizinhança: casas vizinhas com mais detalhe e folhagem. status: done (11/12, ver `handoff/T13.md`); carros CC0 pendentes (nenhum realista acessível sem chave).
- T6b — feita pelo A (11/12): as 13 fotos verticais com IA (`blender/ia/retrato`, 720×1280) não foram trocadas. O ganho de realismo é sutil (comparação em `gravacoes/T6b_comparacao.png`, sem deformações), mas elas têm 1/3 a menos de resolução que os renders de 1080×1920, e isso pesa mais num celular de tela densa. Refazer com `--largura 1080`, se a IA voltar a ser usada.

## Rodada 13/12 (Antigravity liberado de novo)
- T14 — Prévia no WhatsApp (og:image absoluta, 1200×630) + Lighthouse no celular. Dono: B (Antigravity), branch `tarefa/T14-whatsapp-lighthouse`. status: done
- T15 — IA na foto horizontal da Sala + folha de contatos de todas as fotos. Dono: B (Claude), branch `tarefa/T15-ia-sala`. status: done (conferência feita; IA pulada por RAM)
- Depois: revisão geral do A (celular e PC) e deploy.
- T16 — Corrigir as fotos com defeito apontadas na T15 (IA deformada, verticais mal enquadradas, suites/jardim). Dono: B (Claude), branch `tarefa/T16-fotos`. status: done
- T16 — Fotos: deformações, verticais ruins, enquadramento das suítes/jardim, IA da Sala. status: done (13/12, branch `tarefa/T16-fotos`, ver `handoff/T16.md`).
- T17 — Materiais: madeira esburacada da escada (bar/sala de TV) e faixa na copa da árvore (vista da rua). status: done (13/12, branch `tarefa/T17-materiais`, ver `handoff/T17.md`).
- T18 — Navegação no estilo da referência wearebrand: planta interativa (cartão azul-marinho + hotspots) e visualizador de ambiente em tela cheia (vidro fosco, minimapa, carrossel). Dono: B (Claude), branch `tarefa/T18-navegacao-ref`. status: done (ver `handoff/T18.md`). O corte do drone (item 2) fica com o A.
- T19 — Blender passo a passo (12 etapas: Blockout → Realism), fotos H/V e GLB refeitos. Dono: B (Claude), branch `tarefa/T19-blender`. status: done (13/12, merge e deploy por A).
- T20 — Mídias com o visual da T19 (piscina, reflexo da sala, plantas, vídeo da capa). Dono: B (Claude), branch `tarefa/T20-midias`. status: done (13/12, merge e deploy por A).
- T21 — Transição de corte da casa (vídeo scrub antes da planta). Dono: B (Claude), branch `tarefa/T21-corte`. status: done (13/12, merge e deploy por A).
- T22 — Site no estilo do reel: app de tela cheia em etapas. Dono: C (Claude), branch `tarefa/T22-estilo-reel`. status: done (17/12, merge e deploy por A; ver `handoff/T22.md`).
- T23 — Mídias do app: herói, aproximação aérea, corte do superior. Dono: B (Claude), branch `tarefa/T23-midias-app`. status: done (17/12, merge e deploy por A; ver `handoff/T23.md`).
- T24 — Conferir/corrigir o `drone_celular.mp4` (mesmo bug de recorte central do corte, ver `handoff/T23.md`). Dono: AG (Antigravity), branch `tarefa/T24-drone-celular`. status: done (17/12, merge e deploy por A; ver `handoff/T24.md`).

## Rodada 28/12 — referências Vexos (reels em `referencias/reels2812/`)
- T25 — Interface imersiva no estilo Vexos + checklist de polimento (17 itens) + correções do celular. Dono: B (Claude), branch `tarefa/T25-imersivo`. Spec: `orientacao/spec-T25.md`. status: done (28/12, merge por A; ver `handoff/T25.md`)
- T26 — Blender: panoramas 360° dos cômodos (modo `pano`). Dono: AG (Antigravity), branch `tarefa/T26-pano`. Spec: `orientacao/spec-T26.md`. status: done (28/12, merge por A; T26b em review na branch `tarefa/T26b-pano-centro`, ver `handoff/T26b.md`)
- T27 — Visualizador 360° na etapa Ambientes (`src/Pano.jsx`, botão 360° na doca). Dono: A. status: done (28/12, no ar).
- T28 — 3D do tour mais realista: água, sombras suaves, névoa, noite e vento. Dono: B (Claude), branch `tarefa/T28-realismo-3d`. status: done (28/12, merge por A; pior FPS no PC 95 com o Blender rodando; ver `handoff/T28.md`)
- T29 — Desempenho: vidro opaco em máquina fraca, Lighthouse, correções do 360° e `gravar_apresentacao.py` sem o tour. Dono: B (Claude), branch `tarefa/T29-desempenho`. status: done (28/12, merge e deploy por A; ver `handoff/T29.md`)
- T30 — Mais respiro no celular e no PC; vidro que não desfocava no build corrigido. Dono: B (Claude), branch `tarefa/T29-desempenho` (a mesma da T29). status: done (28/12, merge e deploy por A; ver `handoff/T30.md`)
- T32 — Transições sem perda de nitidez (fotos em alta nas pontas dos vídeos) + pontos para andar dentro do 360°. Dono: B (Claude). status: done (28/12, merge e deploy por A; ver `handoff/T32.md`)
- T31 — Vídeos de transição na mesma resolução das fotos (pedido do dono). Dono: AG, branch `tarefa/T31-videos-hd`. status: done (28/12, merge e deploy por A; ver `handoff/T31.md`)
- T33 — 360°: olho das suítes fora da cama + Suíte 03 ligada no mapa de caminhos (pontos de navegação). Dono: AG, branch `tarefa/T33-suites-360`. status: done (28/12, merge e deploy por A; ver `handoff/T33.md`)
