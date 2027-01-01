import React, { useState } from 'react';
import {
  X,
  Trophy,
  Award,
  RotateCcw,
  Calendar,
  CheckCircle2,
  Sparkles,
  AlertTriangle
} from 'lucide-react';
import { formatDateBR } from '../services/dateUtils';

export default function ConquistasAnuaisModal({
  isOpen,
  onClose,
  activeProfile,
  activePlanYear,
  completedYears = [],
  completedDaysCount = 0,
  onResetCurrentYear
}) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetSuccess, setResetSuccess] = useState(false);

  if (!isOpen) return null;

  const progressPercent = Math.min(100, Math.round((completedDaysCount / 365) * 100));
  const sortedBadges = [...completedYears].sort((a, b) => b.year - a.year);

  const handleConfirmReset = () => {
    if (onResetCurrentYear) {
      onResetCurrentYear();
    }
    setConfirmingReset(false);
    setResetSuccess(true);
    setTimeout(() => setResetSuccess(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-[#141417] sepia:bg-[#FAF6F0] rounded-3xl max-w-lg w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 sepia:border-[#E6DBC8] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Cabeçalho */}
        <div className="p-5 border-b border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] flex items-center justify-between bg-gradient-to-br from-amber-500/12 via-amber-500/5 to-transparent">
          <div className="flex items-center space-x-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 to-amber-600 text-white flex items-center justify-center shadow-md shadow-amber-500/20 shrink-0">
              <Trophy className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base sm:text-lg text-zinc-950 dark:text-zinc-50 sepia:text-[#2C221E] tracking-tight">
                Conquistas & Ciclos Anuais
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400 sepia:text-[#6E5A4F]">
                {activeProfile?.name || 'Leitor'} •{' '}
                {sortedBadges.length === 1
                  ? '1 leitura anual concluída'
                  : `${sortedBadges.length} leituras anuais concluídas`}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setConfirmingReset(false);
              onClose();
            }}
            className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-xl cursor-pointer"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Corpo */}
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Galeria de Selos Conquistados */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                Selos de Leitura Anual Concluída
              </span>
              {sortedBadges.length > 0 && (
                <span className="text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {sortedBadges.length}× Bíblia Completa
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

                  return (
                    <div
                      key={badge.year}
                      className="p-4 rounded-2xl border border-amber-300/80 dark:border-amber-500/35 sepia:border-[#D9BA82] bg-gradient-to-br from-amber-50/90 via-white to-amber-50/40 dark:from-amber-500/12 dark:via-zinc-900/80 dark:to-amber-500/5 sepia:from-[#F6E8CC] sepia:via-[#FAF6F0] sepia:to-[#F3E2C0] flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="flex items-center space-x-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-2xl bg-amber-500/15 dark:bg-amber-500/20 border border-amber-400/50 text-amber-600 dark:text-amber-300 flex flex-col items-center justify-center shrink-0">
                          <Award className="w-5 h-5" />
                          <span className="text-[10px] font-black leading-none mt-0.5">
                            {badge.year}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center space-x-2 flex-wrap">
                            <span className="text-sm font-extrabold text-zinc-950 dark:text-zinc-50 sepia:text-[#2C221E]">
                              Leitura Anual {badge.year}
                            </span>
                            <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300 border border-emerald-500/30">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Concluído</span>
                            </span>
                          </div>
                          <p className="text-xs text-zinc-600 dark:text-zinc-400 sepia:text-[#5C493E] mt-1">
                            {badge.daysCompleted || 365} de {badge.totalDays || 365} dias • Finalizado em {completedDateStr}
                          </p>
                        </div>
                      </div>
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

          {/* Ciclo Atual & Reinício */}
          <div className="p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8] bg-zinc-50/70 dark:bg-zinc-900/60 sepia:bg-[#F3ECE0] space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <Calendar className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="text-sm font-bold text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E]">
                  Ciclo Atual • Plano Anual {activePlanYear}
                </span>
              </div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-400">
                {progressPercent}%
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="w-full h-2 rounded-full bg-zinc-200 dark:bg-zinc-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-emerald-600 dark:bg-emerald-400 transition-all duration-500"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-zinc-500 dark:text-zinc-400">
                <span>{completedDaysCount} de 365 dias lidos</span>
                <span>1º jan – 31 dez {activePlanYear}</span>
              </div>
            </div>

            <div className="flex items-start space-x-2 text-[11px] text-zinc-600 dark:text-zinc-400 sepia:text-[#5C493E] leading-relaxed pt-1">
              <Sparkles className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
              <span>
                Na virada de cada ano (1º de janeiro), a contagem reinicia automaticamente para um novo plano de 365 dias, preservando todos os seus selos, favoritos, grifos e estudos.
              </span>
            </div>

            {resetSuccess && (
              <div className="p-2.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/60 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Contagem de {activePlanYear} reiniciada com sucesso!</span>
              </div>
            )}

            {onResetCurrentYear && (
              <div className="pt-2 border-t border-zinc-200/80 dark:border-zinc-800 sepia:border-[#E6DBC8]">
                {confirmingReset ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300/80 dark:border-amber-800/60 space-y-2.5">
                    <div className="flex items-start space-x-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                        Isso zerará apenas os dias e capítulos marcados em <strong>{activePlanYear}</strong>. Seus selos de anos concluídos, favoritos, grifos e estudos BibleArc serão mantidos.
                      </p>
                    </div>
                    <div className="flex items-center justify-end space-x-2">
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
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="w-full py-2.5 px-3.5 rounded-xl bg-white dark:bg-zinc-800/90 hover:bg-zinc-100 dark:hover:bg-zinc-800 border border-zinc-200/90 dark:border-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-semibold flex items-center justify-center space-x-2 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Reiniciar contagem de {activePlanYear}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
