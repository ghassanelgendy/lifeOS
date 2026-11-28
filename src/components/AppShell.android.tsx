import { Menu, X, Sparkles, Plus, Brain, Wallet, Calendar, Flame } from 'lucide-react';
import { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { cn, getDisplayName } from '../lib/utils';
import { CommandPalette } from './CommandPalette';
import { useUIStore, DEFAULT_DESKTOP_NAV } from '../stores/useUIStore';
import { PullToRefresh } from './PullToRefresh';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { FocusSessionManager } from './FocusSessionManager';
import { FocusPiPWindow } from './FocusPiPWindow';
import { BrainDumpModal } from './BrainDumpModal';
import { AIChatModal } from './AIChatModal';
import { NAV_ITEMS, type NavItem } from './navItems';
import { checkWrapStatus } from '../lib/wrapHelpers';
import { triggerHaptics } from '../lib/nativeBridge';
import { AppJoyrideTour } from './AppJoyrideTour';
import { OnboardingWizardModal } from './onboarding/OnboardingWizardModal';
import { useAuth } from '../hooks/useAuth';
import { UserBlobatar } from './ui/UserBlobatar';

/**
 * Native Material 3 Android Application Shell:
 * - Material 3 Top App Bar with scroll-reactive tonal elevation (surface -> surface-container)
 * - Material 3 Navigation Bar with spring-animated secondary-container pill indicator & haptics
 * - Material 3 Modal Navigation Drawer with left-edge swipe open + swipe-to-dismiss gesture
 * - Material 3 Quick Create Modal Bottom Sheet with drag-down-to-dismiss
 * - GPU-composited M3 fade-through route transitions
 */
export function AppShell() {
  const {
    isSidebarCollapsed,
    toggleSidebar,
    mobileNavItems,
    pinnedNavItems,
    desktopNavOrder,
    desktopNavVisible,
    isMobileSidebarOpen,
    setMobileSidebarOpen,
    lastViewedWeeklyWrap,
    lastViewedMonthlyWrap,
    lastNotifiedWeeklyWrap,
    lastNotifiedMonthlyWrap,
    setLastNotifiedWeeklyWrap,
    setLastNotifiedMonthlyWrap,
    aiEnabled,
  } = useUIStore();
  const { user } = useAuth();
  const location = useLocation();
  const { online, queueLength } = useSyncStatus();
  const navigate = useNavigate();

  const [isScrolled, setIsScrolled] = useState(false);
  const [isBrainDumpOpen, setIsBrainDumpOpen] = useState(false);
  const [brainDumpInitialText, setBrainDumpInitialText] = useState('');
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [chatModalPrompt, setChatModalPrompt] = useState('');
  const [showQuickPlusMenu, setShowQuickPlusMenu] = useState(false);
  const [activeToast, setActiveToast] = useState<'weekly' | 'monthly' | null>(null);

  const gestureContainerRef = useRef<HTMLDivElement>(null);
  const edgeTouchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    if (isBrainDumpOpen) {
      useUIStore.getState().markOnboardingStepDone('visited_brain_dump', true);
    }
  }, [isBrainDumpOpen]);

  useEffect(() => {
    const handleOpenBrainDump = (e: Event) => {
      const customEvent = e as CustomEvent<{ text?: string; autoAnalyze?: boolean }>;
      if (customEvent.detail?.text) {
        setBrainDumpInitialText(customEvent.detail.text);
      }
      setIsBrainDumpOpen(true);
    };

    const handleOpenAIChat = (e: Event) => {
      const customEvent = e as CustomEvent<{ prompt?: string }>;
      setChatModalPrompt(customEvent.detail?.prompt || '');
      setIsChatModalOpen(true);
    };

    window.addEventListener('lifeos:openBrainDump', handleOpenBrainDump as EventListener);
    window.addEventListener('lifeos:openAIChat', handleOpenAIChat as EventListener);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showQuickPlusMenu) setShowQuickPlusMenu(false);
        else if (isMobileSidebarOpen) setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('lifeos:openBrainDump', handleOpenBrainDump as EventListener);
      window.removeEventListener('lifeos:openAIChat', handleOpenAIChat as EventListener);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showQuickPlusMenu, isMobileSidebarOpen, setMobileSidebarOpen]);

  // React to `?open=braindump` or share params on BOTH cold-start and React Router navigation
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const openParam = searchParams.get('open');
    const shareText = searchParams.get('share_text') || searchParams.get('text');
    const shareUrl = searchParams.get('share_url') || searchParams.get('url');
    const shareTitle = searchParams.get('share_title') || searchParams.get('title');

    if (openParam === 'braindump' || shareText || shareUrl) {
      const combinedText = [shareTitle, shareText, shareUrl].filter(Boolean).join('\n');
      if (combinedText) setBrainDumpInitialText(combinedText);
      setIsBrainDumpOpen(true);

      ['open', 'share_text', 'share_url', 'share_title', 'text', 'url', 'title'].forEach((k) =>
        searchParams.delete(k)
      );
      const newQuery = searchParams.toString();
      navigate(location.pathname + (newQuery ? `?${newQuery}` : ''), { replace: true });
    }
  }, [location.pathname, location.search, navigate]);

  const { isWeeklyWrapDay, isMonthlyWrapDay, weeklyWrapKey, monthlyWrapKey } = checkWrapStatus();

  const showWrappedTakeover = useMemo(() => {
    const showWeekly = isWeeklyWrapDay && lastViewedWeeklyWrap !== weeklyWrapKey;
    const showMonthly = isMonthlyWrapDay && lastViewedMonthlyWrap !== monthlyWrapKey;
    return showWeekly || showMonthly;
  }, [isWeeklyWrapDay, isMonthlyWrapDay, lastViewedWeeklyWrap, lastViewedMonthlyWrap, weeklyWrapKey, monthlyWrapKey]);

  const mobileNavigationMapped = useMemo(() => {
    return NAV_ITEMS.filter(
      (item) => item.href !== '/settings' && (aiEnabled || item.href !== '/chat') && mobileNavItems.includes(item.href)
    );
  }, [mobileNavItems, aiEnabled]);

  const desktopNavigation = useMemo(() => {
    const navItems = NAV_ITEMS.filter((item) => item.href !== '/settings' && (aiEnabled || item.href !== '/chat'));
    const fallback = [...DEFAULT_DESKTOP_NAV];
    const savedOrder = (desktopNavOrder.length ? desktopNavOrder : fallback)
      .map((href) => navItems.find((item) => item.href === href))
      .filter((item): item is NavItem => !!item);
    const missing = navItems.filter((item) => !savedOrder.some((saved) => saved.href === item.href));
    return [...savedOrder, ...missing].filter((item) => desktopNavVisible[item.href] !== false);
  }, [desktopNavOrder, desktopNavVisible, aiEnabled]);

  const pinnedDrawerItems = useMemo(
    () =>
      pinnedNavItems
        .map((href) => desktopNavigation.find((item) => item.href === href))
        .filter((item): item is NavItem => !!item),
    [pinnedNavItems, desktopNavigation]
  );

  const unpinnedDrawerItems = useMemo(
    () => desktopNavigation.filter((item) => !pinnedNavItems.includes(item.href)),
    [desktopNavigation, pinnedNavItems]
  );

  const isOnTasks = location.pathname === '/tasks';
  const isOnQuran = location.pathname.startsWith('/quran');
  const isOnAzkar = location.pathname.startsWith('/azkar');
  const isOnChat = location.pathname === '/chat';
  const isOnNotes = location.pathname === '/notes';
  const hideBottomBar = isOnChat || isOnQuran;

  const showHeaderPlusButton =
    location.pathname === '/' ||
    location.pathname === '/dashboard' ||
    location.pathname === '/tasks' ||
    location.pathname === '/habits' ||
    location.pathname === '/finance' ||
    location.pathname === '/calendar';

  const handleHeaderPlusClick = useCallback(() => {
    void triggerHaptics('light');
    if (location.pathname === '/' || location.pathname === '/dashboard') {
      setShowQuickPlusMenu(true);
    } else if (location.pathname === '/tasks') {
      window.dispatchEvent(new CustomEvent('app-trigger-add-task'));
    } else if (location.pathname === '/habits') {
      window.dispatchEvent(new CustomEvent('app-trigger-add-habit'));
    } else if (location.pathname === '/finance') {
      window.dispatchEvent(new CustomEvent('app-trigger-add-finance'));
    } else if (location.pathname === '/calendar') {
      window.dispatchEvent(new CustomEvent('app-trigger-add-calendar'));
    }
  }, [location.pathname]);

  const getActiveTitle = useCallback(() => {
    if (location.pathname === '/' || location.pathname === '/dashboard') return 'Dashboard';
    const item = NAV_ITEMS.find(
      (n) => n.href !== '/' && (location.pathname === n.href || location.pathname.startsWith(n.href + '/'))
    );
    if (!item && location.pathname.startsWith('/qadaa')) return 'Qadaa';
    if (!item && location.pathname.startsWith('/weekly-planner')) return 'Weekly planner';
    if (!item && location.pathname.startsWith('/settings')) return 'Settings';
    return item ? item.label : 'lifeOS';
  }, [location.pathname]);

  // Wrap toast notification
  useEffect(() => {
    let localNotifiedWeekly: string | null = null;
    let localNotifiedMonthly: string | null = null;
    try {
      localNotifiedWeekly = localStorage.getItem('local_notified_weekly_wrap');
      localNotifiedMonthly = localStorage.getItem('local_notified_monthly_wrap');
    } catch {
      /* ignore */
    }

    if (
      isWeeklyWrapDay &&
      lastNotifiedWeeklyWrap !== weeklyWrapKey &&
      lastViewedWeeklyWrap !== weeklyWrapKey &&
      localNotifiedWeekly !== weeklyWrapKey
    ) {
      setActiveToast('weekly');
      setLastNotifiedWeeklyWrap(weeklyWrapKey);
      try {
        localStorage.setItem('local_notified_weekly_wrap', weeklyWrapKey);
      } catch {
        /* ignore */
      }
    } else if (
      isMonthlyWrapDay &&
      !isWeeklyWrapDay &&
      lastNotifiedMonthlyWrap !== monthlyWrapKey &&
      lastViewedMonthlyWrap !== monthlyWrapKey &&
      localNotifiedMonthly !== monthlyWrapKey
    ) {
      setActiveToast('monthly');
      setLastNotifiedMonthlyWrap(monthlyWrapKey);
      try {
        localStorage.setItem('local_notified_monthly_wrap', monthlyWrapKey);
      } catch {
        /* ignore */
      }
    }
  }, [
    isWeeklyWrapDay,
    isMonthlyWrapDay,
    weeklyWrapKey,
    monthlyWrapKey,
    lastNotifiedWeeklyWrap,
    lastNotifiedMonthlyWrap,
    lastViewedWeeklyWrap,
    lastViewedMonthlyWrap,
    setLastNotifiedWeeklyWrap,
    setLastNotifiedMonthlyWrap,
  ]);

  // Scroll-reactive Top App Bar elevation (M3 standard)
  useEffect(() => {
    setIsScrolled(false);
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.hasAttribute !== 'function' || !target.hasAttribute('data-lifeos-scroll-root')) {
        return;
      }
      setIsScrolled(target.scrollTop > 8);
    };
    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', handleScroll, { capture: true });
  }, [location.pathname]);

  // Smooth left-edge swipe to open M3 Modal Navigation Drawer (leaves Android system back edge alone)
  useEffect(() => {
    const container = gestureContainerRef.current;
    if (!container || isOnQuran || isOnAzkar) return;

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[class*="overflow-x-auto"], [class*="overflow-x-scroll"], [data-hscroll]')) {
        edgeTouchStart.current = null;
        return;
      }
      // Engage drawer swipe from the left 24-96px band (avoiding Android's edge back-gesture zone)
      if (t.clientX >= 20 && t.clientX <= 110) {
        edgeTouchStart.current = { x: t.clientX, y: t.clientY };
      } else {
        edgeTouchStart.current = null;
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!edgeTouchStart.current) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - edgeTouchStart.current.x;
      const dy = Math.abs(t.clientY - edgeTouchStart.current.y);
      if (dx > 64 && dx > dy * 1.6) {
        void triggerHaptics('light');
        setMobileSidebarOpen(true);
      }
      edgeTouchStart.current = null;
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchend', onTouchEnd, { passive: true });
    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchend', onTouchEnd);
    };
  }, [isOnQuran, isOnAzkar, setMobileSidebarOpen]);

  const handleTabClick = (href: string) => {
    const isActive =
      href === '/' ? location.pathname === '/' : location.pathname === href || location.pathname.startsWith(href + '/');
    if (isActive) {
      void triggerHaptics('light');
      const scrollRoot = document.querySelector('[data-lifeos-scroll-root]');
      if (scrollRoot) {
        scrollRoot.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else {
      void triggerHaptics('selection');
      navigate(href);
    }
  };

  return (
    <div className="flex h-screen w-full overflow-hidden bg-m3-surface text-m3-on-surface font-sans">
      <CommandPalette />

      {/* Material 3 Modal Navigation Drawer (phone/compact) */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <>
            <motion.div
              key="m3-drawer-scrim"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden fixed inset-0 z-[270] bg-black/45"
              onClick={() => {
                void triggerHaptics('light');
                setMobileSidebarOpen(false);
              }}
              aria-hidden
            />
            <motion.aside
              key="m3-drawer-sheet"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 390, damping: 36, mass: 0.8 }}
              drag="x"
              dragConstraints={{ left: -320, right: 0 }}
              dragElastic={0.05}
              onDragEnd={(_e, info) => {
                if (info.offset.x < -70 || info.velocity.x < -300) {
                  void triggerHaptics('light');
                  setMobileSidebarOpen(false);
                }
              }}
              className="md:hidden fixed top-0 left-0 bottom-0 z-[280] w-[min(19.5rem,84vw)] flex flex-col rounded-r-[28px] bg-m3-surface-container-low text-m3-on-surface shadow-2xl overflow-hidden"
              style={{
                paddingTop: 'var(--safe-area-inset-top)',
                paddingBottom: 'var(--safe-area-inset-bottom)',
              }}
            >
              {/* Drawer Header */}
              <div className="flex h-14 items-center justify-between px-5 shrink-0">
                <span className="text-m3-title-large font-semibold tracking-tight text-m3-on-surface">lifeOS</span>
                <button
                  type="button"
                  onClick={() => {
                    void triggerHaptics('light');
                    setMobileSidebarOpen(false);
                  }}
                  className="size-10 flex items-center justify-center rounded-full active:bg-m3-on-surface/10 text-m3-on-surface-variant transition-colors"
                  aria-label="Close navigation drawer"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Pinned Quick Shortcuts */}
              {pinnedDrawerItems.length > 0 && (
                <div className="flex items-center justify-around gap-1.5 px-3 py-2 border-b border-m3-outline-variant/40 shrink-0">
                  {pinnedDrawerItems.map((item) => (
                    <NavLink
                      key={item.href}
                      to={item.href}
                      end={item.href === '/'}
                      aria-label={item.label}
                      className={({ isActive }) =>
                        cn(
                          'flex flex-col items-center justify-center rounded-2xl size-12 transition-colors',
                          isActive
                            ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                            : 'text-m3-on-surface-variant active:bg-m3-on-surface/8'
                        )
                      }
                      onClick={() => {
                        void triggerHaptics('selection');
                        setMobileSidebarOpen(false);
                      }}
                    >
                      <item.icon size={21} className="shrink-0" />
                    </NavLink>
                  ))}
                </div>
              )}

              {/* M3 Pill Navigation Items */}
              <nav data-tour="sidebar-nav" className="flex-1 overflow-y-auto overflow-x-hidden py-2 px-3 flex flex-col gap-0.5">
                {unpinnedDrawerItems.map((item) => {
                  const isAnalytics = item.href === '/analytics';
                  const showDot = isAnalytics && showWrappedTakeover;
                  return (
                    <NavLink
                      key={item.href}
                      to={item.href}
                      end={item.href === '/'}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-3.5 rounded-full px-4 min-h-[48px] text-sm transition-colors relative',
                          isActive
                            ? 'bg-m3-secondary-container text-m3-on-secondary-container font-semibold'
                            : 'text-m3-on-surface-variant font-medium active:bg-m3-on-surface/8'
                        )
                      }
                      onClick={() => {
                        void triggerHaptics('selection');
                        setMobileSidebarOpen(false);
                      }}
                    >
                      <div className="relative">
                        <item.icon size={20} className="shrink-0" />
                        {showDot && (
                          <span className="absolute -top-0.5 -right-0.5 size-2 rounded-full bg-rose-500" />
                        )}
                      </div>
                      <span className="min-w-0 truncate">{item.label}</span>
                    </NavLink>
                  );
                })}
                {Object.values(desktopNavVisible).some((v) => v === false) && (
                  <NavLink
                    to="/settings?section=layout"
                    onClick={() => {
                      void triggerHaptics('light');
                      setMobileSidebarOpen(false);
                    }}
                    className="mt-2 px-4 py-2 text-xs font-medium text-m3-on-surface-variant"
                  >
                    + Customize modules
                  </NavLink>
                )}
              </nav>

              {/* Drawer Footer (Settings & Profile) */}
              <div className="p-3 border-t border-m3-outline-variant/40 shrink-0">
                {showWrappedTakeover ? (
                  <NavLink
                    to="/analytics"
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 w-full rounded-full px-4 min-h-[48px] text-sm font-semibold relative',
                        isActive
                          ? 'bg-m3-primary text-m3-on-primary'
                          : 'bg-m3-primary-container text-m3-on-primary-container'
                      )
                    }
                    onClick={() => {
                      void triggerHaptics('selection');
                      setMobileSidebarOpen(false);
                    }}
                  >
                    <Sparkles size={19} className="shrink-0" />
                    <span className="truncate">
                      {isMonthlyWrapDay && !isWeeklyWrapDay ? 'Monthly Wrap' : 'Weekly Wrap'}
                    </span>
                  </NavLink>
                ) : (
                  <NavLink
                    to="/settings"
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 w-full rounded-full px-3 min-h-[52px] text-sm transition-colors',
                        isActive
                          ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                          : 'text-m3-on-surface active:bg-m3-on-surface/8'
                      )
                    }
                    onClick={() => {
                      void triggerHaptics('selection');
                      setMobileSidebarOpen(false);
                    }}
                  >
                    <UserBlobatar identifier={user?.email || user?.id} size={28} />
                    <div className="flex flex-col min-w-0 leading-tight">
                      <span className="truncate font-semibold text-m3-on-surface">
                        {getDisplayName(user, 'Settings')}
                      </span>
                      <span className="text-[11px] text-m3-on-surface-variant">Settings & Profile</span>
                    </div>
                  </NavLink>
                )}
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Tablet / Foldable Navigation Rail (md+) */}
      <aside
        className={cn(
          'hidden md:flex flex-col border-r border-m3-outline-variant/40 bg-m3-surface-container-low transition-all duration-300',
          isSidebarCollapsed ? 'w-20' : 'w-64'
        )}
        style={{ paddingTop: 'var(--safe-area-inset-top)', paddingBottom: 'var(--safe-area-inset-bottom)' }}
      >
        <div className="flex h-14 items-center justify-between px-4 border-b border-m3-outline-variant/40">
          {!isSidebarCollapsed && <span className="text-lg font-bold tracking-tight">lifeOS</span>}
          <button
            type="button"
            onClick={() => {
              void triggerHaptics('light');
              toggleSidebar();
            }}
            className="size-10 flex items-center justify-center rounded-full hover:bg-m3-on-surface/8 transition-colors"
            aria-label="Toggle navigation rail"
          >
            {isSidebarCollapsed ? <Menu size={20} /> : <X size={20} />}
          </button>
        </div>

        <nav data-tour="sidebar-nav" className="flex-1 overflow-y-auto py-3 gap-1 flex flex-col px-2.5">
          {desktopNavigation.map((item) => {
            const isAnalytics = item.href === '/analytics';
            const showDot = isAnalytics && showWrappedTakeover;
            return (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/'}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-full px-3.5 min-h-[44px] text-sm font-medium transition-colors relative',
                    isActive
                      ? 'bg-m3-secondary-container text-m3-on-secondary-container font-semibold'
                      : 'text-m3-on-surface-variant hover:bg-m3-on-surface/8',
                    isSidebarCollapsed && 'justify-center px-0'
                  )
                }
              >
                <div className="relative">
                  <item.icon size={20} />
                  {showDot && <span className="absolute -top-1 -right-1 size-2 rounded-full bg-rose-500" />}
                </div>
                {!isSidebarCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-3 border-t border-m3-outline-variant/40">
          <NavLink
            data-tour="settings-nav"
            to="/settings"
            className={({ isActive }) =>
              cn(
                'flex items-center gap-3 w-full rounded-full px-3 min-h-[44px] text-sm font-medium transition-colors',
                isActive ? 'bg-m3-secondary-container text-m3-on-secondary-container' : 'text-m3-on-surface-variant',
                isSidebarCollapsed && 'justify-center px-0'
              )
            }
          >
            <UserBlobatar identifier={user?.email || user?.id} size={26} unbordered className="shrink-0" />
            {!isSidebarCollapsed && (
              <span className="truncate font-medium text-m3-on-surface">{getDisplayName(user, 'Settings')}</span>
            )}
          </NavLink>
        </div>
      </aside>

      {/* Main Content Column */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Material 3 Small Top App Bar (64dp height + scroll-elevated container color) */}
        <header
          className={cn(
            'md:hidden flex items-center justify-between px-2 shrink-0 relative z-30 transition-colors duration-200',
            isScrolled
              ? 'bg-m3-surface-container border-b border-m3-outline-variant/40'
              : 'bg-m3-surface border-b border-transparent'
          )}
          style={{
            paddingTop: 'var(--safe-area-inset-top)',
            minHeight: 'calc(4rem + var(--safe-area-inset-top))',
          }}
        >
          <div className="flex items-center gap-1 min-w-0">
            <button
              type="button"
              data-tour="mobile-menu"
              onClick={() => {
                void triggerHaptics('light');
                setMobileSidebarOpen(true);
              }}
              className="m3-ripple size-12 flex items-center justify-center rounded-full active:bg-m3-on-surface/10 transition-colors touch-manipulation text-m3-on-surface"
              aria-label="Open menu"
            >
              <Menu size={24} />
            </button>
            <motion.h1
              key={location.pathname}
              initial={{ opacity: 0, x: -4 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.18, ease: [0.05, 0.7, 0.1, 1] }}
              className="text-[22px] font-medium tracking-tight text-m3-on-surface truncate select-none"
            >
              {getActiveTitle()}
            </motion.h1>
          </div>

          <div className="flex items-center gap-0.5 shrink-0 pr-1">
            {online ? (
              <button
                type="button"
                data-tour="mobile-brain-dump"
                onClick={() => {
                  void triggerHaptics('light');
                  setIsBrainDumpOpen(true);
                }}
                className="m3-ripple size-12 flex items-center justify-center rounded-full active:bg-m3-on-surface/10 transition-colors touch-manipulation text-m3-primary"
                aria-label="Brain Dump"
                title="Cognitive Brain Dump"
              >
                <Brain size={22} />
              </button>
            ) : (
              <button
                type="button"
                data-tour="mobile-brain-dump"
                onClick={() =>
                  window.alert(
                    queueLength > 0
                      ? `You're offline. ${queueLength} change${queueLength === 1 ? '' : 's'} will sync when you're back online.`
                      : "You're offline. Changes will sync when you're back online."
                  )
                }
                className="m3-ripple size-12 flex items-center justify-center rounded-full bg-amber-500/15 text-amber-500 text-base font-bold"
                aria-label="You're offline"
              >
                !
              </button>
            )}
            {showHeaderPlusButton && (
              <button
                type="button"
                onClick={handleHeaderPlusClick}
                className="m3-ripple size-11 flex items-center justify-center rounded-full bg-m3-secondary-container text-m3-on-secondary-container active:scale-95 transition-transform touch-manipulation"
                aria-label="Add"
              >
                <Plus size={22} strokeWidth={2.2} />
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Content Viewport */}
        <div ref={gestureContainerRef} className="flex-1 flex flex-col min-h-0 overflow-hidden relative">
          <PullToRefresh>
            <div className="relative w-full h-full flex flex-col">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16, ease: [0.05, 0.7, 0.1, 1] }}
                className={cn(
                  'flex flex-col w-full flex-1',
                  isOnChat || isOnNotes || isOnAzkar || isOnTasks
                    ? 'h-full min-h-0 overflow-hidden p-0'
                    : isOnQuran
                      ? 'min-h-full overflow-x-hidden overflow-y-visible p-0 pb-[var(--safe-area-inset-bottom)]'
                      : 'min-h-full overflow-x-hidden overflow-y-visible pt-3 px-1 pb-[calc(88px+var(--safe-area-inset-bottom))] md:pt-6 md:pb-[var(--safe-area-inset-bottom)]'
                )}
                style={{ backfaceVisibility: 'hidden' }}
              >
                <Outlet />
              </motion.div>
            </div>
          </PullToRefresh>

          <FocusSessionManager />
          <FocusPiPWindow />
          <BrainDumpModal
            isOpen={isBrainDumpOpen}
            onClose={() => setIsBrainDumpOpen(false)}
            initialText={brainDumpInitialText}
          />
          <AIChatModal
            isOpen={isChatModalOpen}
            onClose={() => setIsChatModalOpen(false)}
            initialPrompt={chatModalPrompt}
          />
          <OnboardingWizardModal />
          <AppJoyrideTour />

          {/* Material 3 Quick Create Modal Bottom Sheet */}
          <AnimatePresence>
            {showQuickPlusMenu && (
              <>
                <motion.div
                  key="m3-quick-scrim"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.18 }}
                  className="fixed inset-0 bg-black/50 z-[260]"
                  onClick={() => setShowQuickPlusMenu(false)}
                />
                <motion.div
                  key="m3-quick-sheet"
                  data-lifeos-modal
                  initial={{ y: '100%' }}
                  animate={{ y: 0 }}
                  exit={{ y: '100%' }}
                  transition={{ type: 'spring', damping: 32, stiffness: 380, mass: 0.8 }}
                  drag="y"
                  dragConstraints={{ top: 0, bottom: 400 }}
                  dragElastic={0.12}
                  onDragEnd={(_e, info) => {
                    if (info.offset.y > 90 || info.velocity.y > 400) {
                      void triggerHaptics('light');
                      setShowQuickPlusMenu(false);
                    }
                  }}
                  className="fixed bottom-0 left-0 right-0 z-[270] bg-m3-surface-container-low rounded-t-[28px] px-4 pt-3 shadow-2xl"
                  style={{ paddingBottom: 'calc(1.25rem + var(--safe-area-inset-bottom))' }}
                >
                  <div className="w-9 h-1 bg-m3-on-surface-variant/35 rounded-full mx-auto mb-4" />
                  <h4 className="text-sm font-semibold text-m3-on-surface-variant px-2 mb-2">Quick create</h4>
                  <div className="rounded-m3-large bg-m3-surface-container overflow-hidden divide-y divide-m3-outline-variant/35">
                    {[
                      {
                        label: 'Cognitive Brain Dump',
                        icon: Brain,
                        tint: 'text-m3-primary',
                        action: () => setIsBrainDumpOpen(true),
                      },
                      {
                        label: 'New Task',
                        icon: Plus,
                        tint: 'text-emerald-500',
                        action: () => {
                          navigate('/tasks?quickadd=true');
                          setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-task')), 100);
                        },
                      },
                      {
                        label: 'Log Habit',
                        icon: Flame,
                        tint: 'text-amber-500',
                        action: () => {
                          navigate('/habits');
                          setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-habit')), 100);
                        },
                      },
                      {
                        label: 'Add Transaction',
                        icon: Wallet,
                        tint: 'text-rose-500',
                        action: () => {
                          navigate('/finance');
                          setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-finance')), 100);
                        },
                      },
                      {
                        label: 'New Event',
                        icon: Calendar,
                        tint: 'text-sky-500',
                        action: () => {
                          navigate('/calendar');
                          setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-calendar')), 100);
                        },
                      },
                    ].map((row) => (
                      <button
                        key={row.label}
                        type="button"
                        onClick={() => {
                          void triggerHaptics('medium');
                          setShowQuickPlusMenu(false);
                          row.action();
                        }}
                        className="w-full flex items-center gap-4 px-4 min-h-[56px] text-[15px] font-medium text-m3-on-surface active:bg-m3-on-surface/8 transition-colors text-left"
                      >
                        <row.icon size={21} className={row.tint} />
                        <span>{row.label}</span>
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>

          {/* Wrap Snackbar */}
          {activeToast && (
            <div
              className="fixed right-4 left-4 md:left-auto md:w-96 z-[100]"
              style={{ bottom: 'calc(92px + var(--safe-area-inset-bottom))' }}
            >
              <div className="rounded-m3-large bg-m3-inverse-surface text-m3-inverse-on-surface p-4 shadow-xl flex gap-3 items-start">
                <Sparkles size={20} className="shrink-0 mt-0.5 text-m3-inverse-primary" />
                <div className="flex-1 min-w-0">
                  <h4 className="font-semibold text-sm">
                    {activeToast === 'weekly' ? 'Weekly Wrapped is Ready!' : 'Monthly Wrapped is Ready!'}
                  </h4>
                  <p className="text-xs opacity-80 mt-0.5">
                    {activeToast === 'weekly'
                      ? 'Review your stats and achievements for the past week.'
                      : 'See your comprehensive monthly insights and progress.'}
                  </p>
                  <div className="flex gap-2 mt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        void triggerHaptics('light');
                        navigate('/analytics');
                        setActiveToast(null);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold rounded-full bg-m3-inverse-primary text-m3-on-primary"
                    >
                      View Wrapped
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveToast(null)}
                      className="px-3 py-1.5 text-xs font-medium opacity-80"
                    >
                      Dismiss
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveToast(null)}
                  className="p-1 opacity-75"
                  aria-label="Dismiss"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Material 3 Navigation Bar (80dp height, 64x32dp active indicator pill, bounded M3 ripples) */}
        {!hideBottomBar && (
          <nav
            data-tour="mobile-nav"
            aria-label="Primary navigation"
            className="md:hidden fixed bottom-0 left-0 right-0 z-50 bg-m3-surface-container border-t border-m3-outline-variant/30 select-none"
            style={{
              paddingBottom: 'var(--safe-area-inset-bottom)',
              minHeight: 'calc(80px + var(--safe-area-inset-bottom))',
            }}
          >
            <div className="flex items-center justify-around h-[80px] px-1 max-w-lg mx-auto">
              {mobileNavigationMapped.map((item) => {
                const isActive =
                  item.href === '/'
                    ? location.pathname === '/' || location.pathname === '/dashboard'
                    : location.pathname === item.href || location.pathname.startsWith(item.href + '/');
                const Icon = item.icon;
                const showDot = item.href === '/analytics' && showWrappedTakeover;

                return (
                  <button
                    key={item.href}
                    type="button"
                    onClick={() => handleTabClick(item.href)}
                    aria-label={item.label}
                    aria-current={isActive ? 'page' : undefined}
                    className="m3-ripple flex-1 min-w-0 h-full flex flex-col items-center justify-center gap-1 pt-3 pb-3.5 touch-manipulation cursor-pointer text-m3-on-surface"
                  >
                    <div className="relative flex items-center justify-center w-16 h-8">
                      {isActive && (
                        <motion.div
                          layoutId="m3-nav-pill"
                          className="absolute inset-0 rounded-full bg-m3-secondary-container"
                          transition={{ type: 'spring', stiffness: 440, damping: 34, mass: 0.72 }}
                        />
                      )}
                      <Icon
                        size={24}
                        strokeWidth={isActive ? 2.35 : 1.85}
                        className={cn(
                          'relative z-10 transition-colors duration-150',
                          isActive ? 'text-m3-on-secondary-container' : 'text-m3-on-surface-variant'
                        )}
                      />
                      {showDot && (
                        <span className="absolute top-1 right-3.5 z-20 size-2 rounded-full bg-rose-500" />
                      )}
                    </div>
                    <span
                      className={cn(
                        'text-[12px] leading-4 tracking-[0.03em] truncate max-w-full px-1 transition-colors duration-150',
                        isActive ? 'font-semibold text-m3-on-surface' : 'font-medium text-m3-on-surface-variant'
                      )}
                    >
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </nav>
        )}
      </main>
    </div>
  );
}
