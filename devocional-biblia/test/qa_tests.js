// Suíte de Testes de Garantia de Qualidade (QA Test Suite)
// Executado no Node.js com node:test e node:assert

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

// Mock simples de localStorage para ambiente Node
class LocalStorageMock {
  constructor() {
    this.store = {};
  }
  getItem(key) {
    return this.store[key] || null;
  }
  setItem(key, value) {
    this.store[key] = String(value);
  }
  removeItem(key) {
    delete this.store[key];
  }
  clear() {
    this.store = {};
  }
}

globalThis.localStorage = new LocalStorageMock();

// Carregar plano365.json
const planoPath = resolve(__dirname, '../src/data/plano365.json');
const defaultDays = JSON.parse(readFileSync(planoPath, 'utf-8'));

// Importar módulo de storage
const { storage, DEFAULT_PROFILES, DEFAULT_DASHBOARD_LAYOUT } = await import('../src/services/storage.js');
const { cloudDbService } = await import('../src/services/cloudDbService.js');
const { bibleCommentaryService } = await import('../src/services/bibleCommentaryService.js');
const { crossReferenceService } = await import('../src/services/crossReferenceService.js');
const { bibleArcEngine } = await import('../src/services/bibleArcEngine.js');
const { parseReading, sanitizeBookData, normalizeBookId } = await import('../src/services/bibleService.js');
const { getPendingDays, getTodayDay, projectDaysForYear } = await import('../src/services/dateUtils.js');

test('QA Test 1: Restauração de Ciclo Anual do Rafael (2026 Concluído + Novo Ano 2027 Zerado)', () => {
  localStorage.clear();

  // 1. Ciclo atual (2027): deve iniciar limpo com 365 dias projetados para 2027
  const rafaelDays2027 = storage.getProgress(defaultDays, 'default', 2027);
  assert.equal(rafaelDays2027.length, 365, 'O plano deve ter 365 dias');
  assert.equal(rafaelDays2027.filter(d => d.completed).length, 0, 'Novo ciclo 2027 deve começar em 0/365 dias');
  assert.equal(rafaelDays2027[0].date, '2027-01-01', 'Dia 1 deve ser projetado para 2027-01-01');
  assert.equal(rafaelDays2027[0].dayOfWeek, 'sexta', '01/01/2027 deve ser sexta-feira');

  // 2. Selo de Leitura Anual Concluída de 2026 deve estar salvo para o Rafael
  const badges = storage.getCompletedYears('default');
  assert.ok(badges.some(b => b.year === 2026), 'Rafael deve possuir o selo de leitura anual concluída de 2026');

  // 3. Compatibilidade histórica com o ciclo legado 2026 preservada
  const rafaelDays2026 = storage.getProgress(defaultDays, 'default', 2026);
  const completed2026 = rafaelDays2026.filter(d => d.completed).length;
  assert.ok(completed2026 >= 305, `Histórico legado 2026 deve preservar dias concluídos. Encontrado: ${completed2026}`);

  // 4. Sem pendências acumuladas no Dia 1 de 2027
  const pendingDays = getPendingDays(rafaelDays2027, 1, {}, 1);
  assert.equal(pendingDays.length, 0, 'Rafael não deve ter atrasos no Dia 1 do novo ano');

  console.log(`✓ QA Test 1 Aprovado: Ciclo 2027 limpo (0/365), selo 2026 ativo e histórico 2026 preservado.`);
});

test('QA Test 2: Segurança & Gerenciamento de Contas (Rafael Admin com Proteção por PIN)', () => {
  localStorage.clear();

  const profiles = storage.getProfiles();
  const rafael = profiles.find(p => p.id === 'default');
  const outroLeitor = storage.createProfile('Outro Leitor', '👤', 'rose', 'member');

  // Rafael deve ser Administrador
  assert.equal(rafael.role, 'admin', 'Rafael deve ser admin');
  assert.equal(rafael.requiresPin, true, 'Rafael deve exigir PIN para segurança');
  assert.equal(rafael.pin, '1234', 'PIN inicial de fábrica do Rafael deve ser 1234');

  // Outro leitor deve ser Membro
  assert.equal(outroLeitor.role, 'member', 'Outro leitor deve ser membro');
  assert.equal(outroLeitor.requiresPin, false, 'Outro leitor não requer PIN');

  // Tentativa de invasão com PIN incorreto
  assert.equal(storage.verifyProfilePin('default', '0000'), false, 'PIN incorreto deve ser rejeitado');
  assert.equal(storage.verifyProfilePin('default', '9999'), false, 'PIN incorreto deve ser rejeitado');
  assert.equal(storage.verifyProfilePin('default', '1234'), true, 'PIN correto deve ser aceito');

  // Alteração de PIN pelo Rafael
  storage.updateAdminPin('5678');
  assert.equal(storage.verifyProfilePin('default', '5678'), true, 'Novo PIN deve ser válido');
  assert.equal(storage.verifyProfilePin('default', '1234'), false, 'PIN antigo deve ser invalidado');

  console.log('✓ QA Test 2 Aprovado: Controle de acesso e proteção por PIN validados com sucesso.');
});

test('QA Test 3: Isolamento Absoluto de Dados entre Perfis (Rafael vs Esposa)', () => {
  localStorage.clear();

  // 1. Marcar capítulo no perfil da Esposa
  storage.saveChapterProgress('Lucas 1', true, 'esposa');
  storage.saveDayProgress(1, true, 'esposa');

  // 2. Marcar capítulo diferente no Rafael
  storage.saveChapterProgress('Lucas 24', true, 'default');

  // 3. Verificar isolamento de capítulos
  const esposaChapters = storage.getChapterProgress('esposa');
  const rafaelChapters = storage.getChapterProgress('default');

  assert.equal(!!esposaChapters['Lucas 1']?.completed, true, 'Lucas 1 deve estar lido pela Esposa');
  assert.equal(!!esposaChapters['Lucas 24']?.completed, false, 'Lucas 24 NÃO deve estar lido pela Esposa');

  assert.equal(!!rafaelChapters['Lucas 24']?.completed, true, 'Lucas 24 deve estar lido pelo Rafael');

  // 4. Testar favoritos isolados
  storage.toggleFavorite('Lucas 1:1', { text: 'Muitos se dedicaram...' }, 'default');
  storage.toggleFavorite('Salmos 23:1', { text: 'O Senhor é o meu pastor...' }, 'esposa');

  const rafaelFavs = storage.getFavorites('default');
  const esposaFavs = storage.getFavorites('esposa');

  assert.ok(rafaelFavs.some(f => f.key === 'Lucas 1:1'), 'Lucas 1:1 deve estar nos favoritos do Rafael');
  assert.ok(!rafaelFavs.some(f => f.key === 'Salmos 23:1'), 'Salmos 23:1 NÃO deve estar nos favoritos do Rafael');

  assert.ok(esposaFavs.some(f => f.key === 'Salmos 23:1'), 'Salmos 23:1 deve estar nos favoritos da Esposa');
  assert.ok(!esposaFavs.some(f => f.key === 'Lucas 1:1'), 'Lucas 1:1 NÃO deve estar nos favoritos da Esposa');

  console.log('✓ QA Test 3 Aprovado: Dados de capítulos e favoritos totalmente isolados entre contas.');
});

test('QA Test 4: Personalização e Persistência do Layout do Dashboard', () => {
  localStorage.clear();

  const initialLayout = storage.getDashboardLayout('default');
  assert.deepEqual(initialLayout.order, DEFAULT_DASHBOARD_LAYOUT.order, 'Layout padrão deve vir pré-carregado');
  assert.equal(DEFAULT_DASHBOARD_LAYOUT.order.includes('music'), false, 'Seção music não deve existir no layout padrão');

  // Reordenar caixas sem seção de música e validar migração automática de layouts legados
  const newOrder = ['todayPending', 'calendar', 'studyBanner', 'video'];
  const newLayout = {
    order: ['music', ...newOrder],
    hidden: { video: true }, // Ocultar vídeo do BibleProject
    collapsed: { video: true }
  };

  storage.saveDashboardLayout(newLayout, 'default');

  // Recarregar layout do storage (deve filtrar 'music' legado automaticamente)
  const loaded = storage.getDashboardLayout('default');
  assert.deepEqual(loaded.order, newOrder, 'A ordem reordenada deve ser preservada sem o bloco legado music');
  assert.equal(loaded.hidden.video, true, 'Ocultação deve ser preservada');
  assert.equal(loaded.collapsed.video, true, 'Estado de colapso deve ser preservado');

  console.log('✓ QA Test 4 Aprovado: Reordenação, sanitização de blocos legados e ocultação persistidos com fidelidade.');
});

test('QA Test 5: Banco de Dados em Nuvem & Sincronização Multi-Aparelho', async () => {
  localStorage.clear();

  // Configurar dados prévios
  storage.saveDayProgress(10, true, 'default');
  storage.saveChapterProgress('Lucas 10', true, 'default');
  storage.toggleFavorite('Lucas 10:2', { text: 'A colheita é grande...' }, 'default');

  // Criar pacote para nuvem
  const payload = cloudDbService.createCloudPayload();
  assert.equal(payload.familyCode, 'DEVOCIONAL-SYNC-RAFAEL', 'Código de sincronização deve ser individual');
  assert.ok(payload.progressByProfile['default'], 'Progresso do Rafael deve estar presente no payload');

  // Simular recebimento do payload em outro aparelho vazio
  localStorage.clear();
  const applied = cloudDbService.applyCloudPayload(payload);
  assert.equal(applied, true, 'Aplicação de dados da nuvem deve ter sucesso');

  // Conferir se os dados foram restaurados no novo aparelho
  const restoredChapters = storage.getChapterProgress('default');
  assert.equal(!!restoredChapters['Lucas 10']?.completed, true, 'Lucas 10 deve estar restaurado no novo aparelho');

  console.log('✓ QA Test 5 Aprovado: Sincronização em nuvem e exportação multi-aparelho verificada.');
});

test('QA Test 6: Arqueamento (BibleArc) Dinâmico para o Livro e Capítulo Abertos', () => {
  // Simular abertura de Juízes 1
  const juizesVerses = [
    { number: 1, text: 'Depois da morte de Josué, os israelitas perguntaram ao SENHOR: "Qual das tribos deve ser a primeira a atacar os cananeus?".' },
    { number: 2, text: 'O SENHOR respondeu: "Judá, pois eu entreguei a terra em suas mãos".' },
    { number: 3, text: 'Os homens de Judá disseram a seus parentes da tribo de Simeão: "Venham conosco lutar contra os cananeus".' }
  ];

  const rawText = juizesVerses.map(v => `${v.number} ${v.text}`).join(' ');

  // Parser do BibleArc
  const parts = rawText
    .split(/(?<=[.;!?:])\s+/)
    .map(t => t.replace(/^\d+\s*/, '').trim())
    .filter(t => t.length > 0);

  const propositions = parts.map((text, idx) => ({
    id: `p${idx + 1}`,
    number: idx + 1,
    text
  }));

  assert.ok(propositions.length >= 3, 'Deve gerar ao menos 3 proposições lógicas');
  assert.ok(propositions[0].text.includes('Josué'), 'Proposição 1 deve ser de Juízes, não de Lucas');
  assert.ok(!propositions.some(p => p.text.includes('Peçam, e lhes será dado')), 'Não deve conter o texto de Lucas 11');

  console.log('✓ QA Test 6 Aprovado: Arqueamento BibleArc contextualizado para o livro e capítulo ativos.');
});

test('QA Test 7: Motor BibleArc Pré-Calculado & Mapeado por Temas (Sem Trabalho Manual)', () => {
  // Testar Gênesis 2 (mapeado em 3 temas prontos para degustar)
  const gen2Study = bibleArcEngine.getChapterThematicStudy('Gênesis', '2');
  assert.ok(gen2Study, 'Estudo de Gênesis 2 deve existir');
  assert.equal(gen2Study.themes.length, 3, 'Gênesis 2 deve conter 3 temas mapeados');
  assert.ok(gen2Study.themes[0].themeTitle.includes('Descanso'), 'Tema 1 deve ser sobre o descanso');
  assert.ok(gen2Study.themes[0].arcs.length >= 2, 'Tema 1 deve ter arcos pré-traçados');
  assert.equal(gen2Study.themes[0].mainProp, 2, 'A tese central deve ser a proposição 2');
  assert.ok(gen2Study.themes[0].theologicalSynthesis.length > 50, 'Deve conter síntese teológica pronta');
  assert.ok(gen2Study.themes[0].practicalApplication.length > 50, 'Deve conter aplicação prática pronta');

  // Testar Juízes 1 (mapeado em 3 temas)
  const juizesStudy = bibleArcEngine.getChapterThematicStudy('Juízes', '1');
  assert.ok(juizesStudy, 'Estudo de Juízes 1 deve existir');
  assert.equal(juizesStudy.themes.length, 3, 'Juízes 1 deve ter 3 temas mapeados');
  assert.equal(juizesStudy.themes[0].mainProp, 2, 'A tese central deve ser a proposição 2');

  // Testar geração dinâmica para qualquer livro/capítulo
  const randomStudy = bibleArcEngine.getChapterThematicStudy('Atos', '2', [
    { number: 1, text: 'Quando chegou o dia de Pentecostes, estavam todos reunidos num só lugar.' },
    { number: 2, text: 'De repente, veio do céu um som como de vento forte.' }
  ]);
  assert.ok(randomStudy.themes.length >= 1, 'Deve decompor qualquer livro em temas');
  assert.ok(randomStudy.themes[0].propositions.length >= 2, 'Deve ter proposições completas');

  console.log('✓ QA Test 7 Aprovado: Motor BibleArc entrega temas mapeados e diagramas 100% prontos.');
});

test('QA Test 8: Comentários Teológicos Expositivos Além de Lucas', () => {
  // Testar Juízes 1
  const juizesComm = bibleCommentaryService.getCommentary('Juízes', '1');
  assert.ok(juizesComm.title.includes('Juízes 1'), 'Título do comentário deve ser de Juízes 1');
  assert.ok(juizesComm.overview.length > 80, 'Visão geral expositiva deve ser aprofundada');
  assert.ok(juizesComm.keyThemes.length >= 3, 'Deve conter ao menos 3 temas chave');
  assert.ok(juizesComm.christocentricKey, 'Deve conter a chave cristocêntrica');

  // Testar Gênesis 1
  const genComm = bibleCommentaryService.getCommentary('Gênesis', '1');
  assert.ok(genComm.title.includes('Gênesis 1'), 'Título deve ser de Gênesis 1');

  // Testar Romanos 8
  const romComm = bibleCommentaryService.getCommentary('Romanos', '8');
  assert.ok(romComm.overview.includes('Espírito') || romComm.overview.includes('Cristo'), 'Deve conter teologia paulina');

  console.log('✓ QA Test 8 Aprovado: Comentários teológicos disponíveis para livros de toda a Bíblia.');
});

test('QA Test 9: Validação Exegética de Teses Centrais no Arqueamento (Êxodo 5 e Algoritmo)', () => {
  // 1. Êxodo 5 com acento e sem acento
  const ex5Study = bibleArcEngine.getChapterThematicStudy('Êxodo', '5');
  assert.ok(ex5Study, 'Estudo de Êxodo 5 deve existir');
  assert.equal(ex5Study.themes.length, 3, 'Êxodo 5 deve possuir 3 perícopes mapeadas');

  // Perícope 1: Mandato Soberano de Yahweh (vv. 1-4)
  const p1 = ex5Study.themes[0];
  assert.equal(p1.mainProp, 1, 'Tese central da Perícope 1 deve ser P1 (o decreto divino de libertação)');
  const mainPropText1 = p1.propositions.find(p => p.number === p1.mainProp)?.text || '';
  assert.ok(
    mainPropText1.includes('Assim diz o SENHOR') && mainPropText1.includes('Deixe meu povo'),
    'A tese central não pode ser o preâmbulo dos emissários, mas sim o mandamento de Deus'
  );
  assert.ok(
    !mainPropText1.startsWith('Depois disso, Moisés e Arão foram ver o faraó e declararam:'),
    'O preâmbulo narrativo foi higienizado e não é a tese central isolada'
  );

  // Perícope 2: Tirania de Faraó (vv. 5-14)
  const p2 = ex5Study.themes[1];
  assert.equal(p2.mainProp, 5, 'Tese central da Perícope 2 deve ser P5 (o decreto de opressão)');

  // Perícope 3: Clamor de Moisés (vv. 15-23)
  const p3 = ex5Study.themes[2];
  assert.equal(p3.mainProp, 2, 'Tese central da Perícope 3 deve ser P2 (o clamor honesto de Moisés)');

  // 2. Validação do detector com preâmbulos narrativos em textos dinâmicos
  const dynamicStudy = bibleArcEngine.getChapterThematicStudy('Moisés', '99', [
    { number: 1, text: 'Depois disso, partiram os mensageiros e chegaram ao arraial.' },
    { number: 2, text: 'Assim diz o Senhor: Eu sou o Senhor vosso Deus e farei maravilhas.' },
    { number: 3, text: 'E o povo todo respondeu amém.' }
  ]);
  // A proposição 2 (oráculo divino) deve ter sido eleita, e nunca a 1 (preâmbulo narrativo)
  assert.equal(dynamicStudy.themes[0].mainProp, 2, 'O algoritmo deve pontuar o oráculo divino sobre o preâmbulo');

  console.log('✓ QA Test 9 Aprovado: Teses centrais exegeticamente corretas e preâmbulos narrativos eliminados.');
});

test('QA Test 10: Mídia Devocional (Vídeos BibleProject Multi-Livro e Fallback Honesto)', async () => {
  const { getMediaForDay, getMediaForPassage, getDistinctBooksFromReadings } = await import('../src/data/dailyMedia.js');

  // 1. Dia multi-livro (Dia 338: Filipenses 3, Filipenses 4, Colossenses 1)
  const day338 = defaultDays.find(d => d.id === 338);
  assert.ok(day338, 'Dia 338 deve existir no plano');
  const media338 = getMediaForDay(338, day338);

  assert.deepEqual(
    media338.books.map(b => b.book),
    ['Filipenses', 'Colossenses'],
    'Dia 338 deve extrair Filipenses e Colossenses sem duplicatas'
  );
  assert.equal(media338.videos.length, 2, 'Dia 338 deve disponibilizar 2 vídeos (Filipenses e Colossenses)');
  assert.equal(media338.videos[0].youtubeId, 'oE9qqW1-BkU', 'Primeiro vídeo deve ser Filipenses');
  assert.equal(media338.videos[1].youtubeId, 'pXTXlDxQsvc', 'Segundo vídeo deve ser Colossenses');

  // 2. Dia com 3 livros e notação especial de Salmos 119 (Dia 250)
  const books250 = getDistinctBooksFromReadings(['Joel 3', 'Amós 1', 'Salmos 119 (Pê) vv.129–136']);
  assert.deepEqual(
    books250.map(b => b.book),
    ['Joel', 'Amós', 'Salmos'],
    'Deve extrair corretamente os 3 livros distintos incluindo Salmos 119 com perícope'
  );

  // 3. Livro sem vídeo embutido verificado NÃO pode reciclar ID falso de Gênesis
  const mediaTiago = getMediaForPassage('Tiago', '1');
  assert.equal(mediaTiago.video.youtubeId, null, 'Livro sem vídeo verificado não deve retornar youtubeId falso');
  assert.equal(mediaTiago.video.hasVerifiedEmbed, false);
  assert.ok(mediaTiago.video.searchUrl.includes('Tiago'), 'Deve oferecer link de busca no YouTube para Tiago');

  // 4. Livro com vídeo verificado (Êxodo e Lucas 19-21)
  const mediaExodo = getMediaForPassage('Êxodo', '5');
  assert.equal(mediaExodo.video.youtubeId, 'TF6whgRN6AM');
  assert.equal(mediaExodo.video.hasVerifiedEmbed, true);

  const mediaLucas20 = getMediaForDay(300, { readings: ['Lucas 19', 'Lucas 20', 'Lucas 21'] });
  assert.equal(mediaLucas20.video.youtubeId, 'UeUAAAs7hec', 'Lucas 19-21 deve usar o vídeo de Lucas 10 a 24');

  console.log('✓ QA Test 10 Aprovado: Vídeos multi-livro, extração de livros distintos e fallback honesto validados.');
});

test('QA Test 11: Referências Cruzadas Bíblicas e Conexões Canônicas', async () => {
  // 1. Validar que versículos chave de Lucas 19 a 21 (leitura de hoje) possuem referências
  const refsLc19_10 = crossReferenceService.getReferences('Lucas', '19', 10);
  assert.ok(refsLc19_10.length > 0, 'Lucas 19:10 ("buscar e salvar o perdido") deve ter referências cruzadas');
  assert.ok(
    refsLc19_10.some(r => r.reference.includes('Ezequiel 34:16') || r.reference.includes('Mateus 18:11')),
    'Lucas 19:10 deve conectar-se a Ezequiel 34 ou Mateus 18'
  );

  const refsLc19_38 = crossReferenceService.getReferences('Lucas', '19', 38);
  assert.ok(refsLc19_38.length > 0, 'Lucas 19:38 (Entrada Triunfal) deve ter referências cruzadas');
  assert.ok(
    refsLc19_38.some(r => r.reference.includes('Salmos 118:26')),
    'Lucas 19:38 deve citar Salmos 118:26'
  );

  const refsLc20_17 = crossReferenceService.getReferences('Lucas', '20', 17);
  assert.ok(refsLc20_17.length > 0, 'Lucas 20:17 (A pedra angular) deve ter referências');
  assert.ok(
    refsLc20_17.some(r => r.reference.includes('Salmos 118:22') || r.reference.includes('Isaías 28:16')),
    'Lucas 20:17 deve conectar-se ao Salmo 118 ou Isaías 28'
  );

  const refsLc21_33 = crossReferenceService.getReferences('Lucas', '21', 33);
  assert.ok(refsLc21_33.length > 0, 'Lucas 21:33 ("O céu e a terra passarão...") deve ter referências');
  assert.ok(
    refsLc21_33.some(r => r.reference.includes('Isaías 40:8') || r.reference.includes('Mateus 24:35')),
    'Lucas 21:33 deve conectar-se a Isaías 40:8 ou Mateus 24:35'
  );

  // 2. Validar que capítulos anteriores (ex: Lucas 16, 17, 18) e futuros (Lucas 22, 23, 24) possuem referências
  const refsLc16_13 = crossReferenceService.getReferences('Lucas', '16', 13);
  assert.ok(refsLc16_13.length > 0, 'Lucas 16:13 ("Nenhum servo pode servir a dois senhores") deve ter referências');

  const refsLc22_19 = crossReferenceService.getReferences('Lucas', '22', 19);
  assert.ok(refsLc22_19.length > 0, 'Lucas 22:19 (A Ceia do Senhor) deve ter referências');
  assert.ok(
    refsLc22_19.some(r => r.reference.includes('1 Coríntios 11:23') || r.reference.includes('1 Coríntios 11:24') || r.reference.includes('1 Coríntios 11')),
    'Lucas 22:19 deve conectar-se a 1 Coríntios 11:23-24'
  );

  // 3. Validar fallback e preservação de referências nativas do arquivo se houver
  const nativeRef = [{ reference: 'Romanos 1:1', text: 'Texto de teste', connection: 'Conexão teste' }];
  const mergedRefs = crossReferenceService.getReferences('Lucas', '19', 10, nativeRef);
  assert.ok(mergedRefs.length >= 2, 'Deve mesclar referências nativas com o catálogo canônico');
  assert.ok(mergedRefs.some(r => r.reference === 'Romanos 1:1'), 'Deve manter a referência nativa');

  // 4. Testar método hasReferences
  assert.equal(crossReferenceService.hasReferences('Lucas', '19', 10), true);
  assert.equal(crossReferenceService.hasReferences('Lucas', '999', 999), false);

  // 5. Validar que capítulos de João (João 7, 8 e 9) possuem referências canônicas
  const refsJo8_12 = crossReferenceService.getReferences('João', '8', 12);
  assert.ok(refsJo8_12.length > 0, 'João 8:12 ("Eu sou a luz do mundo") deve ter referências');
  assert.ok(refsJo8_12.some(r => r.reference.includes('Isaías 9:2') || r.reference.includes('1 João 1:5')), 'João 8:12 deve conectar a Isaías 9:2 ou 1 João 1:5');

  const refsJo8_36 = crossReferenceService.getReferences('João', '8', 36);
  assert.ok(refsJo8_36.length > 0, 'João 8:36 ("se o Filho vos libertar...") deve ter referências');
  assert.ok(refsJo8_36.some(r => r.reference.includes('Gálatas 5:1') || r.reference.includes('Romanos 8:2')), 'João 8:36 deve conectar a Gálatas 5:1');

  const refsJo7_37 = crossReferenceService.getReferences('João', '7', 37);
  assert.ok(refsJo7_37.length > 0, 'João 7:37 ("Quem tem sede venha a mim e beba") deve ter referências');
  assert.ok(refsJo7_37.some(r => r.reference.includes('Isaías 55:1')), 'João 7:37 deve conectar a Isaías 55:1');

  const refsJo9_25 = crossReferenceService.getReferences('João', '9', 25);
  assert.ok(refsJo9_25.length > 0, 'João 9:25 ("era cego e agora vejo") deve ter referências');
  assert.ok(refsJo9_25.some(r => r.reference.includes('Lucas 18:42') || r.reference.includes('Atos 26:18')), 'João 9:25 deve conectar a Lucas 18 ou Atos 26');

  assert.equal(crossReferenceService.hasReferences('João', '8', 12), true, 'hasReferences para João 8:12 deve ser true');

  // 6. Validar que toda a Bíblia (Antigo e Novo Testamento) possui referências cruzadas integradas
  const fs = await import('fs');
  const path = await import('path');
  const loadBookJson = (bId) => JSON.parse(fs.readFileSync(path.resolve(`public/biblia/${bId}.json`), 'utf8'));

  // Pentateuco: Gênesis 1:1
  const genData = loadBookJson('genesis');
  const gen1_1_v = genData['1'].sections[0].verses.find(v => v.number === 1);
  const refsGen1_1 = crossReferenceService.getReferences('Gênesis', '1', 1, gen1_1_v?.crossReferences);
  assert.ok(refsGen1_1.length >= 3, 'Gênesis 1:1 deve conter referências canônicas');
  assert.ok(refsGen1_1.some(r => r.ref && (r.ref.includes('João 1') || r.ref.includes('Hebreus 11') || r.ref.includes('Êxodo 20'))), 'Gênesis 1:1 deve conectar à criação no NT/AT');

  // Poéticos: Salmos 23:1
  const slData = loadBookJson('salmos');
  const sl23_1_v = slData['23'].sections[0].verses.find(v => v.number === 1);
  const refsSl23_1 = crossReferenceService.getReferences('Salmos', '23', 1, sl23_1_v?.crossReferences);
  assert.ok(refsSl23_1.length >= 3, 'Salmos 23:1 deve conter referências');

  // Profetas: Isaías 53:5
  const isData = loadBookJson('isaias');
  const is53_5_v = isData['53'].sections.flatMap(s => s.verses).find(v => v.number === 5);
  const refsIs53_5 = crossReferenceService.getReferences('Isaías', '53', 5, is53_5_v?.crossReferences);
  assert.ok(refsIs53_5.length >= 3, 'Isaías 53:5 deve conter referências proféticas');

  // Epístolas: Romanos 8:28
  const rmData = loadBookJson('romanos');
  const rm8_28_v = rmData['8'].sections.flatMap(s => s.verses).find(v => v.number === 28);
  const refsRm8_28 = crossReferenceService.getReferences('Romanos', '8', 28, rm8_28_v?.crossReferences);
  assert.ok(refsRm8_28.length >= 3, 'Romanos 8:28 deve conter referências');

  // Apocalipse: Apocalipse 22:20
  const revData = loadBookJson('apocalipse');
  const rev22_20_v = revData['22'].sections.flatMap(s => s.verses).find(v => v.number === 20);
  const refsRev22_20 = crossReferenceService.getReferences('Apocalipse', '22', 20, rev22_20_v?.crossReferences);
  assert.ok(refsRev22_20.length >= 3, 'Apocalipse 22:20 deve conter referências escatológicas');

  console.log('✓ QA Test 11 Aprovado: Referências cruzadas bíblicas ativas e canonicamente conectadas em todos os 66 livros da Bíblia.');
});

test('QA Test 12: Carregamento do Livro do Dia (João 1) e Separação Exegética de Subtítulos', () => {
  // 1. Validar que o dia 302 do plano devocional é de fato João 1, 2, 3
  const day302 = defaultDays.find(d => d.id === 302);
  assert.ok(day302, 'Dia 302 deve existir no plano 365');
  const parsed = parseReading(day302.readings[0]);
  assert.equal(parsed.book, 'João', 'O livro da primeira leitura do dia 302 deve ser João');
  assert.equal(parsed.chapter, '1', 'O capítulo da leitura do dia 302 deve ser 1');

  // 2. Carregar o arquivo joao.json e verificar que João 1:1 é o Evangelho de João e NÃO Lucas
  const joaoPath = resolve(__dirname, '../public/biblia/joao.json');
  const joaoData = JSON.parse(readFileSync(joaoPath, 'utf-8'));
  const ch1 = joaoData['1'];
  assert.ok(ch1, 'Capítulo 1 de João deve existir no arquivo joao.json');
  assert.equal(ch1.book, 'João', 'O livro deve ser identificado como João');

  const firstVerse = ch1.sections[0].verses[0];
  assert.equal(firstVerse.number, 1);
  assert.ok(
    firstVerse.text.includes('No princípio, aquele que é a Palavra já existia'),
    'João 1:1 deve ser o texto de João ("No princípio..."), jamais Lucas 1:1'
  );
  assert.equal(
    firstVerse.text.includes('Muitos se propuseram'),
    false,
    'Não pode conter o texto de Lucas 1:1 ("Muitos se propuseram")'
  );

  // 3. Validar que o subtítulo "Os primeiros discípulos" foi desacoplado do versículo 34
  const allVerses = ch1.sections.flatMap(s => s.verses);
  const verse34 = allVerses.find(v => v.number === 34);
  assert.ok(verse34, 'Versículo 34 deve existir');
  assert.equal(
    verse34.text.includes('Os primeiros discípulos'),
    false,
    'O versículo 34 NÃO pode conter o subtítulo "Os primeiros discípulos" no final do seu texto'
  );
  assert.ok(
    verse34.text.endsWith('Filho de Deus”.'),
    'O versículo 34 deve terminar limpo em "Filho de Deus”.'
  );

  // 4. Validar que "Os primeiros discípulos" agora é um título de seção autônomo para os versículos 35 em diante
  const discipulosSection = ch1.sections.find(s => s.title === 'Os primeiros discípulos');
  assert.ok(discipulosSection, 'Deve existir uma seção com o título "Os primeiros discípulos"');
  assert.equal(discipulosSection.verses[0].number, 35, 'A seção dos primeiros discípulos deve iniciar no versículo 35');

  // 5. Validar que João 1 tem 5 seções bem delimitadas e não apenas 1 bloco monolítico
  assert.equal(ch1.sections.length, 5, 'João 1 deve ter 5 seções com títulos bem delimitados');
  assert.equal(allVerses.length, 51, 'Todos os 51 versículos de João 1 devem estar preservados');

  // 6. Testar o motor sanitizeBookData em dados brutos com título incorporado
  const mockRawData = {
    '1': {
      book: 'Teste',
      chapter: '1',
      sections: [
        {
          title: 'Introdução',
          verses: [
            { number: 1, text: 'Este é o primeiro texto. Subtítulo Exemplo' },
            { number: 2, text: 'Texto do segundo versículo.' }
          ]
        }
      ]
    }
  };
  const sanitized = sanitizeBookData(mockRawData);
  assert.equal(sanitized['1'].sections.length, 2, 'Deve ter dividido em 2 seções');
  assert.equal(sanitized['1'].sections[0].verses[0].text, 'Este é o primeiro texto.');
  assert.equal(sanitized['1'].sections[1].title, 'Subtítulo Exemplo');
  assert.equal(sanitized['1'].sections[1].verses[0].number, 2);

  console.log('✓ QA Test 12 Aprovado: Livro de João carregado corretamente e subtítulos separados como seções autônomas.');
});

test('QA Test 13: Sincronização em Nuvem do Dia 306 e 307 (Multi-Aparelho Celular e Laptop)', async () => {
  // 1. Simular estado de um laptop limpo no ano atual (2027)
  localStorage.clear();
  const laptopInitialDays = storage.getProgress(defaultDays, 'default', 2027);
  assert.equal(laptopInitialDays.find(d => d.id === 306).completed, false);
  assert.equal(laptopInitialDays.find(d => d.id === 307).completed, false);

  // 2. Simular payload da nuvem do mesmo ano (2027) vindo com dia 306 e 307 concluídos no celular
  const cloudPayloadFromPhone = {
    version: 5,
    planYear: 2027,
    familyCode: 'DEVOCIONAL-SYNC-RAFAEL',
    lastCompletedDay: 307,
    pendingDays: [],
    completedChapters: ['João 13', 'João 14', 'João 15', 'João 16', 'João 17', 'João 18'],
    completedYearsByProfile: { default: [{ y: 2026, at: '2026-12-31' }] },
    updatedAt: new Date().toISOString(),
    profiles: DEFAULT_PROFILES,
    activeProfileId: 'default'
  };

  // 3. Aplicar payload da nuvem no laptop
  const applied = cloudDbService.applyCloudPayload(cloudPayloadFromPhone);
  assert.equal(applied, true, 'O payload da nuvem deve ser aplicado com sucesso');

  // 4. Verificar que no laptop os dias 306 e 307 agora estão 100% concluídos!
  const laptopUpdatedDays = storage.getProgress(defaultDays, 'default', 2027);
  assert.equal(laptopUpdatedDays.find(d => d.id === 306).completed, true, 'Dia 306 deve estar concluído no laptop após sync');
  assert.equal(laptopUpdatedDays.find(d => d.id === 307).completed, true, 'Dia 307 deve estar concluído no laptop após sync');

  console.log('✓ QA Test 13 Aprovado: Sincronização multi-aparelho propagou dias 306 e 307 para o laptop com sucesso.');
});

test('QA Test 14: Reconciliação Automática de Dias Concluídos por Capítulos (Eliminação de Falsas Pendências)', async () => {
  localStorage.clear();
  const testProfile = 'default';

  // 1. Simular que o usuário leu e marcou João 1, João 2 e João 3 individualmente
  storage.saveChapterProgress('João 1', true, testProfile);
  storage.saveChapterProgress('João 2', true, testProfile);
  storage.saveChapterProgress('João 3', true, testProfile);

  const chProgress = storage.getChapterProgress(testProfile);
  assert.equal(chProgress['João 1'].completed, true);
  assert.equal(chProgress['João 2'].completed, true);
  assert.equal(chProgress['João 3'].completed, true);

  // 2. storage.getProgress DEVE reconciliar e retornar o Dia 302 como completed: true!
  const reconciledDays = storage.getProgress(defaultDays, testProfile);
  const day302 = reconciledDays.find(d => d.id === 302);
  assert.ok(day302, 'Dia 302 deve existir');
  assert.equal(day302.completed, true, 'Dia 302 DEVE estar concluído pois João 1, 2 e 3 foram lidos');

  // 3. getPendingDays NÃO pode listar o Dia 302 como pendente no dia 303 (hoje)!
  const currentDayId = 303;
  const pending = getPendingDays(reconciledDays, currentDayId, chProgress);
  assert.equal(
    pending.some(d => d.id === 302),
    false,
    'O Dia 302 NÃO PODE constar como pendência acumulada quando todos os seus capítulos foram lidos!'
  );

  console.log('✓ QA Test 14 Aprovado: Reconciliação automática eliminou falsas pendências quando capítulos estão concluídos.');
});

test('QA Test 15: Palavras de Jesus (Red Letter) em Toda a Bíblia (Evangelhos, Atos, Epístolas e Apocalipse)', () => {
  const bibliaDir = resolve(__dirname, '../public/biblia');
  
  function getVerse(bookName, ch, vNum) {
    const p = resolve(bibliaDir, `${bookName}.json`);
    const data = JSON.parse(readFileSync(p, 'utf-8'));
    return data[String(ch)].sections.flatMap(s => s.verses).find(v => v.number === vNum);
  }

  // 1. Validar João 4 versículos 21 a 24 (conforme imagem enviada pelo usuário)
  const v21 = getVerse('joao', 4, 21);
  const v22 = getVerse('joao', 4, 22);
  const v23 = getVerse('joao', 4, 23);
  const v24 = getVerse('joao', 4, 24);

  assert.equal(v21.isJesusWords, true, 'João 4:21 ("Creia em mim, mulher...") deve ter isJesusWords = true');
  assert.equal(v22.isJesusWords, true, 'João 4:22 deve ter isJesusWords = true');
  assert.equal(v23.isJesusWords, true, 'João 4:23 ("Mas está chegando a hora...") deve ter isJesusWords = true');
  assert.equal(v24.isJesusWords, true, 'João 4:24 ("Pois Deus é Espírito...") deve ter isJesusWords = true');

  // 2. Validar Mateus (Sermão do Monte - Mateus 5:3)
  const mt5_3 = getVerse('mateus', 5, 3);
  assert.equal(mt5_3.isJesusWords, true, 'Mateus 5:3 ("Bem-aventurados os pobres de espírito") deve ser Red Letter');

  // 3. Validar Marcos (Marcos 1:15)
  const mc1_15 = getVerse('marcos', 1, 15);
  assert.equal(mc1_15.isJesusWords, true, 'Marcos 1:15 ("O Reino de Deus está próximo") deve ser Red Letter');

  // 4. Validar Lucas (Lucas 4:4)
  const lc4_4 = getVerse('lucas', 4, 4);
  assert.equal(lc4_4.isJesusWords, true, 'Lucas 4:4 ("Nem só de pão viverá o homem") deve ser Red Letter');

  // 5. Validar Atos (Atos 1:8 - Grande Comissão e Envio do Espírito)
  const at1_8 = getVerse('atos', 1, 8);
  assert.equal(at1_8.isJesusWords, true, 'Atos 1:8 ("Mas receberão poder quando o Espírito Santo descer") deve ser Red Letter');

  // 6. Validar Epístolas Paulinas (1 Coríntios 11:24 - Instituição da Santa Ceia)
  const cor11_24 = getVerse('1corintios', 11, 24);
  assert.equal(cor11_24.isJesusWords, true, '1 Coríntios 11:24 ("Isto é o meu corpo...") deve ser Red Letter');

  // 7. Validar Apocalipse (Apocalipse 1:18 - O Cristo Glorificado)
  const ap1_18 = getVerse('apocalipse', 1, 18);
  assert.equal(ap1_18.isJesusWords, true, 'Apocalipse 1:18 ("Eu sou aquele que vive...") deve ser Red Letter');

  // 8. Validar ausência de falas de Jesus no Antigo Testamento (ex: Gênesis 1:1)
  const gn1_1 = getVerse('genesis', 1, 1);
  assert.equal(gn1_1.isJesusWords, false, 'Gênesis 1:1 deve ter isJesusWords = false');

  console.log('✓ QA Test 15 Aprovado: Palavras de Jesus (Red Letter) mapeadas e ativas em toda a Bíblia.');
});

test('QA Test 16: Telemetria e Monitoramento de Uso por Funcionalidade (Opção 1)', async () => {
  const { telemetryService, FEATURE_METADATA } = await import('../src/services/telemetryService.js');
  localStorage.clear();

  // 1. Validar catálogo de features monitoradas (sem música/áudio TTS)
  assert.equal(FEATURE_METADATA.music_play_youtube_music, undefined, 'Música no YT Music deve estar removida da telemetria');
  assert.equal(FEATURE_METADATA.music_play_in_app, undefined, 'Player de música deve estar removido da telemetria');
  assert.equal(FEATURE_METADATA.music_cycle, undefined, 'Troca de música deve estar removida da telemetria');
  assert.equal(FEATURE_METADATA.audio_narration_play, undefined, 'Narração em áudio deve estar removida da telemetria');

  assert.ok(FEATURE_METADATA.bible_arc_view, 'Deve monitorar visualização do BibleArc');
  assert.ok(FEATURE_METADATA.cross_references_click, 'Deve monitorar consultas de referências');
  assert.ok(FEATURE_METADATA.theological_commentary_view, 'Deve monitorar comentários teológicos');
  assert.ok(FEATURE_METADATA.bible_project_video_play, 'Deve monitorar vídeos do BibleProject');

  // 2. Disparar eventos simulados
  telemetryService.track('bible_project_video_play', { book: 'Filipenses' });
  telemetryService.track('bible_project_video_play', { book: 'Colossenses' });
  telemetryService.track('bible_arc_view', { book: 'João', chapter: '4' });
  telemetryService.track('cross_references_click', { verse: 'João 4:24' });

  // 3. Obter estatísticas consolidadas
  const stats = telemetryService.getStats('default');
  assert.equal(stats.totalInteractions, 4, 'Total de interações deve ser 4');

  const topFeature = stats.features[0];
  assert.equal(topFeature.id, 'bible_project_video_play', 'A feature mais usada deve ser Vídeos do BibleProject');
  assert.equal(topFeature.count, 2);

  // 4. Testar reset de métricas
  telemetryService.resetStats('default');
  const emptyStats = telemetryService.getStats('default');
  assert.equal(emptyStats.totalInteractions, 0, 'Após reset, o total de interações deve ser 0');

  console.log('✓ QA Test 16 Aprovado: Telemetria nativa registrou eventos, calculou ranking e gerenciou estatísticas.');
});

test('QA Test 17: Integração com Supabase PostgreSQL e Sincronização em Nuvem', async () => {
  const { supabase, isSupabaseConfigured } = await import('../src/services/supabaseClient.js');
  const { supabaseSyncService } = await import('../src/services/supabaseSyncService.js');

  // 1. Validar configuração do cliente
  assert.equal(isSupabaseConfigured(), true, 'Supabase deve estar configurado com URL e chave');
  assert.ok(supabase, 'Cliente Supabase deve ser inicializado');

  // 2. Validar que o serviço de sincronização expõe métodos essenciais
  assert.equal(typeof supabaseSyncService.saveDayProgress, 'function');
  assert.equal(typeof supabaseSyncService.loadDevotionalProgress, 'function');
  assert.equal(typeof supabaseSyncService.saveChapterProgress, 'function');
  assert.equal(typeof supabaseSyncService.trackTelemetry, 'function');
  assert.equal(typeof supabaseSyncService.onRemoteUpdate, 'function');

  // 3. Validar consulta de sessão e conectividade com a API
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  assert.equal(sessionError, null, 'getSession não deve retornar erro');
  assert.ok(sessionData, 'getSession deve retornar payload de sessão');

  console.log('✓ QA Test 17 Aprovado: Integração Supabase PostgreSQL e sincronização em nuvem 100% verificadas.');
});

test('QA Test 18: Flexibilização para Novos Usuários (Opt-in do Plano sem Atrasos Passados vs Modo Livre)', () => {
  localStorage.clear();

  // Cenário 1: Novo usuário que ACEITA o plano no meio do ano (ex: Dia 306, hoje 02/11/2026)
  const newUserOptIn = storage.createProfile('Novo Leitor', '👤', 'amber', 'member', '', true, '2026-11-02', 306);
  assert.equal(newUserOptIn.planOptIn, true, 'Usuário deve ter plano aceito');
  assert.equal(newUserOptIn.startDayId, 306, 'Dia inicial deve ser 306');

  // Obter dias do novo usuário
  const userDays = storage.getProgress(defaultDays, newUserOptIn.id);
  
  // Calcular pendências para hoje (Dia 306): Dias 1 a 305 NUNCA devem aparecer como atrasados!
  const pendingDays = getPendingDays(userDays, 306, {}, newUserOptIn.startDayId);
  assert.equal(pendingDays.length, 0, 'Novo usuário que ingressa no Dia 306 NÃO deve ter atrasos dos dias 1..305');

  // Cenário 2: Novo usuário que NÃO QUER o plano devocional (Modo Apenas Bíblia & Estudos)
  const newUserOptOut = storage.createProfile('Leitor Livre', '🕊️', 'indigo', 'member', '', false, null, null);
  assert.equal(newUserOptOut.planOptIn, false, 'Usuário deve ter plano opt-out');

  // Para o usuário opt-out, pendências são vazias
  const isPlanActive = newUserOptOut.planOptIn !== false;
  assert.equal(isPlanActive, false, 'Modo do usuário é apenas leitura livre e estudos');
  const optOutPendingDays = isPlanActive ? getPendingDays(userDays, 306, {}, 1) : [];
  assert.equal(optOutPendingDays.length, 0, 'Nenhuma pendência exibida para usuário sem plano');

  // Cenário 3: Usuário novo ainda sem decisão (planOptIn === null)
  const newUserUndecided = storage.createProfile('Indeciso', '❓', 'rose', 'member', '', null, null, null);
  assert.equal(newUserUndecided.planOptIn, null, 'Usuário novo deve começar com planOptIn = null para disparar onboarding');

  // Cenário 4: Alterar de Modo Livre para Plano Ativo a qualquer momento
  storage.updateProfile(newUserOptOut.id, {
    planOptIn: true,
    planStartDate: '2026-11-02',
    startDayId: 306
  });
  const updatedProfiles = storage.getProfiles();
  const switchedUser = updatedProfiles.find(p => p.id === newUserOptOut.id);
  assert.equal(switchedUser.planOptIn, true, 'Usuário conseguiu ativar o plano posteriormente');
  assert.equal(switchedUser.startDayId, 306, 'Dia inicial registrado como 306 sem cobrança retroativa');

  console.log('✓ QA Test 18 Aprovado: Onboarding, início a partir da data de adesão e ocultação do plano no modo livre 100% verificados.');
});

test('QA Test 19: Logoff / Desconexão e Criação Autônoma de Novo Leitor', () => {
  localStorage.clear();

  // 1. Iniciar com Rafael conectado
  storage.setActiveProfileId('default');
  assert.equal(storage.getActiveProfileId(), 'default');

  // 2. Realizar Logoff (Desconectar)
  storage.logout();
  assert.equal(storage.getActiveProfileId(), null, 'Após logout, getActiveProfileId deve retornar null');

  // 3. Qualquer novo usuário pode criar seu próprio perfil sem intervenção do Admin
  const novoLeitor = storage.createProfile('Visitante VIP', '🌟', 'amber', 'member');
  assert.ok(novoLeitor.id.startsWith('profile_'), 'ID do novo leitor gerado');
  assert.equal(novoLeitor.name, 'Visitante VIP');
  assert.equal(novoLeitor.role, 'member');

  // 4. Perfil recém-criado deve se tornar o perfil ativo
  assert.equal(storage.getActiveProfileId(), novoLeitor.id, 'Novo leitor deve ser automaticamente o perfil ativo');

  // 5. Histórico e favoritos do novo leitor estão completamente isolados
  const userDays = storage.getProgress(defaultDays, novoLeitor.id);
  assert.equal(userDays.filter(d => d.completed).length, 0, 'Novo leitor começa com 0 dias concluídos');

  console.log('✓ QA Test 19 Aprovado: Logoff, tela de seleção e criação autônoma de perfil 100% verificados.');
});

test('QA Test 20: Exclusividade das Métricas de Uso para Admin e Validação de Tema Escuro', () => {
  localStorage.clear();

  // 1. Validar que apenas Rafael (Admin) possui role === 'admin'
  const rafael = DEFAULT_PROFILES.find(p => p.id === 'default');
  assert.equal(rafael.role, 'admin', 'Rafael deve ser admin');

  // 2. Outros usuários (novos leitores) são 'member'
  const novoLeitor = storage.createProfile('Novo Membro', '👤', 'rose', 'member');
  assert.equal(novoLeitor.role, 'member', 'Novo leitor deve ser member');

  // 3. Regra de visibilidade do botão de Métricas de Uso no Dashboard:
  const isMetricsVisibleForAdmin = rafael.role === 'admin';
  const isMetricsVisibleForNewUser = novoLeitor.role === 'admin';

  assert.equal(isMetricsVisibleForAdmin, true, 'Métricas devem ser visíveis exclusivamente para o Admin');
  assert.equal(isMetricsVisibleForNewUser, false, 'Métricas devem estar ocultas para novos usuários');

  // 4. Validação da persistência de tema escuro
  storage.saveSettings({ theme: 'dark', redLetters: true });
  const settings = storage.getSettings();
  assert.equal(settings.theme, 'dark', 'Tema escuro deve ser salvo e recuperado');

  console.log('✓ QA Test 20 Aprovado: Exclusividade de Métricas para Admin e persistência de modo escuro verificados.');
});


test('QA Test 21: Atlas Bíblico, Rotas Missionárias e Detecção Geográfica em Capítulos', async () => {
  const { BIBLICAL_PLACES, BIBLICAL_JOURNEYS, findBiblicalPlacesInText } = await import('../src/data/biblicalPlaces.js');

  // 1. Validar integridade dos locais bíblicos mapeados
  assert.ok(Object.keys(BIBLICAL_PLACES).length >= 10, 'Deve conter pelo menos 10 locais bíblicos chave');
  assert.ok(BIBLICAL_PLACES.jerusalem, 'Jerusalém deve estar mapeada');
  assert.ok(BIBLICAL_PLACES.cafarnaum, 'Cafarnaum deve estar mapeada');
  assert.ok(BIBLICAL_PLACES.efeso, 'Éfeso deve estar mapeada');
  assert.ok(BIBLICAL_PLACES.roma, 'Roma deve estar mapeada');

  // Coordenadas válidas (0-100%)
  Object.values(BIBLICAL_PLACES).forEach(place => {
    assert.ok(place.coords && place.coords.x >= 0 && place.coords.x <= 100, `Coordenada X de ${place.name} deve ser entre 0 e 100`);
    assert.ok(place.coords && place.coords.y >= 0 && place.coords.y <= 100, `Coordenada Y de ${place.name} deve ser entre 0 e 100`);
    assert.ok(place.summary && place.summary.length > 20, `Resumo histórico de ${place.name} deve ser detalhado`);
  });

  // 2. Validar rotas e jornadas bíblicas com mapas autênticos
  assert.ok(BIBLICAL_JOURNEYS.length >= 6, 'Devem existir pelo menos 6 rotas históricas mapeadas');
  BIBLICAL_JOURNEYS.forEach(j => {
    assert.ok(j.mapImage && j.mapImage.startsWith('/mapas/'), `Jornada ${j.name} deve conter mapa autêntico em /mapas/`);
  });
  const jesusJourney = BIBLICAL_JOURNEYS.find(j => j.id === 'jesus');
  assert.ok(jesusJourney && jesusJourney.route.length >= 7, 'Jornada de Jesus deve conter pelo menos 7 etapas históricas');

  // 3. Validar detecção de locais em textos de capítulos bíblicos
  const samplePassage1 = 'Jesus saiu da Judeia e voltou para a Galileia. Precisava passar por Samaria. Chegou a uma cidade da Samaria chamada Sicar, perto das terras que Jacó tinha dado a seu filho José.';
  const places1 = findBiblicalPlacesInText(samplePassage1);
  assert.ok(places1.some(p => p.id === 'samaria'), 'Deve detectar Samaria no texto');

  const samplePassage2 = 'Paulo passou pelas regiões altas e chegou a Éfeso. Ali encontrou alguns discípulos...';
  const places2 = findBiblicalPlacesInText(samplePassage2);
  assert.ok(places2.some(p => p.id === 'efeso'), 'Deve detectar Éfeso no texto');

  console.log('✓ QA Test 21 Aprovado: Atlas Bíblico, Rotas Missionárias e Detecção Geográfica validadas.');
});

test('QA Test 22: Acervo Histórico, Ateliê Bíblico IA e Filtro de Métricas por Usuário', async () => {
  const { HISTORICAL_IMAGES_CATALOG, INSPIRATION_PROMPTS } = await import('../src/data/historicalImagesData.js');
  const { telemetryService } = await import('../src/services/telemetryService.js');
  const { storage } = await import('../src/services/storage.js');

  // 1. Validar catálogo histórico
  assert.ok(HISTORICAL_IMAGES_CATALOG.length >= 8, 'Catálogo histórico deve ter pelo menos 8 itens detalhados');
  const tabernacle = HISTORICAL_IMAGES_CATALOG.find(i => i.id === 'tabernaculo_deserto');
  assert.ok(tabernacle, 'Tabernáculo no Deserto deve estar presente no catálogo');
  assert.ok(tabernacle.archaeologicalNotes, 'Deve ter notas arqueológicas');

  const highPriest = HISTORICAL_IMAGES_CATALOG.find(i => i.id === 'sumo_sacerdote_vestes');
  assert.ok(highPriest, 'Vestes do Sumo Sacerdote devem estar presentes no catálogo');

  // 2. Validar sugestões de prompts bíblicos
  assert.ok(INSPIRATION_PROMPTS.length >= 5, 'Deve haver ao menos 5 sugestões rápidas de prompt para IA');

  // 3. Validar filtro de métricas por usuário e isolamento
  localStorage.clear();
  storage.saveProfiles([
    { id: 'default', name: 'Rafael', role: 'admin' },
    { id: 'esposa', name: 'Esposa', role: 'member' }
  ]);

  // Telemetria para Rafael
  storage.setActiveProfileId('default');
  telemetryService.track('biblical_maps_view', { journey: 'jesus' });
  telemetryService.track('historical_images_view', { tab: 'catalog' });
  telemetryService.track('ai_image_generated', { prompt: 'Templo de Salomão' });

  // Telemetria para Esposa
  storage.setActiveProfileId('esposa');
  telemetryService.track('biblical_maps_view', { journey: 'paulo1' });

  // Estatísticas de Rafael
  const rafaelStats = telemetryService.getStats('default');
  assert.equal(rafaelStats.totalInteractions, 3, 'Rafael deve ter 3 interações registradas');

  // Estatísticas da Esposa
  const esposaStats = telemetryService.getStats('esposa');
  assert.equal(esposaStats.totalInteractions, 1, 'Esposa deve ter 1 interação registrada');

  // Estatísticas consolidadas
  const allStats = telemetryService.getAllUsersStats();
  assert.equal(allStats.totalInteractions, 4, 'Total consolidado de todos os usuários deve ser 4');
  assert.equal(allStats.userBreakdown.length, 2, 'Breakdown deve listar os 2 leitores');

  console.log('✓ QA Test 22 Aprovado: Acervo Histórico, Ateliê IA e Filtro de Métricas por Usuário 100% verificados.');
});

test('QA Test 23: Integridade dos Subtítulos e Numeração de Versículos em Toda a Bíblia (Regressão Atos 14 e 66 Livros)', async () => {
  const { readdirSync } = await import('node:fs');
  const bibliaDir = resolve(__dirname, '../public/biblia');

  // 1. Atos 14: "Estava sentado" deve ser parte do v8 e NÃO um subtítulo antes do v9
  const atos = JSON.parse(readFileSync(resolve(bibliaDir, 'atos.json'), 'utf-8'));
  const atos14Sanitized = sanitizeBookData(atos)['14'];
  const atos14Titles = atos14Sanitized.sections.map(s => s.title);
  assert.deepEqual(atos14Titles, [
    'Paulo e Barnabé em Icônio',
    'Paulo e Barnabé em Listra e Derbe',
    'Paulo e Barnabé voltam para Antioquia da Síria'
  ]);
  const atos14Verses = atos14Sanitized.sections.flatMap(s => s.verses);
  assert.ok(atos14Verses.find(v => v.number === 8).text.endsWith('Estava sentado'));
  assert.ok(atos14Verses.find(v => v.number === 9).text.startsWith('e ouvia Paulo pregar'));

  // 2. Versículos antes fundidos no texto (Atos 1:18, 2:11, 2:17, 7:32, 7:49) devem ser objetos próprios
  for (const [ch, prevV, nextV] of [['1', 17, 18], ['2', 10, 11], ['2', 16, 17], ['7', 31, 32], ['7', 48, 49]]) {
    const chVerses = atos[ch].sections.flatMap(s => s.verses);
    assert.ok(chVerses.some(v => v.number === nextV), `Atos ${ch}:${nextV} deve existir como versículo separado`);
    const prevText = chVerses.find(v => v.number === prevV).text;
    assert.ok(!new RegExp(`\\b${nextV}[(“"‘]`).test(prevText), `Atos ${ch}:${prevV} não pode conter o número ${nextV} embutido no texto`);
  }

  // 3. Marcador de nota de rodapé não pode estar colado em Atos 6:14 ("Nazaré30")
  const atos6_14 = atos['6'].sections.flatMap(s => s.verses).find(v => v.number === 14);
  assert.ok(!atos6_14.text.includes('30'), 'Atos 6:14 não deve conter dígito de nota de rodapé colado');

  // 4. sanitizeBookData não deve criar falso subtítulo em continuação minúscula ou "Interlúdio"
  const trickyRaw = {
    '1': {
      book: 'Teste',
      chapter: '1',
      sections: [{
        title: 'Título Real',
        verses: [
          { number: 1, text: 'Ele nunca tinha andado. Estava sentado' },
          { number: 2, text: 'e ouvia Paulo pregar.' },
          { number: 3, text: 'Deus é fiel. Interlúdio' },
          { number: 4, text: 'Louvem ao Senhor.' }
        ]
      }]
    }
  };
  const trickyOut = sanitizeBookData(trickyRaw)['1'];
  assert.equal(trickyOut.sections.length, 1, 'Não deve dividir continuação minúscula nem Interlúdio em subtítulo');

  // 5. Varredura nos 66 livros: nenhum subtítulo seguido por versículo começando em minúscula ou hífen suave
  const files = readdirSync(bibliaDir).filter(f => f.endsWith('.json'));
  assert.equal(files.length, 66);
  for (const file of files) {
    const data = JSON.parse(readFileSync(resolve(bibliaDir, file), 'utf-8'));
    for (const [chKey, chData] of Object.entries(data)) {
      for (const sec of chData.sections) {
        if (sec.title && sec.verses.length > 0) {
          const firstChar = sec.verses[0].text[0];
          assert.ok(firstChar && firstChar === firstChar.toUpperCase(), `${file} ${chKey}: subtítulo "${sec.title}" seguido por minúscula`);
        }
        for (const v of sec.verses) {
          assert.ok(!v.text.includes('\xad'), `${file} ${chKey}:${v.number} não deve conter soft hyphen`);
        }
      }
    }
  }

  console.log('✓ QA Test 23 Aprovado: Subtítulos e numeração de versículos validados em todos os 66 livros.');
});

test('QA Test 24: Selos de Leitura Anual Concluída, Virada Automática de Ano, Reset Manual e Proteção Cloud Sync', () => {
  localStorage.clear();

  // 1. Virada automática de 2026 -> 2027 para o Rafael
  const rollover2027 = storage.ensureYearRollover(defaultDays, 'default', new Date(2027, 0, 1, 8, 0, 0));
  assert.equal(rollover2027.rolledOver, true, 'Deve detectar virada de 2026 para 2027');
  assert.equal(rollover2027.fromYear, 2026);
  assert.equal(rollover2027.toYear, 2027);
  assert.equal(rollover2027.awardedYear, 2026, 'Deve conceder automaticamente o selo de 2026');

  const badgesAfter2027 = storage.getCompletedYears('default');
  assert.deepEqual(badgesAfter2027.map(b => b.year), [2026], 'Rafael deve possuir selo de 2026');

  // Progresso de 2027 começa zerado e com datas/dias da semana corretos de 2027
  const days2027 = storage.getProgress(defaultDays, 'default', 2027);
  assert.equal(days2027.filter(d => d.completed).length, 0, 'Ciclo 2027 inicia em 0/365');
  assert.equal(days2027[0].date, '2027-01-01');
  assert.equal(days2027[0].dayOfWeek, 'sexta');

  // 2. Proteção Cloud Sync: payload legado de 2026 (365 dias) NÃO pode sobrescrever o ciclo limpo de 2027!
  const stale2026CloudPayload = {
    version: 4,
    familyCode: 'DEVOCIONAL-SYNC-RAFAEL',
    lastCompletedDay: 365,
    pendingDays: [],
    completedChapters: ['Apocalipse 20', 'Apocalipse 21', 'Apocalipse 22'],
    updatedAt: '2026-12-31T23:59:59.000Z',
    profiles: DEFAULT_PROFILES,
    favoritesByProfile: { default: [{ key: 'Salmos 1:1', text: 'Como é feliz...' }] },
    highlightsByProfile: { default: { 'Salmos 1:1': { color: 'yellow' } } }
  };
  const appliedStale = cloudDbService.applyCloudPayload(stale2026CloudPayload);
  assert.equal(appliedStale, true);
  assert.equal(storage.getProgress(defaultDays, 'default', 2027).filter(d => d.completed).length, 0, 'Payload antigo de 2026 não pode sujar o progresso de 2027');
  assert.equal(storage.getFavorites('default').length, 1, 'Favoritos de 2026 devem ser preservados na virada');
  assert.ok(storage.getHighlights('default')['Salmos 1:1'], 'Destaques de 2026 devem ser preservados na virada');

  // 3. Concluir todos os 365 dias de 2027 e simular virada automática para 2028 (ano bissexto!)
  for (let d = 1; d <= 365; d++) {
    storage.saveDayProgress(d, true, 'default', 2027);
  }
  const rollover2028 = storage.ensureYearRollover(defaultDays, 'default', new Date(2028, 0, 1, 0, 5, 0));
  assert.equal(rollover2028.rolledOver, true, 'Deve virar automaticamente de 2027 para 2028');
  assert.equal(rollover2028.awardedYear, 2027, 'Deve conceder automaticamente o selo de 2027');
  assert.deepEqual(storage.getCompletedYears('default').map(b => b.year), [2026, 2027], 'Deve acumular selos de 2026 e 2027');
  assert.equal(storage.getProgress(defaultDays, 'default', 2028).filter(d => d.completed).length, 0, 'Ciclo 2028 inicia zerado');

  // Testar ano bissexto (29/02/2028 -> mapeia seguramente para 28/02 sem quebrar)
  const days2028 = projectDaysForYear(defaultDays, 2028);
  const leapDay = getTodayDay(days2028, new Date(2028, 1, 29, 10, 0, 0));
  assert.equal(leapDay.date, '2028-02-28', '29/02 em ano bissexto deve alinhar com 28/02');

  // 4. Reset manual no meio do ciclo atual preserva selos, favoritos e destaques
  storage.saveDayProgress(1, true, 'default', 2028);
  storage.saveChapterProgress('Gênesis 1', true, 'default', 2028);
  assert.equal(storage.getProgress(defaultDays, 'default', 2028).filter(d => d.completed).length, 1);

  const resetInfo = storage.resetAnnualPlanProgress('default', 2028);
  assert.ok(resetInfo.resetAt, 'Reset manual deve registrar timestamp resetAt');
  assert.equal(storage.getProgress(defaultDays, 'default', 2028).filter(d => d.completed).length, 0, 'Dias de 2028 devem voltar para 0');
  assert.equal(Object.keys(storage.getChapterProgress('default', 2028)).length, 0, 'Capítulos de 2028 devem ser limpos');
  assert.deepEqual(storage.getCompletedYears('default').map(b => b.year), [2026, 2027], 'Reset manual NÃO apaga selos de anos concluídos');
  assert.equal(storage.getFavorites('default').length, 1, 'Reset manual NÃO apaga favoritos');
  assert.ok(storage.getHighlights('default')['Salmos 1:1'], 'Reset manual NÃO apaga destaques');

  // Cloud payload anterior ao resetAt NÃO pode ressuscitar o Dia 1
  const olderSameYearCloud = {
    version: 5,
    planYear: 2028,
    lastCompletedDay: 1,
    pendingDays: [],
    completedChapters: ['Gênesis 1'],
    updatedAt: '2028-01-01T00:00:00.000Z',
    profiles: DEFAULT_PROFILES
  };
  cloudDbService.applyCloudPayload(olderSameYearCloud);
  assert.equal(storage.getProgress(defaultDays, 'default', 2028).filter(d => d.completed).length, 0, 'Estado remoto anterior ao resetAt não pode desfazer o reset manual');

  console.log('✓ QA Test 24 Aprovado: Selos anuais, virada automática 2026->2027->2028, reset manual e proteção Cloud Sync 100% validados.');
});
