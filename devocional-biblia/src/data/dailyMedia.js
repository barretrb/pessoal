import { normalizeBookId, parseReading } from '../services/bibleService.js';

// Catálogo Verificado de Vídeos do BibleProject em Português (IDs auditados com HTTP 200)
export const BIBLE_PROJECT_VIDEOS = {
  genesis: {
    title: 'BibleProject Português | Visão Geral: Gênesis (1 a 11)',
    channel: 'BibleProject Português',
    youtubeId: 'syzvUKr4f44',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Genesis',
    description: 'A criação boa de Deus, a rebelião humana e a promessa da descendência que restaurará a bênção às nações.'
  },
  exodo: {
    title: 'BibleProject Português | Visão Geral: Êxodo',
    channel: 'BibleProject Português',
    youtubeId: 'TF6whgRN6AM',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Exodo',
    description: 'A libertação soberana do Egito, a Páscoa, a Aliança no Sinai e a glória de Deus no Tabernáculo.'
  },
  lucas_1_9: {
    title: 'BibleProject Português | Visão Geral: Lucas (Cap. 1 a 9)',
    channel: 'BibleProject Português',
    youtubeId: 'ubXUcaXu8bQ',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Lucas+1-9',
    description: 'A vinda do Messias para acolher os humildes, o ministério na Galileia e o envio dos doze apóstolos.'
  },
  lucas_10_24: {
    title: 'BibleProject Português | Visão Geral: Lucas (Cap. 10 a 24)',
    channel: 'BibleProject Português',
    youtubeId: 'UeUAAAs7hec',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Lucas+10-24',
    description: 'A caminhada para Jerusalém, as parábolas da Graça, a Ceia, a crucificação e a ressurreição.'
  },
  joao_1_12: {
    title: 'BibleProject Português | Visão Geral: João (Cap. 1 a 12)',
    channel: 'BibleProject Português',
    youtubeId: 'x2Q23ddS1TM',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Joao+1-12',
    description: 'Jesus como a Palavra eterna de Deus encarnada e os sete sinais que revelam a glória do Pai.'
  },
  joao_13_21: {
    title: 'BibleProject Português | Visão Geral: João (Cap. 13 a 21)',
    channel: 'BibleProject Português',
    youtubeId: 'bKIiCTvr8CA',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Joao+13-21',
    description: 'O lava-pés, os discursos do Consolador, a oração sacerdotal, a cruz e a restauração junto ao mar.'
  },
  atos: {
    title: 'BibleProject Português | Visão Geral: Atos dos Apóstolos',
    channel: 'BibleProject Português',
    youtubeId: '9HdS25PV9JQ',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Atos',
    description: 'O derramamento do Espírito Santo no Pentecostes e o avanço do Evangelho de Jerusalém até as nações.'
  },
  romanos: {
    title: 'BibleProject Português | Visão Geral: Romanos',
    channel: 'BibleProject Português',
    youtubeId: 'uGLbrGF1JJk',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Romanos',
    description: 'A justiça revelada no Evangelho, justificação pela fé, vida no Espírito e a formação da família da aliança.'
  },
  '1corintios': {
    title: 'BibleProject | Visão Geral: 1 Coríntios',
    channel: 'BibleProject',
    youtubeId: 'yiHf8klCCc4',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+1+Corintios',
    description: 'Como o Evangelho de Cristo crucificado e ressurreto transforma divisões, dons espirituais, amor e esperança na igreja.'
  },
  '2corintios': {
    title: 'BibleProject | Visão Geral: 2 Coríntios',
    channel: 'BibleProject',
    youtubeId: '3lfPK2vfC54',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+2+Corintios',
    description: 'O paradoxo da cruz: o poder de Deus aperfeiçoado na fraqueza, o ministério da Nova Aliança e a generosidade cristã.'
  },
  galatas: {
    title: 'BibleProject | Visão Geral: Gálatas',
    channel: 'BibleProject',
    youtubeId: 'vmx4UjRFp0M',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Galatas',
    description: 'A defesa da justificação somente pela fé em Cristo e a verdadeira liberdade guiada pelo Fruto do Espírito.'
  },
  efesios: {
    title: 'BibleProject | Visão Geral: Efésios',
    channel: 'BibleProject',
    youtubeId: 'Y71r-T98E2Q',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Efesios',
    description: 'O plano eterno de Deus de reunir todas as coisas em Cristo, a unidade da Igreja e a armadura espiritual.'
  },
  filipenses: {
    title: 'BibleProject | Visão Geral: Filipenses',
    channel: 'BibleProject',
    youtubeId: 'oE9qqW1-BkU',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Filipenses',
    description: 'A alegria inabalável no Evangelho e o hino da humildade e exaltação suprema de Cristo Jesus.'
  },
  colossenses: {
    title: 'BibleProject | Visão Geral: Colossenses',
    channel: 'BibleProject',
    youtubeId: 'pXTXlDxQsvc',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Colossenses',
    description: 'A supremacia e suficiência absoluta de Cristo sobre toda a criação e a nova vida ressurreta.'
  },
  hebreus: {
    title: 'BibleProject | Visão Geral: Hebreus',
    channel: 'BibleProject',
    youtubeId: '1fNWTZZwgbs',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Hebreus',
    description: 'A superioridade suprema de Cristo como Grande Sumo Sacerdote e Mediador de uma Nova e Eterna Aliança.'
  },
  apocalipse: {
    title: 'BibleProject | Visão Geral: Apocalipse',
    channel: 'BibleProject',
    youtubeId: '5nvVVcYD-0w',
    searchUrl: 'https://www.youtube.com/results?search_query=BibleProject+Portugues+Apocalipse',
    description: 'A revelação do Cordeiro que venceu, a perseverança fiel da Igreja e a consumação dos Novos Céus e Nova Terra.'
  }
};

export function getDistinctBooksFromReadings(readings = []) {
  const grouped = [];
  const byId = new Map();

  for (const raw of readings || []) {
    if (!raw || typeof raw !== 'string') continue;
    const { book, chapter } = parseReading(raw);
    const bookId = normalizeBookId(book);
    const cleanCh = String(parseInt(String(chapter).replace(/\D/g, ''), 10) || chapter || '1');

    if (!byId.has(bookId)) {
      const entry = {
        book,
        bookId,
        chapters: [cleanCh],
        readings: [raw.trim()]
      };
      byId.set(bookId, entry);
      grouped.push(entry);
    } else {
      const existing = byId.get(bookId);
      existing.chapters.push(cleanCh);
      existing.readings.push(raw.trim());
    }
  }

  return grouped;
}

// Resolve o vídeo do BibleProject para o livro atual
export function resolveBibleProjectVideo(bookName, chapters = []) {
  const bookId = normalizeBookId(bookName);
  const firstCh = Number(String(chapters[0] || '1').replace(/\D/g, '')) || 1;
  const displayBook = bookName || 'Escrituras';

  let entry = null;
  if (BIBLE_PROJECT_VIDEOS[bookId]) {
    entry = BIBLE_PROJECT_VIDEOS[bookId];
  } else if (bookId === 'lucas') {
    entry = firstCh <= 9 ? BIBLE_PROJECT_VIDEOS.lucas_1_9 : BIBLE_PROJECT_VIDEOS.lucas_10_24;
  } else if (bookId === 'joao') {
    entry = firstCh >= 13 ? BIBLE_PROJECT_VIDEOS.joao_13_21 : BIBLE_PROJECT_VIDEOS.joao_1_12;
  }

  if (entry) {
    return {
      ...entry,
      bookName: displayBook,
      hasVerifiedEmbed: true
    };
  }

  return {
    title: `Visão Geral: ${displayBook}`,
    channel: 'BibleProject Português',
    bookName: displayBook,
    youtubeId: null,
    hasVerifiedEmbed: false,
    searchQuery: `BibleProject Portugues ${displayBook}`,
    searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`BibleProject Portugues ${displayBook}`)}`,
    description: `Animação expositiva da estrutura literária, contexto histórico e temas teológicos do livro de ${displayBook}.`
  };
}

export const VIDEO_CHANNELS = [
  {
    id: 'bibleproject',
    shortLabel: 'BibleProject',
    channel: 'BibleProject Português',
    tagline: 'Animação e visão geral estrutural'
  },
  {
    id: 'marcos_botelho',
    shortLabel: 'Marcos Botelho',
    channel: 'Marcos Botelho',
    tagline: 'Exposição bíblica e teologia aplicada',
    includeChapter: true,
    buildQuery: (book, ch) => (ch ? `Marcos Botelho ${book} ${ch}` : `Marcos Botelho ${book}`)
  },
  {
    id: 'paulo_won',
    shortLabel: 'Paulo Won · De A a Z',
    channel: 'Paulo Won — De A a Z',
    tagline: 'Série Bíblia de A a Z • Panorama do livro',
    includeChapter: false,
    buildQuery: (book) => `Paulo Won De A a Z ${book}`
  },
  {
    id: 'luiz_sayao',
    shortLabel: 'Luiz Sayão',
    channel: 'Luiz Sayão',
    tagline: 'Rota 66 e estudo expositivo',
    includeChapter: false,
    buildQuery: (book) => `Luiz Sayao Rota 66 ${book}`
  },
  {
    id: 'hernandes',
    shortLabel: 'Hernandes Dias Lopes',
    channel: 'Hernandes Dias Lopes',
    tagline: 'Exposição bíblica verso a verso',
    includeChapter: true,
    buildQuery: (book, ch) => (ch ? `Hernandes Dias Lopes ${book} ${ch}` : `Hernandes Dias Lopes ${book}`)
  },
  {
    id: 'bibotalk',
    shortLabel: 'Bibotalk',
    channel: 'Bibotalk',
    tagline: 'Podcast e teologia bíblica',
    includeChapter: false,
    buildQuery: (book) => `Bibotalk ${book}`
  },
  {
    id: 'efeito_prisma',
    shortLabel: 'Efeito Prisma',
    channel: 'Efeito Prisma',
    tagline: 'Estudo visual e panorama bíblico',
    includeChapter: false,
    buildQuery: (book) => `Efeito Prisma ${book}`
  }
];

export function getChannelOptionsForBook(bookName, chapters = []) {
  const displayBook = bookName || 'Escrituras';
  const firstCh = chapters?.[0] ? String(chapters[0]).replace(/\D/g, '') : '';
  const bpResolved = resolveBibleProjectVideo(displayBook, chapters);

  return VIDEO_CHANNELS.map(chMeta => {
    if (chMeta.id === 'bibleproject') {
      return {
        ...bpResolved,
        id: chMeta.id,
        shortLabel: chMeta.shortLabel,
        tagline: chMeta.tagline
      };
    }

    const query = chMeta.buildQuery(displayBook, firstCh);
    const refLabel = chMeta.includeChapter && firstCh ? `${displayBook} ${firstCh}` : displayBook;

    return {
      id: chMeta.id,
      shortLabel: chMeta.shortLabel,
      channel: chMeta.channel,
      tagline: chMeta.tagline,
      title: `${chMeta.channel} | ${refLabel}`,
      bookName: displayBook,
      youtubeId: null,
      hasVerifiedEmbed: false,
      searchQuery: query,
      searchUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      description: `${chMeta.tagline} sobre ${refLabel}.`
    };
  });
}

export function getVideosForReadings(readings = []) {
  const books = getDistinctBooksFromReadings(readings);
  return books.map(item => ({
    ...resolveBibleProjectVideo(item.book, item.chapters),
    bookName: item.book,
    bookId: item.bookId,
    chapters: item.chapters,
    channelOptions: getChannelOptionsForBook(item.book, item.chapters)
  }));
}

export function getMediaForDay(dayId, dayData = null) {
  const numericDay = Number(dayId) || 328;
  const readings = dayData?.readings && dayData.readings.length > 0
    ? dayData.readings
    : ['1 Coríntios 14', '1 Coríntios 15', '1 Coríntios 16'];
  const books = getDistinctBooksFromReadings(readings);
  const videos = getVideosForReadings(readings);

  return {
    dayId: numericDay,
    bookName: books[0]?.book || '1 Coríntios',
    books,
    readings,
    video: videos[0] || null,
    videos
  };
}

export function getMediaForPassage(bookName, chapter = '1') {
  return {
    bookName,
    video: resolveBibleProjectVideo(bookName, [chapter])
  };
}
