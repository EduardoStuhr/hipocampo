const ioioCredits = [
  ['Fotografia', ['Heloiza Miranda', 'Heitor Lopes']],
  ['Edição de foto', ['Heloiza Miranda']],
  ['Montagem', ['Heloiza Miranda']],
  ['Narração e Captação de Som', ['Lara Sanchez']],
  ['Grupo Idealizador', ['Blinio Germano', 'Maxx Oliveira', 'João Terezani']],
]

function workshopCredits(photoEditing, montage, group) {
  return [
    ['Fotografia', ['Heloiza Miranda', 'Heitor Lopes']],
    ['Edição de foto', [photoEditing]],
    ['Montagem', [montage]],
    ['Narração e Captação de Som', ['Beatriz Rangel e participação do grupo']],
    ['Grupo Idealizador', group],
  ]
}

// Array order is the editorial order used by the gallery and the individual pages.
export const films = [
  {
    id: 'ioio', slug: 'ioio', title: 'Ioiô', width: 640, height: 446,
    credits: ioioCredits,
    opening: {
      poster: '/media/ioio/olympus-pen.jpg',
      width: 1280, height: 851, alt: 'Câmera Olympus-Pen entre fotografias antigas',
      video: '/media/ioio/abertura.mp4', desktopVideo: '/media/ioio/abertura-desktop.mp4',
    },
    documents: [
      { src: '/media/ioio/documento.jpg', small: '/media/ioio/documento-800.webp', smallWidth: 800, alt: 'Documento sobre o acidente de Benedito de Oliveira', width: 1080, height: 441 },
      { src: '/media/ioio/grupo.jpg', small: '/media/ioio/grupo-800.webp', smallWidth: 800, alt: 'Fotografia antiga de um grupo de mulheres ao ar livre', width: 1280, height: 895 },
      { src: '/media/ioio/carta.jpg', small: '/media/ioio/carta-800.webp', smallWidth: 800, alt: 'Carta manuscrita em papel amarelado', width: 873, height: 1280 },
    ],
    video: '/media/yolanda.mp4', poster: '/media/yolanda-capa.webp',
  },
  {
    id: 'marta-clarisse', slug: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576,
    credits: workshopCredits('Beatriz Rangel', 'Beatriz Rangel', [
      'Lara Guimarães', 'Caio Guilherme', 'Lia Benevides', 'Mariana Altamiro',
      'Letícia Bordin', 'Lucas Gabriel', 'Maria Clara', 'Matheus Guima',
    ]),
    opening: {
      poster: '/media/marta-clarisse/abertura.webp',
      width: 1280, height: 720, alt: '',
      video: '/media/marta-clarisse/abertura.mp4', preload: 'auto',
    },
    documents: [
      { src: '/media/marta-clarisse/oratorio.webp', small: '/media/marta-clarisse/oratorio-800.webp', smallWidth: 800, alt: 'Imagem religiosa em um oratório', width: 1600, height: 1149 },
      { src: '/media/marta-clarisse/livros.webp', small: '/media/marta-clarisse/livros-800.webp', smallWidth: 800, alt: 'Livros, óculos e xícara', width: 1600, height: 918 },
      { src: '/media/marta-clarisse/discos.webp', small: '/media/marta-clarisse/discos-800.webp', smallWidth: 800, alt: 'Capas de discos, incluindo uma de Cartola', width: 1600, height: 1215 },
      { src: '/media/marta-clarisse/retrato.webp', small: '/media/marta-clarisse/retrato-800.webp', smallWidth: 800, alt: 'Fotografia antiga de duas mulheres', width: 1119, height: 1600 },
      { src: '/media/marta-clarisse/cartas.webp', small: '/media/marta-clarisse/cartas-800.webp', smallWidth: 800, alt: 'Porta-retratos antigos e cartas manuscritas', width: 1600, height: 918 },
    ],
    video: '/media/marta-clarisse.mp4', poster: '/media/marta-clarisse-capa.webp',
  },
  {
    id: 'jo', slug: 'jo', title: 'Jo', width: 1394, height: 1034,
    credits: workshopCredits('Heitor Lopes', 'Guilherme Brandão', [
      'Clara Loureiro', 'Gabriel Rafael', 'Gabi Cella', 'Giulia Miranda', 'Joao Siqueira', 'Nicolly Novais',
    ]),
    opening: {
      poster: '/media/jo/abertura.webp',
      width: 1280, height: 720, alt: '',
      video: '/media/jo/abertura.mp4', preload: 'auto',
    },
    documents: [
      { src: '/media/jo/camera.jpg', small: '/media/jo/camera-800.webp', smallWidth: 800, alt: 'Câmera analógica, revistas e cinzeiro', width: 2048, height: 1680 },
      { src: '/media/jo/bolsa.jpg', small: '/media/jo/bolsa-800.webp', smallWidth: 800, alt: 'Bolsa de couro e objetos pessoais', width: 2048, height: 1536 },
      { src: '/media/jo/porta-retrato.jpg', small: '/media/jo/porta-retrato-800.webp', smallWidth: 800, alt: 'Porta-retrato oval com uma criança', width: 2048, height: 1018 },
      { src: '/media/jo/criancas.jpg', small: '/media/jo/criancas-800.webp', smallWidth: 800, alt: 'Fotografia histórica de três crianças', width: 903, height: 1262 },
      { src: '/media/jo/casal.png', optimized: '/media/jo/casal-711.webp', alt: 'Fotografia histórica de um casal em frente a uma igreja', width: 711, height: 1080 },
    ],
    video: '/media/jo.mp4', poster: '/media/jo-capa.webp', videoPreload: 'none',
  },
  {
    id: 'tereza', slug: 'tereza', title: 'Tereza', width: 960, height: 720,
    credits: workshopCredits('Heitor Lopes', 'Guilherme Brandão', [
      'Sofia Lara', "Leon d'Ávila", 'Luanna Strelciunas', 'Maria Clara Galasso',
      'Henrique Oliveira Silva', 'Maria Gabriela Sanchez',
    ]),
    opening: {
      poster: '/media/tereza/abertura.webp',
      width: 1920, height: 1080, alt: '',
      video: '/media/tereza/abertura.mp4', preload: 'auto',
    },
    documents: [
      { src: '/media/tereza/camera-artesanal.jpg', small: '/media/tereza/camera-artesanal-800.webp', smallWidth: 800, alt: 'Câmera artesanal em preto e branco', width: 2048, height: 1365 },
      { src: '/media/tereza/caderno.jpg', small: '/media/tereza/caderno-800.webp', smallWidth: 800, alt: 'Caderno aberto com texto e desenho manuscritos', width: 2048, height: 1361 },
      { src: '/media/tereza/camera-antiga.jpg', small: '/media/tereza/camera-antiga-800.webp', smallWidth: 800, alt: 'Câmera antiga em preto e branco', width: 2047, height: 1262 },
      { src: '/media/tereza/costura.jpg', small: '/media/tereza/costura-800.webp', smallWidth: 800, alt: 'Materiais de costura, linhas e alfinetes', width: 2048, height: 1361 },
      { src: '/media/tereza/retrato.png', optimized: '/media/tereza/retrato-786.webp', alt: 'Fotografia antiga de um homem sentado com boné', width: 786, height: 1189 },
    ],
    video: '/media/tereza.mp4', poster: '/media/tereza-capa.webp', videoPreload: 'none',
  },
  {
    id: 'neuza', slug: 'neuza', title: 'Neuza', width: 960, height: 720,
    credits: workshopCredits('Guilherme Brandão', 'Guilherme Brandão', [
      'Clara Loureiro', 'Gabriel Rafael', 'Gabi Cella', 'Giulia Miranda', 'Joao Siqueira', 'Nicolly Novais',
    ]),
    opening: {
      poster: '/media/neuza/abertura.webp',
      width: 1280, height: 720, alt: '',
      video: '/media/neuza/abertura.mp4', preload: 'auto',
    },
    documents: [
      { src: '/media/neuza/oculos.jpg', small: '/media/neuza/oculos-800.webp', smallWidth: 800, alt: 'Óculos sobre um desenho, em preto e branco', width: 2048, height: 1361 },
      { src: '/media/neuza/caixa-musical.jpg', small: '/media/neuza/caixa-musical-800.webp', smallWidth: 800, alt: 'Caixa musical com manivela vermelha', width: 2048, height: 1361 },
      { src: '/media/neuza/cinzeiro.jpg', small: '/media/neuza/cinzeiro-800.webp', smallWidth: 800, alt: 'Cinzeiro ao lado de imagens impressas', width: 2048, height: 1361 },
      { src: '/media/neuza/retrato.jpg', small: '/media/neuza/retrato-800.webp', smallWidth: 800, alt: 'Fotografia antiga de um homem carregando uma criança nos ombros', width: 1004, height: 1349 },
    ],
    video: '/media/neuza.mp4', poster: '/media/neuza-capa.webp', videoPreload: 'none',
  },
]
