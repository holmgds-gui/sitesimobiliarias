# Tarefas

Três agentes. Ninguém vê a conversa do outro; a comunicação é só por esta pasta.
- **A** (Claude, arquiteto): planeja, revisa, faz merge na `main` e push. Único que mexe na `main`.
- **B** (Claude, "claude2"): tarefas com julgamento (bugs difíceis, lógica nova).
- **AG** (Antigravity, Gemini): tarefas mecânicas e 100% especificadas.

Antes de começar qualquer sessão: leia `PROXIMA-SESSAO.md` (raiz) e este arquivo.

## Regras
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
- status: review (coberta pela T3: ver handoff/T3.md)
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
- status: review
- branch: tarefa/T3-tour-scroll (sai de tarefa/T2-camera-parede e inclui o rascunho dela)
- depende de: T1
- pode alterar: `site-sobrado/src/tour.js` (novo), `site-sobrado/src/App.jsx`, `site-sobrado/src/dados.js` (só o texto da 1ª parada), `orientacao/handoff/T3.md`, status de T2/T3 neste arquivo
- foge do escopo da T2: o dono pediu para a pessoa não mover a câmera livremente no tour; a rolagem do mouse (ou o dedo) leva a câmera pelo caminho, como um drone, sem atravessar paredes
- NÃO tocar: `cameras.json`, `Cena.jsx`, `Secoes.jsx`, `styles.css`, `public/`, `blender/`, `gravar_apresentacao.py`, `ferramentas/`
- validação: `npm run build`; `gravar_apresentacao.py` + `ferramentas/paredes.py`; gravação só com a roda do mouse → 0 trechos
