import { useEffect, useLayoutEffect, useRef, useState, type UIEvent } from 'react';
import { Link, Outlet, useLocation, useNavigate, useNavigationType } from 'react-router-dom';
import { Brain, Ellipsis, Plus } from 'lucide-react';
import { clsx } from 'clsx';
import { useUIStore } from '../stores/useUIStore';
import { useAuth } from '../hooks/useAuth';
import { checkWrapStatus } from '../lib/wrapHelpers';
import {
  addAction,
  isPrimaryDestination,
  moreItems,
  primaryItems,
  routeTransition,
  screenTitle,
  scrolledUnderAppBar,
  showsNavigationBar,
} from '../lib/androidNav';
import { PullToRefresh } from './PullToRefresh';
import { OfflineBanner } from './OfflineBanner';
import { FocusSessionManager } from './FocusSessionManager';
import { FocusPiPWindow } from './FocusPiPWindow';
import { BrainDumpModal } from './BrainDumpModal';
import { AIChatModal } from './AIChatModal';
import { AppJoyrideTour } from './AppJoyrideTour';
import { OnboardingWizardModal } from './onboarding/OnboardingWizardModal';
import { UserBlobatar } from './ui/UserBlobatar';
import { APP_BAR_BUTTON, TopAppBar } from './m3/TopAppBar';
import { NavigationBar, NavigationBarItem } from './m3/NavigationBar';
import { BottomSheet } from './m3/BottomSheet';
import { useI18n } from '../lib/i18n';
import { useQuranDockStore } from '../stores/useQuranDockStore';
import { QuranDockButton } from './QuranDockButton';
import { QuranPlayerProvider, useQuranSessionActive } from '../../lib/quran-memorizer/src/player/QuranPlayerProvider';
import { QuranMiniPlayerButton } from './QuranMiniPlayerButton';

const scrollRoot = () => document.querySelector<HTMLElement>('[data-lifeos-scroll-root]');

/**
 * Android (APK) app shell, Material 3: small top app bar, routed content, navigation bar with four
 * destinations the user picks and a "More" bottom sheet for everything else.
 */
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
    desktopNavOrder,
    desktopNavVisible,
    aiEnabled,
    androidNavItems,
    lastViewedWeeklyWrap,
    lastViewedMonthlyWrap,
  } = useUIStore();
  const { user } = useAuth();
  const { t, translateText } = useI18n();
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const navigationType = useNavigationType();

  const barItems = primaryItems(androidNavItems, aiEnabled);
  const barHrefs = barItems.map((item) => item.href);

  // Decided once per screen (state adjusted during render), so re-renders can't restart the animation.
  const [screen, setScreen] = useState(() => ({
    pathname,
    transition: routeTransition(null, pathname, navigationType, barHrefs),
  }));
  if (screen.pathname !== pathname) {
    setScreen({ pathname, transition: routeTransition(screen.pathname, pathname, navigationType, barHrefs) });
  }

  // Both are remembered per path, so navigating closes the sheet and resets the app bar colour.
  const [moreOpenOn, setMoreOpenOn] = useState<string | null>(null);
  const [scrolledOn, setScrolledOn] = useState<string | null>(null);
  const isMoreOpen = moreOpenOn === pathname;
  const contentRef = useRef<HTMLDivElement>(null);

  const [isBrainDumpOpen, setIsBrainDumpOpen] = useState(false);
  const [brainDumpInitialText, setBrainDumpInitialText] = useState('');
  const [isChatModalOpen, setIsChatModalOpen] = useState(false);
  const [chatModalPrompt, setChatModalPrompt] = useState('');

  useEffect(() => {
    if (isBrainDumpOpen) {
      useUIStore.getState().markOnboardingStepDone('visited_brain_dump', true);
    }
  }, [isBrainDumpOpen]);

  // Screens open these from anywhere through window events (same contract as the web shell).
  useEffect(() => {
    const openBrainDump = (e: Event) => {
      const text = (e as CustomEvent<{ text?: string } | undefined>).detail?.text;
      if (text) setBrainDumpInitialText(text);
      setIsBrainDumpOpen(true);
    };
    const openAIChat = (e: Event) => {
      setChatModalPrompt((e as CustomEvent<{ prompt?: string } | undefined>).detail?.prompt || '');
      setIsChatModalOpen(true);
    };
    window.addEventListener('lifeos:openBrainDump', openBrainDump);
    window.addEventListener('lifeos:openAIChat', openAIChat);
    return () => {
      window.removeEventListener('lifeos:openBrainDump', openBrainDump);
      window.removeEventListener('lifeos:openAIChat', openAIChat);
    };
  }, []);

  // A new screen starts at the top. Layout effect, so a screen's own scroll-into-view effect wins.
  useLayoutEffect(() => {
    const root = scrollRoot();
    if (root) root.scrollTop = 0;
  }, [pathname]);

  const { isWeeklyWrapDay, isMonthlyWrapDay, weeklyWrapKey, monthlyWrapKey } = checkWrapStatus();
  const wrapReady =
    (isWeeklyWrapDay && lastViewedWeeklyWrap !== weeklyWrapKey) ||
    (isMonthlyWrapDay && lastViewedMonthlyWrap !== monthlyWrapKey);
  const wrapLabel = isMonthlyWrapDay && !isWeeklyWrapDay ? t('nav.monthlyWrapReady') : t('nav.weeklyWrapReady');

  const sheetItems = moreItems({
    aiEnabled,
    order: desktopNavOrder,
    visible: desktopNavVisible,
    wrapReady,
    primary: barHrefs,
  });
  const isPrimary = isPrimaryDestination(pathname, barHrefs);
  const hasNavBar = showsNavigationBar(pathname);
  const isFixedLayout = pathname === '/tasks' || pathname === '/notes';
  const activePath = pathname === '/' ? '/dashboard' : pathname;
  const add = addAction(pathname);
  const quranDock = useQuranDockStore((s) => s.dock);

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    const scrolled = scrolledUnderAppBar(e.target as HTMLElement, contentRef.current?.clientHeight ?? 0);
    if (scrolled !== null) setScrolledOn(scrolled ? pathname : null);
  };

  const goBack = () => {
    // React Router keeps its position in history.state.idx; 0 means there is nothing to go back to.
    if ((window.history.state?.idx ?? 0) > 0) navigate(-1);
    else navigate('/dashboard', { replace: true });
  };

  return (
    <div
      data-nav-bar={hasNavBar ? 'visible' : 'hidden'}
      className="flex h-[100dvh] max-h-[100dvh] w-full flex-col overflow-hidden bg-m3-surface text-foreground font-sans"
    >
      <TopAppBar
        title={translateText(screenTitle(pathname))}
        scrolled={scrolledOn === pathname}
        onBack={isPrimary ? undefined : goBack}
        actions={
          <>
            {quranSessionActive ? (
              <QuranMiniPlayerButton variant="android" />
            ) : (
              <button
                type="button"
                data-tour="mobile-brain-dump"
                onClick={() => setIsBrainDumpOpen(true)}
                aria-label={t('nav.brainDump')}
                className={clsx(APP_BAR_BUTTON, 'text-m3-on-surface-variant')}
              >
                <Brain size={24} aria-hidden />
              </button>
            )}
            <Link to="/settings" aria-label={t('nav.settings')} className={APP_BAR_BUTTON}>
              <UserBlobatar identifier={user?.email || user?.id} size={32} />
            </Link>
          </>
        }
      />

      <OfflineBanner />

      <div ref={contentRef} onScrollCapture={handleScroll} className="relative flex min-h-0 flex-1 flex-col overflow-hidden">
        <PullToRefresh>
          <div
            key={pathname}
            className={clsx(
              'flex flex-col',
              `m3-${screen.transition}`,
              pathname === '/chat' || pathname === '/azkar'
                ? 'h-full min-h-0 overflow-hidden p-0'
                : isFixedLayout
                  ? 'h-full min-h-0 overflow-hidden p-3.5 sm:p-4 md:p-6'
                  // overflow-y stays visible so `position: sticky` keeps tracking the scroll root.
                  : 'min-h-full overflow-x-hidden overflow-y-visible p-3.5 sm:p-4 md:p-6',
            )}
          >
            <Outlet />
          </div>
        </PullToRefresh>
      </div>

      {hasNavBar && (
        <NavigationBar
          action={
            quranDock ? (
              <QuranDockButton dock={quranDock} />
            ) : add ? (
              <button
                type="button"
                data-haptic="selection"
                data-nav-add-fab
                aria-label={t(add.labelKey)}
                onClick={() => window.dispatchEvent(new CustomEvent(add.event))}
                className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#D8E2FF] text-[#112F60] shadow-md transition-transform duration-150 active:scale-95 dark:bg-[#ADC6FF] dark:text-[#112F60]"
              >
                <Plus size={26} strokeWidth={2.4} aria-hidden />
              </button>
            ) : undefined
          }
        >
          {barItems.map((item) => {
            const active = activePath === item.href || activePath.startsWith(`${item.href}/`);
            return (
              <NavigationBarItem
                key={item.href}
                label={translateText(item.label)}
                icon={item.icon}
                to={item.href}
                active={active && !isMoreOpen}
                // Reselecting the current destination scrolls it back to the top.
                onClick={active ? () => scrollRoot()?.scrollTo({ top: 0, behavior: 'smooth' }) : undefined}
              />
            );
          })}
          <NavigationBarItem
            label={t('nav.more')}
            icon={Ellipsis}
            active={isMoreOpen || !isPrimary}
            expanded={isMoreOpen}
            badge={wrapReady}
            tourId="mobile-menu"
            onClick={() => setMoreOpenOn(pathname)}
          />
        </NavigationBar>
      )}

      <BottomSheet open={isMoreOpen} onOpenChange={(open) => setMoreOpenOn(open ? pathname : null)} title={t('nav.more')}>
        <nav aria-label={t('nav.more')}>
          <ul>
            <li>
              <button
                type="button"
                onClick={() => {
                  setMoreOpenOn(null);
                  setIsBrainDumpOpen(true);
                }}
                data-haptic="selection"
                className="flex min-h-14 w-full items-center gap-3 rounded-m3-full px-4 text-start text-m3-label-large text-m3-on-surface-variant touch-manipulation active:bg-m3-on-surface/10"
              >
                <Brain size={24} className="shrink-0" aria-hidden />
                <span className="min-w-0 flex-1 truncate">{t('nav.brainDump')}</span>
              </button>
            </li>
            {sheetItems.map(({ href, label, icon: Icon }) => {
              const active = pathname === href;
              return (
                <li key={href}>
                  <Link
                    to={href}
                    onClick={() => setMoreOpenOn(null)}
                    aria-current={active ? 'page' : undefined}
                    data-haptic={active ? undefined : 'selection'}
                    className={clsx(
                      'flex min-h-14 items-center gap-3 rounded-m3-full px-4 text-m3-label-large touch-manipulation',
                      active
                        ? 'bg-m3-secondary-container text-m3-on-secondary-container'
                        : 'text-m3-on-surface-variant active:bg-m3-on-surface/10',
                    )}
                  >
                    <Icon size={24} className="shrink-0" aria-hidden />
                    <span className="min-w-0 flex-1 truncate">{translateText(label)}</span>
                    {href === '/analytics' && wrapReady && (
                      <span className="shrink-0 text-m3-label-small text-m3-primary">{wrapLabel}</span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </BottomSheet>

      <FocusSessionManager />
      <FocusPiPWindow />
      <BrainDumpModal isOpen={isBrainDumpOpen} onClose={() => setIsBrainDumpOpen(false)} initialText={brainDumpInitialText} />
      <AIChatModal isOpen={isChatModalOpen} onClose={() => setIsChatModalOpen(false)} initialPrompt={chatModalPrompt} />
      <OnboardingWizardModal />
      <AppJoyrideTour />
    </div>
  );
}
