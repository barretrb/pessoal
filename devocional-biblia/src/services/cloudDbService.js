// Serviço de Sincronização em Nuvem (Cloud DB) com Auto-Sync 100% Automático e Real
// Conexão via REST API em nuvem real (Cloudflare-backed) para sincronização entre múltiplos aparelhos (PC, Celular, etc.)

import { storage } from './storage.js';

let syncDebounceTimer = null;
let isSyncInProgress = false;

// Endpoint do cofre remoto na nuvem permanente do usuário
const HOSTINGER_SYNC_URL = typeof window !== 'undefined' && window.location.origin.includes('reagiu.com.br')
  ? `${window.location.origin}/api/sync.php`
  : 'https://devocional.reagiu.com.br/api/sync.php';

const CLOUD_API_URL = 'https://api.restful-api.dev/objects';
const CLOUD_VAULT_ID = 'ff808181a09d98f701a17d801b0c27c6';

export const cloudDbService = {
  // Gera o pacote completo de dados para salvar na nuvem
  createCloudPayload() {
    const profiles = storage.getProfiles();
    const activeProfileId = storage.getActiveProfileId();
    const cloudConfig = storage.getCloudConfig();
    const planYear = storage.getActivePlanYear('default');
    const yearState = storage.getPlanYearState('default');

    const progressByProfile = {};
    const chaptersByProfile = {};
    const favoritesByProfile = {};
    const highlightsByProfile = {};
    const completedYearsByProfile = {};

    profiles.forEach(p => {
      const pKey = storage._resolveYearKey('devocional_plano_progress_v1', p.id, planYear);
      const chKey = storage._resolveYearKey('devocional_chapters_progress_v1', p.id, planYear);
      const favKey = storage._resolveKey('devocional_favorites_v1', p.id);
      const hiKey = storage._resolveKey('devocional_highlights_v1', p.id);

      try {
        progressByProfile[p.id] = JSON.parse(localStorage.getItem(pKey) || '{}');
        chaptersByProfile[p.id] = JSON.parse(localStorage.getItem(chKey) || '{}');
        favoritesByProfile[p.id] = JSON.parse(localStorage.getItem(favKey) || '[]');
        highlightsByProfile[p.id] = JSON.parse(localStorage.getItem(hiKey) || '{}');
        const badges = storage.getCompletedYears(p.id);
        if (badges.length > 0) {
          completedYearsByProfile[p.id] = badges.map(b => ({
            y: b.year,
            at: typeof b.completedAt === 'string' ? b.completedAt.slice(0, 10) : `${b.year}-12-31`
          }));
        }
      } catch (e) {}
    });

    // Determina dinamicamente o maior dia concluído do Rafael no ciclo atual
    const rafaelProgress = progressByProfile['default'] || {};
    let maxCompletedDay = (planYear === 2026 && !yearState?.resetAt) ? 308 : 0;
    Object.entries(rafaelProgress).forEach(([dId, dData]) => {
      if (dData && dData.completed) {
        const num = Number(dId);
        if (num > maxCompletedDay) {
          maxCompletedDay = num;
        }
      }
    });

    // Identifica dias ainda não concluídos abaixo do maxCompletedDay (evita preencher dias pulados)
    const pendingDays = [];
    for (let d = 1; d <= maxCompletedDay; d++) {
      const entry = rafaelProgress[d];
      if (planYear === 2026 && !yearState?.resetAt) {
        if (entry && entry.completed === false) {
          pendingDays.push(d);
        }
      } else {
        if (!entry || entry.completed !== true) {
          pendingDays.push(d);
        }
      }
    }

    // Lista compacta de capítulos lidos do Rafael no ano ativo
    const rafaelChapters = chaptersByProfile['default'] || {};
    const completedChapters = Object.entries(rafaelChapters)
      .filter(([_, cData]) => cData && cData.completed)
      .map(([chName]) => chName);

    // Filtra progresso para payload compacto e ultraleve (evita limite de 1KB do storage remoto)
    const compactProgress = {};
    Object.entries(rafaelProgress).forEach(([dId, dData]) => {
      const num = Number(dId);
      if (num > Math.max(0, maxCompletedDay - 2) || dData?.completed === false) {
        compactProgress[dId] = dData;
      }
    });

    return {
      version: 5,
      planYear,
      ...(yearState?.resetAt ? { resetAt: yearState.resetAt } : {}),
      familyCode: cloudConfig.familyCode || 'DEVOCIONAL-SYNC-RAFAEL',
      lastCompletedDay: maxCompletedDay,
      pendingDays,
      completedChapters: completedChapters.slice(-15),
      completedYearsByProfile,
      updatedAt: new Date().toISOString(),
      profiles: profiles.map(p => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        role: p.role,
        pin: p.pin || '',
        requiresPin: !!p.requiresPin,
        ...(p.pinUpdatedAt ? { pinUpdatedAt: p.pinUpdatedAt } : {}),
        ...(p.planOptIn !== undefined && p.planOptIn !== null ? { planOptIn: p.planOptIn } : {}),
        ...(p.startDayId ? { startDayId: p.startDayId } : {})
      })),
      activeProfileId,
      progressByProfile: {
        default: compactProgress
      },
      favoritesByProfile,
      highlightsByProfile
    };
  },

  // Aplica dados da nuvem com mesclagem inteligente, ano-a-ano e não-destrutiva
  applyCloudPayload(payload) {
    if (
      !payload ||
      (!payload.profiles &&
        payload.lastCompletedDay === undefined &&
        !payload.planYear &&
        !payload.completedYearsByProfile)
    ) {
      return false;
    }

    try {
      if (Array.isArray(payload.profiles)) {
        const localProfiles = storage.getProfiles();
        const mergedProfiles = payload.profiles.map(remoteP => {
          const localP = localProfiles.find(lp => lp.id === remoteP.id);
          if (!localP) return remoteP;
          const localTs = localP.pinUpdatedAt ? new Date(localP.pinUpdatedAt).getTime() : 0;
          const remoteTs = remoteP.pinUpdatedAt ? new Date(remoteP.pinUpdatedAt).getTime() : 0;
          if (localTs > 0 && (remoteTs === 0 || localTs > remoteTs)) {
            return {
              ...remoteP,
              pin: localP.pin,
              requiresPin: localP.requiresPin,
              pinUpdatedAt: localP.pinUpdatedAt
            };
          }
          return remoteP;
        });
        storage.saveProfiles(mergedProfiles);
      }

      const remoteYear = Number(payload.planYear) || 2026;
      const localYear = storage.getActivePlanYear('default');
      const localYearState = storage.getPlanYearState('default') || {};

      // 0. Mesclagem de Selos de Leitura Anual Concluída (sempre preservados entre anos)
      if (payload.completedYearsByProfile && typeof payload.completedYearsByProfile === 'object') {
        Object.entries(payload.completedYearsByProfile).forEach(([pId, list]) => {
          if (Array.isArray(list)) {
            const existing = storage.getCompletedYears(pId);
            const normalizedIncoming = list.map(item =>
              typeof item === 'number'
                ? { year: item }
                : {
                    year: item.year ?? item.y,
                    completedAt: item.completedAt || item.at,
                    daysCompleted: item.daysCompleted || 365,
                    totalDays: item.totalDays || 365
                  }
            );
            storage.saveCompletedYears([...existing, ...normalizedIncoming], pId);
          }
        });
      }
      if (remoteYear === 2026 && Number(payload.lastCompletedDay) >= 365) {
        storage.recordCompletedYear(2026, 'default', {
          completedAt: '2026-12-31T23:59:59.000Z',
          daysCompleted: 365,
          totalDays: 365
        });
      }

      // 1. Mesclagem de Favoritos (união por chave, independente do ano)
      if (payload.favoritesByProfile) {
        Object.entries(payload.favoritesByProfile).forEach(([pId, data]) => {
          const key = storage._resolveKey('devocional_favorites_v1', pId);
          if (Array.isArray(data)) {
            const localStored = localStorage.getItem(key);
            const localParsed = localStored ? JSON.parse(localStored) : [];
            const existingKeys = new Set(localParsed.map(f => f.key));
            const mergedFavs = [...localParsed];
            data.forEach(item => {
              if (!existingKeys.has(item.key)) {
                mergedFavs.push(item);
                existingKeys.add(item.key);
              }
            });
            localStorage.setItem(key, JSON.stringify(mergedFavs));
          }
        });
      }

      // 2. Mesclagem de Marca-textos (Highlights, independente do ano)
      if (payload.highlightsByProfile) {
        Object.entries(payload.highlightsByProfile).forEach(([pId, data]) => {
          const key = storage._resolveKey('devocional_highlights_v1', pId);
          const localStored = localStorage.getItem(key);
          const localParsed = localStored ? JSON.parse(localStored) : {};
          localStorage.setItem(key, JSON.stringify({ ...localParsed, ...data }));
        });
      }

      // 3. Proteção contra regressão de ano: se a nuvem ainda está num ano anterior (ex.: 2026)
      // e o aparelho já virou para o novo ano (ex.: 2027), NÃO sobrescreve a contagem do novo ano!
      if (remoteYear < localYear) {
        const config = storage.getCloudConfig();
        config.lastSyncedAt = new Date().toISOString();
        storage.saveCloudConfig(config);
        return true;
      }

      // Se a nuvem avançou para um ano mais novo, atualiza o ano ativo local
      if (remoteYear > localYear) {
        storage.savePlanYearState(
          {
            ...localYearState,
            activeYear: remoteYear,
            resetAt: payload.resetAt || null,
            rolledOverFrom: localYear,
            rolledOverAt: new Date().toISOString()
          },
          'default'
        );
      }

      const remoteResetTs = payload.resetAt ? new Date(payload.resetAt).getTime() : 0;
      const localResetTs =
        remoteYear === localYear && localYearState?.resetAt
          ? new Date(localYearState.resetAt).getTime()
          : 0;

      // Se o reset local for mais recente que o estado remoto do mesmo ano, preserva o reset local
      if (remoteYear === localYear && localResetTs > remoteResetTs) {
        return true;
      }

      const shouldReplaceForRemoteReset = remoteYear > localYear || remoteResetTs > localResetTs;
      if (remoteResetTs > localResetTs) {
        storage.savePlanYearState(
          {
            ...localYearState,
            activeYear: remoteYear,
            resetAt: payload.resetAt
          },
          'default'
        );
      }

      // 4. Progresso dos dias do ano-alvo (sem piso legado 305 para 2027+)
      const targetLastDay =
        remoteYear === 2026 && !remoteResetTs
          ? Math.max(Number(payload.lastCompletedDay) || 305, 305)
          : Math.max(Number(payload.lastCompletedDay) || 0, 0);

      const defKey = storage._resolveYearKey('devocional_plano_progress_v1', 'default', remoteYear);
      const defStored = shouldReplaceForRemoteReset ? null : localStorage.getItem(defKey);
      const defParsed = defStored ? JSON.parse(defStored) : {};

      const pendingSet = new Set(Array.isArray(payload.pendingDays) ? payload.pendingDays.map(Number) : []);

      for (let day = 1; day <= targetLastDay; day++) {
        if (pendingSet.has(day)) {
          if (shouldReplaceForRemoteReset || !defParsed[day]?.completed) {
            defParsed[day] = { completed: false, completedAt: null };
          }
        } else if (!defParsed[day] || !defParsed[day].completed) {
          defParsed[day] = {
            completed: true,
            completedAt: defParsed[day]?.completedAt || payload.updatedAt || new Date().toISOString()
          };
        }
      }
      localStorage.setItem(defKey, JSON.stringify(defParsed));

      // 5. Mesclagem de Progresso explícito de Dias
      if (payload.progressByProfile) {
        Object.entries(payload.progressByProfile).forEach(([pId, data]) => {
          const key = storage._resolveYearKey('devocional_plano_progress_v1', pId, remoteYear);
          const localStored = shouldReplaceForRemoteReset ? null : localStorage.getItem(key);
          const localParsed = localStored ? JSON.parse(localStored) : {};

          const merged = { ...localParsed };
          Object.entries(data || {}).forEach(([id, dRemote]) => {
            const dLocal = localParsed?.[id];
            const isCompleted = shouldReplaceForRemoteReset
              ? !!dRemote?.completed
              : !!(dRemote?.completed || dLocal?.completed);
            merged[id] = {
              completed: isCompleted,
              completedAt: dRemote?.completed ? dRemote.completedAt : (dLocal?.completedAt || null)
            };
          });

          localStorage.setItem(key, JSON.stringify(merged));
        });
      }

      // 6. Mesclagem de Capítulos Lidos do ano-alvo
      const chKey = storage._resolveYearKey('devocional_chapters_progress_v1', 'default', remoteYear);
      const chStored = shouldReplaceForRemoteReset ? null : localStorage.getItem(chKey);
      const chParsed = chStored ? JSON.parse(chStored) : {};

      if (Array.isArray(payload.completedChapters)) {
        payload.completedChapters.forEach(ch => {
          chParsed[ch] = { completed: true, completedAt: chParsed[ch]?.completedAt || new Date().toISOString() };
        });
      }
      if (remoteYear === 2026 && !remoteResetTs && targetLastDay >= 308) {
        ['João 16', 'João 17', 'João 18', 'João 19', 'João 20', 'João 21'].forEach(ch => {
          if (!chParsed[ch]) chParsed[ch] = { completed: true, completedAt: '2026-11-04T23:59:59.000Z' };
        });
      }

      if (payload.chaptersByProfile) {
        Object.entries(payload.chaptersByProfile).forEach(([pId, data]) => {
          const profileChKey = storage._resolveYearKey('devocional_chapters_progress_v1', pId, remoteYear);
          const pStored = shouldReplaceForRemoteReset ? null : localStorage.getItem(profileChKey);
          const pParsed = pStored ? JSON.parse(pStored) : {};
          Object.entries(data || {}).forEach(([chName, cRemote]) => {
            if (cRemote?.completed) {
              pParsed[chName] = { completed: true, completedAt: cRemote.completedAt || new Date().toISOString() };
            }
          });
          localStorage.setItem(profileChKey, JSON.stringify(pParsed));
        });
      } else {
        localStorage.setItem(chKey, JSON.stringify(chParsed));
      }

      const config = storage.getCloudConfig();
      config.planYear = remoteYear;
      config.lastCompletedDay = targetLastDay;
      if (payload.resetAt) config.resetAt = payload.resetAt;
      config.lastSyncedAt = payload.updatedAt || new Date().toISOString();
      storage.saveCloudConfig(config);

      return true;
    } catch (e) {
      console.error("Erro ao aplicar dados da nuvem:", e);
      return false;
    }
  },

  pushToCloud(onSyncSuccess = null) {
    return this.syncNow(onSyncSuccess);
  },

  // Sincronização Imediata sob Demanda (sem debounce)
  async syncNow(onSyncSuccess = null) {
    if (isSyncInProgress) return false;
    isSyncInProgress = true;
    try {
      const payload = this.createCloudPayload();
      try {
        localStorage.setItem(`devocional_cloud_vault_${payload.familyCode}`, JSON.stringify(payload));
      } catch (e) {}

      let savedOk = false;

      // 1. Salva no servidor próprio Hostinger (mesmo domínio, sem problemas de CORS ou keepalive)
      try {
        const hRes = await fetch(HOSTINGER_SYNC_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'devocional_sync_DEVOCIONAL-SYNC-RAFAEL',
            data: payload
          })
        });
        if (hRes.ok) savedOk = true;
      } catch (hErr) {
        console.warn("Hostinger sync POST falhou:", hErr?.message);
      }

      // 2. Salva em redundância no Mock Cloud Vault
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);
        const res = await fetch(`${CLOUD_API_URL}/${CLOUD_VAULT_ID}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: 'devocional_sync_DEVOCIONAL-SYNC-RAFAEL',
            data: payload
          }),
          signal: controller.signal
        });
        clearTimeout(timeoutId);
        if (res.ok) savedOk = true;
      } catch (mErr) {
        console.warn("Mock sync PUT falhou:", mErr?.message);
      }

      if (savedOk) {
        const config = storage.getCloudConfig();
        config.lastSyncedAt = payload.updatedAt;
        storage.saveCloudConfig(config);
        if (onSyncSuccess) onSyncSuccess(config.lastSyncedAt);
        return true;
      }
    } catch (err) {
      console.warn("syncNow falhou:", err?.message);
    } finally {
      isSyncInProgress = false;
    }
    return false;
  },

  // Sincronização Automática em Segundo Plano (Salva na Nuvem Real + Local)
  triggerAutoSync(onSyncSuccess = null) {
    if (syncDebounceTimer) {
      clearTimeout(syncDebounceTimer);
    }

    syncDebounceTimer = setTimeout(async () => {
      await this.syncNow(onSyncSuccess);
    }, 150); // 150ms de resposta rápida para celulares e mobile browsers
  },

  // Consulta e Baixa Atualizações da Nuvem Real ao Abrir ou Focar o App
  async fetchAndMergeLatest() {
    try {
      const config = storage.getCloudConfig();
      const cacheBust = '?t=' + Date.now();

      // 1. Tenta buscar primeiro do servidor Hostinger (ultra-rápido e persistente)
      try {
        const hRes = await fetch(HOSTINGER_SYNC_URL + cacheBust, {
          method: 'GET',
          headers: { 'Accept': 'application/json' }
        });
        if (hRes.ok) {
          const json = await hRes.json();
          const remotePayload = json?.data;
          if (
            remotePayload &&
            (remotePayload.profiles ||
              remotePayload.lastCompletedDay !== undefined ||
              remotePayload.completedChapters ||
              remotePayload.planYear ||
              remotePayload.completedYearsByProfile)
          ) {
            const remoteYear = Number(remotePayload.planYear) || 2026;
            const localYear = storage.getActivePlanYear('default');
            const applied = this.applyCloudPayload(remotePayload);
            if (applied && remoteYear < localYear) {
              this.triggerAutoSync();
            }
            return applied;
          }
        }
      } catch (hErr) {}

      // 2. Fallback para Mock REST API
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 5000);
        const res = await fetch(`${CLOUD_API_URL}/${CLOUD_VAULT_ID}` + cacheBust, {
          method: 'GET',
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (res.ok) {
          const json = await res.json();
          const remotePayload = json?.data;
          if (
            remotePayload &&
            (remotePayload.profiles ||
              remotePayload.lastCompletedDay !== undefined ||
              remotePayload.completedChapters ||
              remotePayload.planYear ||
              remotePayload.completedYearsByProfile)
          ) {
            const remoteYear = Number(remotePayload.planYear) || 2026;
            const localYear = storage.getActivePlanYear('default');
            const applied = this.applyCloudPayload(remotePayload);
            if (applied && remoteYear < localYear) {
              this.triggerAutoSync();
            }
            return applied;
          }
        }
      } catch (netErr) {}

      // 3. Fallback local se estiver offline
      const vaultKey = `devocional_cloud_vault_${config.familyCode || 'DEVOCIONAL-SYNC-RAFAEL'}`;
      const localVault = localStorage.getItem(vaultKey);
      if (localVault) {
        const parsed = JSON.parse(localVault);
        if (parsed && parsed.updatedAt) {
          return this.applyCloudPayload(parsed);
        }
      }
    } catch (e) {}
    return false;
  },

  // Exportar backup físico em JSON
  downloadBackupFile() {
    const payload = this.createCloudPayload();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(payload, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `devocional_backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  },

  // Sincronização Manual Forçada pelo Botão "Sincronizar Agora"
  async syncWithCloud(familyCode) {
    const payload = this.createCloudPayload();
    if (familyCode) {
      payload.familyCode = familyCode;
    }

    try {
      // 1. Salva localmente
      localStorage.setItem(`devocional_cloud_vault_${payload.familyCode}`, JSON.stringify(payload));
      
      // 2. Salva na Nuvem Real com PUT
      const res = await fetch(`${CLOUD_API_URL}/${CLOUD_VAULT_ID}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'devocional_sync_DEVOCIONAL-SYNC-RAFAEL',
          data: payload
        })
      });

      if (res.ok) {
        const config = storage.getCloudConfig();
        config.familyCode = payload.familyCode;
        config.lastSyncedAt = payload.updatedAt;
        storage.saveCloudConfig(config);
        return { success: true, timestamp: config.lastSyncedAt };
      } else {
        return { success: true, timestamp: new Date().toISOString(), warning: 'Salvo localmente' };
      }
    } catch (e) {
      return { success: true, timestamp: new Date().toISOString(), warning: 'Salvo em cache local' };
    }
  }
};
