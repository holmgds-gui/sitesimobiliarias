# Próxima sessão — leia isto primeiro

Última atualização: 28/12/2026

## Contexto rápido
- Negócio do usuário: sites 3D interativos para imobiliárias. Orçamento ~US$50/mês. Iniciante em Three.js. Fala PT-BR, prefere passos curtos.
- Site de teste (só para aprender): **Residência Aurora** (um sobrado).
- Estilo escolhido: "C claro" com "funções D".
- **Regra do usuário: nada pago.** Só ferramentas grátis (Blender, Poly Haven CC0, Cloudflare grátis). O Meshy fica desligado porque exige uma chave de API paga.
- Nunca digitar chaves de API ou senhas pelo usuário. Não inventar preços.

## Onde estão as coisas
| O quê | Onde |
|---|---|
| Blender 5.3.1 | `F:\Blender` (Blender MCP) |
| Modelo 3D | `F:\Projetos\Imobiliarias\Site para imobiliarias\blender\sobrado.blend` (texturas embutidas) |
| Árvores (atlas) | `blender/tex/arvore_*.png`. HDRs originais em `blender/ceu_originais/` |
| Site | `site-sobrado/`. Conteúdo em `src/dados.js`; página em `src/App.jsx`, `src/Cena.jsx`, `src/Secoes.jsx`, `src/styles.css` |
| Fotos e vídeo (Blender Cycles) | `blender/render_fotos.py` e `blender/render_video.py` (como usar: no topo de cada script) |
| IA local grátis (ComfyUI) | `D:\Claude\ComfyUI` (v0.3.60, Python 3.12, torch-directml). Script `realismo.py` |
| Documentação | `site-sobrado/LEIA-ME.md` (inclui como reaproveitar para outro imóvel) |
| **Site no ar** | https://site-sobrado.site-sobrado.workers.dev |

## Comandos
```powershell
cd "F:\Projetos\Imobiliarias\Site para imobiliarias\site-sobrado"; npm run dev
```
```powershell
cd "F:\Projetos\Imobiliarias\Site para imobiliarias\site-sobrado"; npm run deploy
```

## Estado atual (v7, 10/12/2026): tour por scroll + fotos verticais
- **Trabalho em 3 agentes:** veja `orientacao/TASKS.md` (A planeja, revisa e faz merge/deploy; B = claude2; AG = Antigravity). Cada agente trabalha na sua própria worktree.
- **Tour guiado por scroll (T3):**
  - `src/tour.js` planeja o tour inteiro como um caminho fixo; `pose(t)` dá a câmera no instante t.
  - A roda do mouse (ou o dedo, no celular) leva a câmera por esse caminho como um drone. 1 clique = 1,2 s de caminho.
  - Parar perto de uma parada encaixa nela e mostra a foto. No tour a pessoa não arrasta a câmera; o modo livre é o "Explorar".
  - Botões, pontos, setas e o autoplay andam pelo mesmo caminho.
  - Ao sair de uma parada interna, a câmera primeiro desliza até 1,5 m para frente, depois gira. Era isso que a deixava encarando parede.
  - Teste rápido só com a roda: script no histórico (cópia do `gravar_apresentacao.py` com `WheelEvent`). Em DEV, `window.__trilha` expõe a trilha e o estado da rolagem.
- **Fotos verticais (T4/T5):**
  - `render_ambientes.py -- retrato` gera `public/ambientes/retrato/<id>.jpg` em 1080×1920, com `fovRetrato = min(80, 2·atan(tan(fov/2)·16/9))`.
  - No celular em pé, o site usa essas fotos e esse fov. Sem a foto vertical, volta para a horizontal. A checagem olha o content-type, porque o host responde 200 com o index.html.
  - A IA nas verticais é a T6, em andamento.
- **Ideia guardada:** o usuário tem 4,5 créditos no Higgsfield (vídeo = 35, imagem = 0,75). Não gastar sem os vídeos de referência que ele mencionou.
- **No ar:** versão 58e5c57b.

## v10 (28/12/2026): estilo Vexos, 360°, sem Tour 3D
- **Referências:** 6 reels novos em `referencias/reels2812/` (análise no `Guia de design - referencias dos reels.md`). Modelo: Vexos (imagem de borda a borda, vidro, 360° por cômodo, transições de cinema; tudo pré-renderizado).
- **No ar (versão ca2b69ad):**
  - T25/T30: interface imersiva (vidro escuro, acento `#ffb27d`, títulos Marcellus), respiro no celular (2 blocos no rodapé) e no PC.
  - T26/T26b/T33 + T27/T32: 17 panoramas 360° (`render_ambientes.py -- pano`, olho no centro do cômodo, fora de móveis) em `public/ambientes/pano/` (+ `m/` 2048 px), `src/panos.json`; visualizador `src/Pano.jsx` (botão 360° na doca) com pontos para andar entre cômodos.
  - **Tour 3D removido** (pedido do dono): Palco/Cena/tour.js ficam no repo, fora do pacote. JS inicial ~80 KB gzip.
  - T31: vídeos de transição na resolução das fotos (aproximação 2560×1440 / 1080×1920; cortes 1920×1080 / 1280×720, GOP 24). **Os .mp4 são ignorados pelo git:** depois de um render, copie-os da worktree para `site-sobrado/public/video/` antes do deploy. T32: fotos em alta nas pontas dos vídeos.
  - T29: vidro opaco em máquina fraca; Lighthouse mobile 99–100.
- **Ferramenta:** `ferramentas/prints_etapas.py <url> <saida.jpg> cel|pc` (celular emulado de verdade via CDP; `--window-size` do Edge não emula celular).
- **Orca:** repo id `a3669cc8…` (o `b389f93f` é a cópia antiga do D:). Antigravity com `--model gemini-4-hydrogen`.
- **Prazo estimado (respondido ao dono):** casa com fotos e plantas reais ≈ 1 dia; a 1ª ≈ 1,5–2 dias (separar o que é do sobrado: cameras.json, comodos.json, vídeos); com modelagem no Blender +2–4 dias.
- **Pendências:** testar em celular real e Safari; vídeos maiores no 4G (abertura do celular 3,6 MB); fazer o template para um 2º imóvel real.

## Onde fica tudo (desde 13/12/2026, no SSD M.2 F:)
- Projeto (repo git): `F:\Projetos\Imobiliarias\Site para imobiliarias` (no Orca: repo `a3669cc8…`). O antigo `D:\Claude\Site para imobiliarias` é só **cópia de segurança**: não use.
- ComfyUI: `F:\Projetos\Ferramentas\ComfyUI`. Vigia de temperatura: `F:\Projetos\Ferramentas\pc-temp`. `D:\Claude\ComfyUI` e `D:\Claude\pc-temp` são links (junções) para eles, então caminhos antigos continuam funcionando.
- Blender: `F:\Blender\blender.exe`. Os scripts do `blender/` agora acham a raiz do repo sozinhos (`__file__`), e funcionam em qualquer worktree.

## v9 (13/12/2026): prévia no WhatsApp, fotos corrigidas
- T14 (Antigravity): og:image absoluta 1200×630 (`public/galeria/og.jpg`), favicons, robots.txt; Lighthouse mobile 99–100 nas 4 categorias.
- T15–T17: fotos conferidas uma a uma; suítes, jardim, closet, área gourmet e vista aérea reenquadradas (campo opcional `retrato` no cameras.json); madeira do pilar/escada e copa da árvore corrigidas no .blend. A IA na Sala foi testada e rejeitada (borrava).
- Antigravity liberado de novo (13/12).

## v8 (11/12/2026): 3D realista, site leve
- **Lightmaps do Cycles (T9/T9b):** `blender/assar_luz.py` assa a luz de dia e de noite (2048 px) em `public/luz/*.webp`; `Cena.jsx` aplica como lightMap. As cadeiras de jantar do Poly Haven ficam fora do atlas: o unwrap delas sujava as outras ilhas (como detectar está no handoff T9b). N8AO 1.2.
- **3D sob demanda (T12):** a parte 3D (Canvas, tour por scroll e interface do tour) fica em `src/Palco.jsx`, carregado com React.lazy quando o navegador fica ocioso, perto do #tour ou no clique. O JS inicial tem 79 KB gzip.
- **Sala nova (T7) e foto à noite (T8/T7b):** `noite.jpg`, que só aparece no horário Noite.
- **Infra do PC:**
  - vigia de temperatura em `D:\Claude\pc-temp\vigia.ps1`: roda desacoplado com Start-Process; a partir de 86 °C, ciclos de 5 min de pausa e 10 min rodando; a 92 °C, pausa imediata;
  - RAM curta (16 GB): rode o Blender e o ComfyUI desacoplados, um job pesado por vez, só na GPU (nunca `--cpu`).
- **Agentes:** o A coordena pelo Orca (repo `b389f93f…`). O Antigravity está pausado (sem cota).

## Estado anterior (v5, 09/12/2026): tour híbrido 3D + fotos
- **Tour híbrido (aprovado pelo usuário):** 13 paradas. Em cada parada a câmera 3D voa até o ponto exato de uma foto do Blender (mesmo olho, alvo e fov vertical) e a foto aparece por cima, com "Imagem realista". Quando a pessoa arrasta a tela, volta ao 3D (evento `controlstart`).
- **Câmeras das fotos:** `site-sobrado/src/cameras.json` é usado pelo site e pelo `blender/render_ambientes.py`. 24 fotos: 17 cômodos (fov 60–72) e 7 vistas (fov 35, modo casa/terreo/superior).
  - Renderizar: `F:\Blender\blender.exe -b sobrado.blend -P render_ambientes.py -- fotos [ids] [--amostras 192]` → `site-sobrado/public/ambientes/<id>.jpg`. Modo `previa` = 4 cantos por cômodo para escolher.
  - Originais em `blender/renders_originais/ambientes/`.
- **Lavanderia sem foto:** é um corredor de 1 m, e nenhum ângulo ficou bom. Está em `SEM_INTERIOR`.
- **IA de realismo:** `D:\Claude\ComfyUI\rodar_ambientes.sh` sobe o ComfyUI, roda `realismo.py` em todas as fotos (saída em `blender/ia/ambientes/*.png`) e desliga. Leva ~10 min por foto. Comparar com os originais antes de trocar no site (converter para jpg com o mesmo nome).
- **Móveis novos no Blender:** banheiros, closets, lavanderia, abajures, escritório. Objetos com a prop `mov`=1 são filhos de Terreo/Superior. Os itens só de render ficam na coleção `Detalhes_render`.
- **Vídeo de apresentação:** `gravar_apresentacao.py [url] [saida.mp4]`, rodando com o python do venv do ComfyUI. Usa Edge headless e emula celular.

- **Caminho natural da câmera (v6):** a câmera não faz mais zoom. Ela anda na altura dos olhos pelas portas e pela escada.
  - O mapa de onde dá para andar é gerado por `blender/caminhos.py` → `public/caminhos.json` (grade de 0,2 m, até 2 alturas de piso por célula). Rodar de novo sempre que mudar móveis ou paredes (~4 min).
  - `src/caminho.js` faz o A* (preferindo o meio das passagens) e simplifica a rota. `percorrer`/`trajeto` no App.jsx animam:
    - dentro → dentro: anda;
    - fora → dentro: entra pela entrada mais próxima (`ENTRADAS` em dados.js);
    - planta em corte → dentro: desce pelo corte;
    - fora → fora: arco por cima dos telhados.
  - O tour automático e o gravador esperam a chegada (`data-chegada` no .palco).
  - O Jardim fica atrás de vidro: a rota vai até o vidro e atravessa.
  - Corrigido no modelo: o guarda-corpo de vidro fechava a saída da escada; abri 1 m para o corredor.

- **Tour reordenado (v6, pedido do usuário):** 11 paradas, seguindo a casa a pé:
  vista aérea → fachada → estar → TV → cozinha/jantar → gourmet → piscina/deck → (sobe a escada) → suíte master → closet → banho master → à noite.
  - As plantas em corte saíram do tour; o texto delas foi para as paradas.
  - O tour fica em `TOUR`, em `src/dados.js`.
- **Vizinhos melhorados:** materiais variados (areia, concreto, grafite: `TINT` em Cena.jsx) e caixilhos escuros (`Entorno_caixilho_viz`).
- **IA no drone e nas vistas (feito):**
  - `D:\Claude\ComfyUI\rodar_drone.sh` passa a IA nos 120 quadros (960 px, denoise 0,25, retomável). Leva cerca de 2 min por quadro.
  - Para montar o vídeo: `blender -b -P render_video.py -- codificar --pasta video_quadros_ia`.
  - As 4 vistas `vista-*` passaram pela IA (com os vizinhos novos) e foram ampliadas para 1920×1080 em `public/ambientes`.
- **Como achar trechos em que a câmera encara a parede:**
  1. Gravar com `gravar_apresentacao.py`.
  2. Medir o desvio-padrão da faixa 18–60 % da altura de cada quadro; abaixo de 9 = parede lisa (script de exemplo no histórico).
  3. Para diagnosticar, raycast no Blender a partir do olho e da direção da câmera.
  - O painel do navegador do app, quando oculto, não roda a animação (rAF parado). Por isso teste pela gravação no Edge.

### Armadilhas do Blender
- Os planos room_* marcam o centro das paredes, e a face real fica 7–12 cm para dentro. Use raycast antes de encostar objetos.
- O piso de madeira usa displacement real, então pisos sobrepostos ficam a +0,02 m.
- Objetos de `caixa()` têm a origem no (0,0,0): recentralize antes de girar.
- Exportar o GLB: esconder Detalhes_render, DroneCam, DroneAlvo e hanging_picture_frame_01, e zerar a subdivisão (`sub`) das roupas. O GLB tem 4,1 MB.
- Com o ComfyUI usando a GPU, o OIDN da GPU fica sem memória. Por isso `render_ambientes.py` faz o denoise na CPU.

### Pendências conhecidas (prioridade)
1. **Câmera encarando parede no tour novo.** A última gravação (171 s, depois de reordenar) mostra parede lisa em ~76, 95, 121, 126, 133 e 138 s. Prováveis causas:
   - curvas logo depois de portas: o olhar mira 3 m à frente (`const u = s + 3 / L` em `percorrer`), e o giro usa `exp(-dt*9)`;
   - a chegada vira para o enquadramento final já perto de uma parede;
   - na subida da escada, o olhar fica rente à parede.
   - Ideias para corrigir:
     - olhar para o próximo ponto da rota em vez de 3 m fixos;
     - nas curvas fechadas, reduzir a velocidade;
     - ou afastar a rota das paredes (aumentar a penalidade de `folga` em caminho.js).
   - Conferir de novo regravando o vídeo. Ainda não mandei este vídeo ao usuário.
2. Na saída da noite (banho → rua), há trechos escuros; não confirmei se é parede ou só o interior à noite.
- (feito) As fotos com IA já estão no site. Plantas e suíte master vista de cima continuam sem IA, como renderizadas.
- Casas vizinhas: volumes simples, mas agora com materiais e caixilhos. Faltam carros (o Sketchfab precisa da chave do usuário).
- A parada "À noite" não tem foto.
- No celular em pé, as fotos internas ficam bem recortadas nas laterais (fov vertical fixo).

## Detalhes técnicos que evitam retrabalho
- **Coordenadas:** three x = blender x − 15; three z = −(blender y) + 7,5.
- **Exportar o GLB:**
  - export_extras, imagens WEBP com qualidade 80, Draco nível 6, sem câmeras e sem luzes;
  - redirecionar o stdout para não gerar um log gigante.
- O EffectComposer desliga o tone mapping, por isso existe `<ToneMapping mode={AGX}/>` no composer.
- **Árvores:** malha `arvore_card` (3 planos cruzados). O alphaTest e o DoubleSide são ligados no JS (`styleMaterials`).
- **Planta humanizada:** render ortográfico do terreno inteiro. Posição dos pontos clicáveis: u=(x+15)/30, v=(z+7,5)/15.
- O npx @gltf-transform foi bloqueado pela permissão automática. Por isso o WebP sai do próprio Blender.

## v4: realismo de "vídeo pronto" (09/12/2026)
- **Capa:** o vídeo do drone desce até a casa conforme a pessoa rola a página (`/video/drone.mp4`, 4 MB, e `drone_celular.mp4`, 1,8 MB). Com "reduzir movimento" ligado, fica a foto parada.
- **Fotos e plantas:** renderizadas no Cycles (GPU, 256 amostras), com móveis novos, tecido de linho, pendentes, vasos, grama 3D, arbustos e o chão sumindo no horizonte.
- **IA local:** `realismo.py` faz img2img com ControlNet tile e denoise 0,35 (cerca de 8 min por foto na RX 6750 XT). Só nas fotos da galeria, nunca nas plantas. Saída em `blender/ia/`.
- **3D do site:** sombras de cantos assadas (AO, textura `ao_casa` em 1024 px, UV "ao"). GLB com 3,3 MB.
- **Coleção `Detalhes_render`:** só entra nas fotos. Na exportação, esconda os objetos dela, além de DroneCam e DroneAlvo, e use `use_visible=True`; excluir a coleção não basta.
- **Para refazer tudo:**
  ```bash
  blender -b sobrado.blend -P render_fotos.py -- capa aerea fachada piscina interior terreo superior
  blender -b sobrado.blend -P render_video.py -- quadros
  blender -b -P render_video.py -- codificar
  ```
- O Cloudflare não responde a pedidos Range, e sem eles o vídeo não avança quando a página rola. Por isso o `Filme` (App.jsx) baixa o vídeo inteiro e toca a cópia da memória (blob).
- Deploy desta versão: ce9d62c4-a160-4abc-b152-81c6131ad232. Testado no ar no celular (375 px); console sem erros.
- O ComfyUI novo não aceita mais `--directml`; por isso está fixado na v0.3.60.
- **Créditos:** todos os assets são CC0 do Poly Haven (rough_linen, marble_01, modern_ceiling_lamp_01, ceramic_vase_01/02, grass_medium_01, shrub_04, Jacaranda, HDRs).
- **Faltou:**
  - carros, porque o Poly Haven não tem e o Sketchfab exige a chave do usuário;
  - as casas vizinhas, que continuam como blocos simples.

## Pendências
0. Ver "Pendências conhecidas (prioridade)" acima.
1. **WhatsApp:** feito (5541998517050, DDD 41), em `CONTATO.whatsapp`.
2. **Dados de exemplo para trocar:** preço, bairro, proximidades, nome do corretor e CRECI (todos em `dados.js`).
3. **Visual:** as casas vizinhas ainda são blocos e não há carros.
4. **Peso:**
   - o JS tem 1,6 MB (500 KB gzip); dá para separar o 3D num import dinâmico;
   - KTX2 é opcional.
5. **Próximo do negócio:** testar o modelo (`dados.js`) com um segundo imóvel.

## Últimas ações (sessão de 09/12/2026, noite)
- Todas as pendências da v2 resolvidas (itens 2 a 6 antigos). O item 1, o WhatsApp, depende do número.
- Redesign completo, com referências de sites de imóveis (Awwwards real estate, listas de melhores sites imobiliários, Apto e Imovelweb).
- Deploy feito (versão b638d51c-0217-40a9-80db-0f468100729f). Testado no ar, no desktop e no celular (375 px); console sem erros.

## Últimas ações (09/12/2026, fim do dia)
- Pedido do usuário: "ao invés de zoom in e zoom out, faça com que a câmera ande um caminho natural para ir para outro local/cômodo". Feito (v6, acima) e publicado.
- O usuário aprovou reordenar o tour para caminhar em sequência. Feito e publicado, mas sobraram trechos encarando parede (pendência 1).
- Vídeo do drone com IA e vistas externas com IA: publicados e enviados ao usuário.
- O servidor do ComfyUI ficou aberto no PC: o `kill $SRV` do script não o encerra. Fechar pelo Gerenciador de Tarefas.
- O usuário acompanha pelo celular (Remote Control): mandar vídeos com SendUserFile e mini-relatórios em PT-BR.
