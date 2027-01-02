import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Trophy,
  Award,
  RotateCcw,
  Calendar,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  BookOpen,
  Share2,
  Check
} from 'lucide-react';
import { formatDateBR } from '../services/dateUtils';

function AnnualSealMedallion({ year }) {
  return (
    <div
      className="relative w-14 h-14 shrink-0 flex items-center justify-center select-none"
      aria-label={`Selo Bíblia Completa ${year}`}
    >
      <svg viewBox="0 0 64 64" className="w-full h-full drop-shadow-sm" fill="none">
        <defs>
          <linearGradient id={`seal-gold-${year}`} x1="8" y1="6" x2="56" y2="58" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FDE68A" />
            <stop offset="45%" stopColor="#F59E0B" />
            <stop offset="100%" stopColor="#B45309" />
          </linearGradient>
          <linearGradient id={`seal-inner-${year}`} x1="14" y1="12" x2="50" y2="52" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#451A03" />
            <stop offset="100%" stopColor="#78350F" />
          </linearGradient>
        </defs>
        {/* Fitas inferiores */}
        <path d="M22 44L17 59L25 54.5L29 59V46" fill="#D97706" />
        <path d="M42 44L47 59L39 54.5L35 59V46" fill="#B45309" />
        {/* Medalhão externo */}
        <circle cx="32" cy="28" r="22" fill={`url(#seal-gold-${year})`} />
        <circle cx="32" cy="28" r="19" fill={`url(#seal-inner-${year})`} stroke="#FDE68A" strokeWidth="1.2" strokeOpacity="0.7" />
        {/* Estrela discreta no topo */}
        <path
          d="M32 13L33.3 15.8L36.4 16.2L34.1 18.3L34.7 21.3L32 19.8L29.3 21.3L29.9 18.3L27.6 16.2L30.7 15.8L32 13Z"
          fill="#FDE68A"
        />
        {/* Ano em destaque */}
        <text
          x="32"
          y="34.5"
          textAnchor="middle"
          fill="#FEF3C7"
          fontSize="12.5"
          fontWeight="800"
          fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
          letterSpacing="0.4"
        >
          {year}
        </text>
      </svg>
    </div>
  );
}

export default function ConquistasAnuaisModal({
  isOpen,
  onClose,
  activeProfile,
  activePlanYear,
  completedYears = [],
  completedDaysCount = 0,
  onResetCurrentYear,
  onStartReading
}) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);
  const [shareFeedback, setShareFeedback] = useState(null);

  const handleClose = useCallback(() => {
    setConfirmingReset(false);
    onClose();
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, handleClose]);

  if (!isOpen) return null;

  const rawPercent = (completedDaysCount / 365) * 100;
  const progressBarWidth =
    completedDaysCount <= 0 ? 0 : Math.min(100, Math.max(rawPercent, 2));
  const progressPercentLabel =
    completedDaysCount <= 0
      ? '0%'
      : rawPercent < 1
        ? `${rawPercent.toFixed(1).replace('.', ',')}%`
        : `${Math.min(100, Math.round(rawPercent))}%`;
  const sortedBadges = [...completedYears].sort((a, b) => b.year - a.year);

  const handleConfirmReset = () => {
    if (onResetCurrentYear) {
      onResetCurrentYear();
    }
    setConfirmingReset(false);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 3000);
  };

  const showShareFeedback = (year, status) => {
    setShareFeedback({ year, status });
    setTimeout(() => {
      setShareFeedback(prev => (prev?.year === year ? null : prev));
    }, 2400);
  };

  const handleShareBadge = async (badge, completedDateStr) => {
    const shareText = `Concluí a leitura completa da Bíblia em ${badge.year} (${badge.daysCompleted || 365} dias • finalizado em ${completedDateStr}) no Devocional 365!`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({
          title: `Bíblia Completa • ${badge.year}`,
          text: shareText
        });
        return;
      } catch (e) {
        if (e?.name === 'AbortError') return;
        console.warn('Falha no navigator.share, tentando clipboard:', e);
      }
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareText);
        showShareFeedback(badge.year, 'copied');
        return;
      }
      showShareFeedback(badge.year, 'error');
    } catch (err) {
      console.warn('Falha ao copiar conquista para a área de transferência:', err);
      showShareFeedback(badge.year, 'error');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="conquistas-modal-title"
    >
      <div
        className="bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] rounded-3xl max-w-lg w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 sepia:border-[#E6DBC8] overflow-hidden flex flex-col max-h-[92vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho */}
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] flex items-center justify-between bg-gradient-to-br from-amber-500/12 via-amber-500/5 to-transparent">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="conquistas-modal-title"
                className="font-extrabold text-base sm:text-lg text-zinc-950 dark:text-zinc-50 sepia:text-[#2C221E] tracking-tight"
              >
                Conquistas & Ciclos Anuais
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 sepia:text-[#6E5A4F]">
                {activeProfile?.name || 'Leitor'} •{' '}
                {sortedBadges.length === 1
                  ? '1 Bíblia Completa'
                  : `${sortedBadges.length} Bíblias Completas`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-xl cursor-pointer"
            title="Fechar"
            aria-label="Fechar modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Galeria de Selos Conquistados */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Selos Conquistados
              </span>
              {sortedBadges.length > 1 && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {sortedBadges.length} ciclos
                </span>
              )}
            </div>

            {sortedBadges.length > 0 ? (
              <div className="grid grid-cols-1 gap-3">
                {sortedBadges.map(badge => {
                  const completedDateStr =
                    typeof badge.completedAt === 'string' && badge.completedAt.length >= 10
                      ? formatDateBR(badge.completedAt.slice(0, 10), false, true)
                      : `31/12/${badge.year}`;
                  const feedback = shareFeedback?.year === badge.year ? shareFeedback.status : null;

                  return (
                    <div
                      key={badge.year}
                      className="p-4 rounded-2xl border border-amber-400/50 dark:border-amber-500/40 sepia:border-[#D9BA82] bg-gradient-to-br from-amber-50 via-white to-amber-100/40 dark:from-[#261B0A] dark:via-[#1B1814] dark:to-[#1F170B] sepia:from-[#F6E8CC] sepia:via-[#FAF6F0] sepia:to-[#F3E2C0] flex items-center justify-between gap-3.5 shadow-sm"
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <AnnualSealMedallion year={badge.year} />
                        <div className="min-w-0">
                          <h4 className="text-sm sm:text-base font-extrabold text-zinc-950 dark:text-amber-50 sepia:text-[#2C221E] tracking-tight truncate">
                            Bíblia Completa • {badge.year}
                          </h4>
                          <p className="text-xs text-zinc-600 dark:text-zinc-300 sepia:text-[#5C493E] mt-0.5 leading-snug">
                            66 livros • {badge.daysCompleted || 365} dias concluídos em {completedDateStr}
                          </p>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleShareBadge(badge, completedDateStr)}
                        className="px-2.5 py-2 rounded-xl border border-amber-400/30 bg-amber-500/10 hover:bg-amber-500/20 text-amber-700 dark:text-amber-300 transition-colors shrink-0 cursor-pointer flex items-center gap-1.5"
                        title="Compartilhar ou copiar conquista"
                        aria-label={`Compartilhar conquista de ${badge.year}`}
                      >
                        {feedback === 'copied' ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              Copiado!
                            </span>
                          </>
                        ) : feedback === 'error' ? (
                          <>
                            <AlertTriangle className="w-4 h-4 text-rose-500" />
                            <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400">
                              Erro
                            </span>
                          </>
                        ) : (
                          <Share2 className="w-4 h-4" />
                        )}
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="p-4 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-700 text-center space-y-1.5">
                <Award className="w-6 h-6 text-zinc-400 mx-auto" />
                <p className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                  Nenhum ciclo anual concluído ainda
                </p>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                  Ao completar os 365 dias do plano, seu selo com o ano de conclusão será desbloqueado automaticamente aqui.
                </p>
              </div>
            )}
          </div>

          {/* Ciclo Atual & Progresso */}
          <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] bg-zinc-50/70 dark:bg-zinc-900/60 sepia:bg-[#F3ECE0] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
                <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E] truncate">
                  Ciclo Atual • Plano Anual {activePlanYear}
                </span>
              </div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                {progressPercentLabel}
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-500"
                  style={{ width: `${progressBarWidth}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>{completedDaysCount} de 365 dias lidos</span>
                <span>1º jan – 31 dez {activePlanYear}</span>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[11px] text-zinc-600 dark:text-zinc-400 sepia:text-[#5C493E] pt-0.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0" />
              <span>
                Em 1º de janeiro o plano reinicia para 365 dias, preservando selos, favoritos e estudos.
              </span>
            </div>

            {resetSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Contagem de {activePlanYear} reiniciada com sucesso!</span>
              </div>
            )}

            {completedDaysCount < 365 && onStartReading && (
              <button
                type="button"
                onClick={onStartReading}
                className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-sm shadow-amber-500/20 transition-colors cursor-pointer"
              >
                <BookOpen className="w-4 h-4" />
                <span>
                  {completedDaysCount === 0
                    ? `Começar leitura de ${activePlanYear}`
                    : `Continuar leitura de ${activePlanYear}`}
                </span>
              </button>
            )}

            {completedDaysCount > 0 && onResetCurrentYear && (
              <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8]">
                {confirmingReset ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 space-y-2.5">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                        Isso zerará apenas os dias e capítulos marcados em <strong>{activePlanYear}</strong>. Seus selos de anos concluídos, favoritos, grifos e estudos BibleArc serão mantidos.
                      </p>
                    </div>
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(false)}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-zinc-600 dark:text-zinc-300 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmReset}
                        className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                      >
                        Confirmar reinício
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex justify-center">
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(true)}
                      className="py-1.5 px-3 rounded-lg text-[11px] font-medium text-zinc-500 dark:text-zinc-400 hover:text-amber-700 dark:hover:text-amber-300 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/70 flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reiniciar contagem de {activePlanYear}</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
