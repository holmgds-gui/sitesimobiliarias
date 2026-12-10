// Tudo o que muda de um imóvel para outro fica aqui: textos, preço, contato, tour e câmeras.
// Para reaproveitar o site em outro imóvel, troque este arquivo, o modelo (public/sobrado.glb) e as imagens.

export const IMOVEL = {
  nome: 'Residência Aurora',
  marca: ['Aurora', 'Residências'],
  tipo: 'Sobrado contemporâneo',
  bairro: 'Jardim das Acácias', // exemplo: troque pelo bairro real
  cidade: 'Sua cidade',
  status: 'Lançamento',
  resumo: 'Sobrado contemporâneo com pé-direito duplo, jardim suspenso e piscina, em terreno de 30 × 15 m.',
  preco: 1890000, // valor de exemplo para o simulador; troque pelo real
  terreno: 450,
  suites: 4,
  vagas: 3,
  pavimentos: 2,
}

// WhatsApp do corretor: só números, com 55 + DDD. Vazio = o visitante escolhe o contato no WhatsApp.
export const CONTATO = {
  whatsapp: '5541998517050',
  corretor: 'Seu nome · Corretor de imóveis',
  creci: 'CRECI 00000-F',
  email: '',
}

export const whatsapp = (texto) =>
  `https://wa.me/${CONTATO.whatsapp}?text=${encodeURIComponent(texto)}`
export const zap = (assunto) => whatsapp(`Olá! Tenho interesse na ${IMOVEL.nome} e quero saber mais sobre: ${assunto}.`)

export const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 })
export const m2 = (n) => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })

export const DIFERENCIAIS = [
  ['pe', 'Pé-direito duplo', 'Sala de estar com 5,8 m de altura e vista para o escritório.'],
  ['piscina', 'Piscina com deck', 'Piscina em L com deck de madeira e espreguiçadeiras.'],
  ['gourmet', 'Área gourmet', 'Ilha com cooktop e mesa, aberta para a piscina.'],
  ['folha', 'Jardim suspenso', 'Jardim no andar de cima, sobre a garagem.'],
  ['cama', '4 suítes', 'Três no andar superior, uma no térreo. Master com closet.'],
  ['carro', '3 vagas cobertas', 'Garagem coberta com acesso direto à casa.'],
]

export const FICHA = [
  ['Tipo', 'Casa em sobrado, 2 pavimentos'],
  ['Terreno', '450 m² (30 × 15 m)'],
  ['Suítes', '4 (1 master com closet)'],
  ['Vagas', '3 cobertas'],
  ['Lazer', 'Piscina, deck e área gourmet'],
  ['Destaques', 'Pé-direito duplo, jardim suspenso, bar e adega'],
  ['Escritório', 'Sim, no andar superior'],
  ['Situação', 'Lançamento (site de demonstração)'],
]

export const ACABAMENTOS = [
  'Piso de madeira nas áreas internas',
  'Ripado de madeira na fachada',
  'Esquadrias com vidro do piso ao teto',
  'Área externa em piso de pedra',
  'Paredes em reboco texturizado branco',
]

// Proximidades: exemplo. Troque pelos lugares reais do bairro.
export const PROXIMIDADES = [
  ['Escola', '5 min'],
  ['Supermercado', '4 min'],
  ['Parque', '8 min'],
  ['Hospital', '12 min'],
  ['Centro', '15 min'],
]

export const DESC = {
  'Suíte Master': 'Closet e banho privativos, com saída para a sacada da fachada.',
  'Closet Master': 'Closet amplo ligado à suíte master.',
  'Banho Master': 'Banheiro da suíte master.',
  'Suíte 02': 'Closet e banheiro próprios, com saída para a sacada lateral.',
  'Suíte 01': 'Closet e banheiro próprios, voltada para a sacada.',
  'Closet 01': 'Closet e banho da suíte 01.',
  Escritório: 'Com vista para a sala de pé-direito duplo.',
  Jardim: 'Jardim suspenso sobre a garagem.',
  'Área Gourmet': 'Ilha com cooktop, mesa de jogos e acesso direto à piscina.',
  Cozinha: 'Cozinha com ilha, integrada à sala de jantar.',
  'Sala de Jantar': 'Integrada à cozinha e à área gourmet.',
  'Bar e Adega': 'Entre a cozinha e as salas, ao lado da escada.',
  'Sala de TV': 'Integrada à sala de estar.',
  'Sala de Estar': 'Pé-direito duplo, com lavabo ao lado.',
  'Suíte 03': 'Suíte no térreo, com banheiro.',
  Lavanderia: 'Com acesso pela lateral da casa.',
  Garagem: 'Vagas cobertas para três carros.',
  'Piscina e Deck': 'Piscina com deck de madeira, ao lado da área gourmet.',
}
// cômodos sem "ver por dentro" (abertos ou pequenos demais para a câmera)
export const SEM_INTERIOR = ['Lavanderia'] // a 1 m corridor: no viewpoint shows it well

// photo cameras shared with blender/render_ambientes.py: each photo matches its 3D view exactly
import CAMERAS from './cameras.json'
export const CAMS = Object.fromEntries(CAMERAS.map((c) => [c.id, c]))
// phone held upright: the same photo cameras rendered 1080×1920 with a wider vertical fov (render_ambientes.py "retrato")
export const fovRetrato = (fov) => Math.min(80, 2 * Math.atan(Math.tan((fov * Math.PI) / 360) * 16 / 9) * 180 / Math.PI)
export const fotoUrl = (id, retrato) => `/ambientes/${retrato ? 'retrato/' : ''}${id}.jpg`
// ids that have an upright photo; the host answers missing files with index.html (200), so check the type
export const checarRetratos = () => Promise.all(CAMERAS.map((c) => fetch(fotoUrl(c.id, true), { method: 'HEAD' })
  .then((r) => r.ok && r.headers.get('content-type')?.startsWith('image/') && c.id, () => false)))
  .then((ids) => new Set(ids.filter(Boolean)))
export const idDe = (nome) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ /g, '-')
// where walks into the house start and end (three.js coords, eye height): the front walk by the street, and the pool deck
export const ENTRADAS = [[13, 1.55, 0], CAMS['piscina-e-deck'].eye]
export const FOTO_VISTA = { aerea: 'vista-aerea', fachada: 'vista-fachada', rua: 'vista-rua', piscina: 'vista-piscina' }
// fora da soma de área interna
export const AREA_EXTERNA = ['Jardim', 'Piscina e Deck']

// renderizadas no Blender (Eevee). A primeira também é a capa do site.
export const GALERIA = [
  ['/galeria/capa.jpg', 'Fachada ao entardecer'],
  ['/galeria/aerea.jpg', 'Vista aérea'],
  ['/galeria/interior.jpg', 'Sala de jantar e cozinha'],
  ['/galeria/piscina.jpg', 'Piscina e deck'],
  ['/galeria/fachada.jpg', 'Fachada vista da rua'],
]

// plantas humanizadas: renderizadas de cima no Blender, cobrindo o lote inteiro (30 × 15 m)
export const PLANTAS = [
  ['Térreo', '/plantas/terreo.jpg'],
  ['Superior', '/plantas/superior.jpg'],
]
export const LOTE = { x: 30, z: 15 } // tamanho do lote em metros (a cena tem o centro do lote na origem)

// câmeras: [olho x, y, z, alvo x, y, z]. A rua fica em +x, a garagem em -z e a piscina em -x.
export const VIEWS = {
  intro: [140, 120, 160, 0, 0, 0],
  hero: [46, 19, 24, 0, 2, -1],
  aerea: [44, 36, 18, 0, 0, -1],
  fachada: [31, 3.2, 1, 6, 3.8, -3.5],
  rua: [24, 1.7, 9, 8, 3.8, -1],
  piscina: [-15.5, 20.5, 18, -9.5, 0.5, 3],
  planta: [12, 29, 18, 0, 0, -0.5],
}
export const VIEW_LABELS = [['aerea', 'Aérea'], ['fachada', 'Fachada'], ['rua', 'Rua'], ['piscina', 'Piscina']]
export const MODES = [['casa', 'Casa inteira'], ['superior', 'Andar superior'], ['terreo', 'Térreo']]

// horários: céu (Poly Haven, CC0), sol e o quanto as luzes acendem.
// luz = HDR pequeno só para iluminar; fundo = o mesmo céu em JPG, bem mais leve.
export const TIMES = {
  dia: { label: 'Dia', luz: '/ceu/dia_luz.hdr', fundo: '/ceu/dia_fundo.jpg', sun: [34, 40, 18], color: '#fff1dc', sunI: 3.6, env: 0.5, bg: 1, hemi: 0.12, fog: '#d9e0e6', glow: 0 },
  por: { label: 'Pôr do sol', luz: '/ceu/por_do_sol_luz.hdr', fundo: '/ceu/por_do_sol_fundo.jpg', sun: [-40, 16, 32], color: '#ffb47e', sunI: 3.8, env: 0.5, bg: 0.95, hemi: 0.18, fog: '#e7cdb4', glow: 0.35 },
  azul: { label: 'Noite', luz: '/ceu/hora_azul_luz.hdr', fundo: '/ceu/hora_azul_fundo.jpg', sun: [-30, 18, -30], color: '#9fb4ff', sunI: 0.3, env: 0.16, bg: 0.6, hemi: 0.06, fog: '#2c3450', glow: 1 },
}

// tour guiado: cada passo leva a câmera, abre o andar certo e destaca os cômodos
export const TOUR = [
  {
    titulo: 'Bem-vindo à Residência Aurora',
    texto: 'Um sobrado contemporâneo de dois pavimentos, num terreno de 30 × 15 m. Role o mouse (no celular, arraste o dedo) para fazer a visita, como um drone.',
    foto: 'vista-aerea', mode: 'casa',
  },
  {
    titulo: 'Fachada',
    texto: 'Ripado de madeira, vidro do piso ao teto e garagem coberta para três carros. Em cima da garagem fica o jardim suspenso. Vamos entrar.',
    foto: 'vista-fachada', mode: 'casa', rooms: ['Garagem'],
  },
  {
    titulo: 'Sala de estar',
    texto: 'O térreo é todo integrado: salas de estar, TV e jantar, cozinha com ilha, bar e adega, sem paredes entre eles.',
    interior: 'Sala de Estar',
  },
  {
    titulo: 'Sala de TV',
    texto: 'O pé-direito duplo deixa a sala clara e ampla, com a escada de madeira levando ao andar de cima.',
    interior: 'Sala de TV',
  },
  {
    titulo: 'Cozinha e jantar',
    texto: 'Ilha com banquetas, mesa para seis e pendentes sobre o tampo de quartzo.',
    interior: 'Sala de Jantar',
  },
  {
    titulo: 'Área gourmet',
    texto: 'Bancada, mesa e a piscina a poucos passos.',
    interior: 'Área Gourmet',
  },
  {
    titulo: 'Piscina e deck',
    texto: 'A piscina em L tem deck de madeira e fica colada à área gourmet. Tudo no nível do térreo. Agora, vamos subir.',
    interior: 'Piscina e Deck',
  },
  {
    titulo: 'Suíte master',
    texto: 'No andar de cima ficam três suítes, o escritório e o jardim suspenso; com a suíte do térreo, são quatro. A master tem cama king e janela em faixa sobre a cabeceira.',
    interior: 'Suíte Master',
  },
  {
    titulo: 'Closet',
    texto: 'Armários abertos com cabideiros, prateleiras, gaveteiros e ilha central.',
    interior: 'Closet Master',
  },
  {
    titulo: 'Banho master',
    texto: 'Bancada suspensa de madeira, espelho iluminado, vaso suspenso e box amplo.',
    interior: 'Banho Master',
  },
  {
    titulo: 'À noite',
    texto: 'Com as luzes acesas, a casa ganha outro clima. Gostou? Agende uma visita ou explore livremente.',
    cam: VIEWS.hero, mode: 'casa', time: 'azul', fim: true,
  },
]
