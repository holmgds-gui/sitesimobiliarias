# Site de teste: Residência Aurora (sobrado 3D)

## Rodar no seu PC
No PowerShell, dentro desta pasta:

```powershell
npm run dev
```

Abra http://localhost:5173

## Publicar (Cloudflare, grátis)
Endereço atual: https://site-sobrado.site-sobrado.workers.dev

```powershell
npm run deploy
```

## O que o site tem (v4)
- A capa é um vídeo de drone que desce até a casa conforme a página rola.
- O 3D tem sombras assadas nos cantos (AO).

- **Capa:** uma imagem realista renderizada no Blender, com preço, dados principais e botões para o tour. O 3D carrega em segundo plano e só abre em tela cheia quando o visitante clica.
- **Tour 3D guiado:** 8 paradas com texto (aérea, fachada, lazer, térreo, sala por dentro, andar de cima, suíte master e a casa à noite). Tem botões de voltar e avançar e um modo automático.
- **Explorar:**
  - giro e zoom limitados, sem arrastar a casa para fora da tela;
  - ângulos prontos e andares;
  - toque num cômodo para ver a área e a descrição;
  - "Ver por dentro" coloca a câmera na altura dos olhos, e o visitante arrasta para olhar em volta.
- **Dia / Pôr do sol / Noite.**
- **Seções da página:**
  - o imóvel;
  - chamada para o tour;
  - plantas humanizadas, onde clicar num cômodo abre o 3D nele;
  - galeria com tela cheia;
  - ficha técnica;
  - simulador de financiamento (SAC e Price);
  - localização;
  - formulário que abre o WhatsApp com a mensagem pronta;
  - rodapé.
- **Celular:** menu sanduíche, painéis em gaveta embaixo e botão de compartilhar.

## Arquivos
| Arquivo | O que é |
|---|---|
| `src/dados.js` | **Todo o conteúdo do imóvel:** nome, preço, WhatsApp, textos, ficha, paradas do tour e ângulos de câmera. Para outro imóvel, comece por aqui. |
| `src/App.jsx` | Página, capa e o explorador 3D (câmera, tour, cômodos). |
| `src/Cena.jsx` | A casa 3D, o céu, o sol e os pins. |
| `src/Secoes.jsx` | Seções da página (plantas, galeria, simulador, contato...). |
| `src/styles.css` | Visual: creme, serifa Fraunces, terracota. |
| `public/sobrado.glb` | Modelo 3D (2,7 MB), exportado de `../blender/sobrado.blend`. |
| `public/galeria/*.jpg` | Renders do Blender. A `capa.jpg` é a imagem do topo. |
| `public/plantas/*.jpg` | Plantas vistas de cima, renderizadas no Blender. |
| `public/ceu/*` | Para cada horário, um HDR pequeno (luz) e um JPG (fundo). |

## Para trocar antes de mostrar a um cliente
Tudo fica em `src/dados.js`:
- **WhatsApp:** `CONTATO.whatsapp = '5511999999999'` (55 + DDD + número, só dígitos). Enquanto estiver vazio, o WhatsApp abre sem destinatário.
- Nome e CRECI do corretor.
- Preço (hoje é **exemplo**).
- Bairro e proximidades (hoje são **exemplo**).
- Textos.

## Reaproveitar para outro imóvel (modelo)
1. Copie a pasta `site-sobrado` inteira.
2. No Blender, cada cômodo clicável é um plano `room_<Nome>` com as propriedades `nome`, `area` e `andar`. Os grupos `Telhado`, `Superior`, `Terreo` e `Terreno` abrem os andares; `Entorno` é o bairro.
3. Exporte o GLB: glTF binário com Custom Properties ligado, imagens em **WebP** qualidade 80, Draco nível 6, sem câmeras e sem luzes. Esconda antes a coleção `Detalhes_render` (só serve para as fotos) e marque *Visible Objects*.
4. Fotos e plantas: `blender -b sobrado.blend -P ../blender/render_fotos.py`. Vídeo do drone: `render_video.py -- quadros` e depois `-- codificar` (anime a câmera `DroneCam`).
5. Opcional: dar textura de foto real com a IA local (`D:\Claude\ComfyUIealismo.py`). Só na galeria, nunca nas plantas.
6. Troque o conteúdo em `src/dados.js`: textos, `VIEWS` (ângulos) e `TOUR` (paradas).

## Só ferramentas grátis
Blender, Poly Haven (CC0), ComfyUI com Realistic Vision (local) e Cloudflare grátis. O Meshy fica desligado de propósito, porque a API dele é paga.
