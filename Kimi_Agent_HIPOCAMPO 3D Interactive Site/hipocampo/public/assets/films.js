// Array order is the editorial order used by the gallery and the individual pages.
export const films = [
  {
    id: 'ioio', slug: 'ioio', title: 'Ioiô', width: 640, height: 446, opening: 7.84,
    openingPhoto: '/media/ioio/olympus-pen.jpg',
    documents: [
      { src: '/media/ioio/documento.jpg', alt: 'Documento sobre o acidente de Benedito de Oliveira', width: 1080, height: 441 },
      { src: '/media/ioio/grupo.jpg', alt: 'Fotografia antiga de um grupo de mulheres ao ar livre', width: 1280, height: 895 },
      { src: '/media/ioio/carta.jpg', alt: 'Carta manuscrita em papel amarelado', width: 873, height: 1280 },
    ],
    video: '/media/yolanda.mp4', poster: '/media/yolanda-capa.webp',
  },
  {
    id: 'marta-clarisse', slug: 'marta-clarisse', title: 'Marta, Clarisse', width: 816, height: 576, opening: 3.04,
    video: '/media/marta-clarisse.mp4', poster: '/media/marta-clarisse-capa.webp',
  },
  {
    id: 'jo', slug: 'jo', title: 'Jo', width: 1394, height: 1034, opening: 0,
    video: '/media/jo.mp4', poster: '/media/jo-capa.webp',
  },
]

export const sharedFilmSheet = {
  photo: '/media/jo-ficha.webp',
  credits: [
    ['Fotografia', ['Heloiza Miranda', 'Heitor Lopes']],
    ['Edição de foto', ['Heloiza Miranda']],
    ['Montagem', ['Heloiza Miranda']],
    ['Narração e Captação de Som', ['Lara Sanchez']],
    ['Grupo Idealizador', ['Blinio Germano', 'Maxx Oliveira', 'João Terezani']],
  ],
}
