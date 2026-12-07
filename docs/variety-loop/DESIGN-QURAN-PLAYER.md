# Persistent Quran player

Repo: /mnt/data/work/lifeOS-quran (React 19 + TS + Vite; read CLAUDE.md: `.platform` resolution, no polling).
Quran UI lives in lib/quran-memorizer/src; app shells in src/components/AppShell.{web,ios,android}.tsx.

## Requirements (from the user)
R1. Playback must not pause or reset when navigating away from /quran.
R2. While a playback session exists, a player controls button appears where the brain-dump icon is
    (top bar: web mobile, iOS, Android; web desktop sidebar likewise). Brain dump stays reachable by its
    shortcut/other entry points; when there is no session the brain-dump icon is back.
R3. Mobile: tap that button = play/pause, long press = open player controls. Desktop web: click opens controls
    only if that is the natural pointer behaviour; otherwise same as mobile plus right-click opens controls.
R4. A paused session is kept for 20 minutes, then ends (button goes away, lock-screen controls cleared).
    Resuming within 20 minutes restarts the same ayah. The last position stays saved either way.
R5. The player card (QuranPlayerSheet) dismisses with a swipe down (follow finger, threshold, snap back),
    without breaking its internal scroll, horizontal chip scrollers or selects. Backdrop tap and X still work.

## Design
- Today QuranMemorizerMain owns selection (selectedSurah, startAyah, endAyah), reciter, repeatSettings,
  useQuranAudio, useQuranMediaSession, the dock store and playerSheetOpen. Leaving the route unmounts it,
  which stops audio.
- Move exactly that state into a `QuranPlayerProvider` (React context) in lib/quran-memorizer/src/player/,
  mounted once inside each app shell, wrapping both the <Outlet/> and the top bar. It must not remount on
  route change. QuranMemorizerMain consumes `useQuranPlayer()`. Same localStorage keys and formats.
- The provider renders QuranPlayerSheet when opened from outside /quran. There must never be two sheets or
  two audio elements.
- The mini controls button reuses QuranDockButton's tap / long-press behaviour.
- 20-minute expiry: one setTimeout started on pause, cleared on play/stop, plus a deadline check on
  `visibilitychange` (background timers are throttled). No intervals.
- Sign-out must stop playback (shell unmount does this).
- Keep the shell bundle small: lazy-load the audio/player code if that is possible without losing the
  "first tap on play is a user gesture" requirement of mobile autoplay.
- lib/quran-memorizer/src/main.tsx (standalone) must still work.

## Out of scope
Download indicator, auto-download setting, thumbnails, workout features.

## Tests (vitest, colocated)
Provider keeps playing across a route change; 20-minute expiry (fake timers) and resume before it;
button shows only with a session; swipe-down dismisses past threshold and not below it.
Existing tests keep passing; `pnpm typecheck && pnpm lint && pnpm test` clean.

## Addendum after review (mandatory; overrides the text above where they differ)
QRV=QuranReaderView.tsx, QMM=QuranMemorizerMain.tsx.
1. Returning to /quran must not reset a session (QRV ~737-783 derives surah from `quran_active_page_v1` and calls
   onSelectSurah when not playing). With a session, initialise the page from the player's surah/ayah; sync surah
   only on explicit user page/surah actions.
2. Deep links (Habits.web.tsx ~294, WeeklyPlanner.tsx ~1387 write `quran_last_position_v1` and fire
   `lifeos:openQuran` before QMM mounts): the provider always listens and owns the selection part
   (surah/ayah/page/mode); QMM keeps the tab part and re-reads it on mount.
3. Expiry must not use stop() (it resets to startAyah). Add endSession(): clears session, delay, sleep timer and
   repeat counters, keeps currentAyahIndex.
4. Replace `window.location.href` in-app navigations (App.ios.tsx ~277-325, DashboardQuickView.web.tsx ~327,353)
   with router navigation, so playback survives them. Leave external URLs alone.
5. Only the provider renders the sheet, portalled to document.body, with useBackLayer; remove it from AudioPlayerBar.
6. QMM keeps publishing/clearing the bottom dock store (it depends on activeTab). The top-bar button reads the
   provider directly. Do not let the dock replace Android's Add button on other routes.
7. `quran_last_position_v1` has two writers (activeTab in QMM, selection in provider): each read-merge-writes only
   its own fields.
8. Load provider and audio hook eagerly; lazy-load only the sheet.
9. While the player button occupies the brain-dump slot on mobile, brain dump must stay reachable: add it to the
   More sheet / drawer. On iOS the player button sits beside the offline "!" indicator, not replacing it.
10. Wrap lib/quran-memorizer/src/main.tsx in QuranPlayerProvider.
