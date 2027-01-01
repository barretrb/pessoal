import React, { useState, useMemo, useEffect } from 'react';
import {
  Play,
  ExternalLink,
  CheckCircle2,
  Circle,
  AlertCircle,
  Calendar,
  BookOpen,
  Video,
  ArrowRight,
  BookMarked,
  Compass,
  GitCommit,
  SlidersHorizontal,
  Trophy,
  Award,
  X
} from 'lucide-react';
import { getMediaForDay, getDistinctBooksFromReadings } from '../data/dailyMedia';
import { parseReading } from '../services/bibleService';
import { formatDateBR } from '../services/dateUtils';
import { telemetryService } from '../services/telemetryService';

const resolvedVideoCache = new Map();

const MONTH_PILLS = [
  { id: '01', label: 'Jan' },
  { id: '02', label: 'Fev' },
  { id: '03', label: 'Mar' },
  { id: '04', label: 'Abr' },
  { id: '05', label: 'Mai' },
  { id: '06', label: 'Jun' },
  { id: '07', label: 'Jul' },
  { id: '08', label: 'Ago' },
  { id: '09', label: 'Set' },
  { id: '10', label: 'Out' },
  { id: '11', label: 'Nov' },
  { id: '12', label: 'Dez' },
  { id: 'all', label: '365 Dias' }
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bom dia';
  if (h < 18) return 'Boa tarde';
  return 'Boa noite';
}

const BOOK_ABBR = {
  'Gênesis': 'Gn', 'Êxodo': 'Êx', 'Levítico': 'Lv', 'Números': 'Nm', 'Deuteronômio': 'Dt',
  'Josué': 'Js', 'Juízes': 'Jz', 'Rute': 'Rt', '1 Samuel': '1Sm', '2 Samuel': '2Sm',
  '1 Reis': '1Rs', '2 Reis': '2Rs', '1 Crônicas': '1Cr', '2 Crônicas': '2Cr',
  'Esdras': 'Ed', 'Neemias': 'Ne', 'Ester': 'Et', 'Jó': 'Jó', 'Salmos': 'Sl',
  'Provérbios': 'Pv', 'Eclesiastes': 'Ec', 'Cânticos': 'Ct', 'Isaías': 'Is',
  'Jeremias': 'Jr', 'Lamentações': 'Lm', 'Ezequiel': 'Ez', 'Daniel': 'Dn',
  'Oseias': 'Os', 'Joel': 'Jl', 'Amós': 'Am', 'Obadias': 'Ob', 'Jonas': 'Jn',
  'Miqueias': 'Mq', 'Naum': 'Na', 'Habacuque': 'Hc', 'Sofonias': 'Sf', 'Ageu': 'Ag',
  'Zacarias': 'Zc', 'Malaquias': 'Ml', 'Mateus': 'Mt', 'Marcos': 'Mc', 'Lucas': 'Lc',
  'João': 'Jo', 'Atos': 'At', 'Romanos': 'Rm', '1 Coríntios': '1Co', '2 Coríntios': '2Co',
  'Gálatas': 'Gl', 'Efésios': 'Ef', 'Filipenses': 'Fp', 'Colossenses': 'Cl',
  '1 Tessalonicenses': '1Ts', '2 Tessalonicenses': '2Ts', '1 Timóteo': '1Tm',
  '2 Timóteo': '2Tm', 'Tito': 'Tt', 'Filemom': 'Fm', 'Hebreus': 'Hb', 'Tiago': 'Tg',
  '1 Pedro': '1Pe', '2 Pedro': '2Pe', '1 João': '1Jo', '2 João': '2Jo', '3 João': '3Jo',
  'Judas': 'Jd', 'Apocalipse': 'Ap'
};

function formatReadingsCompact(readings = [], compactCrossBook = false) {
  if (!readings || readings.length === 0) return '';
  if (readings.length === 1) return readings[0];
  const parsed = readings.map(r => {
    const { book, chapter } = parseReading(r);
    return { book, ch: chapter };
  });
  const first = parsed[0];
  const last = parsed[parsed.length - 1];
  if (parsed.every(p => p.book === first.book)) {
    return `${first.book} ${first.ch}–${last.ch}`;
  }
  if (compactCrossBook) {
    const b1 = BOOK_ABBR[first.book] || first.book;
    const b2 = BOOK_ABBR[last.book] || last.book;
    return `${b1} ${first.ch} – ${b2} ${last.ch}`;
  }
  return `${first.book} ${first.ch} – ${last.book} ${last.ch}`;
}

export default function Dashboard({
  days,
  dayBookData,
  currentDayId,
  pendingDayId,
  allPendingDays = [],
  onSelectDay,
  onToggleChapter,
  chapterProgress = {},
  onOpenBibleNav,
  onOpenStudyInfo,
  onOpenBibleArc,
  activeProfile,
  dashboardLayout,
  onOpenMaps,
  onOpenCustomize,
  onOptInPlan,
  activePlanYear = new Date().getFullYear(),
  completedYears = [],
  showRolloverBanner = false,
  rolledOverFromYear = null,
  onDismissRolloverBanner,
  onOpenAchievements
}) {
  const currentDayData = days.find(d => d.id === currentDayId);
  const currentMonthStr = currentDayData?.date ? currentDayData.date.split('-')[1] : '01';

  const [filter, setFilter] = useState('pending'); // all, pending, completed
  const [selectedMonth, setSelectedMonth] = useState(currentMonthStr);
  const [showVideoPlayer, setShowVideoPlayer] = useState(false);
  const [selectedVideoIdx, setSelectedVideoIdx] = useState(0);
  const [selectedChannelId, setSelectedChannelId] = useState('bibleproject');
  const [resolvedVideo, setResolvedVideo] = useState(null);
  const [isResolvingVideo, setIsResolvingVideo] = useState(false);

  useEffect(() => {
    setSelectedMonth(currentMonthStr);
  }, [currentMonthStr]);

  useEffect(() => {
    setShowVideoPlayer(false);
    setSelectedVideoIdx(0);
    setSelectedChannelId('bibleproject');
  }, [currentDayId]);

  const activeMedia = useMemo(
    () => getMediaForDay(currentDayId, currentDayData),
    [currentDayId, currentDayData]
  );
  const pendingDayData = pendingDayId ? days.find(d => d.id === pendingDayId) : null;

  const currentReadings = useMemo(
    () => (currentDayData?.readings && currentDayData.readings.length > 0
      ? currentDayData.readings
      : ['Gênesis 1', 'Gênesis 2', 'Salmos 1']),
    [currentDayData]
  );

  const firstParsed = parseReading(currentReadings[0] || 'Gênesis 1');
  const activeBookName = firstParsed.book || 'Gênesis';
  const activeChapterNum = firstParsed.chapter || '1';

  const dayBooks = useMemo(
    () => getDistinctBooksFromReadings(currentReadings),
    [currentReadings]
  );

  const dayVideos = activeMedia?.videos || [];
  const safeVideoIdx = selectedVideoIdx < dayVideos.length ? selectedVideoIdx : 0;
  const activeVideo = dayVideos[safeVideoIdx] || dayVideos[0] || null;
  const channelOptions = activeVideo?.channelOptions || [];
  const displayedVideo =
    channelOptions.find(c => c.id === selectedChannelId) || activeVideo;

  useEffect(() => {
    if (!displayedVideo || displayedVideo.youtubeId || !displayedVideo.searchQuery) {
      setResolvedVideo(null);
      setIsResolvingVideo(false);
      return;
    }

    const cacheKey = `${displayedVideo.id || 'bp'}|${displayedVideo.bookName}|${displayedVideo.searchQuery}`;
    if (resolvedVideoCache.has(cacheKey)) {
      setResolvedVideo(resolvedVideoCache.get(cacheKey));
      setIsResolvingVideo(false);
      return;
    }

    const controller = new AbortController();
    setResolvedVideo(null);
    setIsResolvingVideo(true);

    const params = new URLSearchParams({
      q: displayedVideo.searchQuery,
      book: displayedVideo.bookName || '',
      channel: displayedVideo.channel || ''
    });

    fetch(`/api/youtube_search.php?${params.toString()}`, { signal: controller.signal })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (controller.signal.aborted) return;
        const resolved = data?.found && data?.videoId ? data : null;
        resolvedVideoCache.set(cacheKey, resolved);
        setResolvedVideo(resolved);
      })
      .catch(() => {
        if (!controller.signal.aborted) setResolvedVideo(null);
      })
      .finally(() => {
        if (!controller.signal.aborted) setIsResolvingVideo(false);
      });

    return () => controller.abort();
  }, [displayedVideo?.id, displayedVideo?.bookName, displayedVideo?.youtubeId, displayedVideo?.searchQuery, displayedVideo?.channel]);

  const effectiveVideo = resolvedVideo
    ? {
        ...displayedVideo,
        youtubeId: resolvedVideo.videoId,
        title: resolvedVideo.title || displayedVideo.title,
        channel: resolvedVideo.channel || displayedVideo.channel
      }
    : displayedVideo;

  // Extrai um Versículo em Destaque real do capítulo de hoje para o Hero Card
  const featuredVerse = useMemo(() => {
    const chObj = dayBookData?.[String(activeChapterNum)] || dayBookData?.[activeChapterNum];
    if (!chObj?.sections) return null;
    const allVerses = chObj.sections.flatMap(s => s.verses || []);
    if (allVerses.length === 0) return null;
    const picked =
      allVerses.find(v => v.text && v.text.length >= 55 && v.text.length <= 190 && (v.crossReferences?.length >= 2 || v.isJesusWords)) ||
      allVerses.find(v => v.text && v.text.length >= 50 && v.text.length <= 200) ||
      allVerses[0];
    return picked
      ? {
          citation: `${chObj.book || activeBookName} ${activeChapterNum}:${picked.number}`,
          text: picked.text
        }
      : null;
  }, [dayBookData, activeChapterNum, activeBookName]);

  const isRafael = activeProfile?.id === 'default' || activeProfile?.name?.trim().toLowerCase() === 'rafael' || activeProfile?.role === 'admin';
  const isPlanActive = activeProfile?.planOptIn !== false;
  const startDay = isRafael ? 1 : (activeProfile?.startDayId || 1);
  const totalDaysInUserPlan = Math.max(1, 365 - startDay + 1);

  const totalCompleted = days.filter(d => d.completed && (isRafael || d.id >= startDay)).length;
  const progressPercent = Math.min(100, Math.round((totalCompleted / (isRafael ? 365 : totalDaysInUserPlan)) * 100));

  const completedTodayChapters = currentReadings.filter(r => !!chapterProgress[r]?.completed).length;

  const filteredDays = days.filter(d => {
    if (filter === 'completed' && !d.completed) return false;
    if (filter === 'pending' && (d.completed || d.id < startDay || d.id > currentDayId)) return false;
    if (filter !== 'pending' && selectedMonth !== 'all') {
      const m = d.date ? d.date.split('-')[1] : '';
      if (m !== selectedMonth) return false;
    }
    return true;
  });

  const hidden = dashboardLayout?.hidden || {};
  const showHero = isPlanActive && !hidden['todayPending'] && Boolean(currentDayData);
  const showVideo = !hidden['video'] && Boolean(activeVideo);

  // Circular SVG progress ring metrics
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (progressPercent / 100) * ringCircumference;

  const completedYearsSorted = useMemo(
    () => [...(completedYears || [])].sort((a, b) => b.year - a.year),
    [completedYears]
  );
  const rolloverCompletedPrevious = Boolean(
    rolledOverFromYear && completedYearsSorted.some(b => b.year === rolledOverFromYear)
  );

  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-6 overflow-x-clip">

      {/* 1. HEADER COMPACTO: SAUDAÇÃO HUMANA + SELOS ANUAIS + ANEL DE PROGRESSO ANUAL */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
            {currentDayData?.dayOfWeek
              ? `${currentDayData.dayOfWeek.charAt(0).toUpperCase()}${currentDayData.dayOfWeek.slice(1)}, `
              : ''}
            {formatDateBR(currentDayData?.date, true, true)} • Dia {currentDayId} de 365
          </p>
          <h1 className="text-2xl sm:text-[26px] font-bold text-zinc-950 dark:text-zinc-50 tracking-tight mt-0.5">
            {getGreeting()}, {activeProfile?.name || 'Leitor'}
          </h1>
        </div>

        <div className="flex items-center flex-wrap gap-2.5 self-start sm:self-auto">
          {completedYearsSorted.length > 0 && (
            <button
              type="button"
              onClick={() => onOpenAchievements && onOpenAchievements()}
              className="flex items-center space-x-2.5 px-3.5 py-2 rounded-2xl bg-gradient-to-br from-amber-50/95 to-amber-100/60 dark:from-amber-500/15 dark:to-amber-500/5 sepia:from-[#F6E8CC] sepia:to-[#EFE0BE] border border-amber-300/80 dark:border-amber-500/35 sepia:border-[#D9BA82] hover:border-amber-400 dark:hover:border-amber-400/60 transition-all cursor-pointer shadow-2xs group"
              title="Ver selos de leitura anual concluída e gerenciar ciclo"
            >
              <div className="w-8 h-8 rounded-xl bg-amber-500/15 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                <Trophy className="w-4 h-4" />
              </div>
              <div className="text-left pr-0.5">
                <div className="text-[11px] font-bold text-amber-950 dark:text-amber-200 sepia:text-[#3D2B1F] leading-tight">
                  Leitura Anual Concluída
                </div>
                <div className="flex items-center gap-1 mt-0.5 flex-wrap">
                  {completedYearsSorted.map(b => (
                    <span
                      key={b.year}
                      className="inline-flex items-center px-1.5 py-0.2 rounded-md bg-amber-500/20 dark:bg-amber-400/20 text-amber-900 dark:text-amber-200 text-[10px] font-extrabold tracking-tight"
                    >
                      {b.year}
                    </span>
                  ))}
                </div>
              </div>
            </button>
          )}

          {isPlanActive && (
            <button
              type="button"
              onClick={() => onOpenAchievements && onOpenAchievements()}
              className="flex items-center space-x-3 px-3.5 py-2 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors shadow-2xs cursor-pointer text-left"
              title={`Gerenciar ciclo do Plano Anual ${activePlanYear}`}
            >
              <div className="relative w-10 h-10 flex items-center justify-center shrink-0">
                <svg className="w-10 h-10 -rotate-90" viewBox="0 0 44 44">
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    className="text-zinc-100 dark:text-zinc-800"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3.5"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    strokeLinecap="round"
                    className="text-emerald-600 dark:text-emerald-400 transition-all duration-500"
                  />
                </svg>
                <span className="absolute text-[10px] font-bold text-zinc-900 dark:text-zinc-100">
                  {progressPercent}%
                </span>
              </div>
              <div className="pr-1">
                <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-tight">
                  Plano Anual {activePlanYear}
                </div>
                <div className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  {totalCompleted} de 365 dias lidos
                </div>
              </div>
            </button>
          )}

          <button
            onClick={() => {
              telemetryService.track('dashboard_customize');
              onOpenCustomize && onOpenCustomize();
            }}
            className="p-2.5 rounded-xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer shadow-2xs"
            title="Configurar blocos visíveis"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* BANNER CELEBRATIVO DE VIRADA DE ANO / NOVO CICLO */}
      {isPlanActive && showRolloverBanner && totalCompleted === 0 && (
        <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-amber-50/90 via-emerald-50/60 to-white dark:from-amber-500/12 dark:via-emerald-500/10 dark:to-[#141417] sepia:from-[#F6E8CC] sepia:via-[#EFE7D5] sepia:to-[#FAF6F0] border border-amber-300/80 dark:border-amber-500/35 sepia:border-[#D9BA82] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start space-x-3">
            <div className="w-9 h-9 rounded-xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="text-xs sm:text-sm font-bold text-zinc-950 dark:text-zinc-50 sepia:text-[#2C221E]">
                {rolloverCompletedPrevious
                  ? `Parabéns pela leitura anual de ${rolledOverFromYear}! Novo ciclo ${activePlanYear} iniciado`
                  : `Feliz Ano Novo! Plano Anual ${activePlanYear} iniciado`}
              </div>
              <p className="text-xs text-zinc-600 dark:text-zinc-300 sepia:text-[#5C493E] mt-0.5 leading-relaxed">
                {rolloverCompletedPrevious
                  ? `Seu selo de Leitura Anual Concluída (${rolledOverFromYear}) está salvo no seu perfil e a contagem foi reiniciada automaticamente para o Dia 1 de ${activePlanYear}.`
                  : `Sua contagem anual foi reiniciada automaticamente na virada do ano. Seus favoritos, grifos e estudos continuam preservados.`}
              </p>
            </div>
          </div>

          <div className="flex items-center space-x-2 shrink-0 self-end sm:self-center">
            {onOpenAchievements && (
              <button
                type="button"
                onClick={onOpenAchievements}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold transition-colors cursor-pointer"
              >
                Ver selo
              </button>
            )}
            {onDismissRolloverBanner && (
              <button
                type="button"
                onClick={onDismissRolloverBanner}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
                title="Dispensar aviso"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* MODO SEM PLANO ATIVO */}
      {!isPlanActive && (
        <div className="p-5 rounded-2xl bg-white dark:bg-[#141417] border border-zinc-200/80 dark:border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
          <div>
            <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
              Modo de Leitura Livre Ativo
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
              Explore os 66 livros da Bíblia, estudos exegéticos e mapas no seu ritmo, sem metas diárias.
            </p>
          </div>
          {onOptInPlan && (
            <button
              onClick={onOptInPlan}
              className="px-4 py-2 rounded-xl bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 font-semibold text-xs shrink-0 cursor-pointer"
            >
              Ativar Plano Anual
            </button>
          )}
        </div>
      )}

      {/* BANNER DE RECUPERAÇÃO FULL-WIDTH (ACIMA DO GRID PRINCIPAL PARA MANTER ALTURAS SINCRONIZADAS) */}
      {isPlanActive && !hidden['todayPending'] && pendingDayData && (
        <div className="p-4 rounded-2xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200/80 dark:border-amber-900/50 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100">
                Leitura em aberto • Dia {pendingDayData.id} ({formatDateBR(pendingDayData.date)})
                {allPendingDays.length > 1 ? ` e mais ${allPendingDays.length - 1}` : ''}
              </div>
              <div className="text-xs text-zinc-600 dark:text-zinc-400 mt-0.5">
                {pendingDayData.readings.join(', ')}
              </div>
            </div>
          </div>

          <button
            onClick={() => onSelectDay(pendingDayData.id)}
            className="inline-flex items-center justify-center space-x-1.5 px-3.5 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-amber-300/80 dark:border-amber-800 text-amber-900 dark:text-amber-200 font-semibold text-xs hover:bg-amber-100/50 transition-colors shrink-0 cursor-pointer"
          >
            <span>Recuperar</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* 2. BLOCO TOPO: HERO DE LEITURA (7 COL.) + VÍDEO BIBLEPROJECT (5 COL.) COM ALTURAS SINCRONIZADAS */}
      {(showHero || showVideo) && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">

          {/* HERO CARD: LEITURA DE HOJE + VERSÍCULO EM DESTAQUE */}
          {showHero && (
            <section
              className={`${
                showVideo ? 'lg:col-span-7' : 'lg:col-span-12'
              } min-w-0 h-full flex flex-col justify-between rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] p-6 sm:p-7 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-5`}
            >
              <div className="space-y-5">
                {/* Top Meta */}
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center space-x-2">
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300 text-[11px] font-semibold tracking-wide uppercase">
                      Leitura de Hoje
                    </span>
                    <span className="text-xs text-zinc-400 dark:text-zinc-500">•</span>
                    <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                      ~{currentReadings.length * 4} min
                    </span>
                  </div>

                  <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400">
                    {completedTodayChapters}/{currentReadings.length} capítulos concluídos
                  </span>
                </div>

                {/* Título Nítido */}
                <div>
                  <h2 className="text-2xl sm:text-3xl font-bold text-zinc-950 dark:text-zinc-50 tracking-tight">
                    {formatReadingsCompact(currentReadings)}
                  </h2>
                  <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                    Nova Versão Transformadora (NVT) • Referências exegéticas e notas expositivas
                  </p>
                </div>

                {/* Versículo-Chave do Dia */}
                {featuredVerse && (
                  <div
                    onClick={() => onSelectDay(currentDayData.id)}
                    className="p-4 rounded-xl bg-zinc-50/90 dark:bg-zinc-900/70 sepia:bg-[#F3ECE0] border border-zinc-100 dark:border-zinc-800/80 sepia:border-[#E6DBC8] cursor-pointer hover:border-zinc-300 dark:hover:border-zinc-700 transition-colors"
                  >
                    <p className="text-sm text-zinc-700 dark:text-zinc-200 sepia:text-[#2C221E] leading-relaxed">
                      “{featuredVerse.text}”
                    </p>
                    <p className="text-[11px] font-semibold text-zinc-500 dark:text-zinc-400 mt-2">
                      {featuredVerse.citation} (NVT)
                    </p>
                  </div>
                )}

                {/* Checklist Interativo de Capítulos */}
                <div className="space-y-2">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 dark:text-zinc-500">
                    Capítulos do Dia
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {currentReadings.map(r => {
                      const isDone = !!chapterProgress[r]?.completed;
                      return (
                        <button
                          key={r}
                          type="button"
                          onClick={() => onToggleChapter && onToggleChapter(r, !isDone)}
                          className={`px-3 py-2.5 rounded-xl text-xs font-medium flex items-center justify-between transition-all cursor-pointer border ${
                            isDone
                              ? 'bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/70 font-semibold'
                              : 'bg-white dark:bg-zinc-900/50 text-zinc-700 dark:text-zinc-300 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                          }`}
                          title={isDone ? 'Marcar como não lido' : 'Marcar capítulo como concluído'}
                        >
                          <span className="truncate">{r}</span>
                          {isDone ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 ml-1.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-zinc-300 dark:text-zinc-600 shrink-0 ml-1.5" />
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Botão Primário Limpo e Proporcional */}
              <div className="pt-1 flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                <button
                  onClick={() => onSelectDay(currentDayData.id)}
                  className="flex-1 inline-flex items-center justify-center space-x-2 px-5 py-3 rounded-xl bg-zinc-950 hover:bg-zinc-800 dark:bg-white dark:hover:bg-zinc-200 text-white dark:text-zinc-950 font-semibold text-sm transition-colors cursor-pointer shadow-2xs"
                >
                  <BookOpen className="w-4 h-4" />
                  <span>{currentDayData.completed ? 'Rever Leitura de Hoje' : 'Continuar Leitura'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>

                <button
                  onClick={onOpenBibleNav}
                  className="inline-flex items-center justify-center space-x-1.5 px-4 py-3 rounded-xl bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 font-medium text-xs sm:text-sm transition-colors cursor-pointer"
                >
                  <span>Outro Livro</span>
                </button>
              </div>
            </section>
          )}

          {/* VÍDEO BIBLEPROJECT COM SELETOR MULTI-LIVRO QUANDO APLICÁVEL */}
          {showVideo && (
            <section
              className={`${
                showHero ? 'lg:col-span-5' : 'lg:col-span-12'
              } min-w-0 h-full flex flex-col rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] overflow-hidden shadow-[0_1px_3px_rgba(0,0,0,0.03)]`}
            >
              {/* Barra de seleção quando a leitura do dia cobre mais de 1 livro */}
              {dayVideos.length > 1 && (
                <div className="px-4 py-2.5 border-b border-zinc-100 dark:border-zinc-800/80 sepia:border-[#E6DBC8] flex items-center justify-between gap-2 bg-zinc-50/70 dark:bg-zinc-900/50">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 inline-flex items-center gap-1.5 shrink-0">
                    <Video className="w-3.5 h-3.5 text-amber-500" />
                    <span>Vídeos de Hoje</span>
                  </span>

                  <div className="flex items-center gap-1 overflow-x-auto">
                    {dayVideos.map((vid, idx) => {
                      const isActive = idx === safeVideoIdx;
                      return (
                        <button
                          key={vid.bookId || vid.bookName}
                          type="button"
                          onClick={() => {
                            setSelectedVideoIdx(idx);
                            setShowVideoPlayer(false);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-medium shrink-0 transition-colors cursor-pointer ${
                            isActive
                              ? 'bg-zinc-900 dark:bg-amber-500 text-white dark:text-zinc-950 font-semibold shadow-2xs'
                              : 'bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200/80 dark:border-zinc-700 hover:border-amber-500/60'
                          }`}
                        >
                          {vid.bookName}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Área 16:9: Embed Verificado OU Card Honesto de Busca YouTube */}
              {effectiveVideo.youtubeId ? (
                showVideoPlayer ? (
                  <div className="aspect-video w-full bg-black relative shrink-0">
                    <iframe
                      className="w-full h-full"
                      src={`https://www.youtube.com/embed/${effectiveVideo.youtubeId}?autoplay=1&rel=0`}
                      title={effectiveVideo.title}
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                    />
                    <button
                      onClick={() => setShowVideoPlayer(false)}
                      className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-black/75 text-white text-xs font-medium hover:bg-black cursor-pointer"
                    >
                      Fechar
                    </button>
                  </div>
                ) : (
                  <div
                    onClick={() => {
                      telemetryService.track('bible_project_video_play', {
                        book: effectiveVideo.bookName || activeBookName,
                        channel: effectiveVideo.channel || 'BibleProject Português',
                        video: effectiveVideo.title
                      });
                      setShowVideoPlayer(true);
                    }}
                    className="relative aspect-video w-full bg-zinc-900 cursor-pointer group overflow-hidden shrink-0"
                  >
                    <img
                      src={`https://i.ytimg.com/vi/${effectiveVideo.youtubeId}/hqdefault.jpg`}
                      alt={effectiveVideo.title}
                      className="w-full h-full object-cover opacity-85 group-hover:scale-105 transition-transform duration-500"
                      loading="lazy"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                    <div className="absolute top-3 left-3 inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-black/60 backdrop-blur-xs text-white text-[11px] font-medium">
                      <Video className="w-3 h-3 text-amber-400" />
                      <span>{effectiveVideo.channel || 'BibleProject Português'}</span>
                    </div>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <div className="w-12 h-12 rounded-full bg-white/95 text-zinc-950 flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </div>
                    </div>
                  </div>
                )
              ) : (
                <div className="aspect-video w-full bg-gradient-to-br from-zinc-900 via-zinc-900 to-zinc-800 p-5 flex flex-col justify-between shrink-0 text-white">
                  <div className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-md bg-white/10 text-white text-[11px] font-medium self-start">
                    <Video className="w-3 h-3 text-amber-400" />
                    <span>{effectiveVideo.channel || 'BibleProject Português'}</span>
                  </div>

                  <div className="space-y-2.5">
                    <div>
                      <div className="text-base sm:text-lg font-bold leading-snug">
                        {effectiveVideo.title}
                      </div>
                      {isResolvingVideo ? (
                        <div className="text-xs text-amber-300 mt-0.5">
                          Buscando vídeo de {effectiveVideo.channel}...
                        </div>
                      ) : effectiveVideo.tagline ? (
                        <div className="text-xs text-zinc-300 mt-0.5">
                          {effectiveVideo.tagline}
                        </div>
                      ) : null}
                    </div>
                    <a
                      href={effectiveVideo.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() =>
                        telemetryService.track('bible_project_video_play', {
                          book: effectiveVideo.bookName,
                          channel: effectiveVideo.channel || 'YouTube',
                          video: effectiveVideo.title,
                          externalSearch: true
                        })
                      }
                      className="inline-flex items-center space-x-2 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-semibold text-xs transition-colors"
                    >
                      <span>Assistir no YouTube</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              )}

              {/* Informações do Vídeo e Seletor de Canais */}
              <div className="p-5 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="text-sm sm:text-base font-semibold text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E] leading-snug">
                      {effectiveVideo.title.replace('BibleProject Português | ', '').replace('BibleProject | ', '')}
                    </h3>
                    {effectiveVideo.searchUrl && (
                      <a
                        href={effectiveVideo.searchUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 shrink-0 mt-0.5"
                        title="Ver no YouTube"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    )}
                  </div>
                  {effectiveVideo.description && (
                    <p className="text-xs text-zinc-600 dark:text-zinc-400 sepia:text-[#5C493E] mt-1.5 line-clamp-2 leading-relaxed">
                      {effectiveVideo.description}
                    </p>
                  )}
                </div>

                {channelOptions.length > 1 && (
                  <div className="pt-2.5 border-t border-zinc-100 dark:border-zinc-800/70 sepia:border-[#E6DBC8] space-y-1.5">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 sepia:text-[#6E5A4F]">
                      Canais para {activeVideo.bookName}
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {channelOptions.map(opt => {
                        const isChannelActive = (displayedVideo?.id || 'bibleproject') === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setSelectedChannelId(opt.id);
                              setShowVideoPlayer(false);
                              telemetryService.track('bible_project_video_play', {
                                book: activeVideo.bookName,
                                channel: opt.channel,
                                action: 'switch_channel'
                              });
                            }}
                            className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                              isChannelActive
                                ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950 sepia:bg-[#2C221E] sepia:text-[#FAF6F0] font-semibold'
                                : 'bg-zinc-100 dark:bg-zinc-800/80 sepia:bg-[#EFE7D8] text-zinc-700 dark:text-zinc-300 sepia:text-[#4A3B32] border border-zinc-200/70 dark:border-zinc-700/70 hover:border-zinc-300 dark:hover:border-zinc-600'
                            }`}
                          >
                            {opt.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {dayVideos.length > 1 && (
                  <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800/70 sepia:border-[#E6DBC8] flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                    <span>
                      {safeVideoIdx + 1} de {dayVideos.length} livros de hoje
                    </span>
                    <span className="font-medium text-amber-700 dark:text-amber-400">
                      {activeVideo.bookName}
                    </span>
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      )}

      {/* 3. FAIXA FULL-WIDTH DE ESTUDO CONTEXTUAL (3 COLUNAS EQUILIBRADAS, ZERO ESPAÇO VAZIO) */}
      {!hidden['studyBanner'] && (
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 items-stretch">

          {/* CARD 1: GUIA(S) DO(S) LIVRO(S) — SUPORTA 1 OU MÚLTIPLOS LIVROS */}
          {dayBooks.length <= 1 ? (
            <button
              type="button"
              onClick={() => {
                telemetryService.track('theological_commentary_view', { book: activeBookName });
                onOpenStudyInfo && onOpenStudyInfo(activeBookName);
              }}
              className="h-full p-5 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-all cursor-pointer group shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4"
            >
              <div>
                <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center mb-3 group-hover:bg-amber-500/15 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                  <BookMarked className="w-4 h-4" />
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  Guia de {activeBookName}
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Autor, contexto histórico e estrutura literária
                </p>
              </div>
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                <span>Abrir panorama</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ) : (
            <div className="h-full p-5 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center">
                    <BookMarked className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-amber-500/10 text-amber-800 dark:text-amber-300">
                    {dayBooks.length} livros hoje
                  </span>
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  Guias dos Livros
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Autor, contexto e estrutura de cada livro de hoje
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {dayBooks.map(b => (
                  <button
                    key={b.bookId}
                    type="button"
                    onClick={() => {
                      telemetryService.track('theological_commentary_view', { book: b.book });
                      onOpenStudyInfo && onOpenStudyInfo(b.book);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <span>{b.book}</span>
                    <ArrowRight className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* CARD 2: BIBLEARC — SUPORTA QUALQUER CAPÍTULO DA LEITURA DE HOJE */}
          {currentReadings.length <= 1 ? (
            <button
              type="button"
              onClick={() => {
                telemetryService.track('bible_arc_view', { book: activeBookName, chapter: activeChapterNum });
                onOpenBibleArc && onOpenBibleArc(activeBookName, activeChapterNum);
              }}
              className="h-full p-5 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-all cursor-pointer group shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4"
            >
              <div>
                <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center mb-3 group-hover:bg-amber-500/15 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                  <GitCommit className="w-4 h-4" />
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  BibleArc
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Lógica e discurso de {activeBookName} {activeChapterNum}
                </p>
              </div>
              <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                <span>Abrir diagrama</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          ) : (
            <div className="h-full p-5 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center">
                    <GitCommit className="w-4 h-4" />
                  </div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
                    {currentReadings.length} capítulos
                  </span>
                </div>
                <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                  BibleArc
                </div>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                  Estrutura lógica das passagens de hoje
                </p>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {currentReadings.map(r => {
                  const p = parseReading(r);
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        telemetryService.track('bible_arc_view', { book: p.book, chapter: p.chapter });
                        onOpenBibleArc && onOpenBibleArc(p.book, p.chapter);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/90 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-100 text-xs font-medium transition-colors cursor-pointer"
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* CARD 3: ATLAS BÍBLICO */}
          <button
            type="button"
            onClick={() => {
              telemetryService.track('biblical_maps_view', { source: 'dashboard_bento' });
              onOpenMaps && onOpenMaps();
            }}
            className="h-full p-5 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] hover:border-zinc-300 dark:hover:border-zinc-700 text-left transition-all cursor-pointer group shadow-[0_1px_2px_rgba(0,0,0,0.02)] flex flex-col justify-between gap-4"
          >
            <div>
              <div className="w-9 h-9 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 flex items-center justify-center mb-3 group-hover:bg-amber-500/15 group-hover:text-amber-700 dark:group-hover:text-amber-300 transition-colors">
                <Compass className="w-4 h-4" />
              </div>
              <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                Atlas Bíblico
              </div>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                Mapas, cidades e rotas históricas
              </p>
            </div>
            <div className="text-xs font-semibold text-amber-700 dark:text-amber-400 inline-flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
              <span>Explorar mapas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </div>
          </button>

        </section>
      )}

      {/* 4. CRONOGRAMA ANUAL LIMPO POR MÊS (ABAIXO DA DOBRA) */}
      {isPlanActive && !hidden['calendar'] && (
        <section
          id="annual-plan-section"
          className="min-w-0 rounded-2xl bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] border border-zinc-200/80 dark:border-zinc-800/90 sepia:border-[#E6DBC8] p-5 sm:p-6 shadow-[0_1px_3px_rgba(0,0,0,0.03)] space-y-4 overflow-hidden"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center space-x-2.5">
              <Calendar className="w-4 h-4 text-zinc-500" />
              <h3 className="text-base font-semibold text-zinc-900 dark:text-zinc-100">
                Cronograma de Leitura
              </h3>
            </div>

            <div className="flex items-center space-x-1 bg-zinc-100 dark:bg-zinc-800/90 p-1 rounded-xl text-xs font-medium self-start sm:self-auto">
              <button
                onClick={() => setFilter('all')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  filter === 'all' ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold' : 'text-zinc-500'
                }`}
              >
                Por Mês
              </button>
              <button
                onClick={() => setFilter('pending')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  filter === 'pending' ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold' : 'text-zinc-500'
                }`}
              >
                Em Aberto
              </button>
              <button
                onClick={() => setFilter('completed')}
                className={`px-3 py-1 rounded-lg transition-colors cursor-pointer ${
                  filter === 'completed' ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold' : 'text-zinc-500'
                }`}
              >
                Concluídos ({totalCompleted})
              </button>
            </div>
          </div>

          {filter !== 'pending' && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              {MONTH_PILLS.map(m => (
                <button
                  key={m.id}
                  onClick={() => setSelectedMonth(m.id)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium shrink-0 transition-all cursor-pointer ${
                    selectedMonth === m.id
                      ? 'bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 font-semibold'
                      : 'bg-zinc-50 dark:bg-zinc-800/50 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          )}

          {filteredDays.length === 0 ? (
            <div className="py-8 text-center text-xs text-zinc-400">
              {filter === 'pending'
                ? 'Tudo em dia. Nenhuma leitura em aberto.'
                : 'Nenhuma leitura encontrada neste filtro.'}
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-7 gap-2.5 max-h-96 overflow-y-auto pr-1">
              {filteredDays.map(d => {
                const isToday = d.id === currentDayId;
                const isPending = !d.completed && d.id >= startDay && d.id < currentDayId;
                const shortReading = formatReadingsCompact(d.readings, true);

                return (
                  <button
                    key={d.id}
                    onClick={() => onSelectDay(d.id)}
                    className={`p-3 rounded-xl text-left transition-all border cursor-pointer flex flex-col justify-between ${
                      isToday
                        ? 'border-zinc-900 dark:border-amber-500 bg-zinc-900/5 dark:bg-amber-500/10 ring-1 ring-zinc-900 dark:ring-amber-500'
                        : isPending
                        ? 'border-amber-300/80 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20'
                        : d.completed
                        ? 'border-zinc-200/70 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/40 hover:border-zinc-300'
                        : 'border-zinc-200/70 dark:border-zinc-800 bg-white dark:bg-zinc-900/20 hover:border-zinc-300'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full mb-1.5">
                      <span className="text-[11px] font-medium text-zinc-400">
                        {d.date.split('-').slice(1).reverse().join('/')}
                      </span>
                      {d.completed ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                      ) : isToday ? (
                        <span className="text-[9px] font-bold uppercase px-1.5 py-0.2 rounded bg-zinc-900 dark:bg-amber-500 text-white dark:text-zinc-950">
                          Hoje
                        </span>
                      ) : null}
                    </div>
                    <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 leading-snug line-clamp-1" title={d.readings.join(', ')}>
                      {shortReading}
                    </div>
                    <div className="text-[10px] text-zinc-400 mt-0.5">
                      Dia {d.id}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      )}

    </div>
  );
}
