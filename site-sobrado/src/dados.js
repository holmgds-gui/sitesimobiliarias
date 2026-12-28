// Tudo o que muda de um imóvel para outro fica aqui: textos, preço, contato, tour e câmeras.
// Para reaproveitar o site em outro imóvel, troque este arquivo, o modelo (public/sobrado.glb) e as imagens.

export const IMOVEL = {
  nome: 'Residência Aurora',
  marca: ['Aurora', 'Residências'],
  tipo: 'Sobrado contemporâneo',
  bairro: 'Jardim das Acácias', // exemplo: troque pelo bairro real
  cidade: 'Sua cidade',
  status: 'Lançamento',
  resumo: 'Pé-direito duplo, jardim suspenso e piscina em dois pavimentos integrados.',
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

export const FICHA = [
  ['Tipologia', 'Sobrado contemporâneo, 2 pavimentos'],
  ['Terreno', '450 m² (30 × 15 m)'],
  ['Dormitórios', '4 suítes (3 superiores, 1 térrea)'],
  ['Garagem', '3 vagas cobertas'],
  ['Ambientes', 'Estar, TV, jantar, gourmet, bar/adega e escritório'],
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
// an upright photo may frame its own view: the optional "retrato" block of a camera overrides eye/alvo/fov/exposicao
export const camDe = (id, retrato) => retrato && CAMS[id].retrato ? { ...CAMS[id], ...CAMS[id].retrato } : CAMS[id]
// ids that have an upright photo; the host answers missing files with index.html (200), so check the type
export const checarRetratos = () => Promise.all(CAMERAS.map((c) => fetch(fotoUrl(c.id, true), { method: 'HEAD' })
  .then((r) => r.ok && r.headers.get('content-type')?.startsWith('image/') && c.id, () => false)))
  .then((ids) => new Set(ids.filter(Boolean)))
export const idDe = (nome) => nome.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/ /g, '-')
// where walks into the house start and end (three.js coords, eye height): the front walk by the street, and the pool deck
// the street entrance stands in front of the open bay of the garage (blender x 27.5, y 11.8), so the walk goes
// straight in instead of along the closed wooden garage door
export const ENTRADAS = [[12.5, 1.55, -4.3], CAMS['piscina-e-deck'].eye]
export const FOTO_VISTA = { aerea: 'vista-aerea', fachada: 'vista-fachada', rua: 'vista-rua', piscina: 'vista-piscina' }
// fora da soma de área interna
export const AREA_EXTERNA = ['Jardim', 'Piscina e Deck']

// pontos do herói: lugar na casa em coordenadas three.js (projetado pela câmera `heroi` do cameras.json) e, sem essa câmera,
// o lugar fixo na foto 16:9 provisória (video/corte.jpg), em % [esquerda, topo]: a projeção dos mesmos pontos pela câmera
// inicial do corte.mp4 (blender/render_corte.py). O popup mostra a foto, a área (do andar ou do cômodo) e o texto
export const ETIQUETAS = [
  { nome: 'Andar superior', curto: 'Superior', andar: 'Superior', texto: '3 suítes', foto: 'suite-master', ir: 'plantas/superior', botao: 'Ver a planta', p: [2.5, 6.2, -1.5], pos: [55.7, 27.8] },
  { nome: 'Térreo', curto: 'Térreo', andar: 'Térreo', texto: 'living integrado', foto: 'sala-de-estar', ir: 'plantas/terreo', botao: 'Ver a planta', p: [1.65, 1.3, 3.85], pos: [41.3, 53.5] },
  { nome: 'Piscina e deck', curto: 'Piscina', comodo: 'Piscina e Deck', texto: 'deck de madeira', foto: 'piscina-e-deck', ir: 'ambiente/piscina-e-deck', botao: 'Ver ambiente', p: [-10.6, 0.3, 4.9], pos: [29.5, 45.1] },
]

// planta interativa: render 16:9 de cada pavimento. `cam` (cameras.json) projeta o centro de cada cômodo na imagem.
// Para trocar a imagem: novo src + a câmera dele; ou, para um render sem câmera, `pos: { 'Nome': [left %, top %] }`.
export const PLANTAS = [
  { andar: 'Térreo', src: '/ambientes/planta-terreo.jpg', cam: 'planta-terreo' },
  { andar: 'Superior', src: '/ambientes/planta-superior.jpg', cam: 'planta-superior' },
]
// cômodos do modelo (objetos room_* do sobrado.blend): nome, andar, área e centro em coordenadas three.js.
// Fixos aqui para a planta funcionar sem baixar o 3D. Mudou um cômodo no Blender? Gere de novo (handoff T18).
export { default as COMODOS } from './comodos.json'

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
    texto: 'Sobrado de dois pavimentos em terreno de 30 × 15 m. Caminhe da fachada às suítes.',
    foto: 'vista-aerea', mode: 'casa',
  },
  {
    titulo: 'Fachada',
    texto: 'Ripado de madeira, vidro do piso ao teto e garagem coberta sob o jardim suspenso.',
    foto: 'vista-fachada', mode: 'casa', rooms: ['Garagem'],
  },
  {
    titulo: 'Sala de estar',
    texto: 'Térreo integrado com estar, TV, jantar, cozinha com ilha e adega, sem divisórias.',
    interior: 'Sala de Estar',
  },
  {
    titulo: 'Sala de TV',
    texto: 'Pé-direito duplo de 5,8 m e escada de madeira para o andar superior.',
    interior: 'Sala de TV',
  },
  {
    titulo: 'Cozinha e jantar',
    texto: 'Ilha com banquetas, mesa para seis e pendentes sobre o tampo de quartzo.',
    interior: 'Sala de Jantar',
  },
  {
    titulo: 'Área gourmet',
    texto: 'Bancada completa, mesa de apoio e acesso direto à piscina.',
    interior: 'Área Gourmet',
  },
  {
    titulo: 'Piscina e deck',
    texto: 'Piscina em L com deck de madeira no mesmo nível da área gourmet.',
    interior: 'Piscina e Deck',
  },
  {
    titulo: 'Suíte master',
    texto: 'Andar superior com três suítes e escritório; cama king e janela em faixa.',
    interior: 'Suíte Master',
  },
  {
    titulo: 'Closet',
    texto: 'Armários abertos, cabideiros, gaveteiros e ilha central.',
    interior: 'Closet Master',
  },
  {
    titulo: 'Banho master',
    texto: 'Bancada suspensa de madeira, espelho iluminado e box amplo.',
    interior: 'Banho Master',
  },
  {
    titulo: 'À noite',
    texto: 'Com as luzes acesas, a casa ganha outro clima. Agende uma visita ou explore livremente.',
    foto: 'noite', mode: 'casa', time: 'azul', fim: true,
  },
]
