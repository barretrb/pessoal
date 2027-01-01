import React, { useState } from 'react';
import { 
  X, 
  User, 
  UserPlus, 
  Check, 
  Trash2, 
  ShieldCheck, 
  Lock, 
  KeyRound, 
  Users, 
  BookOpen,
  Edit2,
  Calendar,
  Sparkles,
  LogOut,
  Trophy,
  Award,
  RotateCcw,
  AlertTriangle
} from 'lucide-react';

const AVATAR_OPTIONS = ['👨', '👩', '👦', '👧', '👴', '👵', '✝️', '📖', '🕊️', '❤️'];

export default function PerfilModal({
  isOpen,
  onClose,
  profiles,
  activeProfileId,
  onSelectProfileRequest, // Passa por verificação de PIN se necessário
  onCreateProfile,
  onDeleteProfile,
  onUpdateAdminPin,
  onUpdateProfile,
  onLogout,
  getProfileProgressStats,
  getProfileCompletedYears,
  activePlanYear = new Date().getFullYear(),
  currentDayId = 1,
  onResetCurrentYear,
  onOpenAchievements
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newAvatar, setNewAvatar] = useState('👩');
  const [newRole, setNewRole] = useState('member');
  
  // Estado para alterar PIN do Admin
  const [isEditingPin, setIsEditingPin] = useState(false);
  const [newPinValue, setNewPinValue] = useState('');
  const [pinSuccessMsg, setPinSuccessMsg] = useState(false);
  const [pinErrorMsg, setPinErrorMsg] = useState('');
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [resetDoneMsg, setResetDoneMsg] = useState(false);

  if (!isOpen) return null;

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0];
  const isAdmin = activeProfile?.role === 'admin';
  const activeBadges = getProfileCompletedYears ? getProfileCompletedYears(activeProfile?.id) : [];

  const handleCreate = (e) => {
    e.preventDefault();
    if (!newName.trim()) return;
    onCreateProfile(newName.trim(), newAvatar, 'rose', newRole);
    setNewName('');
    setIsCreating(false);
  };

  const handleSavePin = (e) => {
    e.preventDefault();
    const cleanPin = newPinValue.trim();
    if (cleanPin.length < 4 || cleanPin.length > 6) {
      setPinErrorMsg('O PIN deve ter entre 4 e 6 caracteres.');
      return;
    }
    setPinErrorMsg('');
    const ok = onUpdateAdminPin ? onUpdateAdminPin(cleanPin) : false;
    if (ok === false) {
      setPinErrorMsg('Não foi possível atualizar o PIN.');
      return;
    }
    setPinSuccessMsg(true);
    setTimeout(() => {
      setPinSuccessMsg(false);
      setIsEditingPin(false);
      setNewPinValue('');
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
      <div className="bg-white dark:bg-zinc-900 rounded-3xl max-w-md w-full shadow-2xl border border-zinc-200 dark:border-zinc-800 overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Cabeçalho */}
        <div className="p-4 sm:p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between bg-zinc-50 dark:bg-zinc-900/80">
          <div className="flex items-center space-x-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center border border-amber-500/30">
              <Users className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-extrabold text-base text-zinc-900 dark:text-zinc-50">
                Gerenciamento de Contas
              </h3>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                {isAdmin ? 'Conta Principal (Administrador)' : 'Perfil de Leitura Individual'}
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 rounded-xl"
            title="Fechar"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Lista de Perfis */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 bg-zinc-50/50 dark:bg-zinc-950/40">
          
          <div className="space-y-3">
            {profiles.map(p => {
              const isActive = p.id === activeProfileId;
              const isTargetAdmin = p.role === 'admin';
              const stats = getProfileProgressStats ? getProfileProgressStats(p.id) : { completedDays: 0, percent: 0 };
              const pBadges = getProfileCompletedYears ? getProfileCompletedYears(p.id) : [];

              return (
                <div
                  key={p.id}
                  onClick={() => onSelectProfileRequest(p)}
                  className={`p-3.5 sm:p-4 rounded-2xl border-2 transition-all cursor-pointer flex items-center justify-between group ${
                    isActive
                      ? 'border-amber-500 bg-amber-50/70 dark:bg-amber-950/40 shadow-xs'
                      : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/90'
                  }`}
                >
                  <div className="flex items-center space-x-3 min-w-0">
                    <span className="text-2xl w-11 h-11 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center shadow-2xs border border-zinc-200 dark:border-zinc-700 shrink-0">
                      {p.avatar || '👤'}
                    </span>
                    <div className="min-w-0">
                      <div className="flex items-center space-x-2 flex-wrap gap-y-1">
                        <span className="font-bold text-sm text-zinc-900 dark:text-zinc-100 truncate">
                          {p.name}
                        </span>
                        {isTargetAdmin && (
                          <span className="inline-flex items-center space-x-1 text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-amber-500 text-white shadow-2xs">
                            <ShieldCheck className="w-3 h-3" />
                            <span>Admin</span>
                          </span>
                        )}
                        {!isTargetAdmin && (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300">
                            Membro
                          </span>
                        )}
                        {p.requiresPin && (
                          <Lock className="w-3.5 h-3.5 text-zinc-400 dark:text-zinc-500" title="Protegido por PIN" />
                        )}
                      </div>
                      
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center space-x-1 mt-0.5">
                        <BookOpen className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                        <span>{stats.completedDays} de 365 dias ({stats.percent}%) • {activePlanYear}</span>
                      </p>

                      {pBadges.length > 0 && (
                        <div className="flex items-center flex-wrap gap-1 mt-1.5">
                          {pBadges.map(b => (
                            <span
                              key={b.year}
                              className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100/90 dark:bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-300/80 dark:border-amber-500/40"
                            >
                              <Trophy className="w-2.5 h-2.5 text-amber-600 dark:text-amber-400" />
                              <span>Concluído {b.year}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center space-x-1">
                    {isActive ? (
                      <span className="w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-xs">
                        <Check className="w-4 h-4 stroke-[3]" />
                      </span>
                    ) : (
                      /* Apenas o Admin Rafael pode excluir outras contas */
                      isAdmin && !isTargetAdmin && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (window.confirm(`Tem certeza que deseja excluir o perfil de "${p.name}"?`)) {
                              onDeleteProfile(p.id);
                            }
                          }}
                          className="p-2 text-zinc-400 hover:text-rose-500 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                          title="Excluir este perfil"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Seção de Preferências: Plano Devocional Anual vs Modo Livre + Reinício de Ciclo */}
          <div className="p-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800/90 shadow-2xs space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center">
                  <Calendar className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Plano Devocional Anual ({activePlanYear})
                  </h4>
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400">
                    Para o perfil ativo: <strong>{activeProfile?.name}</strong>
                  </p>
                </div>
              </div>

              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                activeProfile?.planOptIn !== false
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                  : 'bg-zinc-100 text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300'
              }`}>
                {activeProfile?.planOptIn !== false ? '✓ Ativo' : 'Oculto (Modo Livre)'}
              </span>
            </div>

            <p className="text-[11px] text-zinc-600 dark:text-zinc-300 leading-relaxed">
              {activeProfile?.planOptIn !== false
                ? `Ciclo ${activePlanYear} ativo ${activeProfile?.planStartDate ? `desde ${activeProfile.planStartDate.split('-').reverse().join('/')}` : `desde 01/01/${activePlanYear}`}. A contagem reinicia automaticamente a cada virada de ano (1º de janeiro).`
                : 'O plano devocional está oculto. Você tem acesso livre à Bíblia completa, aos comentários teológicos e ao Arqueamento BibleArc sem metas ou atrasos.'}
            </p>

            {resetDoneMsg && (
              <div className="p-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-[11px] font-semibold">
                ✓ Contagem de {activePlanYear} reiniciada! Seus selos, favoritos e grifos foram preservados.
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                const willEnable = activeProfile?.planOptIn === false;
                const todayStr = new Date().toISOString().split('T')[0];
                if (onUpdateProfile) {
                  onUpdateProfile(activeProfile.id, {
                    planOptIn: willEnable,
                    planStartDate: willEnable ? todayStr : null,
                    startDayId: willEnable ? (currentDayId || 1) : null
                  });
                }
              }}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center space-x-1.5 shadow-2xs cursor-pointer ${
                activeProfile?.planOptIn !== false
                  ? 'bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-700 dark:hover:bg-zinc-600 text-zinc-700 dark:text-zinc-200'
                  : 'bg-amber-500 hover:bg-amber-600 text-white shadow-amber-500/20'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                {activeProfile?.planOptIn !== false
                  ? 'Ocultar Plano (Mudar para Modo Leitura Livre)'
                  : 'Ativar Plano Devocional a partir de Hoje'}
              </span>
            </button>

            {/* Conquistas e Reinício Manual do Ciclo */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-700/70 space-y-2">
              {onOpenAchievements && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAchievements();
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100/80 dark:bg-amber-500/15 dark:hover:bg-amber-500/25 text-amber-900 dark:text-amber-300 border border-amber-300/70 dark:border-amber-500/35 text-xs font-bold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5" />
                  <span>
                    Ver Selos Anuais {activeBadges.length > 0 ? `(${activeBadges.map(b => b.year).join(', ')})` : ''}
                  </span>
                </button>
              )}

              {activeProfile?.planOptIn !== false && onResetCurrentYear && (
                confirmingReset ? (
                  <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 space-y-2">
                    <div className="flex items-start space-x-2">
                      <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                      <p className="text-[11px] text-amber-950 dark:text-amber-200 leading-relaxed">
                        Reiniciar a contagem de <strong>{activePlanYear}</strong> para 0/365? Seus selos de anos concluídos, favoritos e destaques não serão apagados.
                      </p>
                    </div>
                    <div className="flex items-center justify-end space-x-2">
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(false)}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-zinc-600 dark:text-zinc-300 cursor-pointer"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetCurrentYear();
                          setConfirmingReset(false);
                          setResetDoneMsg(true);
                          setTimeout(() => setResetDoneMsg(false), 3000);
                        }}
                        className="px-3 py-1 rounded-lg text-[11px] font-bold bg-amber-600 hover:bg-amber-700 text-white cursor-pointer"
                      >
                        Sim, reiniciar {activePlanYear}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingReset(true)}
                    className="w-full py-2 px-3 rounded-xl bg-zinc-50 hover:bg-zinc-100 dark:bg-zinc-900/70 dark:hover:bg-zinc-700/70 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700 text-xs font-semibold flex items-center justify-center space-x-1.5 transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Reiniciar contagem de {activePlanYear}</span>
                  </button>
                )
              )}
            </div>
          </div>

          {/* Seção Exclusiva do Admin: Alterar PIN de Segurança */}
          {isAdmin && (
            <div className="pt-2">
              {isEditingPin ? (
                <form onSubmit={handleSavePin} className="p-4 rounded-2xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/30 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-900 dark:text-amber-300 flex items-center space-x-1.5">
                      <KeyRound className="w-4 h-4 text-amber-600" />
                      <span>Alterar PIN do Administrador (Rafael)</span>
                    </span>
                    <button 
                      type="button" 
                      onClick={() => setIsEditingPin(false)}
                      className="text-xs text-zinc-400 hover:text-zinc-600"
                    >
                      Cancelar
                    </button>
                  </div>

                  <input
                    type="password"
                    maxLength={6}
                    value={newPinValue}
                    onChange={(e) => {
                      setNewPinValue(e.target.value);
                      if (pinErrorMsg) setPinErrorMsg('');
                    }}
                    placeholder="Novo PIN (4 a 6 dígitos)"
                    className="w-full text-center tracking-widest text-base font-mono py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100"
                    required
                  />

                  {pinErrorMsg && (
                    <p className="text-xs text-rose-600 dark:text-rose-400 font-semibold text-center">
                      {pinErrorMsg}
                    </p>
                  )}

                  {pinSuccessMsg && (
                    <p className="text-xs text-emerald-600 dark:text-emerald-400 font-bold text-center">
                      PIN atualizado e sincronizado com sucesso.
                    </p>
                  )}

                  <button
                    type="submit"
                    className="w-full py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs"
                  >
                    Salvar Novo PIN
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setIsEditingPin(true)}
                  className="w-full py-2.5 px-3 rounded-2xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-bold flex items-center justify-center space-x-2 transition-colors border border-zinc-200 dark:border-zinc-700"
                >
                  <Lock className="w-3.5 h-3.5 text-amber-600" />
                  <span>Segurança: Alterar PIN do Rafael (Admin)</span>
                </button>
              )}
            </div>
          )}

          {/* Adicionar Novo Perfil (Disponível para qualquer leitor) */}
          {isCreating ? (
              <form onSubmit={handleCreate} className="p-4 rounded-2xl border-2 border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/40 dark:bg-amber-950/20 space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Adicionar Novo Perfil de Leitura
                </h4>
                
                <div>
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400">
                    Nome do Leitor
                  </label>
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Ex: Esposa, Filho, etc."
                    className="w-full mt-1 px-3 py-2 text-sm rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-amber-500"
                    autoFocus
                    required
                  />
                </div>

                <div>
                  <label className="text-xs font-medium text-zinc-600 dark:text-zinc-400 block mb-1">
                    Avatar
                  </label>
                  <div className="flex items-center flex-wrap gap-1.5">
                    {AVATAR_OPTIONS.map(av => (
                      <button
                        key={av}
                        type="button"
                        onClick={() => setNewAvatar(av)}
                        className={`w-8 h-8 rounded-lg flex items-center justify-center text-lg ${
                          newAvatar === av 
                            ? 'bg-amber-500 text-white scale-110 shadow-xs' 
                            : 'bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700'
                        }`}
                      >
                        {av}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center justify-end space-x-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsCreating(false)}
                    className="px-3 py-1.5 text-xs font-semibold text-zinc-500 hover:text-zinc-700"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-xs"
                  >
                    Salvar Membro
                  </button>
                </div>
              </form>
            ) : (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full py-3 px-4 rounded-2xl border-2 border-dashed border-zinc-300 dark:border-zinc-700 hover:border-amber-500 text-zinc-600 dark:text-zinc-300 hover:text-amber-600 text-xs font-bold flex items-center justify-center space-x-2 transition-colors"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Adicionar Novo Leitor</span>
              </button>
            )}

        </div>

        {/* Rodapé Informativo e Ação de Sair */}
        <div className="p-4 bg-zinc-50 dark:bg-zinc-900 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            {isAdmin ? '🔒 Administrador protegido por PIN' : 'Leitor Individual'}
          </p>
          <button
            type="button"
            onClick={() => {
              onClose();
              if (onLogout) onLogout();
            }}
            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 text-xs font-bold transition-colors cursor-pointer"
            title="Sair deste perfil e ir para a tela de escolha de leitor"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sair / Logoff</span>
          </button>
        </div>

      </div>
    </div>
  );
}
