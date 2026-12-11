# T9b — Cama da suíte master e AO do pós-processamento
Branch: tarefa/T9b-cama   Commits: este

## O que fiz
- **Causa real da cama (e de outros pontos da casa):** as 4 cadeiras de jantar (`dining_chair_02*`, modelo do Poly Haven) quebravam o atlas.
  - O unwrap delas gerava ilhas que cobriam cerca de metade do atlas cada uma (8,1 de 8,9 milhões de px² de UV eram das cadeiras).
  - Os triângulos delas eram assados por cima das ilhas de outros objetos. Por isso o peseiro saía marrom-escuro com a lateral preta, e o topo do colchão escuro.
  - Medi assim: amostrei o mapa no próprio bake, na UV de cada face. Saíam valores incoerentes, como o fundo do colchão mais claro que o topo. Depois, área de UV ÷ área real por face.
  - Descartei antes: normais, escala negativa, oclusão (raycast) e UV diferente na cópia unida (comparei face a face).
- `blender/assar_luz.py`:
  - **As cadeiras saem do atlas.** Ficam só com luz em tempo real, como eram antes da T9 (madeira escura, quase não se nota). Tentei aplicar os modificadores delas antes do unwrap e não resolveu.
  - **Margem do atlas de 8 para 4 px** (2 px na versão 1k do celular; sem mipmaps, o bilinear não precisa de mais, e o borrão de 2 px não atravessa).
    - Sem as cadeiras e com a margem menor, a densidade real foi de 8,4 para **4,8 cm/texel**.
    - O "2,3 cm/texel" que o log da T9 mostrava estava inflado pelas cadeiras. Na prática a T9 tinha ~7,5 cm/texel e sobreposições.
  - A cópia unida agora tem as mesmas duas camadas de UV (`UVMap`, `luz`) em todos os objetos, porque o `join` junta as camadas por posição. Isso não era a causa, mas evita o mesmo erro com outro modelo.
  - O bevel (o "shortcut" da T9) não era o problema. Removi o comentário.
- `site-sobrado/src/App.jsx` (só a linha do N8AO): `intensity` de 2.4 para **1.2**.
  - Comparei 2.4, 1.2 e 0 nos 4 pontos (`gravacoes/T9b/ao*_*.png`). Com o lightmap, a diferença é pequena: o 0 perde o contato das cadeiras (que não têm lightmap) com o chão, e o 2.4 escurece os cantos duas vezes. Fiquei com o meio.
- Lightmaps e GLB assados de novo (2048 px, 4×128 amostras): GLB 4.475 KB, `dia.webp` 505 KB, `noite.webp` 485 KB.

## Validação
1. `npm run build` → `✓ built in 5.88s`.
2. `gravacoes/T9b_comparacao.png` (só na worktree): foto | antes (T9 no ar) | depois.
   - Suíte master: o edredom ficou branco e o peseiro bege, como na foto, sem a faixa preta.
   - Também cozinha/jantar, sala de estar e fachada: as paredes e o teto da cozinha ficaram mais limpos.
3. Tamanho total: **5,5 MB no desktop** (GLB 4,5 + mapas 1,0), **4,9 MB no celular**. Na T9: 5,9 e 5,2 MB.
4. FPS no desktop (RX 6750 XT, Edge headless, 1600×900, AO 1.2): 82–93 fps nas 5 paradas. O 140 da T9 foi medido com a GPU livre; o número varia com o que mais estiver na GPU.

## Dúvidas / riscos
- Se outro modelo do Poly Haven entrar na casa, o unwrap pode quebrar do mesmo jeito.
  - Sinal: o log mostra cm/texel muito menor que o esperado.
  - Checagem: área de UV ÷ área real por objeto. Esses objetos saem do atlas, como as cadeiras.
- Não rodei de novo o `gravar_apresentacao.py` + `paredes.py`: a tarefa pedia só a comparação e o build. Só mudou a luz assada, não as câmeras.

## Revisão (A escreve aqui)
OK (A). Merge na main. Cama corrigida, N8AO 1.2 aprovado.
