import { Menu, X, Sparkles, Plus, Brain, Wallet, Calendar, Flame } from 'lucide-react';
import { useEffect, useRef, useCallback, useMemo, useState } from 'react';
import { cn, getDisplayName } from '../lib/utils';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { CommandPalette } from './CommandPalette';
import { useUIStore } from '../stores/useUIStore';
import { PullToRefresh } from './PullToRefresh';
import { useSyncStatus } from '../hooks/useSyncStatus';
import { FocusSessionManager } from './FocusSessionManager';
import { FocusPiPWindow } from './FocusPiPWindow';
import { BrainDumpModal } from './BrainDumpModal';
import { AIChatModal } from './AIChatModal';
import { NAV_ITEMS, type NavItem } from './navItems';
import { DEFAULT_DESKTOP_NAV } from '../stores/useUIStore';
import { checkWrapStatus } from '../lib/wrapHelpers';
import { triggerHaptics } from '../lib/nativeBridge';
import LiquidTabBar from './LiquidTabBar';
import { QuranDockButton } from './QuranDockButton';
import { useQuranDockStore } from '../stores/useQuranDockStore';
import { AppJoyrideTour } from './AppJoyrideTour';
import { OnboardingWizardModal } from './onboarding/OnboardingWizardModal';
import { useAuth } from '../hooks/useAuth';
import { UserBlobatar } from './ui/UserBlobatar';
import { QuranPlayerProvider, useQuranSessionActive } from '../../lib/quran-memorizer/src/player/QuranPlayerProvider';
import { QuranMiniPlayerButton } from './QuranMiniPlayerButton';

export function AppShell() {
  return (
    <QuranPlayerProvider>
      <AppShellInner />
    </QuranPlayerProvider>
  );
}

function AppShellInner() {
  const quranSessionActive = useQuranSessionActive();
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
  const touchStart = useRef<{ x: number; y: number } | null>(null);
  const [showTabBar, setShowTabBar] = useState(true);
  const quranDock = useQuranDockStore((s) => s.dock);
  const lastScrollTop = useRef(0);
  const [isBrainDumpOpen, setIsBrainDumpOpen] = useState(false);
  const [brainDumpInitialText, setBrainDumpInitialText] = useState('');
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [chatModalPrompt, setChatModalPrompt] = useState('');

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

    // Handle launcher shortcuts / URL query params
    const searchParams = new URLSearchParams(window.location.search);
    const openParam = searchParams.get('open');
    const shareText = searchParams.get('share_text') || searchParams.get('text');
    const shareUrl = searchParams.get('share_url') || searchParams.get('url');
    const shareTitle = searchParams.get('share_title') || searchParams.get('title');

    if (openParam === 'braindump' || shareText || shareUrl) {
      const combinedText = [shareTitle, shareText, shareUrl].filter(Boolean).join('\n');
      if (combinedText) {
        setBrainDumpInitialText(combinedText);
      }
      setIsBrainDumpOpen(true);

      searchParams.delete('open');
      searchParams.delete('share_text');
      searchParams.delete('share_url');
      searchParams.delete('share_title');
      searchParams.delete('text');
      searchParams.delete('url');
      searchParams.delete('title');
      const newQuery = searchParams.toString();
      const newRelativePathQuery = window.location.pathname + (newQuery ? `?${newQuery}` : '');
      window.history.replaceState(null, '', newRelativePathQuery);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      const key = (e.key || '').toLowerCase();
      const code = (e.code || '').toLowerCase();
      const active = document.activeElement;
      const isTyping = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.getAttribute('contenteditable') === 'true');

      // Ctrl+B / Cmd+B / Alt+B
      const isB = ((e.ctrlKey || e.metaKey || e.altKey) && (key === 'b' || code === 'keyb' || key === 'لا'));
      if (isB) {
        if (!isTyping || e.altKey) {
          e.preventDefault();
          e.stopPropagation();
          setIsBrainDumpOpen((v) => !v);
          return;
        }
      }

      // Ctrl+A / Cmd+A / Alt+A
      const isA = ((e.ctrlKey || e.metaKey) && (key === 'a' || code === 'keya' || key === 'ش') && !isTyping) ||
                  (e.altKey && (key === 'a' || code === 'keya' || key === 'ش')) ||
                  ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === 'a' || code === 'keya'));

      if (isA) {
        e.preventDefault();
        e.stopPropagation();
        const selectedText = window.getSelection()?.toString().trim() || '';
        setChatModalPrompt(selectedText);
        setIsChatModalOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handleKeyDown, { capture: true });

    return () => {
      window.removeEventListener('lifeos:openBrainDump', handleOpenBrainDump as EventListener);
      window.removeEventListener('lifeos:openAIChat', handleOpenAIChat as EventListener);
      window.removeEventListener('keydown', handleKeyDown, { capture: true });
    };
  }, []);

  const { isWeeklyWrapDay, isMonthlyWrapDay, weeklyWrapKey, monthlyWrapKey } = checkWrapStatus();

  const showWrappedTakeover = useMemo(() => {
    const showWeekly = isWeeklyWrapDay && lastViewedWeeklyWrap !== weeklyWrapKey;
    const showMonthly = isMonthlyWrapDay && lastViewedMonthlyWrap !== monthlyWrapKey;
    return showWeekly || showMonthly;
  }, [isWeeklyWrapDay, isMonthlyWrapDay, lastViewedWeeklyWrap, lastViewedMonthlyWrap, weeklyWrapKey, monthlyWrapKey]);

  const mobileNavigationMapped = useMemo(() => {
    const rawItems = NAV_ITEMS.filter(item => item.href !== '/settings' && (aiEnabled || item.href !== '/chat') && mobileNavItems.includes(item.href));
    return rawItems;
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

  // iOS drawer: items pinned to the horizontal icon-only row up top (in the user's chosen
  // order), with the rest of desktopNavigation below as the regular vertical list.
  const pinnedDrawerItems = useMemo(
    () => pinnedNavItems
      .map((href) => desktopNavigation.find((item) => item.href === href))
      .filter((item): item is NavItem => !!item),
    [pinnedNavItems, desktopNavigation]
  );
  const unpinnedDrawerItems = useMemo(
    () => desktopNavigation.filter((item) => !pinnedNavItems.includes(item.href)),
    [desktopNavigation, pinnedNavItems]
  );

  const currentIndex = mobileNavigationMapped.findIndex(
    (item) => item.href === '/' ? location.pathname === '/' : location.pathname === item.href || location.pathname.startsWith(item.href + '/')
  );
  const isOnTasks = location.pathname === '/tasks';
  const showHeaderPlusButton = location.pathname === '/' || location.pathname === '/dashboard' || location.pathname === '/tasks' || location.pathname === '/habits' || location.pathname === '/finance' || location.pathname === '/calendar';

  const [showQuickPlusMenu, setShowQuickPlusMenu] = useState(false);

  const handleHeaderPlusClick = useCallback(() => {
    if (location.pathname === '/' || location.pathname === '/dashboard') {
      setShowQuickPlusMenu(true);
      void triggerHaptics('light');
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
    if (location.pathname === '/' || location.pathname === '/dashboard') {
      return 'Dashboard';
    }
    const item = NAV_ITEMS.find(
      (n) => n.href !== '/' && (location.pathname === n.href || location.pathname.startsWith(n.href + '/'))
    );
    if (!item && location.pathname.startsWith('/qadaa')) return 'Qadaa';
    if (!item && location.pathname.startsWith('/weekly-planner')) return 'Weekly planner';
    return item ? item.label : 'lifeOS';
  }, [location.pathname]);

  const prevPathRef = useRef<string>(location.pathname);
  const prevIndexRef = useRef<number>(currentIndex);
  const [, setSlideDirection] = useState<number>(0);

  const [activeToast, setActiveToast] = useState<'weekly' | 'monthly' | null>(null);

  useEffect(() => {
    let localNotifiedWeekly: string | null = null;
    let localNotifiedMonthly: string | null = null;
    try {
      localNotifiedWeekly = localStorage.getItem('local_notified_weekly_wrap');
      localNotifiedMonthly = localStorage.getItem('local_notified_monthly_wrap');
    } catch (e) {
      console.warn("Storage read failed:", e);
    }

    console.log("Wrapped check:", {
      isWeeklyWrapDay,
      lastNotifiedWeeklyWrap,
      weeklyWrapKey,
      lastViewedWeeklyWrap,
      localNotifiedWeekly,
      isMonthlyWrapDay,
      lastNotifiedMonthlyWrap,
      monthlyWrapKey,
      lastViewedMonthlyWrap,
      localNotifiedMonthly
    });

    if (isWeeklyWrapDay && 
        lastNotifiedWeeklyWrap !== weeklyWrapKey && 
        lastViewedWeeklyWrap !== weeklyWrapKey && 
        localNotifiedWeekly !== weeklyWrapKey
    ) {
      setActiveToast('weekly');
      setLastNotifiedWeeklyWrap(weeklyWrapKey);
      try {
        localStorage.setItem('local_notified_weekly_wrap', weeklyWrapKey);
      } catch (e) {
        console.warn("Storage write failed:", e);
      }
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification("Weekly Wrapped is Ready!", {
            body: "Check out your weekly summary, trends, and achievements in the Analytics tab!",
            icon: "/web-app-manifest-192x192.png"
          });
        } catch {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => {
              reg.showNotification("Weekly Wrapped is Ready!", {
                body: "Check out your weekly summary, trends, and achievements in the Analytics tab!",
                icon: "/web-app-manifest-192x192.png"
              });
            }).catch(() => {});
          }
        }
      }
    } else if (isMonthlyWrapDay && 
               !isWeeklyWrapDay &&
               lastNotifiedMonthlyWrap !== monthlyWrapKey && 
               lastViewedMonthlyWrap !== monthlyWrapKey && 
               localNotifiedMonthly !== monthlyWrapKey
    ) {
      setActiveToast('monthly');
      setLastNotifiedMonthlyWrap(monthlyWrapKey);
      try {
        localStorage.setItem('local_notified_monthly_wrap', monthlyWrapKey);
      } catch (e) {
        console.warn("Storage write failed:", e);
      }
      if ('Notification' in window && Notification.permission === 'granted') {
        try {
          new Notification("Monthly Wrapped is Ready!", {
            body: "Check out your monthly summary and insights in the Analytics tab!",
            icon: "/web-app-manifest-192x192.png"
          });
        } catch {
          if ('serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => {
              reg.showNotification("Monthly Wrapped is Ready!", {
                body: "Check out your monthly summary and insights in the Analytics tab!",
                icon: "/web-app-manifest-192x192.png"
              });
            }).catch(() => {});
          }
        }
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
    setLastNotifiedMonthlyWrap
  ]);

  useEffect(() => {
    if (prevPathRef.current === location.pathname) return;
    const prevIndex = prevIndexRef.current;
    const dir = prevIndex >= 0 ? Math.sign(currentIndex - prevIndex) : 0;
    prevPathRef.current = location.pathname;
    prevIndexRef.current = currentIndex;
    setSlideDirection(dir);
  }, [location.pathname, currentIndex]);

  useEffect(() => {
    const handleScroll = (e: Event) => {
      const target = e.target as HTMLElement;
      if (!target || typeof target.hasAttribute !== 'function' || !target.hasAttribute('data-lifeos-scroll-root')) {
        return;
      }

      const scrollTop = target.scrollTop;
      
      // Always show full size at the top of the page
      if (scrollTop <= 10) {
        setShowTabBar(true);
        lastScrollTop.current = scrollTop;
        return;
      }

      const diff = scrollTop - lastScrollTop.current;

      // React quickly (6px threshold) to scrolling direction changes
      if (Math.abs(diff) > 6) {
        if (diff > 0) {
          setShowTabBar(false); // Scroll down -> shrink
        } else {
          setShowTabBar(true);  // Scroll up -> expand
        }
        lastScrollTop.current = scrollTop;
      }
    };

    document.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', handleScroll, { capture: true });
    };
  }, []);

  // Automatically restore tab bar to full size on route changes, except Azkar
  // which starts minimized so it doesn't cover the reader/counter until tapped.
  useEffect(() => {
    setShowTabBar(location.pathname !== '/azkar');
  }, [location.pathname]);

  const gestureContainerRef = useRef<HTMLDivElement>(null);
  const isOnQuran = location.pathname.startsWith('/quran');
  // Azkar has its own left/right swipe gesture (the full-screen swipeable reader), which
  // otherwise fights with this drawer-opening swipe — same reason Quran is excluded above.
  const isOnAzkar = location.pathname.startsWith('/azkar');

  useEffect(() => {
    const container = gestureContainerRef.current;
    if (!container || isOnQuran || isOnAzkar) return;

    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      // Let horizontal scrollers (chips, carousels) scroll instead of opening the drawer
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('[class*="overflow-x-auto"], [class*="overflow-x-scroll"]')) {
        touchStart.current = null;
        return;
      }
      touchStart.current = { x: t.clientX, y: t.clientY };
    };

    const onTouchMove = (e: TouchEvent) => {
      if (!touchStart.current) return;
      const t = e.touches[0];
      const deltaX = t.clientX - touchStart.current.x;
      const deltaY = t.clientY - touchStart.current.y;

      const isHorizontalSwipe = Math.abs(deltaX) > Math.abs(deltaY);

      // Once the gesture is clearly horizontal, lock out vertical movement completely
      if (isHorizontalSwipe && Math.abs(deltaX) > 6 && Math.abs(deltaX) > Math.abs(deltaY) * 1.2) {
        if (e.cancelable) {
          e.preventDefault();
        }
      }
    };

    const onTouchEnd = (e: TouchEvent) => {
      if (!touchStart.current) return;
      const t = e.changedTouches[0];
      const deltaX = t.clientX - touchStart.current.x;
      const deltaY = t.clientY - touchStart.current.y;

      // Ensure it was a horizontal swipe to the right with decent distance (e.g. > 50px)
      if (deltaX > 50 && Math.abs(deltaX) > Math.abs(deltaY) * 1.5) {
        setMobileSidebarOpen(true);
      }
      touchStart.current = null;
    };

    container.addEventListener('touchstart', onTouchStart, { passive: true });
    container.addEventListener('touchmove', onTouchMove, { passive: false });
    container.addEventListener('touchend', onTouchEnd, { passive: true });

    return () => {
      container.removeEventListener('touchstart', onTouchStart);
      container.removeEventListener('touchmove', onTouchMove);
      container.removeEventListener('touchend', onTouchEnd);
    };
  }, [isOnTasks, isOnQuran, isOnAzkar, currentIndex, mobileNavigationMapped, navigate, setMobileSidebarOpen]);

  return (
    <div className="keyboard-viewport flex h-screen w-full overflow-hidden bg-background text-foreground font-sans">
      <CommandPalette />
      {/* Mobile drawer (slide from left) */}
      <>
        <div
          className={cn(
            "md:hidden fixed inset-0 z-[270] bg-black/50 transition-opacity duration-150",
            isMobileSidebarOpen ? "opacity-100" : "opacity-0 pointer-events-none"
          )}
          onClick={() => setMobileSidebarOpen(false)}
          aria-hidden
        />
        <aside
          className={cn(
            "md:hidden fixed z-[280] w-[min(20rem,85vw)] min-w-[16rem] flex flex-col transition-transform duration-250 ease-out will-change-transform transform-gpu rounded-[24px]",
            "bg-[#F9F9F9]/85 dark:bg-[#1C1C1E]/85 backdrop-blur-xl border border-border dark:border-border ",
            isMobileSidebarOpen ? "translate-x-0" : "-translate-x-[calc(100%+24px)]"
          )}
          style={{ 
            top: 'calc(12px + env(safe-area-inset-top))', 
            left: '12px',
            height: 'calc(100dvh - 24px - env(safe-area-inset-top) - env(safe-area-inset-bottom))'
          }}
        >
          <div className="flex h-11 items-center justify-between px-4 border-b border-border/40 shrink-0">
            <span className="text-base font-bold tracking-tight">LifeOS</span>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="p-1.5 hover:bg-secondary/60 rounded-full active:scale-95 transition-transform touch-manipulation text-muted-foreground"
            >
              <X size={18} />
            </button>
          </div>
          {pinnedDrawerItems.length > 0 && (
            <div className="flex items-center justify-around gap-1 px-2.5 py-2 border-b border-border/40 shrink-0">
              {pinnedDrawerItems.map((item) => (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.href === '/'}
                  aria-label={item.label}
                  className={({ isActive }) => cn(
                    "flex flex-col items-center justify-center gap-1 rounded-xl p-2 min-w-[3.25rem] transition-colors hover:bg-secondary/50",
                    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  )}
                  onClick={() => setMobileSidebarOpen(false)}
                >
                  <item.icon size={22} className="shrink-0" />
                </NavLink>
              ))}
            </div>
          )}
          {/* Rows are deliberately compact (44px, the accessibility touch-target floor) so all
              nav entries fit on a phone screen with little or no scrolling. */}
          <nav data-tour="sidebar-nav" className="flex-1 overflow-y-auto overflow-x-hidden py-2 flex flex-col px-2.5">
            <button
              type="button"
              onClick={() => {
                setMobileSidebarOpen(false);
                setIsBrainDumpOpen(true);
              }}
              className="flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-secondary/50 min-h-[2.75rem] text-muted-foreground text-start"
            >
              <Brain size={19} className="shrink-0" />
              <span className="min-w-0 break-words">Brain dump</span>
            </button>
            {unpinnedDrawerItems.map((item) => {
              const isAnalytics = item.href === '/analytics';
              const showDot = isAnalytics && showWrappedTakeover;
              return (
                <NavLink
                  key={item.href}
                  to={item.href}
                  end={item.href === '/'}
                  className={({ isActive }) => cn(
                    "flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm font-medium transition-colors hover:bg-secondary/50 min-h-[2.75rem] relative",
                    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
                  )}
                  onClick={() => setMobileSidebarOpen(false)}
                >
                  <div className="relative">
                    <item.icon size={19} className="shrink-0" />
                    {showDot && (
                      <span className="absolute -top-1 -end-1 flex h-2 w-2">
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                      </span>
                    )}
                  </div>
                  <span className="min-w-0 break-words">{item.label}</span>
                </NavLink>
              );
            })}
            {Object.values(desktopNavVisible).some((v) => v === false) && (
              <NavLink
                to="/settings?section=layout"
                onClick={() => setMobileSidebarOpen(false)}
                className="mt-2 px-3 py-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-colors"
              >
                + Customize modules
              </NavLink>
            )}
          </nav>
          <div className="p-2.5 border-t border-border/40">
            {showWrappedTakeover ? (
              <NavLink
                to="/analytics"
                className={({ isActive }) => cn(
                  "flex items-center gap-3 w-full rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-secondary/50 min-h-[2.75rem] relative border border-primary/20 bg-primary/5 text-primary",
                  isActive ? "bg-primary text-primary-foreground" : ""
                )}
                onClick={() => setMobileSidebarOpen(false)}
              >
                <Sparkles size={19} className="shrink-0 text-primary" />
                <span className="min-w-0 break-words font-semibold">
                  {isMonthlyWrapDay && !isWeeklyWrapDay ? 'Monthly Wrap' : 'Weekly Wrap'}
                </span>
                <span className="absolute top-2.5 end-3 flex h-2 w-2">
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                </span>
              </NavLink>
            ) : (
              <NavLink
                to="/settings"
                className={({ isActive }) => cn(
                  "flex items-center gap-3 w-full rounded-lg px-3 py-1.5 text-sm font-medium hover:bg-secondary/50 min-h-[2.75rem]",
                  isActive ? "bg-primary/10 text-primary" : "text-muted-foreground"
                )}
                onClick={() => setMobileSidebarOpen(false)}
              >
                <UserBlobatar identifier={user?.email || user?.id} size={24} />
                <div className="flex flex-col min-w-0 leading-tight">
                  <span className="min-w-0 truncate font-medium text-foreground">
                    {getDisplayName(user, 'Settings')}
                  </span>
                  <span className="text-[10px] text-muted-foreground">Settings & Profile</span>
                </div>
              </NavLink>
            )}
          </div>
        </aside>
      </>
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          "hidden md:flex flex-col border-e border-border bg-[#f9f9f9]/40 dark:bg-[#1c1c1e]/60 backdrop-blur-xl transition-all duration-300 ease-in-out",
          isSidebarCollapsed ? "w-16" : "w-64"
        )}
      >
        <div className="flex h-14 items-center justify-between px-4 border-b border-border">
          {!isSidebarCollapsed && <span className="text-xl font-bold tracking-tight">LifeOS</span>}
          <button
            onClick={toggleSidebar}
            className="p-1 hover:bg-secondary rounded-md transition-colors"
          >
            {isSidebarCollapsed ? <Menu size={20} /> : <X size={20} />}
          </button>
        </div>

        <nav data-tour="sidebar-nav" className="flex-1 overflow-y-auto py-4 gap-1 flex flex-col px-2">
          {desktopNavigation.map((item) => {
            const isAnalytics = item.href === '/analytics';
            const showDot = isAnalytics && showWrappedTakeover;
            return (
              <NavLink
                key={item.href}
                to={item.href}
                end={item.href === '/'}
                className={({ isActive }) => cn(
                  "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-secondary hover:text-foreground relative",
                  isActive ? "bg-secondary text-foreground" : "text-muted-foreground",
                  isSidebarCollapsed && "justify-center px-2"
                )}
              >
                <div className="relative">
                  <item.icon size={20} />
                  {showDot && (
                    <span className="absolute -top-1 -end-1 flex h-2 w-2">
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
                    </span>
                  )}
                </div>
                {!isSidebarCollapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-border">
          {showWrappedTakeover ? (
            <NavLink
              to="/analytics"
              className={({ isActive }) => cn(
                "flex items-center gap-3 w-full rounded-lg px-3 py-2 text-sm font-medium hover:bg-secondary transition-colors relative border border-primary/20 bg-primary/5 text-primary",
                isActive ? "bg-primary text-primary-foreground" : "",
                isSidebarCollapsed && "justify-center px-2"
              )}
            >
              <Sparkles size={28} className="shrink-0 text-primary" />
              {!isSidebarCollapsed && (
                <span className="font-semibold text-primary">
                  {isMonthlyWrapDay && !isWeeklyWrapDay ? 'Monthly Wrap' : 'Weekly Wrap'}
                </span>
              )}
              <span className="absolute top-1.5 end-1.5 flex h-2 w-2">
                <span className="relative inline-flex rounded-full h-2 w-2 bg-rose-500"></span>
              </span>
            </NavLink>
          ) : (
            <NavLink
              data-tour="settings-nav"
              to="/settings"
              className={({ isActive }) => cn(
                "flex items-center gap-3 w-full rounded-lg px-2.5 py-1.5 text-sm font-medium hover:bg-secondary transition-colors group",
                isActive ? "bg-secondary text-foreground" : "text-muted-foreground",
                isSidebarCollapsed && "justify-center px-0 w-12 h-10 mx-auto"
              )}
              title={user?.email || 'Settings'}
            >
              <UserBlobatar
                identifier={user?.email || user?.id}
                size={26}
                unbordered
                className="shrink-0 transition-transform group-hover:scale-110 drop-shadow-xs"
              />
              {!isSidebarCollapsed && (
                <div className="flex flex-col min-w-0 leading-tight">
                  <span className="font-medium text-xs text-foreground truncate">
                    {getDisplayName(user, 'Settings')}
                  </span>
                  <span className="text-[10px] text-muted-foreground truncate">
                    Preferences
                  </span>
                </div>
              )}
            </NavLink>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col h-full overflow-hidden">
        {/* Mobile Header — safe area top for iOS standalone (notch/status bar) */}
        <header
          className="ios-app-header md:hidden flex items-center justify-center border-b border-border/40 px-4 bg-[#F9F9F9]/85 dark:bg-[#1C1C1E]/85 backdrop-blur-lg shrink-0 relative"
          style={{ 
            paddingTop: 'env(safe-area-inset-top)', 
            height: 'calc(3.5rem + env(safe-area-inset-top))' 
          }}
        >
          <button
            data-tour="mobile-menu"
            onClick={() => setMobileSidebarOpen(true)}
            className="absolute start-3 p-1.5 hover:bg-secondary/60 rounded-full active:scale-95 transition-transform touch-manipulation text-muted-foreground"
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>
          
          {/* Pro-Tip: Native logo subtle fade-in on load or route changes */}
          <motion.span
            key={location.pathname}
            initial={{ opacity: 0, y: -2 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, ease: "easeOut" }}
            className="font-semibold text-[17px] select-none font-sans"
          >
            {getActiveTitle()}
          </motion.span>

          <div className="absolute end-3 flex items-center gap-1.5">
            {quranSessionActive ? (
              <QuranMiniPlayerButton variant="ios" />
            ) : online ? (
              <button
                data-tour="mobile-brain-dump"
                onClick={() => setIsBrainDumpOpen(true)}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-secondary active:opacity-60 transition-opacity touch-manipulation text-primary"
                aria-label="Brain Dump"
                title="Cognitive Brain Dump"
              >
                <Brain size={18} />
              </button>
            ) : null}
            {!online && (
              <button
                data-tour={!quranSessionActive ? 'mobile-brain-dump' : undefined}
                onClick={() =>
                  window.alert(
                    queueLength > 0
                      ? `You're offline. ${queueLength} change${queueLength === 1 ? '' : 's'} will sync when you're back online.`
                      : "You're offline. Changes will sync when you're back online."
                  )
                }
                className="w-9 h-9 flex items-center justify-center rounded-full bg-secondary active:opacity-60 transition-opacity touch-manipulation text-orange-500 text-[17px] font-bold leading-none"
                aria-label="You're offline"
                title="You're offline"
              >
                !
              </button>
            )}
            {showHeaderPlusButton && (
              <button
                onClick={handleHeaderPlusClick}
                className="w-9 h-9 flex items-center justify-center rounded-full bg-secondary active:opacity-60 transition-opacity touch-manipulation"
                aria-label="Add"
              >
                <Plus size={20} className="text-primary" />
              </button>
            )}
          </div>
        </header>


        {/* Only this content area scrolls; header/sidebar/bottom bar are fixed */}
        <div
          ref={gestureContainerRef}
          className="flex-1 flex flex-col min-h-0 overflow-hidden relative"
        >
          <PullToRefresh>
            <div className="relative w-full h-full overflow-hidden flex flex-col">
              <motion.div
                key={location.pathname}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.12, ease: "easeOut" }}
                className={cn(
                  "flex flex-col w-full flex-1",
                  location.pathname === '/chat' || location.pathname === '/notes' || location.pathname === '/azkar' || isOnTasks
                    ? "h-full min-h-0 overflow-hidden p-0"
                    : isOnQuran
                    ? "min-h-full overflow-x-hidden overflow-y-visible p-0 pb-[env(safe-area-inset-bottom)]"
                    : "min-h-full overflow-x-hidden overflow-y-visible pt-4 px-1 pb-[env(safe-area-inset-bottom)] sm:px-0 sm:pb-[calc(56px+env(safe-area-inset-bottom))] md:pt-6 md:pb-[env(safe-area-inset-bottom)]"
                )}
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitFontSmoothing: 'subpixel-antialiased',
                }}
              >
                <Outlet />
              </motion.div>
            </div>
          </PullToRefresh>
          <FocusSessionManager />
          <FocusPiPWindow />
          <BrainDumpModal isOpen={isBrainDumpOpen} onClose={() => setIsBrainDumpOpen(false)} initialText={brainDumpInitialText} />
          <AIChatModal isOpen={isChatModalOpen} onClose={() => setIsChatModalOpen(false)} initialPrompt={chatModalPrompt} />
          <OnboardingWizardModal />
          <AppJoyrideTour />

        {/* iOS Quick Plus Dashboard Menu */}
        <AnimatePresence>
          {showQuickPlusMenu && (
            <>
              <div
                className="fixed inset-0 bg-black/50 z-50 transition-opacity backdrop-blur-xs"
                onClick={() => setShowQuickPlusMenu(false)}
              />
              <motion.div
                initial={{ y: '100%' }}
                animate={{ y: 0 }}
                exit={{ y: '100%' }}
                transition={{ type: 'spring', damping: 25, stiffness: 300 }}
                className="fixed bottom-0 left-0 right-0 z-50 bg-background/90 backdrop-blur-xl rounded-t-[28px] p-4 space-y-3 pb-[calc(1rem+env(safe-area-inset-bottom))]"
              >
                <div className="w-9 h-1 bg-muted-foreground/40 rounded-full mx-auto mb-3" />
                <h4 className="text-[13px] font-semibold text-muted-foreground text-center mb-3">
                  Quick Create
                </h4>
                <div className="rounded-2xl bg-card overflow-hidden">
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPlusMenu(false);
                    setIsBrainDumpOpen(true);
                  }}
                  className="w-full flex items-center gap-3 px-4 min-h-[44px] text-[17px] text-foreground active:bg-foreground/10 transition-colors text-start"
                >
                  <Brain size={22} className="text-primary" />
                  <span>Cognitive Brain Dump</span>
                </button>
                <div className="h-px bg-border ms-14" />
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPlusMenu(false);
                    navigate('/tasks?quickadd=true');
                    setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-task')), 100);
                  }}
                  className="w-full flex items-center gap-3 px-4 min-h-[44px] text-[17px] text-foreground active:bg-foreground/10 transition-colors text-start"
                >
                  <Plus size={22} className="text-primary" />
                  <span>New Task</span>
                </button>
                <div className="h-px bg-border ms-14" />
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPlusMenu(false);
                    navigate('/habits');
                    setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-habit')), 100);
                  }}
                  className="w-full flex items-center gap-3 px-4 min-h-[44px] text-[17px] text-foreground active:bg-foreground/10 transition-colors text-start"
                >
                  <Flame size={22} className="text-orange-500" />
                  <span>Log Habit</span>
                </button>
                <div className="h-px bg-border ms-14" />
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPlusMenu(false);
                    navigate('/finance');
                    setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-finance')), 100);
                  }}
                  className="w-full flex items-center gap-3 px-4 min-h-[44px] text-[17px] text-foreground active:bg-foreground/10 transition-colors text-start"
                >
                  <Wallet size={22} className="text-emerald-500" />
                  <span>Add Transaction</span>
                </button>
                <div className="h-px bg-border ms-14" />
                <button
                  type="button"
                  onClick={() => {
                    setShowQuickPlusMenu(false);
                    navigate('/calendar');
                    setTimeout(() => window.dispatchEvent(new CustomEvent('app-trigger-add-calendar')), 100);
                  }}
                  className="w-full flex items-center gap-3 px-4 min-h-[44px] text-[17px] text-foreground active:bg-foreground/10 transition-colors text-start"
                >
                  <Calendar size={22} className="text-blue-500" />
                  <span>New Event</span>
                </button>
                </div>
                <button
                  type="button"
                  onClick={() => setShowQuickPlusMenu(false)}
                  className="w-full min-h-[50px] rounded-2xl bg-card text-[17px] font-semibold text-primary active:bg-foreground/10 transition-colors"
                >
                  Cancel
                </button>
              </motion.div>
            </>
          )}
        </AnimatePresence>
 
        {/* Wrap Toast Notification */}
        {activeToast && (
          <div className="fixed bottom-[calc(100px+env(safe-area-inset-bottom))] md:bottom-6 right-4 left-4 md:left-auto md:w-96 z-[100] animate-in fade-in slide-in-from-bottom-5 duration-300">
            <div className="relative overflow-hidden rounded-2xl border border-primary/20 bg-card/90 p-4  flex gap-3.5 items-start">
              <div className="p-2.5 rounded-xl bg-primary/10 text-primary shrink-0 relative">
                <Sparkles size={20} />
              </div>
              <div className="flex-1 min-w-0">
                <h4 className="font-semibold text-sm text-foreground">
                  {activeToast === 'weekly' ? 'Weekly Wrapped is Ready!' : 'Monthly Wrapped is Ready!'}
                </h4>
                <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">
                  {activeToast === 'weekly' 
                    ? 'Review your stats, trends, and achievements for the past week.' 
                    : 'See your comprehensive monthly insights and progress.'}
                </p>
                <div className="flex gap-2 mt-3">
                  <button
                    onClick={() => {
                      navigate('/analytics');
                      setActiveToast(null);
                    }}
                    className="px-3.5 py-1.5 text-xs font-semibold bg-primary text-primary-foreground hover:bg-primary/90 transition-colors rounded-lg cursor-pointer"
                  >
                    View Wrapped
                  </button>
                  <button
                    onClick={() => setActiveToast(null)}
                    className="px-3 py-1.5 text-xs font-semibold hover:bg-secondary text-muted-foreground hover:text-foreground transition-colors rounded-lg cursor-pointer"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
              <button
                onClick={() => setActiveToast(null)}
                className="p-1 hover:bg-secondary rounded-lg transition-colors text-muted-foreground hover:text-foreground cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        )}
      </div>
 
        {/* Mobile Bottom Tab Bar */}
        {location.pathname !== '/chat' && (
          <LiquidTabBar
            action={quranDock ? <QuranDockButton dock={quranDock} className="size-[68px]" /> : undefined}
            tabs={mobileNavigationMapped}
            activeTabHref={location.pathname}
            onTabClick={(href) => {
              // On Azkar, the bar starts minimized: the first tap just expands it
              // back to full size instead of immediately navigating.
              if (location.pathname === '/azkar' && !showTabBar) {
                setShowTabBar(true);
                return;
              }
              setShowTabBar(true);
              if (location.pathname === href) {
                const scrollRoot = document.querySelector('[data-lifeos-scroll-root]');
                if (scrollRoot) {
                  scrollRoot.scrollTo({ top: 0, behavior: 'smooth' });
                }
              } else {
                navigate(href);
              }
            }}
            showDotForHref={(href) => href === '/analytics' && showWrappedTakeover}
            isVisible={showTabBar}
          />
        )}
        {/* Global SVG Displacement Filter for iOS Liquid Glass cards */}
        <svg style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }} xmlns="http://www.w3.org/2000/svg">
          <defs>
            <filter id="liquid-glass-refraction">
              <feTurbulence type="fractalNoise" baseFrequency="0.02" numOctaves="1" result="noise" />
              <feDisplacementMap in="SourceGraphic" in2="noise" scale="5" xChannelSelector="R" yChannelSelector="G" />
            </filter>
          </defs>
        </svg>
      </main>
    </div>
  );
}
