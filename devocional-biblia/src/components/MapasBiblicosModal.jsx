import React, { useState, useMemo, useEffect } from 'react';
import {
  ArrowLeft,
  X,
  MapPin,
  Search,
  Compass,
  BookOpen,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Map as MapIcon,
  List,
  FileText
} from 'lucide-react';
import { BIBLICAL_PLACES, BIBLICAL_JOURNEYS } from '../data/biblicalPlaces';
import { telemetryService } from '../services/telemetryService';

export default function MapasBiblicosModal({ isOpen, onClose, initialPlaceId = null }) {
  const [selectedJourneyId, setSelectedJourneyId] = useState('jesus');
  const [selectedPlaceId, setSelectedPlaceId] = useState(initialPlaceId || 'jerusalem');
  const [searchQuery, setSearchQuery] = useState('');
  const [zoomLevel, setZoomLevel] = useState(1);
  const [mobileTab, setMobileTab] = useState('map'); // 'map' | 'texts'
  const [viewMode, setViewMode] = useState('map'); // 'map' | 'places'

  useEffect(() => {
    if (initialPlaceId && BIBLICAL_PLACES[initialPlaceId]) {
      setSelectedPlaceId(initialPlaceId);
      const place = BIBLICAL_PLACES[initialPlaceId];
      if (place.journeys && place.journeys.length > 0) {
        setSelectedJourneyId(place.journeys[0]);
      }
    }
  }, [initialPlaceId, isOpen]);

  useEffect(() => {
    if (isOpen) {
      telemetryService.track('biblical_maps_view', { journey: selectedJourneyId });
    }
  }, [isOpen]);

  useEffect(() => {
    setZoomLevel(1);
  }, [selectedJourneyId]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const currentJourney = useMemo(() => {
    return BIBLICAL_JOURNEYS.find(j => j.id === selectedJourneyId) || BIBLICAL_JOURNEYS[0];
  }, [selectedJourneyId]);

  const selectedPlace = useMemo(() => {
    return BIBLICAL_PLACES[selectedPlaceId] || BIBLICAL_PLACES.jerusalem;
  }, [selectedPlaceId]);

  const journeyPlaces = useMemo(() => {
    if (selectedJourneyId === 'all') {
      return Object.values(BIBLICAL_PLACES);
    }
    return currentJourney.route.map(step => ({
      ...BIBLICAL_PLACES[step.placeId],
      stage: step.stage,
      stepLabel: step.label,
      stepNote: step.note
    })).filter(Boolean);
  }, [selectedJourneyId, currentJourney]);

  const filteredPlaces = useMemo(() => {
    if (!searchQuery.trim()) return journeyPlaces;
    const q = searchQuery.toLowerCase().trim();
    return Object.values(BIBLICAL_PLACES).filter(p =>
      p.name.toLowerCase().includes(q) ||
      p.region.toLowerCase().includes(q) ||
      p.summary.toLowerCase().includes(q) ||
      p.aliases.some(a => a.toLowerCase().includes(q))
    );
  }, [searchQuery, journeyPlaces]);

  const handleSelectPlace = (placeId, switchToTextsOnMobile = false) => {
    setSelectedPlaceId(placeId);
    if (switchToTextsOnMobile && window.innerWidth < 768) {
      setMobileTab('texts');
    }
    telemetryService.track('biblical_place_click', { placeId });
  };

  const handleZoom = (delta) => {
    setZoomLevel(prev => Math.min(Math.max(1, +(prev + delta).toFixed(2)), 3));
  };

  const handleResetZoom = () => {
    setZoomLevel(1);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 w-screen h-screen flex flex-col bg-white dark:bg-[#09090b] sepia:bg-[#F5EFE6] text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E] overflow-hidden animate-in fade-in duration-150">

      {/* BARRA SUPERIOR ENXUTA */}
      <header className="px-3 sm:px-5 py-2.5 border-b border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3] bg-white/95 dark:bg-[#111114]/95 sepia:bg-[#FAF6F0]/95 flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-zinc-700 dark:text-zinc-200 sepia:text-[#2C221E] hover:bg-zinc-100 dark:hover:bg-zinc-800 sepia:hover:bg-[#EDE4D3] transition-colors cursor-pointer shrink-0"
            title="Voltar (Esc)"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Voltar</span>
          </button>

          <div className="h-4 w-px bg-zinc-200 dark:bg-zinc-800 sepia:bg-[#E2D6C3] shrink-0 hidden sm:block" />

          <div className="flex items-center gap-2 min-w-0">
            <Compass className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            <h2 className="text-sm sm:text-base font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 sepia:text-[#2C221E] truncate">
              Atlas Bíblico
            </h2>
          </div>
        </div>

        {/* Busca + Toggle Mapa/Lista + Fechar */}
        <div className="flex items-center gap-2 flex-1 justify-end max-w-xl">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar cidade bíblica..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 rounded-xl bg-zinc-100 dark:bg-zinc-900 sepia:bg-[#EFE7D8] border border-zinc-200/80 dark:border-zinc-800 sepia:border-[#DDD0BA] text-xs text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E] placeholder:text-zinc-500 dark:placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-amber-500/60"
            />
          </div>

          <div className="hidden sm:flex items-center bg-zinc-100 dark:bg-zinc-900 sepia:bg-[#EFE7D8] p-0.5 rounded-xl border border-zinc-200/70 dark:border-zinc-800 sepia:border-[#DDD0BA] text-xs shrink-0">
            <button
              type="button"
              onClick={() => setViewMode('map')}
              className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'map'
                  ? 'bg-white dark:bg-zinc-800 sepia:bg-[#FAF6F0] text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" />
              <span>Mapa</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('places')}
              className={`px-2.5 py-1 rounded-lg font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === 'places'
                  ? 'bg-white dark:bg-zinc-800 sepia:bg-[#FAF6F0] text-zinc-900 dark:text-zinc-100 shadow-2xs font-semibold'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
            >
              <List className="w-3.5 h-3.5" />
              <span>Lista ({journeyPlaces.length})</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100 hover:bg-zinc-100 dark:hover:bg-zinc-800 sepia:hover:bg-[#EDE4D3] transition-colors cursor-pointer shrink-0"
            title="Fechar Atlas (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* SELETOR DE JORNADAS (LIMPO, SEM EMOJIS) */}
      <nav className="px-3 sm:px-5 py-2 border-b border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3] bg-zinc-50/70 dark:bg-[#0e0e11] sepia:bg-[#F5EFE6] flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
        {BIBLICAL_JOURNEYS.map(journey => {
          const isSelected = selectedJourneyId === journey.id;
          return (
            <button
              key={journey.id}
              type="button"
              onClick={() => {
                setSelectedJourneyId(journey.id);
                setSearchQuery('');
                if (journey.route && journey.route.length > 0) {
                  setSelectedPlaceId(journey.route[0].placeId);
                }
              }}
              className={`shrink-0 px-3 py-1.5 rounded-xl text-xs transition-colors cursor-pointer ${
                isSelected
                  ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-950 sepia:bg-[#2C221E] sepia:text-[#FAF6F0] font-semibold shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-300 sepia:text-[#5C493E] hover:bg-zinc-200/60 dark:hover:bg-zinc-800/80 sepia:hover:bg-[#E8DEC9] font-medium'
              }`}
            >
              {journey.name}
            </button>
          );
        })}
      </nav>

      {/* ABAS MOBILE: MAPA vs CONTEXTO */}
      <div className="md:hidden flex items-center border-b border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3] bg-zinc-100 dark:bg-zinc-900 sepia:bg-[#EFE7D8] p-1 shrink-0">
        <button
          type="button"
          onClick={() => setMobileTab('map')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileTab === 'map'
              ? 'bg-white dark:bg-zinc-800 sepia:bg-[#FAF6F0] text-zinc-900 dark:text-zinc-100 shadow-2xs'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          <MapIcon className="w-3.5 h-3.5" />
          <span>Mapa Histórico</span>
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('texts')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
            mobileTab === 'texts'
              ? 'bg-white dark:bg-zinc-800 sepia:bg-[#FAF6F0] text-zinc-900 dark:text-zinc-100 shadow-2xs'
              : 'text-zinc-600 dark:text-zinc-400'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span>{selectedPlace.name}</span>
        </button>
      </div>

      {/* CORPO PRINCIPAL EM TELA CHEIA: 65-70% MAPA + PAINEL EDITORIAL */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden min-h-0">

        {/* CANVAS DO MAPA */}
        <div
          className={`relative flex-1 min-w-0 bg-zinc-100 dark:bg-[#111114] sepia:bg-[#EDE4D3] border-b md:border-b-0 md:border-r border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3] flex flex-col overflow-hidden select-none ${
            mobileTab === 'texts' ? 'hidden md:flex' : 'flex'
          }`}
        >
          {/* Faixa informativa sem truncamento agressivo */}
          <div className="px-4 py-2 bg-white/80 dark:bg-[#141418]/90 sepia:bg-[#F5EFE6]/90 border-b border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E2D6C3] flex items-center justify-between gap-3 shrink-0">
            <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 sepia:text-[#2C221E] leading-snug">
              {currentJourney.mapTitle}
            </span>
            <span className="shrink-0 text-xs font-mono font-medium text-zinc-600 dark:text-zinc-300 sepia:text-[#5C493E] bg-zinc-100 dark:bg-zinc-800 sepia:bg-[#E5DAC5] px-2 py-0.5 rounded-md">
              {currentJourney.period}
            </span>
          </div>

          {/* Área de visualização / zoom */}
          <div className="relative flex-1 overflow-auto flex items-center justify-center p-2 sm:p-4">
            {viewMode === 'map' ? (
              <div
                className="relative transition-transform duration-200 ease-out flex items-center justify-center w-full h-full"
                style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
              >
                <img
                  src={currentJourney.mapImage}
                  alt={currentJourney.mapTitle}
                  className="max-h-full max-w-full w-auto h-auto object-contain rounded-xl shadow-lg border border-zinc-300/70 dark:border-zinc-700/70 sepia:border-[#D4C5A9] bg-white"
                  loading="lazy"
                />
              </div>
            ) : (
              <div className="w-full h-full max-w-2xl mx-auto p-2 overflow-y-auto divide-y divide-zinc-200/80 dark:divide-zinc-800/80 sepia:divide-[#DFD2BC]">
                {filteredPlaces.map((place, idx) => {
                  const isSelected = selectedPlaceId === place.id;
                  return (
                    <button
                      key={place.id}
                      type="button"
                      onClick={() => handleSelectPlace(place.id, true)}
                      className={`w-full text-left py-3 px-3 rounded-xl transition-colors flex items-start justify-between gap-3 cursor-pointer ${
                        isSelected
                          ? 'bg-white dark:bg-zinc-800/90 sepia:bg-[#FAF6F0]'
                          : 'hover:bg-white/60 dark:hover:bg-zinc-800/50 sepia:hover:bg-[#FAF6F0]/60'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <span
                          className={`w-6 h-6 rounded-lg text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5 ${
                            isSelected
                              ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950'
                              : 'bg-zinc-200 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
                          }`}
                        >
                          {place.stage || idx + 1}
                        </span>
                        <div>
                          <div className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E]">
                            {place.name}
                          </div>
                          <div className="text-xs text-zinc-600 dark:text-zinc-400 sepia:text-[#5C493E] mt-0.5">
                            {place.stepLabel || place.region}
                          </div>
                        </div>
                      </div>
                      {place.stepNote && (
                        <span className="text-xs font-mono text-zinc-600 dark:text-zinc-400 shrink-0">
                          {place.stepNote}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Controles de Zoom discretos */}
          {viewMode === 'map' && (
            <div className="absolute bottom-14 right-3 flex items-center gap-1 bg-white/95 dark:bg-zinc-900/95 sepia:bg-[#FAF6F0]/95 backdrop-blur-md p-1 rounded-xl border border-zinc-200 dark:border-zinc-700 sepia:border-[#DDD0BA] shadow-md">
              <button
                type="button"
                onClick={() => handleZoom(0.25)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                title="Ampliar"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => handleZoom(-0.25)}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                title="Reduzir"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={handleResetZoom}
                className="p-1.5 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 cursor-pointer"
                title="Resetar zoom"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <span className="text-xs font-mono font-medium px-1.5 text-zinc-700 dark:text-zinc-300 sepia:text-[#2C221E]">
                {Math.round(zoomLevel * 100)}%
              </span>
            </div>
          )}

          {/* Barra de Paradas na base do mapa */}
          {currentJourney.route && currentJourney.route.length > 0 && (
            <div className="bg-white/95 dark:bg-[#111114]/95 sepia:bg-[#FAF6F0]/95 border-t border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3] px-3 py-2 flex items-center gap-1.5 overflow-x-auto scrollbar-none shrink-0">
              <span className="text-xs font-medium text-zinc-500 dark:text-zinc-400 sepia:text-[#6E5A4F] shrink-0 pr-1">
                Paradas:
              </span>
              {currentJourney.route.map(step => {
                const isCurrent = step.placeId === selectedPlaceId;
                const place = BIBLICAL_PLACES[step.placeId];
                return (
                  <button
                    key={step.stage}
                    type="button"
                    onClick={() => handleSelectPlace(step.placeId, true)}
                    className={`shrink-0 px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                      isCurrent
                        ? 'bg-zinc-900 text-white dark:bg-amber-500 dark:text-zinc-950 sepia:bg-[#2C221E] sepia:text-[#FAF6F0] font-semibold'
                        : 'bg-zinc-100 dark:bg-zinc-800/90 sepia:bg-[#EFE7D8] text-zinc-700 dark:text-zinc-300 sepia:text-[#4A3B32] hover:bg-zinc-200 dark:hover:bg-zinc-700'
                    }`}
                  >
                    <span className="opacity-75 font-mono">{step.stage}.</span>
                    <span>{place ? place.name : step.label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* PAINEL LATERAL EDITORIAL */}
        <aside
          className={`w-full md:w-[360px] lg:w-[400px] shrink-0 flex flex-col bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] p-5 sm:p-6 overflow-y-auto ${
            mobileTab === 'map' ? 'hidden md:flex' : 'flex'
          }`}
        >
          <div className="md:hidden mb-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 sepia:border-[#E2D6C3]">
            <button
              type="button"
              onClick={() => setMobileTab('map')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-200 sepia:text-[#2C221E] cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Voltar ao Mapa</span>
            </button>
          </div>

          {/* Cabeçalho do local selecionado */}
          <div className="pb-4 border-b border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E2D6C3]">
            <div className="text-xs font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-400 sepia:text-[#8A5A19]">
              {selectedPlace.region}
            </div>
            <h3 className="text-2xl font-bold tracking-tight text-zinc-950 dark:text-zinc-50 sepia:text-[#2C221E] mt-1 flex items-center gap-2">
              <MapPin className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
              <span>{selectedPlace.name}</span>
            </h3>
            {selectedPlace.modernName && (
              <p className="text-xs text-zinc-600 dark:text-zinc-400 sepia:text-[#6E5A4F] mt-1">
                {selectedPlace.modernName}
              </p>
            )}
          </div>

          {/* Contexto histórico direto na superfície (sem container soup) */}
          <div className="py-5 border-b border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E2D6C3]">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 sepia:text-[#6E5A4F] mb-2">
              Contexto Histórico e Geográfico
            </h4>
            <p className="text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 sepia:text-[#3E312B]">
              {selectedPlace.summary}
            </p>
          </div>

          {/* Acontecimentos bíblicos */}
          <div className="pt-5 flex-1">
            <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-400 sepia:text-[#6E5A4F] mb-3 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
              <span>Acontecimentos Bíblicos Marcantes</span>
            </h4>
            <ul className="divide-y divide-zinc-200/70 dark:divide-zinc-800/80 sepia:divide-[#E6DBC8]">
              {selectedPlace.events && selectedPlace.events.map((ev, i) => (
                <li key={i} className="py-3 first:pt-0 flex items-start gap-2.5 text-sm leading-relaxed text-zinc-800 dark:text-zinc-200 sepia:text-[#3E312B]">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400 mt-2 shrink-0" />
                  <span>{ev}</span>
                </li>
              ))}
            </ul>
          </div>
        </aside>

      </div>
    </div>
  );
}
