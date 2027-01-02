import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import SidebarNav from './components/SidebarNav';
import SidebarDrawer from './components/SidebarDrawer';
import BottomNav from './components/BottomNav';
import Dashboard from './components/Dashboard';
import LeitorBiblico from './components/LeitorBiblico';
import BibleArcModal from './components/BibleArcModal';
import ReferenciasDrawer from './components/ReferenciasDrawer';
import ComentariosDrawer from './components/ComentariosDrawer';
import DestaquesModal from './components/DestaquesModal';
import NavegacaoBibliaModal from './components/NavegacaoBibliaModal';
import EstudoLivroModal from './components/EstudoLivroModal';
import PerfilModal from './components/PerfilModal';
import PinAuthModal from './components/PinAuthModal';
import MapasBiblicosModal from './components/MapasBiblicosModal';
import PlanoDevocionalOnboardingModal from './components/PlanoDevocionalOnboardingModal';
import SelecaoPerfilScreen from './components/SelecaoPerfilScreen';
import PersonalizarDashboardModal from './components/PersonalizarDashboardModal';
import UsoFeaturesModal from './components/UsoFeaturesModal';
import ConquistasAnuaisModal from './components/ConquistasAnuaisModal';

import initialDays from './data/plano365.json';
import lucasData from './data/lucas_nvt.json';
import { storage, DEFAULT_DASHBOARD_LAYOUT } from './services/storage';
import { cloudDbService } from './services/cloudDbService';
import { getTodayDay, getPendingDays, formatDateBR } from './services/dateUtils';
import { fetchBookData, parseReading } from './services/bibleService';
import { getDistinctBooksFromReadings } from './data/dailyMedia';
import { telemetryService } from './services/telemetryService';
import { supabaseSyncService } from './services/supabaseSyncService';
import confetti from 'canvas-confetti';

export default function App() {
  const savedSettings = storage.getSettings();
  const [theme, setTheme] = useState(savedSettings.theme || 'light');
  const [redLetterEnabled, setRedLetterEnabled] = useState(savedSettings.redLetters ?? true);

  const [activeProfileId, setActiveProfileId] = useState(() => storage.getActiveProfileId());
  const [initialRollover] = useState(() => {
    const startId = storage.getActiveProfileId() || 'default';
    return storage.ensureYearRollover(initialDays, startId);
  });

  const [profiles, setProfiles] = useState(() => storage.getProfiles());
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [achievementsModalOpen, setAchievementsModalOpen] = useState(false);

  const activeProfile = profiles.find(p => p.id === activeProfileId) || profiles[0] || { name: 'Rafael', avatar: '👨', role: 'admin' };

  const [activePlanYear, setActivePlanYear] = useState(() =>
    initialRollover?.activeYear || storage.getActivePlanYear(activeProfileId)
  );
  const [planYearState, setPlanYearState] = useState(() => storage.getPlanYearState(activeProfileId));
  const [completedYears, setCompletedYears] = useState(() => storage.getCompletedYears(activeProfileId));

  const [dashboardLayout, setDashboardLayout] = useState(() => storage.getDashboardLayout(activeProfileId));
  const [days, setDays] = useState(() => storage.getProgress(initialDays, activeProfileId, activePlanYear));
  const [chapterProgress, setChapterProgress] = useState(() => storage.getChapterProgress(activeProfileId, activePlanYear));

  const todayDay = getTodayDay(days) || days[0];
  const currentDayId = todayDay.id;

  const isRafael = activeProfile?.id === 'default' || activeProfile?.name?.trim().toLowerCase() === 'rafael' || activeProfile?.role === 'admin';
  const isPlanActive = activeProfile?.planOptIn !== false;
  const userStartDayId = isRafael ? 1 : (activeProfile?.startDayId || currentDayId);
  const allPendingDays = isPlanActive ? getPendingDays(days, currentDayId, chapterProgress, userStartDayId) : [];
  const pendingDayId = allPendingDays.length > 0 ? allPendingDays[0].id : null;

  const [selectedDayId, setSelectedDayId] = useState(currentDayId);
  const currentDayData = days.find(d => d.id === selectedDayId) || todayDay;
  const currentDayReading = currentDayData?.readings?.[0] ? parseReading(currentDayData.readings[0]) : { book: 'Gênesis', chapter: '1' };

  const [currentView, setCurrentView] = useState('dashboard');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    try {
      return localStorage.getItem('devocional_sidebar_collapsed_v1') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleSidebarCollapse = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('devocional_sidebar_collapsed_v1', String(next));
      } catch {}
      return next;
    });
  };
  
  const [isFreeReading, setIsFreeReading] = useState(false);
  const [freeReadingBook, setFreeReadingBook] = useState('Mateus');
  const [freeReadingChapter, setFreeReadingChapter] = useState(1);
  const [currentBookData, setCurrentBookData] = useState(lucasData);
  const [dayBookData, setDayBookData] = useState(lucasData);
  const [loadingBook, setLoadingBook] = useState(false);

  const activeBookName = isFreeReading ? freeReadingBook : (currentDayReading.book || '1 Coríntios');
  const todayReadings = todayDay?.readings || [];
  const activeDayReadings = isFreeReading
    ? [`${freeReadingBook} ${freeReadingChapter}`]
    : (currentDayData?.readings || todayReadings);
  const activeDayBooks = getDistinctBooksFromReadings(activeDayReadings).map(b => b.book);
  const activeBooksLabel = activeDayBooks.length > 1 ? activeDayBooks.join(' & ') : (activeDayBooks[0] || activeBookName);

  useEffect(() => {
    if (isFreeReading) return;
    const targetBook = currentDayReading.book || 'Lucas';
    let isMounted = true;
    fetchBookData(targetBook).then(data => {
      if (isMounted && data) {
        setDayBookData(data);
      }
    });
    return () => { isMounted = false; };
  }, [selectedDayId, currentDayReading.book, isFreeReading]);

  const [bibleArcData, setBibleArcData] = useState({ isOpen: false, book: '', chapter: '', verses: [], passage: '', text: '' });
  const [referencesData, setReferencesData] = useState({ isOpen: false, verseKey: '', sourceText: '', references: [] });
  const [commentaryData, setCommentaryData] = useState({ isOpen: false, chapterData: null });
  const [favoritesModalOpen, setFavoritesModalOpen] = useState(false);
  const [usageMetricsOpen, setUsageMetricsOpen] = useState(false);
  const [customizeModalOpen, setCustomizeModalOpen] = useState(false);
  
  const [bibleNavOpen, setBibleNavOpen] = useState(false);
  const [studyModalData, setStudyModalData] = useState({ isOpen: false, bookName: activeBookName });
  const [pinModalData, setPinModalData] = useState({ isOpen: false, targetProfile: null });
  const [mapasModalData, setMapasModalData] = useState({ isOpen: false, placeId: null });
  
  const [favorites, setFavorites] = useState(() => storage.getFavorites(activeProfileId));
  const [highlights, setHighlights] = useState(() => storage.getHighlights(activeProfileId));

  useEffect(() => {
    const root = document.documentElement;
    root.classList.remove('dark', 'sepia');
    if (theme === 'dark') {
      root.classList.add('dark');
    } else if (theme === 'sepia') {
      root.classList.add('sepia');
    }
    const currentSettings = storage.getSettings();
    storage.saveSettings({ ...currentSettings, theme, redLetters: redLetterEnabled });
  }, [theme, redLetterEnabled]);

  const syncProfileStateFromStorage = (profileId, { runRollover = false } = {}) => {
    const targetId = profileId || 'default';
    let rolledOver = false;
    if (runRollover) {
      const res = storage.ensureYearRollover(initialDays, targetId);
      rolledOver = !!res?.rolledOver;
    }
    const year = storage.getActivePlanYear(targetId);
    const nextDays = storage.getProgress(initialDays, targetId, year);
    setProfiles([...storage.getProfiles()]);
    setActivePlanYear(year);
    setPlanYearState(storage.getPlanYearState(targetId));
    setCompletedYears(storage.getCompletedYears(targetId));
    setDays([...nextDays]);
    setChapterProgress({ ...storage.getChapterProgress(targetId, year) });
    setFavorites(storage.getFavorites(targetId));
    setHighlights(storage.getHighlights(targetId));
    setDashboardLayout(storage.getDashboardLayout(targetId));
    if (rolledOver) {
      const newToday = getTodayDay(nextDays) || nextDays[0];
      if (newToday) setSelectedDayId(newToday.id);
      cloudDbService.triggerAutoSync();
    }
    return rolledOver;
  };

  const checkAndAwardAnnualCompletion = (nextDays, profileId, year) => {
    if (!Array.isArray(nextDays) || nextDays.length === 0) return;
    if (nextDays.every(d => d.completed)) {
      const { added, badges } = storage.recordCompletedYear(year, profileId, {
        completedAt: new Date().toISOString(),
        daysCompleted: nextDays.length,
        totalDays: nextDays.length
      });
      setCompletedYears(badges);
      if (added) {
        try {
          confetti({
            particleCount: 140,
            spread: 100,
            origin: { y: 0.55 }
          });
        } catch (e) {}
      }
    }
  };

  const handleSelectProfile = (newId) => {
    setActiveProfileId(newId);
    storage.setActiveProfileId(newId);
    syncProfileStateFromStorage(newId, { runRollover: true });
  };

  const handleSelectProfileRequest = (targetProfile) => {
    if (targetProfile.id === activeProfileId) {
      setProfileModalOpen(false);
      return;
    }
    if (targetProfile.requiresPin && targetProfile.pin) {
      setPinModalData({ isOpen: true, targetProfile });
    } else {
      handleSelectProfile(targetProfile.id);
      setProfileModalOpen(false);
    }
  };

  const handlePinSuccess = (enteredPin, isForceUnlock = false) => {
    if (!pinModalData.targetProfile) return false;
    if (isForceUnlock) {
      storage.updateAdminPin('1234');
      handleSelectProfile(pinModalData.targetProfile.id);
      setProfileModalOpen(false);
      setPinModalData({ isOpen: false, targetProfile: null });
      return true;
    }
    const isValid = storage.verifyProfilePin(pinModalData.targetProfile.id, enteredPin);
    if (isValid) {
      handleSelectProfile(pinModalData.targetProfile.id);
      setProfileModalOpen(false);
      setPinModalData({ isOpen: false, targetProfile: null });
      return true;
    }
    return false;
  };

  const handleUpdateAdminPin = (newPin) => {
    const ok = storage.updateAdminPin(newPin);
    setProfiles([...storage.getProfiles()]);
    if (ok) {
      cloudDbService.syncNow();
    }
    return ok;
  };

  const handleCreateProfile = (name, avatar, color, role = 'member', pin = '') => {
    const newProf = storage.createProfile(name, avatar, color, role, pin);
    setProfiles([...storage.getProfiles()]);
    handleSelectProfile(newProf.id);
  };

  const handleUpdateProfile = (profileId, updates) => {
    const updated = storage.updateProfile(profileId, updates);
    setProfiles([...updated]);
    cloudDbService.triggerAutoSync();
  };

  const handleAcceptPlan = () => {
    const todayStr = todayDay?.date || new Date().toISOString().split('T')[0];
    handleUpdateProfile(activeProfileId, {
      planOptIn: true,
      planStartDate: todayStr,
      startDayId: currentDayId
    });
  };

  const handleLogout = () => {
    storage.logout();
    setActiveProfileId(null);
  };

  const handleDeclinePlan = () => {
    handleUpdateProfile(activeProfileId, {
      planOptIn: false,
      planStartDate: null,
      startDayId: null
    });
  };

  const handleDeleteProfile = (profileId) => {
    const updated = storage.deleteProfile(profileId);
    setProfiles([...updated]);
    const currentActive = storage.getActiveProfileId();
    handleSelectProfile(currentActive);
  };

  const handleResetCurrentYear = () => {
    const targetId = activeProfileId || 'default';
    storage.resetAnnualPlanProgress(targetId, activePlanYear, {
      archiveIfComplete: true,
      defaultDays: initialDays
    });
    syncProfileStateFromStorage(targetId, { runRollover: false });
    const freshDays = storage.getProgress(initialDays, targetId, activePlanYear);
    const freshToday = getTodayDay(freshDays) || freshDays[0];
    if (freshToday) setSelectedDayId(freshToday.id);
    cloudDbService.syncNow();
  };

  const handleDismissRolloverBanner = () => {
    const targetId = activeProfileId || 'default';
    const nextState = storage.dismissRolloverBanner(activePlanYear, targetId);
    setPlanYearState({ ...nextState });
  };

  const handleDataSyncedFromCloud = () => {
    const actId = storage.getActiveProfileId();
    setActiveProfileId(actId);
    syncProfileStateFromStorage(actId, { runRollover: true });
  };

  const getProfileProgressStats = (pId) => {
    const year = storage.getActivePlanYear(pId);
    const pDays = storage.getProgress(initialDays, pId, year);
    const completedDays = pDays.filter(d => d.completed).length;
    return {
      completedDays,
      percent: Math.round((completedDays / 365) * 100)
    };
  };

  const getProfileCompletedYears = (pId) => {
    return storage.getCompletedYears(pId);
  };

  useEffect(() => {
    if (initialRollover?.rolledOver) {
      cloudDbService.triggerAutoSync();
    }

    cloudDbService.fetchAndMergeLatest().then(updated => {
      if (updated) handleDataSyncedFromCloud();
    });
    telemetryService.fetchCloudTelemetry();

    const checkRolloverIfNeeded = () => {
      const actId = storage.getActiveProfileId();
      if (actId) {
        const res = storage.ensureYearRollover(initialDays, actId);
        if (res?.rolledOver) {
          syncProfileStateFromStorage(actId, { runRollover: false });
          cloudDbService.triggerAutoSync();
        }
      }
    };

    const handleFocusSync = () => {
      if (document.visibilityState === 'visible') {
        checkRolloverIfNeeded();
        cloudDbService.fetchAndMergeLatest().then(updated => {
          if (updated) handleDataSyncedFromCloud();
        });
        telemetryService.fetchCloudTelemetry();
      }
    };

    window.addEventListener('focus', handleFocusSync);
    document.addEventListener('visibilitychange', handleFocusSync);

    const pollInterval = setInterval(() => {
      if (document.visibilityState === 'visible') {
        checkRolloverIfNeeded();
        cloudDbService.fetchAndMergeLatest().then(updated => {
          if (updated) handleDataSyncedFromCloud();
        });
        telemetryService.fetchCloudTelemetry();
      }
    }, 4000);

    const unsubSupabase = supabaseSyncService.onRemoteUpdate(() => {
      handleDataSyncedFromCloud();
    });

    return () => {
      clearInterval(pollInterval);
      window.removeEventListener('focus', handleFocusSync);
      document.removeEventListener('visibilitychange', handleFocusSync);
      if (unsubSupabase) unsubSupabase();
    };
  }, []);

  const handleUpdateDashboardLayout = (newLayout) => {
    const saved = storage.saveDashboardLayout(newLayout, activeProfileId);
    setDashboardLayout({ ...saved });
    cloudDbService.triggerAutoSync();
  };

  const handleResetDashboardLayout = () => {
    const reset = storage.saveDashboardLayout(DEFAULT_DASHBOARD_LAYOUT, activeProfileId);
    setDashboardLayout({ ...reset });
    cloudDbService.triggerAutoSync();
  };

  const handleToggleComplete = (dayId, status) => {
    telemetryService.track('day_completed', { dayId, status });
    storage.saveDayProgress(dayId, status, activeProfileId, activePlanYear);
    supabaseSyncService.saveDayProgress(dayId, status);

    const targetDay = days.find(d => d.id === dayId);
    if (targetDay) {
      const updatedCh = storage.setDayChaptersProgress(targetDay.readings, status, activeProfileId, activePlanYear);
      setChapterProgress({ ...updatedCh });
      targetDay.readings.forEach(r => {
        const p = parseReading(r);
        supabaseSyncService.saveChapterProgress(p.book, p.chapter, status);
      });
    }
    const nextDays = days.map(d =>
      d.id === dayId ? { ...d, completed: status, completedAt: status ? new Date().toISOString() : null } : d
    );
    setDays(nextDays);
    if (status) {
      checkAndAwardAnnualCompletion(nextDays, activeProfileId, activePlanYear);
    }
    cloudDbService.triggerAutoSync();
  };

  const handleToggleChapter = (chapterName, status) => {
    telemetryService.track('chapter_completed', { chapter: chapterName, status });
    const updated = storage.saveChapterProgress(chapterName, status, activeProfileId, activePlanYear);
    setChapterProgress({ ...updated });

    const p = parseReading(chapterName);
    supabaseSyncService.saveChapterProgress(p.book, p.chapter, status);

    const matchingDays = days.filter(d => d.readings && d.readings.includes(chapterName));
    let nextDays = days;
    let anyDayNewlyCompleted = false;

    matchingDays.forEach(matchingDay => {
      const allCompleted = matchingDay.readings.every(r => 
        r === chapterName ? status : !!updated[r]?.completed
      );
      
      if (allCompleted && !matchingDay.completed) {
        storage.saveDayProgress(matchingDay.id, true, activeProfileId, activePlanYear);
        supabaseSyncService.saveDayProgress(matchingDay.id, true);
        nextDays = nextDays.map(d => d.id === matchingDay.id ? { ...d, completed: true, completedAt: new Date().toISOString() } : d);
        anyDayNewlyCompleted = true;
        try {
          confetti({
            particleCount: 85,
            spread: 75,
            origin: { y: 0.6 }
          });
        } catch (e) {}
      } else if (!allCompleted && matchingDay.completed) {
        storage.saveDayProgress(matchingDay.id, false, activeProfileId, activePlanYear);
        supabaseSyncService.saveDayProgress(matchingDay.id, false);
        nextDays = nextDays.map(d => d.id === matchingDay.id ? { ...d, completed: false, completedAt: null } : d);
      }
    });

    if (nextDays !== days) {
      setDays(nextDays);
      if (anyDayNewlyCompleted) {
        checkAndAwardAnnualCompletion(nextDays, activeProfileId, activePlanYear);
      }
    }

    cloudDbService.syncNow();
  };

  const handleSelectDay = (dayId) => {
    setSelectedDayId(dayId);
    setIsFreeReading(false);
    setCurrentView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSelectFreeChapter = async (bookName, chapterNum) => {
    const bName = bookName || 'Mateus';
    const chNum = chapterNum || 1;
    setFreeReadingBook(bName);
    setFreeReadingChapter(chNum);
    setIsFreeReading(true);
    setCurrentView('reader');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    setLoadingBook(true);
    try {
      const data = await fetchBookData(bName);
      setCurrentBookData(data);
    } catch (err) {
      console.error("Erro ao carregar livro bíblico:", err);
    } finally {
      setLoadingBook(false);
    }
  };

  const handleOpenStudyInfo = (bookName) => {
    setStudyModalData({ isOpen: true, bookName: bookName || activeBookName });
  };

  const openFavoritesLibrary = () => {
    setFavorites(storage.getFavorites(activeProfileId));
    setHighlights(storage.getHighlights(activeProfileId));
    setFavoritesModalOpen(true);
  };

  const handleScrollToCalendar = () => {
    setIsFreeReading(false);
    setCurrentView('dashboard');
    setTimeout(() => {
      const el = document.getElementById('annual-plan-section');
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  if (!activeProfileId) {
    return (
      <div className="min-h-screen bg-[#F9FAFB] dark:bg-[#09090B] sepia:bg-[#F5EFE6] flex flex-col justify-center">
        <SelecaoPerfilScreen
          existingProfiles={profiles.filter(p => p.id !== 'esposa' && p.name?.toLowerCase() !== 'esposa')}
          onSelectProfileRequest={handleSelectProfileRequest}
          onCreateProfile={handleCreateProfile}
        />
        <PinAuthModal
          isOpen={pinModalData.isOpen}
          onClose={() => setPinModalData({ isOpen: false, targetProfile: null })}
          targetProfileName={pinModalData.targetProfile?.name}
          onSuccess={handlePinSuccess}
        />
      </div>
    );
  }

  const completedDaysCount = days.filter(d => d.completed).length;
  const savedTotalCount = (favorites?.length || 0) + Object.keys(highlights || {}).length;
  const showRolloverBanner = Boolean(
    planYearState?.rolledOverFrom &&
      planYearState?.rolloverBannerDismissedForYear !== activePlanYear
  );

  return (
    <div className="min-h-screen w-full max-w-[100vw] overflow-x-clip transition-colors duration-200 bg-[#F9FAFB] dark:bg-[#09090B] sepia:bg-[#F5EFE6] text-zinc-900 dark:text-zinc-100 sepia:text-[#2C221E] flex flex-col font-sans">
      
      {/* 1. RAIL DE NAVEGAÇÃO DESKTOP FIXO E RECOLHÍVEL */}
      <SidebarNav
        currentView={currentView}
        collapsed={sidebarCollapsed}
        onToggleCollapse={handleToggleSidebarCollapse}
        onGoHome={() => {
          setIsFreeReading(false);
          setCurrentView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReaderToday={() => handleSelectDay(currentDayId)}
        onOpenBibleNav={() => setBibleNavOpen(true)}
        onOpenStudyInfo={handleOpenStudyInfo}
        onOpenMaps={() => setMapasModalData({ isOpen: true, placeId: null })}
        onOpenFavorites={openFavoritesLibrary}
        onOpenAchievements={() => setAchievementsModalOpen(true)}
        onOpenMetrics={() => setUsageMetricsOpen(true)}
        onOpenCustomize={() => setCustomizeModalOpen(true)}
        onOpenProfiles={() => setProfileModalOpen(true)}
        onScrollToCalendar={handleScrollToCalendar}
        activeBookName={activeBookName}
        activeBooksLabel={activeBooksLabel}
        activeProfile={activeProfile}
        completedYears={completedYears}
        favoritesCount={savedTotalCount}
        pendingDayId={pendingDayId}
        theme={theme}
        setTheme={setTheme}
        onLogout={handleLogout}
      />

      {/* Drawer Lateral Mobile (Mesmo design recolhível no celular/tablet) */}
      <SidebarDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentView={currentView}
        onGoHome={() => {
          setIsFreeReading(false);
          setCurrentView('dashboard');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        onOpenReaderToday={() => handleSelectDay(currentDayId)}
        onScrollToCalendar={handleScrollToCalendar}
        activeProfile={activeProfile}
        completedYears={completedYears}
        activeBookName={activeBookName}
        activeBooksLabel={activeBooksLabel}
        favoritesCount={savedTotalCount}
        pendingDayId={pendingDayId}
        onOpenProfiles={() => setProfileModalOpen(true)}
        onOpenMaps={() => setMapasModalData({ isOpen: true, placeId: null })}
        onOpenBibleNav={() => setBibleNavOpen(true)}
        onOpenStudyInfo={handleOpenStudyInfo}
        onOpenAchievements={() => setAchievementsModalOpen(true)}
        onOpenMetrics={() => setUsageMetricsOpen(true)}
        onOpenCustomize={() => setCustomizeModalOpen(true)}
        onOpenFavorites={openFavoritesLibrary}
        redLetterEnabled={redLetterEnabled}
        setRedLetterEnabled={(val) => {
          telemetryService.track('red_letter_toggle', { enabled: val });
          setRedLetterEnabled(val);
        }}
        theme={theme}
        setTheme={setTheme}
        onLogout={handleLogout}
        completedDaysCount={completedDaysCount}
      />

      {/* 2. ÁREA DE CONTEÚDO PRINCIPAL (Sincronizada com largura da Sidebar Fixa) */}
      <div className={`flex-1 min-w-0 flex flex-col min-h-screen transition-[padding] duration-200 ease-out ${sidebarCollapsed ? 'lg:pl-[72px]' : 'lg:pl-64'}`}>
        {/* Top Bar exclusiva para Mobile/Tablet */}
        <Navbar
          pendingDayId={pendingDayId}
          onSelectDay={handleSelectDay}
          setCurrentView={(view) => {
            setIsFreeReading(false);
            setCurrentView(view);
          }}
          theme={theme}
          setTheme={setTheme}
          activeProfile={activeProfile}
          onOpenProfiles={() => setProfileModalOpen(true)}
          onOpenDrawer={() => setIsDrawerOpen(true)}
        />

        <main className="flex-1 pb-24 lg:pb-12 overflow-x-clip">
          {currentView === 'dashboard' ? (
            <Dashboard
              days={days}
              dayBookData={dayBookData}
              currentDayId={currentDayId}
              pendingDayId={pendingDayId}
              allPendingDays={allPendingDays}
              onSelectDay={handleSelectDay}
              onToggleChapter={handleToggleChapter}
              chapterProgress={chapterProgress}
              onOpenBibleNav={() => {
                telemetryService.track('free_bible_nav');
                setBibleNavOpen(true);
              }}
              onOpenStudyInfo={handleOpenStudyInfo}
              activeProfile={activeProfile}
              dashboardLayout={dashboardLayout}
              onOpenMaps={() => setMapasModalData({ isOpen: true, placeId: null })}
              onOpenCustomize={() => setCustomizeModalOpen(true)}
              onOpenBibleArc={(book, chapter) => {
                setBibleArcData({ 
                  isOpen: true, 
                  book: book || activeBookName, 
                  chapter: chapter || 1, 
                  verses: [], 
                  passage: `${book || activeBookName} ${chapter || 1}`, 
                  text: '' 
                });
              }}
              onOptInPlan={handleAcceptPlan}
              activePlanYear={activePlanYear}
              completedYears={completedYears}
              showRolloverBanner={showRolloverBanner}
              rolledOverFromYear={planYearState?.rolledOverFrom || null}
              onDismissRolloverBanner={handleDismissRolloverBanner}
              onOpenAchievements={() => setAchievementsModalOpen(true)}
            />
          ) : (
            <LeitorBiblico
              dayData={isFreeReading ? null : currentDayData}
              bookData={isFreeReading ? currentBookData : dayBookData}
              currentBookName={isFreeReading ? freeReadingBook : currentDayReading.book}
              currentChapter={isFreeReading ? freeReadingChapter : currentDayReading.chapter}
              onBack={() => {
                setIsFreeReading(false);
                setCurrentView('dashboard');
              }}
              redLetterEnabled={redLetterEnabled}
              setRedLetterEnabled={(val) => {
                telemetryService.track('red_letter_toggle', { enabled: val });
                setRedLetterEnabled(val);
              }}
              theme={theme}
              setTheme={setTheme}
              onOpenBibleArc={(book, chapter, verses, passage, text) => {
                setBibleArcData({ 
                  isOpen: true, 
                  book, 
                  chapter, 
                  verses: verses || [], 
                  passage: passage || `${book} ${chapter}`, 
                  text: text || '' 
                });
              }}
              onOpenReferences={(verseKey, references, sourceText = '') => {
                setReferencesData({ isOpen: true, verseKey, sourceText, references });
              }}
              onOpenCommentary={(chapterData) => {
                setCommentaryData({ isOpen: true, chapterData });
              }}
              chapterProgress={chapterProgress}
              onToggleChapter={handleToggleChapter}
              onOpenStudyInfo={handleOpenStudyInfo}
              isFreeReading={isFreeReading}
              isLoading={loadingBook}
              onChangeFreeChapter={handleSelectFreeChapter}
              onOpenMaps={(placeId) => setMapasModalData({ isOpen: true, placeId })}
            />
          )}
        </main>
      </div>

      {/* Bottom Tab Bar exclusiva para Mobile/Tablet */}
      <BottomNav
        currentView={currentView}
        onGoHome={() => {
          setIsFreeReading(false);
          setCurrentView('dashboard');
        }}
        onOpenReaderToday={() => handleSelectDay(currentDayId)}
        onOpenBibleNav={() => {
          telemetryService.track('free_bible_nav');
          setBibleNavOpen(true);
        }}
        onOpenStudyInfo={() => {
          telemetryService.track('theological_commentary_view', { book: activeBookName });
          handleOpenStudyInfo(activeBookName);
        }}
        onOpenFavorites={openFavoritesLibrary}
        pendingDayId={pendingDayId}
      />

      {/* Modais Globais */}
      <PerfilModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        profiles={profiles}
        activeProfileId={activeProfileId}
        onSelectProfileRequest={handleSelectProfileRequest}
        onCreateProfile={handleCreateProfile}
        onDeleteProfile={handleDeleteProfile}
        onUpdateAdminPin={handleUpdateAdminPin}
        onUpdateProfile={handleUpdateProfile}
        onLogout={handleLogout}
        getProfileProgressStats={getProfileProgressStats}
        getProfileCompletedYears={getProfileCompletedYears}
        activePlanYear={activePlanYear}
        currentDayId={currentDayId}
        onResetCurrentYear={handleResetCurrentYear}
        onOpenAchievements={() => setAchievementsModalOpen(true)}
      />

      <ConquistasAnuaisModal
        isOpen={achievementsModalOpen}
        onClose={() => setAchievementsModalOpen(false)}
        activeProfile={activeProfile}
        activePlanYear={activePlanYear}
        completedYears={completedYears}
        completedDaysCount={completedDaysCount}
        onResetCurrentYear={handleResetCurrentYear}
        onStartReading={() => {
          setAchievementsModalOpen(false);
          handleSelectDay(currentDayId);
        }}
      />

      <PinAuthModal
        isOpen={pinModalData.isOpen}
        onClose={() => setPinModalData({ isOpen: false, targetProfile: null })}
        targetProfileName={pinModalData.targetProfile?.name || 'Administrador'}
        onSuccess={handlePinSuccess}
      />

      <MapasBiblicosModal
        isOpen={mapasModalData.isOpen}
        onClose={() => setMapasModalData({ isOpen: false, placeId: null })}
        initialPlaceId={mapasModalData.placeId}
      />

      <NavegacaoBibliaModal
        isOpen={bibleNavOpen}
        onClose={() => setBibleNavOpen(false)}
        onSelectChapter={handleSelectFreeChapter}
        onOpenStudyInfo={handleOpenStudyInfo}
        chapterProgress={chapterProgress}
      />

      <EstudoLivroModal
        isOpen={studyModalData.isOpen}
        onClose={() => setStudyModalData({ ...studyModalData, isOpen: false })}
        initialBookName={studyModalData.bookName}
        dayBooks={activeDayBooks}
        onSelectChapterToRead={(bookName, ch) => {
          setStudyModalData({ isOpen: false, bookName });
          handleSelectFreeChapter(bookName, ch || 1);
        }}
      />

      <BibleArcModal
        key={`${bibleArcData.book}_${bibleArcData.chapter}_${bibleArcData.passage}_${bibleArcData.isOpen}`}
        isOpen={bibleArcData.isOpen}
        onClose={() => setBibleArcData({ ...bibleArcData, isOpen: false })}
        bookName={bibleArcData.book}
        chapter={bibleArcData.chapter}
        chapterVerses={bibleArcData.verses}
        dayReadings={activeDayReadings}
        initialPassage={bibleArcData.passage}
        initialText={bibleArcData.text}
      />

      <ReferenciasDrawer
        isOpen={referencesData.isOpen}
        onClose={() => setReferencesData({ ...referencesData, isOpen: false })}
        verseKey={referencesData.verseKey}
        sourceText={referencesData.sourceText}
        references={referencesData.references}
        onNavigateToPassage={handleSelectFreeChapter}
      />

      <ComentariosDrawer
        isOpen={commentaryData.isOpen}
        onClose={() => setCommentaryData({ ...commentaryData, isOpen: false })}
        chapterData={commentaryData.chapterData}
      />

      <DestaquesModal
        isOpen={favoritesModalOpen}
        onClose={() => setFavoritesModalOpen(false)}
        favorites={favorites}
        highlights={highlights}
        onRemoveFavorite={(vKey) => {
          const updated = storage.toggleFavorite(vKey, null, activeProfileId);
          setFavorites([...updated]);
          cloudDbService.triggerAutoSync();
        }}
        onRemoveHighlight={(vKey) => {
          const updated = storage.saveHighlight(vKey, null, "", activeProfileId);
          setHighlights({ ...updated });
          cloudDbService.triggerAutoSync();
        }}
        onGoToPassage={(vKey, book, chapter) => {
          setFavoritesModalOpen(false);
          if (book) {
            handleSelectFreeChapter(book, chapter || 1);
          } else {
            setCurrentView('reader');
          }
        }}
      />

      <PersonalizarDashboardModal
        isOpen={customizeModalOpen}
        onClose={() => setCustomizeModalOpen(false)}
        layout={dashboardLayout}
        onUpdateLayout={handleUpdateDashboardLayout}
        onResetLayout={handleResetDashboardLayout}
      />

      <UsoFeaturesModal
        isOpen={usageMetricsOpen}
        onClose={() => setUsageMetricsOpen(false)}
        activeProfile={activeProfile}
      />

      <PlanoDevocionalOnboardingModal
        isOpen={!!(activeProfile && (activeProfile.planOptIn === null || activeProfile.planOptIn === undefined))}
        profileName={activeProfile?.name}
        todayDayId={currentDayId}
        todayDateFormatted={formatDateBR(todayDay?.date, true) || 'hoje'}
        onAcceptPlan={handleAcceptPlan}
        onDeclinePlan={handleDeclinePlan}
      />

    </div>
  );
}
