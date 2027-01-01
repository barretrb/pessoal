// Camada de persistência local e gerenciamento de perfis, progresso, favoritos e segurança
import { projectDaysForYear, getCurrentYear } from './dateUtils.js';

const STORAGE_KEYS = {
  PROFILES: "devocional_profiles_v1",
  ACTIVE_PROFILE: "devocional_active_profile_v1",
  PROGRESS: "devocional_plano_progress_v1",
  CHAPTERS_PROGRESS: "devocional_chapters_progress_v1",
  ANNUAL_BADGES: "devocional_annual_badges_v1",
  PLAN_YEAR_STATE: "devocional_plan_year_state_v1",
  HIGHLIGHTS: "devocional_highlights_v1",
  FAVORITES: "devocional_favorites_v1",
  NOTES: "devocional_notes_v1",
  BIBLE_ARCS: "devocional_bible_arcs_v1",
  SETTINGS: "devocional_settings_v1",
  DASHBOARD_LAYOUT: "devocional_dashboard_layout_v1",
  CLOUD_CONFIG: "devocional_cloud_config_v1",
};

export const HIGHLIGHT_COLORS = {
  yellow: { name: "Promessa / Revelação", bg: "bg-amber-100 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 border-l-4 border-amber-400", hex: "#fef08a" },
  green:  { name: "Mandamento / Prática", bg: "bg-emerald-100 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border-l-4 border-emerald-400", hex: "#a7f3d0" },
  blue:   { name: "Oração / Sabedoria",   bg: "bg-sky-100 dark:bg-sky-950/40 text-sky-900 dark:text-sky-200 border-l-4 border-sky-400", hex: "#bae6fd" },
  purple: { name: "Majestade / Glória",   bg: "bg-purple-100 dark:bg-purple-950/40 text-purple-900 dark:text-purple-200 border-l-4 border-purple-400", hex: "#e9d5ff" },
  coral:  { name: "Graça / Amor do Pai",  bg: "bg-rose-100 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200 border-l-4 border-rose-400", hex: "#fecdd3" },
};

// Leitura anual de 2026 concluída integralmente pelo Rafael em 31/12/2026
export const DEFAULT_RAFAEL_COMPLETED_YEARS = [
  {
    year: 2026,
    completedAt: '2026-12-31T23:59:59.000Z',
    daysCompleted: 365,
    totalDays: 365
  }
];

export const DEFAULT_PROFILES = [
  { 
    id: 'default', 
    name: 'Rafael', 
    avatar: '👨', 
    color: 'amber',
    role: 'admin',        // Rafael é o Administrador da conta
    pin: '1234',          // PIN de segurança de 4 dígitos para proteger o perfil
    requiresPin: true,
    planOptIn: true,      // Plano anual ativo desde 1º de janeiro do ciclo atual
    planStartDate: `${getCurrentYear()}-01-01`,
    startDayId: 1
  }
];

export const DEFAULT_DASHBOARD_LAYOUT = {
  order: ['todayPending', 'video', 'studyBanner', 'calendar'],
  hidden: {},
  collapsed: {}
};

export const storage = {
  // ==========================================
  // 0. GERENCIAMENTO DE PERFIS & SEGURANÇA (ADMIN / PIN)
  // ==========================================
  getProfiles() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PROFILES);
      if (stored) {
        let parsed = JSON.parse(stored);
        if (Array.isArray(parsed) && parsed.length > 0) {

          let rafaelFound = false;
          const currentYear = getCurrentYear();
          parsed = parsed.map(p => {
            const isRaf = p.id === 'default' || p.name?.trim().toLowerCase() === 'rafael' || p.role === 'admin';
            if (isRaf) {
              rafaelFound = true;
              return {
                ...p,
                id: 'default',
                name: 'Rafael',
                role: 'admin',
                pin: p.pin || '1234',
                requiresPin: p.requiresPin ?? true,
                pinUpdatedAt: p.pinUpdatedAt || null,
                planOptIn: p.planOptIn !== undefined ? p.planOptIn : true,
                planStartDate: p.planStartDate && !p.planStartDate.startsWith('2026-')
                  ? p.planStartDate
                  : `${currentYear}-01-01`,
                startDayId: p.startDayId || 1
              };
            }
            return p;
          });

          // Remove duplicatas se houver múltiplos perfis
          const uniqueProfiles = [];
          const seen = new Set();
          for (const p of parsed) {
            if (!seen.has(p.id)) {
              seen.add(p.id);
              uniqueProfiles.push(p);
            }
          }

          if (!rafaelFound) {
            uniqueProfiles.unshift(DEFAULT_PROFILES[0]);
          }

          return uniqueProfiles;
        }
      }
    } catch (e) {
      console.error("Erro ao carregar perfis:", e);
    }
    this.saveProfiles(DEFAULT_PROFILES);
    return DEFAULT_PROFILES;
  },

  saveProfiles(profiles) {
    try {
      localStorage.setItem(STORAGE_KEYS.PROFILES, JSON.stringify(profiles));
    } catch (e) {}
  },

  getActiveProfileId() {
    try {
      const active = localStorage.getItem(STORAGE_KEYS.ACTIVE_PROFILE);
      if (active === '__none__') return null;
      if (active) return active;
    } catch (e) {}
    // Em dispositivos novos ou sem login ativo, inicia deslogado para exigir Criar Conta ou Login
    return null;
  },

  setActiveProfileId(profileId) {
    try {
      if (!profileId || profileId === '__none__') {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE, '__none__');
      } else {
        localStorage.setItem(STORAGE_KEYS.ACTIVE_PROFILE, profileId);
      }
    } catch (e) {}
    return profileId;
  },

  logout() {
    this.setActiveProfileId('__none__');
  },

  getActiveProfile() {
    const profiles = this.getProfiles();
    const activeId = this.getActiveProfileId();
    return profiles.find(p => p.id === activeId) || profiles[0] || DEFAULT_PROFILES[0];
  },

  // Validação do PIN do perfil (para impedir acesso indevido)
  verifyProfilePin(profileId, inputPin) {
    const profiles = this.getProfiles();
    const profile = profiles.find(p => p.id === profileId || (p.role === 'admin' && profileId === 'default') || p.name?.toLowerCase() === 'rafael');
    if (!profile) return false;
    if (!profile.requiresPin || !profile.pin) return true;

    const clean = String(inputPin || '').trim();
    const storedPin = String(profile.pin).trim();

    return clean === storedPin;
  },

  updateAdminPin(newPin) {
    const clean = String(newPin || '').trim();
    if (clean.length < 4) return false;
    const profiles = this.getProfiles();
    const idx = profiles.findIndex(p => p.id === 'default' || p.role === 'admin' || p.name?.toLowerCase() === 'rafael');
    if (idx >= 0) {
      profiles[idx].pin = clean;
      profiles[idx].requiresPin = true;
      profiles[idx].pinUpdatedAt = new Date().toISOString();
      this.saveProfiles(profiles);
      return true;
    }
    return false;
  },

  createProfile(name, avatar = '👤', color = 'amber', role = 'member', pin = '', planOptIn = null, planStartDate = null, startDayId = null) {
    const profiles = this.getProfiles();
    const newId = 'profile_' + Date.now();
    const newProfile = { 
      id: newId, 
      name: name.trim() || 'Novo Leitor', 
      avatar, 
      color,
      role: role || 'member',
      pin: pin ? String(pin).trim() : '',
      requiresPin: !!pin,
      planOptIn: planOptIn !== undefined ? planOptIn : null,
      planStartDate: planStartDate || null,
      startDayId: startDayId || null
    };
    profiles.push(newProfile);
    this.saveProfiles(profiles);
    this.setActiveProfileId(newId);
    return newProfile;
  },

  updateProfile(profileId, updates) {
    const profiles = this.getProfiles();
    const idx = profiles.findIndex(p => p.id === profileId);
    if (idx >= 0) {
      profiles[idx] = { ...profiles[idx], ...updates };
      this.saveProfiles(profiles);
    }
    return profiles;
  },

  deleteProfile(profileId) {
    let profiles = this.getProfiles();
    if (profileId === 'default' || profiles.length <= 1) return profiles; // Rafael admin nunca pode ser excluído
    profiles = profiles.filter(p => p.id !== profileId);
    this.saveProfiles(profiles);
    if (this.getActiveProfileId() === profileId) {
      this.setActiveProfileId('default');
    }
    return profiles;
  },

  _isRafaelProfile(profileId) {
    if (!profileId || profileId === 'default') return true;
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.PROFILES);
      if (stored) {
        const parsed = JSON.parse(stored);
        const p = parsed.find(x => x.id === profileId);
        if (p && (p.role === 'admin' || p.name?.trim().toLowerCase() === 'rafael')) {
          return true;
        }
      }
    } catch (e) {}
    return false;
  },

  _resolveKey(baseKey, profileId = this.getActiveProfileId()) {
    const isRafael = profileId === 'default' || this._isRafaelProfile(profileId);
    const resolvedId = isRafael ? 'default' : profileId;
    const scopedKey = `${baseKey}_${resolvedId}`;
    if (resolvedId === 'default' && !localStorage.getItem(scopedKey)) {
      const legacy = localStorage.getItem(baseKey);
      if (legacy) {
        localStorage.setItem(scopedKey, legacy);
      }
    }
    return scopedKey;
  },

  _resolveYearKey(baseKey, profileId = this.getActiveProfileId(), targetYear = null) {
    const baseScoped = this._resolveKey(baseKey, profileId);
    const year = Number(targetYear) || this.getActivePlanYear(profileId);
    if (year <= 2026) return baseScoped;
    return `${baseScoped}_${year}`;
  },

  // ==========================================
  // 0.5 SELOS DE LEITURA ANUAL CONCLUÍDA & VIRADA DE ANO
  // ==========================================
  _normalizeCompletedYears(rawList = [], profileId = this.getActiveProfileId()) {
    const isRafael = profileId === 'default' || this._isRafaelProfile(profileId);
    const byYear = new Map();

    const addEntry = (item) => {
      if (!item) return;
      const yearNum = typeof item === 'number' ? item : Number(item.year);
      if (!Number.isFinite(yearNum) || yearNum < 2000 || yearNum > 2200) return;
      const existing = byYear.get(yearNum);
      const completedAt =
        (typeof item === 'object' && (item.completedAt || item.at)) ||
        existing?.completedAt ||
        `${yearNum}-12-31T23:59:59.000Z`;
      const daysCompleted =
        (typeof item === 'object' && Number(item.daysCompleted)) ||
        existing?.daysCompleted ||
        365;
      const totalDays =
        (typeof item === 'object' && Number(item.totalDays)) ||
        existing?.totalDays ||
        365;
      byYear.set(yearNum, {
        year: yearNum,
        completedAt,
        daysCompleted,
        totalDays
      });
    };

    if (isRafael) {
      DEFAULT_RAFAEL_COMPLETED_YEARS.forEach(addEntry);
    }

    if (Array.isArray(rawList)) {
      rawList.forEach(addEntry);
    }

    return Array.from(byYear.values()).sort((a, b) => a.year - b.year);
  },

  getCompletedYears(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.ANNUAL_BADGES, profileId);
      const stored = localStorage.getItem(key);
      const parsed = stored ? JSON.parse(stored) : [];
      return this._normalizeCompletedYears(parsed, profileId);
    } catch (e) {
      return this._normalizeCompletedYears([], profileId);
    }
  },

  saveCompletedYears(badges, profileId = this.getActiveProfileId()) {
    const normalized = this._normalizeCompletedYears(badges, profileId);
    try {
      const key = this._resolveKey(STORAGE_KEYS.ANNUAL_BADGES, profileId);
      localStorage.setItem(key, JSON.stringify(normalized));
    } catch (e) {}
    return normalized;
  },

  recordCompletedYear(year, profileId = this.getActiveProfileId(), meta = {}) {
    const yearNum = Number(year);
    if (!Number.isFinite(yearNum)) {
      return { added: false, badges: this.getCompletedYears(profileId) };
    }
    const current = this.getCompletedYears(profileId);
    const alreadyExists = current.some(b => b.year === yearNum);
    const nextEntry = {
      year: yearNum,
      completedAt: meta.completedAt || new Date().toISOString(),
      daysCompleted: meta.daysCompleted || 365,
      totalDays: meta.totalDays || 365
    };
    const merged = this.saveCompletedYears([...current, nextEntry], profileId);
    return { added: !alreadyExists, badges: merged };
  },

  getPlanYearState(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.PLAN_YEAR_STATE, profileId);
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : null;
    } catch (e) {
      return null;
    }
  },

  savePlanYearState(state, profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.PLAN_YEAR_STATE, profileId);
      localStorage.setItem(key, JSON.stringify(state));
    } catch (e) {}
    return state;
  },

  getActivePlanYear(profileId = this.getActiveProfileId(), now = new Date()) {
    const state = this.getPlanYearState(profileId);
    if (state && Number(state.activeYear)) {
      return Number(state.activeYear);
    }
    return getCurrentYear(now);
  },

  dismissRolloverBanner(year, profileId = this.getActiveProfileId()) {
    const state = this.getPlanYearState(profileId) || { activeYear: Number(year) || getCurrentYear() };
    return this.savePlanYearState(
      { ...state, rolloverBannerDismissedForYear: Number(year) || state.activeYear },
      profileId
    );
  },

  // Garante a virada automática de ano (ex.: 2026 -> 2027, 2027 -> 2028) sem perder conquistas, favoritos ou destaques
  ensureYearRollover(defaultDays = [], profileId = this.getActiveProfileId(), now = new Date()) {
    const currentYear = getCurrentYear(now);
    const isRafael = profileId === 'default' || this._isRafaelProfile(profileId);
    const existingState = this.getPlanYearState(profileId);

    let prevYear = existingState?.activeYear ? Number(existingState.activeYear) : null;
    if (!prevYear) {
      const legacyKey = this._resolveKey(STORAGE_KEYS.PROGRESS, profileId);
      const hasLegacyData = !!localStorage.getItem(legacyKey);
      if ((isRafael || hasLegacyData) && currentYear > 2026) {
        prevYear = 2026;
      } else {
        const initialState = {
          activeYear: currentYear,
          resetAt: null,
          rolledOverFrom: null,
          rolledOverAt: null,
          rolloverBannerDismissedForYear: null
        };
        this.savePlanYearState(initialState, profileId);
        return { rolledOver: false, activeYear: currentYear, awardedYear: null };
      }
    }

    if (prevYear < currentYear) {
      let wasComplete = isRafael && prevYear === 2026;
      if (!wasComplete && Array.isArray(defaultDays) && defaultDays.length > 0) {
        const prevDays = this.getProgress(defaultDays, profileId, prevYear);
        const completedCount = prevDays.filter(d => d.completed).length;
        wasComplete = completedCount >= defaultDays.length;
      }

      let awardedYear = null;
      if (wasComplete) {
        this.recordCompletedYear(prevYear, profileId, {
          completedAt: `${prevYear}-12-31T23:59:59.000Z`,
          daysCompleted: 365,
          totalDays: 365
        });
        awardedYear = prevYear;
      }

      const nextState = {
        activeYear: currentYear,
        resetAt: null,
        rolledOverFrom: prevYear,
        rolledOverAt: now.toISOString(),
        rolloverBannerDismissedForYear: null
      };
      this.savePlanYearState(nextState, profileId);

      // Atualiza o início do plano para 01/01 do novo ano se o perfil participa do plano anual
      const profiles = this.getProfiles();
      const targetId = isRafael ? 'default' : profileId;
      const idx = profiles.findIndex(p => p.id === targetId);
      if (idx >= 0 && profiles[idx].planOptIn !== false) {
        profiles[idx] = {
          ...profiles[idx],
          planStartDate: `${currentYear}-01-01`,
          startDayId: 1
        };
        this.saveProfiles(profiles);
      }

      return { rolledOver: true, fromYear: prevYear, toYear: currentYear, activeYear: currentYear, awardedYear };
    }

    return { rolledOver: false, activeYear: prevYear, awardedYear: null };
  },

  // Reinicia manualmente a contagem de leitura do ano alvo preservando selos, favoritos, grifos e estudos
  resetAnnualPlanProgress(profileId = this.getActiveProfileId(), targetYear = null, options = {}) {
    const year = Number(targetYear) || this.getActivePlanYear(profileId);
    const isRafael = profileId === 'default' || this._isRafaelProfile(profileId);
    const { archiveIfComplete = true, defaultDays = null } = options;

    let awardedYear = null;
    if (archiveIfComplete && Array.isArray(defaultDays) && defaultDays.length > 0) {
      const currentDays = this.getProgress(defaultDays, profileId, year);
      if (currentDays.filter(d => d.completed).length >= defaultDays.length) {
        this.recordCompletedYear(year, profileId, {
          completedAt: new Date().toISOString(),
          daysCompleted: defaultDays.length,
          totalDays: defaultDays.length
        });
        awardedYear = year;
      }
    }

    try {
      const progressKey = this._resolveYearKey(STORAGE_KEYS.PROGRESS, profileId, year);
      const chaptersKey = this._resolveYearKey(STORAGE_KEYS.CHAPTERS_PROGRESS, profileId, year);
      localStorage.setItem(progressKey, JSON.stringify({}));
      localStorage.setItem(chaptersKey, JSON.stringify({}));
    } catch (e) {
      console.error("Erro ao reiniciar progresso anual:", e);
    }

    const resetAt = new Date().toISOString();
    const prevState = this.getPlanYearState(profileId) || {};
    this.savePlanYearState(
      {
        ...prevState,
        activeYear: year,
        resetAt
      },
      profileId
    );

    const cloudConf = this.getCloudConfig();
    cloudConf.lastCompletedDay = 0;
    cloudConf.planYear = year;
    cloudConf.resetAt = resetAt;
    this.saveCloudConfig(cloudConf);

    const profiles = this.getProfiles();
    const targetId = isRafael ? 'default' : profileId;
    const idx = profiles.findIndex(p => p.id === targetId);
    if (idx >= 0 && profiles[idx].planOptIn !== false) {
      profiles[idx] = {
        ...profiles[idx],
        planStartDate: `${year}-01-01`,
        startDayId: 1
      };
      this.saveProfiles(profiles);
    }

    return { activeYear: year, resetAt, awardedYear };
  },

  // ==========================================
  // 1. PROGRESSO DOS DIAS (POR ANO E PERFIL)
  // ==========================================
  getProgress(defaultDays = [], profileId = this.getActiveProfileId(), targetYear = null) {
    try {
      const year = Number(targetYear) || this.getActivePlanYear(profileId);
      const projectedDays = projectDaysForYear(defaultDays || [], year);
      const key = this._resolveYearKey(STORAGE_KEYS.PROGRESS, profileId, year);
      const stored = localStorage.getItem(key);
      const parsed = stored ? JSON.parse(stored) : {};
      const chProgress = this.getChapterProgress(profileId, year) || {};
      const yearState = this.getPlanYearState(profileId);

      // Baseline histórico legado (exclusivo do ciclo 2026 do Rafael, caso não tenha sido reiniciado)
      const isRafael = profileId === 'default' || this._isRafaelProfile(profileId);
      if (isRafael && year === 2026 && !yearState?.resetAt) {
        return projectedDays.map(d => {
          let isCompleted = d.completed;
          let completedAt = d.completedAt;

          // Se estiver salvo no localStorage, respeita a escolha do usuário
          if (parsed[d.id] !== undefined) {
            isCompleted = parsed[d.id].completed;
            completedAt = parsed[d.id].completedAt;
          }

          // Progresso dinâmico baseado no último dia concluído sincronizado em 2026
          const cloudConf = this.getCloudConfig();
          const targetBaseline = Math.max(Number(cloudConf.lastCompletedDay) || 305, 305);
          if (parsed[d.id] === undefined && d.id <= targetBaseline) {
            isCompleted = true;
            completedAt = completedAt || `2026-${String(Math.floor(d.id / 31) + 1).padStart(2, '0')}-01`;
          }

          // RECONCILIAÇÃO INTELIGENTE: Se todos os capítulos do dia já foram concluídos, o dia é considerado concluído
          if (!isCompleted && d.readings && d.readings.length > 0 && d.readings.every(r => !!chProgress[r]?.completed)) {
            isCompleted = true;
            completedAt = completedAt || new Date().toISOString();
          }

          return {
            ...d,
            completed: isCompleted,
            completedAt: completedAt
          };
        });
      }

      // Para 2027+ (qualquer perfil, incluindo Rafael) e perfis novos:
      return projectedDays.map(d => {
        let isCompleted = parsed[d.id] ? !!parsed[d.id].completed : false;
        let completedAt = parsed[d.id] ? parsed[d.id].completedAt : null;

        // RECONCILIAÇÃO INTELIGENTE: Se todos os capítulos do dia foram concluídos
        if (!isCompleted && d.readings && d.readings.length > 0 && d.readings.every(r => !!chProgress[r]?.completed)) {
          isCompleted = true;
          completedAt = completedAt || new Date().toISOString();
        }

        return {
          ...d,
          completed: isCompleted,
          completedAt: completedAt
        };
      });
    } catch (e) {
      console.error("Erro ao ler progresso:", e);
      return projectDaysForYear(defaultDays || [], getCurrentYear());
    }
  },

  saveDayProgress(dayId, isCompleted, profileId = this.getActiveProfileId(), targetYear = null) {
    try {
      const year = Number(targetYear) || this.getActivePlanYear(profileId);
      const key = this._resolveYearKey(STORAGE_KEYS.PROGRESS, profileId, year);
      const stored = localStorage.getItem(key);
      const current = stored ? JSON.parse(stored) : {};
      current[dayId] = {
        completed: isCompleted,
        completedAt: isCompleted ? new Date().toISOString() : null
      };
      localStorage.setItem(key, JSON.stringify(current));
    } catch (e) {
      console.error("Erro ao salvar progresso do dia:", e);
    }
  },

  // ==========================================
  // 1.1 PROGRESSO POR CAPÍTULO (POR ANO E PERFIL)
  // ==========================================
  getChapterProgress(profileId = this.getActiveProfileId(), targetYear = null) {
    try {
      const year = Number(targetYear) || this.getActivePlanYear(profileId);
      const key = this._resolveYearKey(STORAGE_KEYS.CHAPTERS_PROGRESS, profileId, year);
      const stored = localStorage.getItem(key);
      const parsed = stored ? JSON.parse(stored) : {};
      const yearState = this.getPlanYearState(profileId);

      // Seed legado exclusivo do ciclo 2026 do Rafael
      if ((profileId === 'default' || this._isRafaelProfile(profileId)) && year === 2026 && !yearState?.resetAt) {
        for (let ch = 1; ch <= 9; ch++) {
          const chName = `Lucas ${ch}`;
          if (!parsed[chName]) {
            parsed[chName] = { completed: true, completedAt: '2026-10-23' };
          }
        }
      }
      return parsed;
    } catch (e) {
      return {};
    }
  },

  saveChapterProgress(chapterName, isCompleted, profileId = this.getActiveProfileId(), targetYear = null) {
    try {
      const year = Number(targetYear) || this.getActivePlanYear(profileId);
      const progress = this.getChapterProgress(profileId, year);
      progress[chapterName] = {
        completed: isCompleted,
        completedAt: isCompleted ? new Date().toISOString() : null
      };
      const key = this._resolveYearKey(STORAGE_KEYS.CHAPTERS_PROGRESS, profileId, year);
      localStorage.setItem(key, JSON.stringify(progress));
      return progress;
    } catch (e) {
      console.error("Erro ao salvar progresso do capítulo:", e);
      return {};
    }
  },

  setDayChaptersProgress(readings, isCompleted, profileId = this.getActiveProfileId(), targetYear = null) {
    try {
      const year = Number(targetYear) || this.getActivePlanYear(profileId);
      const progress = this.getChapterProgress(profileId, year);
      readings.forEach(ch => {
        progress[ch] = {
          completed: isCompleted,
          completedAt: isCompleted ? new Date().toISOString() : null
        };
      });
      const key = this._resolveYearKey(STORAGE_KEYS.CHAPTERS_PROGRESS, profileId, year);
      localStorage.setItem(key, JSON.stringify(progress));
      return progress;
    } catch (e) {
      return {};
    }
  },

  // ==========================================
  // 2. DESTAQUES (HIGHLIGHTS)
  // ==========================================
  getHighlights(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.HIGHLIGHTS, profileId);
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : {};
    } catch (e) {
      return {};
    }
  },

  saveHighlight(verseKey, colorKey, note = "", profileId = this.getActiveProfileId()) {
    try {
      const highlights = this.getHighlights(profileId);
      if (!colorKey) {
        delete highlights[verseKey];
      } else {
        highlights[verseKey] = {
          color: colorKey,
          note,
          updatedAt: new Date().toISOString()
        };
      }
      const key = this._resolveKey(STORAGE_KEYS.HIGHLIGHTS, profileId);
      localStorage.setItem(key, JSON.stringify(highlights));
      return highlights;
    } catch (e) {
      console.error("Erro ao salvar destaque:", e);
      return {};
    }
  },

  saveMultipleHighlights(verseKeys, colorKey, profileId = this.getActiveProfileId(), versesMap = {}) {
    try {
      const highlights = this.getHighlights(profileId);
      const now = new Date().toISOString();
      verseKeys.forEach(k => {
        if (!colorKey) {
          delete highlights[k];
        } else {
          const vInfo = versesMap[k] || {}; highlights[k] = { color: colorKey, text: vInfo.text || highlights[k]?.text || String(), book: vInfo.book || highlights[k]?.book || String(), chapter: vInfo.chapter || highlights[k]?.chapter || String(), note: highlights[k]?.note || String(), updatedAt: now };
        }
      });
      const key = this._resolveKey(STORAGE_KEYS.HIGHLIGHTS, profileId);
      localStorage.setItem(key, JSON.stringify(highlights));
      return highlights;
    } catch (e) {
      console.error("Erro ao salvar múltiplos destaques:", e);
      return {};
    }
  },

  // ==========================================
  // 3. FAVORITOS
  // ==========================================
  getFavorites(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.FAVORITES, profileId);
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  },

  toggleFavorite(verseKey, verseData, profileId = this.getActiveProfileId()) {
    try {
      let favs = this.getFavorites(profileId);
      const exists = favs.find(f => f.key === verseKey);
      if (exists) {
        favs = favs.filter(f => f.key !== verseKey);
      } else {
        favs.push({
          key: verseKey,
          ...verseData,
          savedAt: new Date().toISOString()
        });
      }
      const key = this._resolveKey(STORAGE_KEYS.FAVORITES, profileId);
      localStorage.setItem(key, JSON.stringify(favs));
      return favs;
    } catch (e) {
      return [];
    }
  },

  toggleMultipleFavorites(versesDataList, profileId = this.getActiveProfileId()) {
    try {
      let favs = this.getFavorites(profileId);
      const allExist = versesDataList.every(v => favs.some(f => f.key === v.key));
      const now = new Date().toISOString();

      if (allExist) {
        const keysToRemove = new Set(versesDataList.map(v => v.key));
        favs = favs.filter(f => !keysToRemove.has(f.key));
      } else {
        versesDataList.forEach(v => {
          if (!favs.some(f => f.key === v.key)) {
            favs.push({
              key: v.key,
              text: v.text,
              book: v.book || "Lucas",
              chapter: v.chapter || "",
              savedAt: now
            });
          }
        });
      }
      const key = this._resolveKey(STORAGE_KEYS.FAVORITES, profileId);
      localStorage.setItem(key, JSON.stringify(favs));
      return favs;
    } catch (e) {
      return [];
    }
  },

  // ==========================================
  // 4. ESTUDOS BIBLE_ARC
  // ==========================================
  getBibleArcs(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.BIBLE_ARCS, profileId);
      const stored = localStorage.getItem(key);
      return stored ? JSON.parse(stored) : [];
    } catch (e) {
      return [];
    }
  },

  saveBibleArc(arcStudy, profileId = this.getActiveProfileId()) {
    try {
      let list = this.getBibleArcs(profileId);
      const idx = list.findIndex(a => a.id === arcStudy.id);
      if (idx >= 0) {
        list[idx] = { ...arcStudy, updatedAt: new Date().toISOString() };
      } else {
        list.push({ ...arcStudy, id: Date.now().toString(), createdAt: new Date().toISOString() });
      }
      const key = this._resolveKey(STORAGE_KEYS.BIBLE_ARCS, profileId);
      localStorage.setItem(key, JSON.stringify(list));
      return list;
    } catch (e) {
      return [];
    }
  },

  // ==========================================
  // 5. PERSONALIZAÇÃO DO DASHBOARD
  // ==========================================
  getDashboardLayout(profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.DASHBOARD_LAYOUT, profileId);
      const stored = localStorage.getItem(key);
      if (stored) {
        const parsed = JSON.parse(stored);
        const rawOrder = Array.isArray(parsed.order) ? parsed.order : DEFAULT_DASHBOARD_LAYOUT.order;
        const sanitizedOrder = rawOrder.filter(id => id !== 'music');
        return {
          order: sanitizedOrder.length > 0 ? sanitizedOrder : [...DEFAULT_DASHBOARD_LAYOUT.order],
          hidden: parsed.hidden || {},
          collapsed: parsed.collapsed || {}
        };
      }
    } catch (e) {}
    return { ...DEFAULT_DASHBOARD_LAYOUT };
  },

  saveDashboardLayout(layout, profileId = this.getActiveProfileId()) {
    try {
      const key = this._resolveKey(STORAGE_KEYS.DASHBOARD_LAYOUT, profileId);
      localStorage.setItem(key, JSON.stringify(layout));
      return layout;
    } catch (e) {
      return layout;
    }
  },

  // ==========================================
  // 6. CONFIGURAÇÃO DA NUVEM (CLOUD SYNC)
  // ==========================================
  getCloudConfig() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.CLOUD_CONFIG);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (parsed.familyCode === 'FAMILIA-BARRETO') {
          parsed.familyCode = 'DEVOCIONAL-SYNC-RAFAEL';
        }
        return parsed;
      }
    } catch (e) {}
    return {
      familyCode: 'DEVOCIONAL-SYNC-RAFAEL', // Código padrão individual
      lastSyncedAt: null,
      autoSync: true
    };
  },

  saveCloudConfig(config) {
    try {
      localStorage.setItem(STORAGE_KEYS.CLOUD_CONFIG, JSON.stringify(config));
    } catch (e) {}
  },

  // ==========================================
  // 7. EXPORTAÇÃO / IMPORTAÇÃO INTEGRAL DE BACKUP
  // ==========================================
  exportAllData() {
    return {
      version: 1,
      exportedAt: new Date().toISOString(),
      profiles: this.getProfiles(),
      activeProfileId: this.getActiveProfileId(),
      localStorageDump: { ...localStorage }
    };
  },

  importAllData(data) {
    if (!data || !data.localStorageDump) return false;
    try {
      Object.entries(data.localStorageDump).forEach(([k, v]) => {
        if (k.startsWith('devocional_')) {
          localStorage.setItem(k, v);
        }
      });
      return true;
    } catch (e) {
      console.error("Erro ao importar dados:", e);
      return false;
    }
  },

  // ==========================================
  // 8. CONFIGURAÇÕES GERAIS (TEMA)
  // ==========================================
  getSettings() {
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      return stored ? JSON.parse(stored) : { theme: "light", redLetters: true, fontSize: 18 };
    } catch (e) {
      return { theme: "light", redLetters: true, fontSize: 18 };
    }
  },

  saveSettings(settings) {
    try {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    } catch (e) {}
  }
};
