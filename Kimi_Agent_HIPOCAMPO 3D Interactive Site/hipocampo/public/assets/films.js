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
    openingPhoto: '/media/ioio/olympus-pen.jpg',
    documents: [
      { src: '/media/ioio/documento.jpg', alt: 'Documento sobre o acidente de Benedito de Oliveira', width: 1080, height: 441 },
      { src: '/media/ioio/grupo.jpg', alt: 'Fotografia antiga de um grupo de mulheres ao ar livre', width: 1280, height: 895 },
      { src: '/media/ioio/carta.jpg', alt: 'Carta manuscrita em papel amarelado', width: 873, height: 1280 },
    ],
    video: '/media/yolanda.mp4', poster: '/media/yolanda-capa.webp',
  },
  {
    id: 'marta-clarisse', slug: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576,
    credits: workshopCredits('Beatriz Rangel', 'Beatriz Rangel', [
      'Lara Guimarães', 'Caio Guilherme', 'Lia Benevides', 'Mariana Altamiro',
      'Letícia Bordin', 'Lucas Gabriel', 'Maria Clara', 'Matheus Guima',
    ]),
    video: '/media/marta-clarisse.mp4', poster: '/media/marta-clarisse-capa.webp',
  },
  {
    id: 'jo', slug: 'jo', title: 'Jo', width: 1394, height: 1034,
    credits: workshopCredits('Heitor Lopes', 'Guilherme Brandão', [
      'Clara Loureiro', 'Gabriel Rafael', 'Gabi Cella', 'Giulia Miranda', 'Joao Siqueira', 'Nicolly Novais',
    ]),
    video: '/media/jo.mp4', poster: '/media/jo-capa.webp',
  },
  {
    id: 'tereza', slug: 'tereza', title: 'Tereza', width: 960, height: 720,
    credits: workshopCredits('Heitor Lopes', 'Guilherme Brandão', [
      'Sofia Lara', "Leon d'Ávila", 'Luanna Strelciunas', 'Maria Clara Galasso',
      'Henrique Oliveira Silva', 'Maria Gabriela Sanchez',
    ]),
    video: '/media/tereza.mp4', poster: '/media/tereza-capa.webp',
  },
  {
    id: 'neuza', slug: 'neuza', title: 'Neuza', width: 960, height: 720,
    credits: workshopCredits('Guilherme Brandão', 'Guilherme Brandão', [
      'Clara Loureiro', 'Gabriel Rafael', 'Gabi Cella', 'Giulia Miranda', 'Joao Siqueira', 'Nicolly Novais',
    ]),
    video: '/media/neuza.mp4', poster: '/media/neuza-capa.webp',
  },
]
