# lifeOS — Software Requirements Specification (SRS)

**Version:** 1.0.0  
**Date:** Generated from Codebase Documentation  
**Scope:** Complete functional and non-functional requirements derived from the lifeOS source code.

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Overall Description](#2-overall-description)
3. [Functional Requirements](#3-functional-requirements)
   - 3.1 [Authentication & Authorization](#31-authentication--authorization)
   - 3.2 [Dashboard & Navigation](#32-dashboard--navigation)
   - 3.3 [Task Management](#33-task-management)
   - 3.4 [Habit Tracking](#34-habit-tracking)
   - 3.5 [Calendar & Events](#35-calendar--events)
   - 3.6 [Finance Management](#36-finance-management)
   - 3.7 [Sleep Tracking](#37-sleep-tracking)
   - 3.8 [Digital Wellbeing / Screen Time](#38-digital-wellbeing--screen-time)
   - 3.9 [Health & Body Metrics](#39-health--body-metrics)
   - 3.10 [Notes & Knowledge Management](#310-notes--knowledge-management)
   - 3.11 [Focus Sessions](#311-focus-sessions)
   - 3.12 [Prayer Times & Habits](#312-prayer-times--habits)
   - 3.13 [Analytics, Reports & Wraps](#313-analytics-reports--wraps)
   - 3.14 [Points & Gamification](#314-points--gamification)
   - 3.15 [Settings & Customization](#315-settings--customization)
   - 3.16 [Notifications](#316-notifications)
   - 3.17 [Offline Support & Data Sync](#317-offline-support--data-sync)
   - 3.18 [Deep Links & Integrations](#318-deep-links--integrations)
   - 3.19 [AI Assistant & Copilot](#319-ai-assistant--copilot)
4. [Non-Functional Requirements](#4-non-functional-requirements)
   - 4.1 [Performance](#41-performance)
   - 4.2 [Reliability & Availability](#42-reliability--availability)
   - 4.3 [Security](#43-security)
   - 4.4 [Scalability](#44-scalability)
   - 4.5 [Usability](#45-usability)
   - 4.6 [Maintainability](#46-maintainability)
   - 4.7 [Portability](#47-portability)
   - 4.8 [Accessibility](#48-accessibility)
5. [External Interface Requirements](#5-external-interface-requirements)
6. [Data Requirements](#6-data-requirements)

---

## 1. Introduction

### 1.1 Purpose
This SRS document captures the complete set of functional and non-functional requirements for **lifeOS**, a personal life operating system designed to unify task management, habit tracking, calendar scheduling, financial tracking, health monitoring, digital wellbeing, and analytics into a single cohesive application.

### 1.2 Scope
lifeOS is a cross-platform application (Web/PWA, iOS native via Capacitor, Desktop via Tauri) with a Supabase backend, Vercel serverless API routes, and Deno-based Edge Functions. It supports offline-first operation with background synchronization, multi-platform push notifications, and deep-linking.

### 1.3 Definitions & Acronyms
| Term | Definition |
|------|-----------|
| PWA | Progressive Web App |
| OTA | Over-The-Air (update) |
| SW | Service Worker |
| iCal | Internet Calendaring and Scheduling |
| VAPID | Voluntary Application Server Identification |
| RLS | Row-Level Security (Supabase) |
| CSR | Client-Side Rendering |
| FOUC | Flash of Unstyled Content |

---

## 2. Overall Description

### 2.1 Product Perspective
lifeOS functions as a unified personal dashboard where a user's **intent** (plans) and **evidence** (what actually happened) coexist. It replaces fragmented tools (separate to-do apps, habit trackers, financial spreadsheets, calendars) with one integrated system.

### 2.2 Product Functions
- Unified task and goal management with intelligent views
- Advanced habit engine with standard, detox, and prayer habit types
- Calendar sync with iCal subscriptions and task-to-calendar links
- Financial hub with smart budgeting, bank SMS ingestion, and investment tracking
- Health & wellness tracking (sleep stages, InBody metrics)
- Digital wellbeing / screen time monitoring
- Rich notes and project management
- Cross-domain analytics and automated reports
- Prayer time calculation with smart notifications
- Gamification via points system

### 2.3 User Classes
- **Primary User:** Individual seeking to organize and optimize their personal life
- **Power User:** Heavy users leveraging all modules, custom lists, tags, automation
- **Mobile User:** iOS app user wanting native notifications and offline access
- **Desktop User:** Power user on desktop wrapping the web app

### 2.4 Operating Environment
- **Web:** Modern browsers (Chrome, Safari, Firefox, Edge) supporting ES2022+
- **iOS:** iOS 13+ (Safari 13+ target), native via Capacitor 8
- **Desktop:** Windows and Linux via Tauri (`src-tauri/`)
- **Backend:** Supabase (PostgreSQL + Edge Functions on Deno), Vercel serverless

---

## 3. Functional Requirements

---

### 3.1 Authentication & Authorization

#### FR-AUTH-001: User Registration
The system shall allow users to create accounts using email/password or Google OAuth.

#### FR-AUTH-002: User Login
The system shall support password-based login and Google OAuth redirect login.

#### FR-AUTH-003: Session Management
The system shall persist sessions using Supabase auth with `autoRefreshToken`, `detectSessionInUrl`, and localStorage-backed session storage.

#### FR-AUTH-004: Protected Routes
The system shall enforce authentication on all application routes except `/login` and `/signup`. Unauthenticated users shall be redirected to `/login`.

#### FR-AUTH-005: Guest Protection
The system shall prevent authenticated users from accessing `/login` or `/signup` by redirecting them to `/dashboard`.

#### FR-AUTH-006: Account Switch Isolation
When the authenticated user changes (account switch or logout), the system shall clear all user data caches including React Query cache, localStorage, and IndexedDB to prevent data leakage between users.

#### FR-AUTH-007: Loading State
During authentication state initialization, the system shall display a loading screen with an indeterminate progress bar.

#### FR-AUTH-008: RLS Enforcement
All Supabase database queries shall be protected by Row-Level Security policies ensuring users can only access their own data.

#### FR-AUTH-009: 100% Offline Session Retention & Offline Workspace
The system shall preserve active authenticated user sessions indefinitely while offline. The system shall never invalidate or clear an active session due to network disconnects, token expiration while offline, or failed background token refresh attempts. The system shall provide an offline authentication path ("Continue in Offline Mode") allowing users to access all local data (tasks, habits, prayer logs, notes, transactions) with zero network connectivity. Exception: when the device is online and Supabase reports that the server session no longer exists (rejected or revoked refresh token), the system shall show the login screen instead of keeping a session whose requests return no data; unsynced offline writes are kept for the same user's next sign-in.

#### FR-IOS-KBD-001: Scrolling While the Keyboard Is Open
In the iOS app, while the on-screen keyboard is open, the app and sign-in layouts shall end at the top of the keyboard so that all page content can be scrolled into view, and the focused field shall be kept visible.

#### FR-ANDROID-SET-001: Android Settings and Bottom Bar
The Android app's Settings shall show a searchable list of sections grouped by category and open one section at a time, with Back returning to the list. The user shall be able to choose and order four bottom bar destinations; "More" stays last and holds all other pages. The choice shall persist and sync with the account.

#### FR-ANDROID-OTA-001: Over-the-Air Updates on Android
The Android app shall check `app-updates/version-android.json` at startup and apply a newer Android web bundle after verifying its checksum. It shall not apply a bundle whose `minNativeVersion` is newer than the installed app, nor one older than the installed app.

#### FR-IOS-SAFE-001: Notch Clearance and Bundled Fonts
In the iOS app, the area on both sides of the notch shall have the colour of the top bar. The Cairo font, used as the primary app font, and the Arabic Quran fonts shall ship inside the app bundle.

#### FR-AUTH-010: Deterministic User Profile Avatars (Blobatar) & Personalized First-Use Onboarding
The system shall generate a deterministic geometric profile picture (Blobatar) for each user based on their unique identifier/email. On first launch (gated by `isRemoteUiSettingsReady` so returning users never experience a pre-hydration flash, and auto-migrating legacy `hasCompletedTour: true` accounts), the system shall present a skippable 3-step Personalized Setup Wizard (`OnboardingWizardModal`) allowing users to select initial focus areas (Salah-anchored planning, Quran & Azkar, Jannah habits & progressive Detox, life insights via Screen Time/Sleep/Analytics, Tasks, Finance, Notes), daily workflow style, and optional free-text goals. A Hybrid Recommendation Engine (`generateSmartOnboardingSetup`) shall combine fast-tier AI (`askAIFast`, strictly bounded by a 3.5-second `AbortController` timeout) with an instant keyword-aware deterministic fallback (`buildRecommendedSetup`) to propose active modules (`desktopNavVisible`, `mobileNavItems`), starter Jannah & Detox habits (`seedStarterHabits`), starter tasks, daily targets, and prayer city calibration (`searchCities` / GPS). Completion (`hasCompletedOnboarding`), tailored checklist progress (`GettingStartedChecklist`), and tour completion (`hasCompletedTour`) shall persist locally and sync to Supabase `user_app_settings`. Initial pinned drawer items shall default to Habits (`/habits`), Screen Time (`/screentime`), Quran (`/quran`), and Azkar (`/azkar`), dynamically tailored by onboarding if chosen. The system shall allow users to re-run the Setup Wizard or launch the opt-in interactive tour via Settings or any **"Take 30s tour"** button.

---

### 3.2 Dashboard & Navigation

#### FR-DASH-001: Default Landing Page
The system shall redirect authenticated users to the Dashboard route (`/dashboard`) upon login.

#### FR-DASH-002: Dashboard Layout Modes
The system shall support three dashboard modes: **Quick View**, **Strategic**, and **Annual Review**, with the ability to cycle between them.

#### FR-DASH-002A: Quick View Top Row (PC Web)
On desktop widths the Quick View shall lay out Day progress, Today's targets and This week on a 12-column grid (5/4/3). Today's targets shall present Tasks, Habits & Prayers, Sleep and Screen time exactly once each, with the value, a progress bar against its target, and a status expressed in both text and color, and each shall link to its module. Sleep and Screen time values shall be blurred in privacy mode. The onboarding tour targets `[data-tour="metric-cards"]`, `[data-tour="metric-habits"]`, `[data-tour="metric-screentime"]` and `[data-tour="weekly-habits"]` shall remain present.

#### FR-DASH-002B: Quick View Motion (PC Web)
The web Quick View shall animate card entrance (once per load, staggered), numeric values (count to value, roll on change), progress fills, the day bar and the weekly bars, and shall provide pointer-follow hover feedback on cards. Animations shall use transform, opacity or clip-path only (no layout properties), shall not delay interaction, and shall be fully disabled under `prefers-reduced-motion`, leaving every element in its final state. Effect classes live in `src/styles/effects.web.css` and helpers in `src/components/dashboard/dashboardMotion.tsx`.

#### FR-DASH-AND-001: Android Add Button
The Android navigation bar shall animate a `+` button in on Dashboard, Tasks, Habits and Finance, replacing floating add buttons; on Dashboard it opens the quick-create menu.

#### FR-DS-001: Web Design Tokens Follow the App Theme
The web design tokens shall resolve their surface, text and accent colors from the app theme variables (`--color-background`, `--color-card`, `--color-secondary`, `--color-border`, `--color-foreground`, `--color-muted-foreground`, `--color-primary`), so token-based components follow dark/light mode and the selected accent theme. Dashboard cards shall not use pointer-follow highlights; only a card that is itself a link shall move on hover.

#### FR-LAND-002: Landing Content and Interaction
The landing page shall present, without invented figures or testimonials: trust facts drawn from the product (row-level security, offline use, privacy mode, public source), use cases including prayer and qadaa tracking, khatmah planning and bank SMS automation, an assistant demonstration in which proposed actions run only after the visitor presses Execute, and an integration hub listing the data sources that feed lifeOS. Continuously moving diagrams shall offer a pause control. In the wiki knowledge graph, dragging a node shall move it without opening it; only a press and release in place shall navigate.

#### FR-AUTH-UI-001: Sign-in Page Layout
The sign-in page shall offer email/password sign-in, Google sign-in, one-press entry to the public demo account, and offline entry without an account. All actions shall be disabled while any sign-in is in progress, with the progress shown on the action that was pressed. The password field shall have a labelled show/hide control. Errors shall be announced (`role="alert"`) next to the form together with the email-verification hint. Every control shall be at least 44px tall, and the page shall respect safe-area insets and reduced-motion settings.

#### FR-I18N-001: Arabic and English on Public Pages
The landing, sign-in and sign-up pages shall be available in English and Arabic. The choice shall persist on the device (`lifeos.publicLang`) and default to Arabic when the browser language is Arabic. In Arabic the pages shall render right-to-left, apply no letter-spacing to Arabic text, keep email and password inputs left-to-right, and keep product UI fragments in English and left-to-right. Times shown on these pages shall use a 12-hour clock in both languages.

#### FR-AUTH-UI-002: Sign-up Page
The sign-up page shall request an email and a single password with a show/hide control, show the minimum-length rule as it is met, validate on submit with the reason shown next to the form, and on success present the registered address and the confirmation steps with a link to sign in. The page shall also ask for the user's name and store it as `full_name` in the user metadata, and shall require passwords of 8+ characters with upper and lower case, a digit, and no common password or reuse of the name or email (`src/lib/passwordRules.ts`), showing each rule's progress with a short transform/opacity animation that respects reduced motion.

#### FR-AUTH-UI-003: Signed-in Display Name
Wherever the app greets or labels the signed-in user, it shall use the provider-supplied profile name (`full_name`, `name` or `display_name` in the user metadata) and fall back to the email local part only when none exists (`getDisplayName` in `src/lib/utils.ts`).

#### FR-UI-FOCUS-001: Field Focus Shape
Text inputs, textareas and selects shall show a focus indicator that follows their own border radius; fields without a border of their own shall transfer the indicator to their rounded parent (`src/index.web.css`).

#### FR-AUTH-MAIL-001: Welcome Email
A Postgres trigger on `auth.users` (insert with a confirmed email, or the update that confirms it) shall call the `send-welcome-email` edge function through `pg_net`, authenticated by the Vault secret `welcome_email_secret`. The function shall send an Arabic RTL email through Resend using the `RESEND_API_KEY` secret and shall never block sign-up on failure.

#### FR-AUTH-MAIL-002: Branded Auth Email Templates
Supabase Auth emails (confirmation, recovery, magic link, email change, invite, reauthentication) and the security notifications (password, email, phone, identity and two-step changes) shall use the HTML templates in `supabase/templates/`, written Arabic-first with an English copy in the app's dark brand style (the lifeOS mark, a plain text link in place of a button), wired for local development in `supabase/config.toml`.

#### FR-AUTH-ACCT-001: Account Recovery and Security
The sign-in page shall link to a forgot-password page that emails a reset link (the response shall be identical whether or not the account exists). The link shall open `/reset-password`, where the user chooses a new password that meets the sign-up rules. Settings, Account shall let a signed-in user change their name, password (a dialog that asks for the current password, shows the live rules and offers to sign out other devices, with an emailed code when Supabase requires a fresh sign-in), and email (confirmed by email), link or remove Google as a sign-in method (never the last one), sign out other devices, and turn two-step verification (TOTP authenticator app) on or off. A user with two-step verification shall be asked for their code before any protected page loads (`MfaGate`). The offline workspace shall show none of these controls.

#### FR-AUTH-ACCT-002: Delete Account
Settings, Account shall let a signed-in user permanently delete their account after typing `DELETE` and their email. The `delete-account` edge function identifies the user from their own JWT, removes their storage files, then deletes the auth user; every `user_id` foreign key cascades, so all their data goes with it. It shall refuse a call without the confirmation word.

#### FR-TASK-UI-001: Task Created Time
The task list shall show each task's created time only when `showTaskCreatedTime` is on (default off), a persisted and synced UI setting.

#### FR-TASK-AI-001: Duplicate Check Latency
Task creation shall not wait on the model unnecessarily: with no lexical candidate it shall skip the AI call, with a near-identical title (score 85 or more) it shall report a duplicate locally, and otherwise it shall wait at most 3.5 seconds for the AI before using local matches (`src/lib/taskSimilarityAnalyzer.ts`).

#### FR-LAND-001: Public Landing Page
The system shall show a public landing page at `/` to unauthenticated visitors and redirect authenticated users to their default tab. The page shall always render in the dark palette regardless of the stored app theme, shall present scroll-driven 3D sections (hero frame, pinned prism) built from live UI fragments with no network requests, shall keep every scroll-driven section readable and unpinned under `prefers-reduced-motion`, and shall not scroll horizontally at 390px width.

#### FR-DASH-003: Widget System
The Dashboard shall display customizable widgets including: Daily Hadith, Prayer, Stats, Overdue Tasks, Events, Quick Stats, and Habits.

#### FR-DASH-010: Daily Hadith Widget
The system shall display a Daily Hadith banner on the Dashboard featuring a curated collection of 365+ authentic concise Hadiths, ensuring a unique Hadith every single day of the year with zero repetitions across the cycle. The widget shall support Cairo typography styling, elevated light mode contrast matching iOS system appearance, deterministic and persistent date-based assignment (`getDailyHadith`), random in-session rotation avoiding recently seen hadiths (`getRandomHadith`), one-click copy to clipboard, category badges, and optional English translation.

#### FR-DASH-004: Widget Visibility Toggle
Users shall be able to toggle the visibility of individual dashboard widgets.

#### FR-DASH-005: Widget Reordering
Users shall be able to reorder dashboard widgets via up/down controls.

#### FR-DASH-006: Mobile Navigation Bar & Mobile Browser Ergonomics
1. The system shall display a bottom navigation bar on mobile with 5 customizable slots (default: Dashboard, Tasks, Focus, Habits, Calendar).
2. The bottom bar shall render with a frosted `backdrop-blur-2xl` background, active tab pill indicators, safe-area inset accommodation, and smooth scroll-to-top execution on active tab tap (without opening the sidebar drawer).
3. The mobile navigation drawer on web shall use an iOS-style floating glassmorphic card (`z-[280]` on `z-[270]` backdrop, `rounded-[24px]`, `backdrop-blur-xl`), floating 12px from viewport edges. It shall sit with higher z-index priority over the mobile bottom navigation bar (`z-50`), ensuring drawer items and settings remain fully visible and accessible. It shall include a horizontal pinned item bar (`pinnedNavItems`) and 44px compact touch-target rows.
3. The mobile web shell shall strictly bind to `100dvh` (Dynamic Viewport Height) to eliminate clipping caused by mobile browser address bars and bottom toolbars.
4. Vertical thumb scrolling on mobile web shall not trigger horizontal tab switching or route hijacking.
5. The mobile header shall dynamically display the current active view title and provide accessible touch targets for menu, brain dump, and profile settings.
6. On Android (`AppShell.android.tsx` + `NavigationBar.tsx`), the bottom navigation bar renders as a centered `64dp` floating pill dock. On `/finance` and `/habits`, a companion `64dp` circular `+` button (`bg-[#D8E2FF] text-[#112F60]`, `10px` gap) sits beside the pill bar on the same horizontal row and dispatches `lifeos:finance:add` / `lifeos:habits:add` while hiding redundant header `+` controls. Android Screen Time (`AndroidUsageAccessCard`, 4-hour `WorkManager` periodic sync) and Health Connect (`HealthConnectCard`, 3-hour `WorkManager` periodic sync) cards render as compact single-row strips with inline action pills.

#### FR-DASH-007: Desktop Sidebar Navigation
The system shall display a collapsible sidebar on desktop with 11+ navigable sections. Users shall be able to reorder and toggle visibility of sidebar items.

#### FR-DASH-008: Navigation Customization Reset
Users shall be able to reset desktop navigation order and visibility to system defaults.

#### FR-DASH-009: Default Tab Setting
Users shall be able to set any route as their default landing tab upon app open.

#### FR-DASH-010: Command Palette
The system shall provide a command palette (keyboard-triggered) for rapid navigation and command execution.

#### FR-DASH-011: Strategic Horizon
In Strategic mode, users shall be able to view tasks/goals across configurable time horizons (30, 90, or 180 days).

#### FR-DASH-012: Annual Review
In Annual Review mode, users shall be able to view year-in-review data and write reflection notes per year.

#### FR-DASH-013: Upcoming Items Aggregation
The Quick View dashboard shall aggregate upcoming tasks, habits, calendar events, and prayer times into a unified timeline.

#### FR-DASH-014: Overdue Task Visibility
The Dashboard shall prominently display overdue tasks with count badges.

#### FR-DASH-015: Prayer Widget
The Dashboard shall display current/next prayer times with countdown and quick-status actions.

#### FR-DASH-016: Entry Right-Click Context Menu
Right-clicking any timeline entry on the dashboard (overdue tasks, today tasks, habits, calendar events, prayers, completed tasks) shall open an anchored, viewport-portaled context menu positioned directly at the right-clicked entry coordinates, supporting actions such as Open details/insights, toggle complete, copy title, wont-do, and delete.

---

### 3.3 Task Management

#### FR-TASK-001: Task Creation
Users shall be able to create tasks with title, description (supporting subtask extraction via markdown checkboxes), due date, due time, priority, recurrence, tags, and list assignment.

#### FR-TASK-002: Smart Views
The system shall provide smart task views: Today, Week, Upcoming, All, Completed, and Won't Do.

#### FR-TASK-003: Task Lists
Users shall be able to create, rename, and delete custom task lists (projects/contexts).

#### FR-TASK-004: Tags
Users shall be able to create, rename, and delete tags for task categorization.

#### FR-TASK-005: Task Completion Toggle
Users shall be able to mark tasks as complete/incomplete with animated checkmark feedback.

#### FR-TASK-006: Task Editing
Users shall be able to edit all task fields via a detail sheet/modal interface.

#### FR-TASK-007: Task Deletion
Users shall be able to delete tasks with confirmation.

#### FR-TASK-008: Subtasks
Tasks shall support subtasks parsed from description markdown (`- [ ] subtask`).

#### FR-TASK-009: Recurring Tasks
Tasks shall support recurrence patterns (daily, weekly, etc.) with end conditions.

#### FR-TASK-010: Task Priority
Tasks shall support High/Medium/Low priority levels with shortcut keys (`!!`, `!`, `.` in input).

#### FR-TASK-011: Natural Language Parsing
Task input shall support natural language parsing for due dates (`tomorrow`, `next Monday`, `in 3 days`).

#### FR-TASK-012: Task-to-Habit Conversion
Users shall be able to convert a task into a habit.

#### FR-TASK-013: Calendar Task Feed
The system shall generate an iCal feed URL for tasks so users can subscribe in external calendar apps.

#### FR-TASK-014: Default Task View
Users shall be able to set a default task view (smart list or custom list) that loads when navigating to Tasks.

#### FR-TASK-015: Task Reminders
The system shall send push notification reminders for tasks based on their due time.

#### FR-TASK-016: Swipe Actions (Mobile)
On mobile, tasks in lists shall support swipe actions for quick complete/delete.

#### FR-TASK-017: Pull to Refresh (Mobile)
On mobile, task lists shall support pull-to-refresh gesture.

#### FR-TASK-018: Weekly Planner
The system shall provide a week planner view where users can assign tasks to specific days.

#### FR-TASK-019: Smart Unscheduled Task Scheduler
The system shall provide a 1-click smart scheduling mechanism that evaluates all unscheduled tasks and calculates conflict-free awake time slots across the upcoming week or month, avoiding sleep intervals (derived from sleep tracking metrics) and avoiding overlaps with existing scheduled tasks and calendar events with a 15-minute buffer.

#### FR-TASK-020: Platform Responsive Task Modal (DetailsSheet)
The system shall render task creation/editing detail sheets as a bottom slide sheet on mobile and iOS devices with gesture dismissal, and dynamically render as a centered, focused desktop dialog modal on PC web screens (`sm:` viewport breakpoint).

#### FR-TASK-021: Task Reorganization Modes (This Week & Selected Tasks)
The Smart Scheduler modal shall provide reorganization modes, alongside scheduling unscheduled tasks:
1. **Reorganize This Week:** Re-spreads tasks already scheduled within the current calendar week (Monday-Sunday) across a wider or narrower horizon (the current week vs. the current month).
2. **Reorganize Selected Tasks:** Re-spreads arbitrary user-selected tasks across the chosen horizon (week or month).
Both modes use the same conflict-free awake-slot engine and treat every task not in the target reorganization set (plus calendar events) as fixed obstacles. These modes shall not touch habit-derived task instances or "won't do" tasks.

#### FR-TASK-022: Dashboard-Matched Task Row Styling (PC Web)
On PC web, individual task rows on the Tasks page shall visually match the task entry styling used on the Dashboard: a persistently bordered, shadowed card with a tinted/dimmed completed state, and an enlarged circular completion toggle with a focus-visible ring, instead of a flat hover-only border with a small checkbox.

#### FR-TASK-023: Task Search
The Tasks page (PC web, iOS, and desktop) shall provide a search toggle in the header that expands into a text input filtering the currently active view (smart list, custom list, or tag) by task title, description, and tag name, case-insensitively. The filter shall apply within the active view rather than across all tasks globally, matching the scoping behavior of the existing Notes full-content search. Closing the search (X button or Escape key) shall clear the query and restore the unfiltered view.

#### FR-TASK-024: Scrolling Task Titles
Task row titles on the Tasks page (PC web, iOS, and desktop) shall use the same `MarqueeTitle` component as Dashboard entries: a title that overflows its row shall stay clipped to one line and scroll horizontally on hover (desktop) or touch-hold (mobile) to reveal the full text, rather than wrapping onto additional lines and growing the card.

#### FR-TASK-025: Date-Aware Smart Scheduling
The Smart Unscheduled Tasks Scheduler and Reorganize modes shall detect an explicit date named in a task's title — a weekday, a relative day ("tomorrow"), a written date ("15 June"), or a numeric `D/M` date interpreted as DAY/MONTH (e.g. "10/9" = 10 September) — and pin that task to the named date (finding a conflict-free time within that date) instead of assigning it to whichever slot the free-slot distribution algorithm finds next. The same numeric-date parsing shall also run at Quick Add time so a typed date like "10/9" is captured into `due_date` immediately, rather than the task remaining unscheduled and being assigned an unrelated date later.

#### FR-TASK-026: Multi-Select & Batch Processing (PC Web & iOS)
The system shall provide a multi-select mode on the Tasks page accessible via a "Select" button in the header. When enabled:
- Each task card displays a selection checkbox.
- A batch toolbar appears with item count and quick selection actions ("Select All", "Select Brain Dump" to isolate auto-generated tasks, and "Deselect").
- The system supports batch operations: Batch Mark Done, Batch Mark Won't Do, Batch Reorganize (1-tap smart reschedule of selected tasks across week or month), Batch Move to List (modal selection), Batch Add Tag (modal selection), and Batch Delete (with confirmed deletion dialog).
- Selecting tasks in selection mode shall not trigger the task editing sheet or modal.

#### FR-TASK-027: Task Creation Timestamp Display
The system shall display the creation timestamp (`created_at`) for every task:
- As an informative Clock badge on list cards (formatted as 12-hour time if created today, or month/day for previous days, with full timestamp on hover).
- As a dedicated "Added" creation date and time row within the Task Details bottom sheet and modal.

#### FR-TASK-028: Defensive Task Rendering & UUID Mutation Guards
The system shall safeguard task rendering and mutations against data inconsistencies:
- The task list views (PC web, iOS, desktop) shall defensively guard all object properties, date parsing (`parseDueDateTime`, `formatDueDate`), and tag arrays (`Array.isArray(task.tag_ids)`), ensuring malformed or null values never cause runtime render exceptions.
- Mutation hooks (`useUpdateTask`, `useToggleTask`, `useDeleteTask`, `useBatchDeleteTasks`) shall validate task IDs against standard UUID regex before initiating Supabase Postgres operations, safely skipping non-UUID identifiers (such as habit pseudo-tasks or client-only tasks) to prevent PostgreSQL type 22P02 errors.
- The global `ErrorBoundary` shall capture and display the runtime error message along with single-click clipboard copying and direct Dashboard navigation to allow recovery without getting stuck in a crash loop.

#### FR-TASK-029: Task Image Attachments
The system shall allow users to attach images to any task via the Task Details sheet (`TaskDetailsContent.web.tsx` and `TaskDetailsContent.ios.tsx`):
- Support multiple image attachments stored as a JSONB array (`attachments`) on `public.tasks`.
- Provide inline thumbnail gallery previews with hover titles and one-click remove buttons.
- Support full-screen lightbox viewing for inspection and external opening.
- Enforce client-side file type validation (images only) and size limits (<= 15MB).
- Integrate with Cloudflare R2 object storage and offline IndexedDB fallback.

---

### 3.4 Habit Tracking

#### FR-HABIT-001: Habit Creation
Users shall be able to create habits with name, description, frequency (daily, weekly, specific days), type (boolean, numeric, timer, prayer), and color.

#### FR-HABIT-002: Habit Types
The system shall support:
- **Standard habits:** Check off when done
- **Numeric habits:** Track a numerical value
- **Timer habits:** Track duration
- **Detox habits:** Progressive reduction with exponential/incremental targets
- **Prayer habits:** Track prayer status across 5 daily prayers

#### FR-HABIT-003: Habit Logging
Users shall be able to log habit completion for a specific date with value/duration where applicable.

#### FR-HABIT-004: Streak Tracking
The system shall calculate and display current streaks and best streaks per habit.

#### FR-HABIT-005: Streak Rescue
Users shall be able to "rescue" a broken streak by spending points, with rescue cost increasing exponentially. Detox habits are excluded from streak rescue (sober streaks cannot be retroactively bought).

#### FR-HABIT-006: Adherence Visualization
The system shall display adherence calendars (heatmaps) showing habit completion history.

#### FR-HABIT-007: Habit Insights
The system shall provide habit insights including average adherence, best/worst days of week, and trend analysis.

#### FR-HABIT-008: Habit Archiving
Users shall be able to archive habits without losing historical data.

#### FR-HABIT-009: Habit Unarchiving
Users shall be able to restore archived habits.

#### FR-HABIT-010: Weekly Adherence Tracking
The system shall calculate weekly adherence percentages per habit.

#### FR-HABIT-011: Detox Calculation
For detox habits, the system shall automatically compute target values based on start value, target value, mode (incremental/exponential), and weeks elapsed. Checkboxes for detox habits display a standard checkmark (`✔`) when completed/relapsed like normal habits, without showing 'R' icons or past-day streak rescue options.

#### FR-HABIT-012: Habit Notifications
The system shall send reminders for habits scheduled on specific days/times.

#### FR-HABIT-014: Touch Targets (Phone Apps)
In the iOS and Android apps, habit edit and delete controls shall be at least 44pt and shall not depend on hover.

#### FR-HABIT-013: Habit Stats & Adherence Modal
Clicking any habit in list, card, or matrix views shall open an interactive habit statistics modal (`HabitStatsModal.tsx`) presenting:
- Full light and dark theme compatibility utilizing semantic design tokens (`bg-card`, `text-card-foreground`, `border-border`, `bg-secondary`, `text-foreground`).
- Current streak and longest streak records.
- 7-day, 30-day, and 90-day adherence rate progress indicators.
- A 30-day activity matrix heatmap visualizing completed and missed days.
- Strongest day of the week analysis based on historical logs.
- Direct shortcut to edit the habit's configuration.

---

### 3.5 Calendar & Events

#### FR-CAL-001: Calendar View
The system shall provide calendar views (month, day) displaying events.

#### FR-CAL-002: Event Creation
Users shall be able to create calendar events with title, date, time, timezone, location, recurrence, and description.

#### FR-CAL-003: Event Types
Events shall support types: Event, Task, Prayer, or custom.

#### FR-CAL-004: iCal Subscription
Users shall be able to subscribe to external iCal feeds which are parsed, cached, and displayed alongside native events.

#### FR-CAL-005: Calendar Export
Users shall be able to export calendar events to `.ics` files.

#### FR-CAL-006: Calendar Event Feed
The system shall generate an iCal feed for calendar events accessible via tokenized URL.

#### FR-CAL-007: Show Tasks on Calendar
Users shall be able to toggle the display of task deadlines on the calendar.

#### FR-CAL-008: Event Notifications
The system shall send push notifications before scheduled events.

#### FR-CAL-009: Expanded Events
Recurring events and iCal events shall be expanded into individual instances for calendar display.

#### FR-CAL-010: Hijri Dates
The calendar shall show Umm al-Qura Hijri dates beside Gregorian dates (day cells, with the month name on the first of each Hijri month; the period title; the selected day), in English or Arabic to match the interface language. Users shall be able to hide them and to shift them by -2 to +2 days to match local moon sighting; both settings persist on the device. The adjustment is separate from the Bio-Metrics plan's own Hijri offset. Events are still entered and stored by Gregorian date.

#### FR-CAL-010: Weekly Planner Grid Layout
The system shall provide a Weekly Planner route configured as a 2x4 grid layout (Sunday-Saturday + a Self Care card) mirroring a Saturday paper planning workflow.

#### FR-CAL-011: Unified Daily Cards
Each day's card in the grid shall contain tasks due on that day (including both normal and high priority tasks, styled and colored according to priority), calendar events (Meetings), standard habits scheduled for that day (excluding detox habits), and faint-blue lined notepad inputs in one consolidated scrollable card.

#### FR-CAL-012: Relative Crowdness Color Coding
The planner shall color-code each day's header dynamically based on relative crowdness (total items: tasks + events + scheduled habits for that day) compared to the min/max density of that week, interpolating from green (empty) to red (crowded).

#### FR-CAL-013: Prefilled Modals Redirection
Creating a task or event from a day card in the Weekly Planner shall redirect the user to the Tasks or Calendar routes with the date parameter pre-filled, launching the standard creation sheets automatically.

#### FR-CAL-014: Weekly Load Heuristics
The planner shall display a comparison sparkline comparing the current week's item density (tasks + events + scheduled habits) against the past 3 weeks, dynamically calculating and displaying a load rating (e.g. Heavy Load, Optimal Load, Light Load) based on historical averages.

#### FR-CAL-015: Day Card Drag and Drop Re-scheduling
The system shall support HTML5 native drag-and-drop of tasks and calendar events across day cards in the Weekly Planner:
- Tasks can be dragged from any day card onto another day card to instantly update their `due_date`.
- Calendar events can be dragged across day cards, updating their `start_time` and `end_time` dates while preserving original hours, minutes, and durations.
- Day cards highlight visually as active drop targets (`ring-2 ring-blue-500`) when an item is dragged over them.

#### FR-CAL-016: Smart Weekly Coach & Next-Week Dynamic Scheduler
The system shall provide a smart next-week scheduling engine integrated into the Weekly Planner:
- Smartly harvests unfinished tasks that were not completed during the evaluated week, as well as overdue tasks (`is_completed = false`, `is_wont_do = false`, `due_date <= weekEndDate`), regardless of whether the task was created manually or by AI/braindump/smart organizer.
- Parses actionable task suggestions (`ai_analysis.tasks`) from that week's brain dump notes (`is_brain_dump = true`), deduplicating against tasks already completed or created.
- Derives user awake windows from Apple Health sleep stage logs (or default 08:00–23:00) and calculates verified free awake slots by subtracting calendar events and time-bound tasks for next week.
- Distributes harvested candidates into free awake time slots across next week's days, sorted by priority (urgent/high first).
- Provides an interactive review modal allowing users to inspect suggested day and time slots, change days, exclude candidates, and batch-apply with a single click.

---

### 3.6 Finance Management

#### FR-FIN-001: Transaction Recording
Users shall be able to record income and expense transactions with amount, category, description, date, time, and direction (In/Out).

#### FR-FIN-FEE-001: Dynamic Transaction Fees
Every outgoing transaction shall carry a derived `fee`, computed on read by `computeFee` (`src/lib/finance/fees.ts`) from the user's fee rules (`useFeeRulesStore`, persisted on the device as `lifeos-fee-rules`; default: InstaPay 0.1% with a 0.5 minimum and a 20 maximum). A rule may name a bank and words (`a|b`) from the transaction type, entity or description, a percentage, a fixed part, a minimum and a maximum (0 = no ceiling); the most specific enabled rule wins. Income, bill notices, voided rows, transfers between the user's own accounts and rows that are themselves fees shall have no fee. The fee is never stored: changing a rule re-prices every transaction. Spending totals (month, day, bank, category, `adjustDailyTotals`, `adjustCategoryTotals`, Chat summary) shall count `amount + fee` through `flowAmount`, and transaction rows shall show the fee. Rules are edited in Finance › Fees & data (`FinanceDataTools`).

#### FR-FIN-DEL-001: Delete All Transactions
Finance › Fees & data shall offer "Delete all transactions", confirmed by typing `DELETE`, which deletes the signed-in user's rows from `transactions` only (`useDeleteAllTransactions`, online only). It shall not touch `sms_ai_corpus` or `sms_training_samples` and shall not record an owner correction, so data already shared for AI training is unaffected and only what the user sees is removed.

#### FR-AND-OTA-002: Manual Update Check
Settings › About shall show "Check for updates" in the installed (Capacitor) app. It calls `checkAndApplyUpdates()` at once, which returns a result (`updated`, `up-to-date`, `needs-app-update`, `unsupported`, `error`) with a message shown to the user; the same manifest, version and `minNativeVersion` rules as the launch check apply.

#### FR-FIN-002: Transaction Categories
The system shall provide predefined categories (Food, Transport, Shopping, Bills, etc.) and allow custom categories.

#### FR-FIN-003: Cash Flow Summary
The system shall display cash flow summaries with total income, total expenses, and net balance.

#### FR-FIN-004: Category Breakdown
The system shall display spending breakdown by category with percentage distribution.

#### FR-FIN-005: Transaction History
Users shall be able to view, filter, and search transaction history.

#### FR-FIN-006: Transaction Editing
Users shall be able to edit and delete transactions.

#### FR-FIN-007: Bank Management
Users shall not have hardcoded bank lists auto-seeded on new accounts. Instead, the system shall automatically detect and register bank accounts in `user_banks` (`bankDetection.ts`, `useSyncDetectedBanks`, `useCreateTransaction`/`useUpdateTransaction`, and `process-sms` using both SMS body patterns and the SMS `sender` header) whenever bank SMS alerts arrive or transactions are logged, allow typing a new bank inline in the transaction form, and still support manual add, rename (relinking past transactions), and removal in Settings.

#### FR-FIN-008: Financial Summary Real-time Updates
The system shall listen for database changes and refetch financial data in real-time.

#### FR-FIN-009: Investment Tracking
Users shall be able to track investment accounts and investment transactions separate from daily spending.

#### FR-FIN-010: Investment CRUD
Users shall be able to create, update, and delete investment accounts and transactions.

#### FR-FIN-011: Bank SMS Parsing (Automated)
The system shall accept forwarded bank SMS messages via the `process-sms` Supabase Edge Function, parse them with the shared rule-based parser, insert the transaction, register the detected bank, and return a budget warning when applicable. The function shall not send SMS content or extracted fields to any AI service.

#### FR-FIN-012: Smart Category Inference
The system shall infer transaction categories from, in order, the user's rules, a built-in merchant list and keywords (`_shared/merchants.ts`), and the transaction type. Bank SMS are categorized without AI. A rule applies only when all its conditions match, and an expense rule never applies to incoming money. The on-device SMS model shall not override a rule, a known merchant, or a reversal or refund. Incoming/outgoing shall follow the parsed direction, and an expense shall never receive an income category by default.

#### FR-FIN-020: Apply Categories to Past Transactions
After a manual category correction, and from "Suggested categories" (whose button is only displayed when at least one suggestion is available), the system shall show a preview (merchant, date, amount, old and new category) and change nothing until the user confirms. Only default ("Other") rows may be preselected, and never guesses. Transfers, IPN rows, correction entries and quick expenses without a merchant shall be skipped. A row whose category changed since the preview shall not be overwritten. The user shall be offered Undo, and partial failures shall be reported. Only the columns needed for the preview are fetched (never SMS text). Suggestions from the user's own labels require a word shared by at least two labelled merchants with 80% agreement and are computed on the device.

#### FR-FIN-013: Bank Statement Parsing & Smart Reconciliation
The system shall support parsing encrypted monthly PDF bank statements (Debit & Credit), extracting structured transaction records (entry/value dates, bank references, clean merchant and Instapay recipient entities, amounts, post-transaction balances), and smartly reconciling them against existing database transactions using exact amount, cash flow direction, and a smart date window. Matched records are enriched in-place with verified bank references, clean entities, and statement-verified status without inserting redundant duplicates.

#### FR-FIN-014: Privacy Mode
The system shall support a "privacy mode" that blurs financial data until hovered, for public screen viewing.

#### FR-FIN-015: Transaction Rules & Learning from Corrections
Users shall be able to configure automatic categorization rules based on transaction descriptions. Manually recategorizing a transaction in the Finance UI shall automatically create or update a `transaction_rules` entry for that merchant/description (via `useUpdateTransaction` in `src/hooks/useFinance.ts`), so future SMS and quick-expense transactions from the same merchant are categorized deterministically without an AI call. Patterns for generic or person names shall be exact, and none shall be created for "Quick expense". If the rule cannot be saved, the user shall be told.

#### FR-FIN-016: Deep Link Transaction Entry
Users shall be able to add transactions via deep links (`lifeos://add-transaction?amount=...&category=...`).

#### FR-FIN-017: Quick Cash Expense Logging & AI Categorization
The system shall provide a `quick-expense` webhook edge function optimized for iOS Shortcuts and Back Tap interactions, returning an immediate response (<100ms) upon cash transaction insertion. It first checks learned expense `transaction_rules` (ignoring income rules and rules that require a bank or transaction type), then, only when the whole description is a known brand, uses that brand's category; otherwise it asynchronously categorizes expenses via a multi-model fallback cascade across Bynara and Dahl (each candidate retried once) with a general-reasoning system prompt, and records a note if every candidate fails.

#### FR-FIN-018: Desktop-Optimized Finance Page Layout
On PC web, the Finance page body shall be width-capped and centered (`max-w-7xl`) rather than stretching edge-to-edge, and the Banks tab and Investments tab's transaction list shall render as responsive multi-column grids at `md`/`lg`/`xl` breakpoints rather than remaining a single stacked column regardless of viewport width.

#### FR-FIN-019: Single Category Breakdown Display
The spending-by-category breakdown shall be rendered exactly once, as the standalone "By Category" list card. It shall not also appear as a selectable tab inside the grouped chart card, which shall default to its "Over time" view.

#### FR-FIN-020: Keyboard-Avoiding Transaction Sheets (iOS)
`DetailsSheet` (used by the transaction add/edit sheet, its embedded SMS/receipt-text parser, and other bottom sheets) shall reposition itself upward using the on-screen keyboard height on iOS, so its content and action buttons remain visible above the keyboard rather than being obscured by it.

#### FR-FIN-021: Dynamic Investment Platforms
Investment platforms (accounts) shall be fully user-managed: users shall be able to add, rename, or remove platforms from a "Platforms" panel on the Investments tab (PC web, iOS, and desktop). Thndr and Fawry shall be seeded once as starting suggestions only, not a fixed set. Removing a platform shall also delete its transactions (`investment_transactions.account_id` cascades), with the transaction count shown in the confirmation before removal. Renaming a platform shall require no relinking, since transactions reference it by `account_id`.

#### FR-FIN-022: Investment Transaction Types
Each investment transaction shall be tagged with a type — Deposit, Withdrawal, Profit, or Loss — shown as a badge in the transaction list, replacing the previous plain Income/Expense toggle, so gains/losses on a position are distinguishable from cash moved into or out of the platform.

#### FR-FIN-023: Investment Correction Transactions
Users shall be able to reconcile a platform's recorded balance to its real balance via a "Correction" action on the Investments tab: entering the real balance computes the adjustment needed and inserts an investment transaction tagged `Correction`, mirroring the existing bank Correction Transaction flow (FR-FIN, Transactions tab).

#### FR-FIN-024: Accounts Within a Bank
The system shall derive each bank's accounts from transaction account numbers, never treat InstaPay/IPN as a bank, resolve such rows from the SMS sender or a known account number, and let the user join or separate account and card numbers (synced with the account settings).

#### FR-FIN-025: Transfers Between Own Accounts
The system shall detect transfers between the user's own accounts (equal amounts out and in across accounts within 5 minutes, or 30 minutes when the owner's name or receiving bank is named; and transfers to the owner's name) and exclude them from income and spending in totals, category breakdowns and reports, while keeping account balances. The user shall be able to override the result per transaction.

#### FR-FIN-026: Card Bill Reminders
Messages stating an amount to be paid by a date shall not create transactions, and rows previously created from them shall be excluded from totals.

#### FR-FIN-027: Bank SMS Guardrails (Declined, Reversed, Refunded, and Unreadable)
A pure shared classifier (`supabase/functions/_shared/smsGuard.ts`) shall normalize Unicode/bidi/tatweel/Arabic characters, handle word-reversed and whole-string-reversed Arabic SMS, and classify messages as `declined`, `reversal`, `refund`, `unreadable`, or `ok`. `TransactionParser.parse`, `process-sms`, `parseBankSms` (before consulting the on-device model), and the Finance paste parser (`Finance.web.tsx` and `Finance.ios.tsx`, before calling AI) shall skip recording `declined` and `unreadable` messages and treat `reversal` and `refund` messages as incoming (`income`). On-device history learning (`history.ts`) shall label declined rows as `kind: 'declined'`. At read time in `analyzeLedger` (`ledger.ts`), declined rows and matched expense+reversal pairs (same non-empty bank, same amount to 2 decimals, within 14 days before up to the reversal date) shall be marked `is_notice: true` with `void_reason: 'declined' | 'reversed'` so they are excluded from totals unless overridden to `'normal'`, and `TransferControls.tsx` shall display `Declined: not counted` or `Reversed: not counted`.

---

### 3.7 Sleep Tracking

#### FR-SLEEP-001: Sleep Session Logging
Users shall be able to log sleep sessions with start/end times and sleep stages.

#### FR-SLEEP-002: Sleep Stage Tracking
The system shall support sleep stage types: Deep, Light, REM, Core, and Awake.

#### FR-SLEEP-003: Sleep Metrics Dashboard
The system shall display sleep duration, sleep score, stage breakdown, and trends.

#### FR-SLEEP-004: Sleep Data Import (Chronos)
Users shall be able to upload sleep data from external sources (Chronos format) via Supabase Edge Function.

#### FR-SLEEP-005: Sleep Timeline Visualization
The system shall render sleep stage timelines showing transitions through the night.

#### FR-SLEEP-006: Weekly Sleep Summary
The system shall provide weekly sleep summaries with averages and trends.

#### FR-SLEEP-007: Sleep Goal Setting
Users shall be able to set nightly sleep duration targets (default: 8 hours).

---

### 3.8 Digital Wellbeing / Screen Time

#### FR-SCR-001: Screen Time Data Upload
Users shall be able to upload screen time data from external tracking tools via Edge Function.

#### FR-SCR-002: App Usage Tracking
The system shall track and display app usage duration, session count, and switches per app.

#### FR-SCR-003: Website Visit Tracking
The system shall track and display website visit duration and session count per domain.

#### FR-SCR-004: Daily Summary
The system shall provide daily screen time summaries with total usage, top apps, and top websites.

#### FR-SCR-005: Screen Time Goals
Users shall be able to set daily screen time limits (default: 8 hours).

#### FR-SCR-006: App Categorization
Apps shall be categorized on read by a shared classifier (`_shared/appCategories.ts`) in this order: the user's choice, curated package or name, Android's app category (read on the device, never uploaded), the stored tracker category, keywords, a guess from the user's other choices (two or more apps sharing a word, 80% agreement), else "Other". The user shall be able to change or reset any app's category; choices sync with settings and are merged, not replaced, on load. Results with confidence below 0.7 shall show "Guess". On upload, the server shall keep a tracker-provided category unless the app is in the curated list. TikTok variants shall be `Social` on ingestion, on read, and via migration `20261205000000_tiktok_is_social.sql`. Browsers shall be recognised by one shared whole-word matcher. Screen Time views shall display localized Arabic category labels via `categoryLabel` (with `data-no-translate`) and match both raw and localized categories in search.

#### FR-SCR-010: Chart Readability & Card Contrast
Charts across Web, iOS, and Android shall keep `.recharts-wrapper` LTR with RTL tooltips under `html[dir="rtl"]`, render axis ticks and legends with theme tokens (with M3 `--md-sys-color-on-surface-variant` precedence on Android), use fixed per-platform Screen Time series colors (`#a78bfa` iOS, `#3b82f6` Windows, `#8b5cf6` peak hours), and avoid tick collisions on Peak Hours and Analytics Habits axes. Light-mode cards, delta pills, habits/dashboard completed rows, Focus timer/rhythm labels, and accent themes shall maintain readable contrast while preserving dark-mode appearance.

#### FR-SCR-007: Browser Detection
Browser apps shall be distinguished from standalone apps for analytics.

#### FR-SCR-008: Platform Support
Screen time data ingestion shall support both standard and Chronos platform formats.

#### FR-SCR-009: Android Native Screen Time Sync
The Android app shall upload today's per-app foreground time (counted from local midnight) to `upload-screentime` at most every 4 hours, and also when the user taps **Sync Now**. Each upload shall be authorised with the signed-in user's own session, never a shared key. The Android side shall keep that session in a Keystore-encrypted store shared with the WebView, renew it by itself, and wipe it on sign-out. Uploads shall be sent as running totals (`source: mobile`, `is_cumulative: true`) and include only apps whose time grew since the last successful upload that day. The Device Sync Hub shall show the last sync's time and result (apps updated, up to date, no permission, signed out, or failed with its HTTP status). The native code shall contain no hard-coded backend project.

---

### 3.14 Shared Collaboration

#### FR-COLLAB-001: Shared Todo Lists Collaboration
The system shall allow users to share an entire Task List with other users by email across both Web and iOS native clients. Collaborators shall be able to view, create, edit, and mark tasks complete within shared lists in real-time, managed through the integrated `ShareModal` component.

#### FR-COLLAB-002: Shared Notes Collaboration
The system shall allow users to share Wiki Notes with other users by email. Collaborators shall be able to view and edit shared notes.


---

### 3.9 Health & Body Metrics

#### FR-HEALTH-001: InBody Scan Recording
Users shall be able to log InBody scan data including weight, BMI, skeletal muscle mass, body fat percentage, visceral fat level, and BMR.

#### FR-HEALTH-002: InBody History
The system shall display historical InBody scan trends with charts.

#### FR-HEALTH-003: Health Metrics Dashboard
The system shall provide a health dashboard displaying latest metrics and trends.

#### FR-HEALTH-004: InBody Data Sync
The system shall support InBody data synchronization via Supabase Edge Function with external APIs.

#### FR-HEALTH-005: Metric Comparison
The system shall show metric deltas (improvements/declines) between consecutive scans.

The system shall let the user log waist, chest, upper arm and mid-thigh measurements in cm (one entry per day), show the change since the previous entry, a trend per measure and the history.

#### FR-HEALTH-006: Daily Plan View
On web and desktop the system shall show, for a selected date, the fasting state and its reason, the gym time, the workout or rest, the meals and their macro totals.

#### FR-HEALTH-007: Training Week, Meals and Targets
Users shall be able to edit a weekly training schedule, gym times for fasting and non-fasting days, meals for each kind of day and daily macro targets.

#### FR-HEALTH-008: Fasting Rules
The system shall derive fasting days from chosen weekdays, the white days (Hijri 13-15) and Ramadan using the Umm al-Qura calendar with an offset of up to two days, and shall not plan a fast on Eid al-Fitr, Eid al-Adha or 11-13 Dhu al-Hijjah.

#### FR-HEALTH-009: Per-Date Override
Users shall be able to change the fasting state, workout and gym time of one date and reset it to the plan.

#### FR-HEALTH-010: Plan Data Ownership
Plan tables (`training_plans`, `plan_days`, `plan_meals`, `day_overrides`) shall enforce row-level security limited to the owner.

#### FR-HEALTH-011: Exercise Library, Starter Catalog, and Workout Exercises
Users across web, desktop, Android, and iOS shall be able to manage exercises, search and filter by muscle group, import movements with two-frame demonstrations and technique instructions from the bundled database (`src/data/exerciseDb.ts`, `exerciseDb.json`, `ExerciseCatalogModal.tsx`) filtered by muscle and equipment with variants of each movement, copy ready-made programs (`src/data/workoutPrograms.ts`, `ProgramsModal.tsx` — including Push/Pull/Legs, Upper/Lower 2-day and 4-day A/B, Full body 2-day and 3-day A/B/C, 5x5 strength, 5-day Bro split, Dumbbells, Bodyweight, Cardio & HIIT, and Mobility & recovery, using only verified database exercise IDs) into any workout, pick from expanded workout types (`src/components/health/choices.ts`), and set for each workout name its exercises with sets, rep range, rest and order. An exercise with logged sets shall not be deletable.

#### FR-HEALTH-012: Set Logging and Warm-ups
Users shall be able to log reps and weight per set for today or a past date, and swap a planned exercise for another on that date. Offline, logged sets shall be shown at once, queued, and written on reconnect. Any workout shall receive a dismissable suggested warm-up block derived from the target muscles of its exercises using the bundled exercise database (`suggestWarmupBlock`), and logging any non-warm-up weighted exercise shall offer dismissable percentage-based warm-up sets (`suggestWarmupSets`, rounded to the exercise's `increment_kg`). Warm-up block ticks, warm-up set ticks, and dismissals shall persist locally (`useWarmupStore`, pruned after 30 days) without writing to `set_logs`, and warm-up sets shall never count toward max weight or weight suggestions.

#### FR-HEALTH-013: All-Time Max, Last Session, and Progression Hint
The system shall display per exercise both the all-time max weight (with reps and date) and the sets done in the last session across all history (including the year on dates outside the current year) — at logging time (`WorkoutSection.tsx`, `LogForm`) and in the plan (`ExercisePlan.tsx`, workout slots, library rows, and edit modals) — blurred in privacy mode alongside warm-up set weights and fetched via a single low-egress PostgREST embedded-limit query (`useExerciseStats` in `src/hooks/useWorkouts.ts`: `max_set.limit=1`, `recent.limit=20`) without fetching full `set_logs` history. All-time max shall not be synthesized from the 180-day fallback while `useExerciseStats` is pending or failed; if `LogForm` opens before stats arrive, empty untouched weight inputs shall be hydrated with the arrived suggestion without overwriting user input. Offline edits or deletes shall recompute cached `last` and `max` from cached rows and drop values whose true all-time/previous state cannot be known offline rather than showing stale numbers. Progression shall suggest the next weight step only when at least the planned number of working sets at the heaviest weight reached the top of the rep range, ignoring lighter warm-up sets and warm-up slots.

#### FR-HEALTH-014: Workout Data Ownership
`exercises`, `plan_exercises` and `set_logs` shall enforce row-level security limited to the owner.

#### FR-HEALTH-015: Food Library, Nutrition Lookup, and Composed Recipe Builder
Users across web, desktop, Android, and iOS shall be able to manage foods with calories, protein, carbs and fat for a stated amount and unit; look up nutrition facts via the offline Egyptian/gym starter catalog (`src/data/foodCatalog.ts`), USDA FoodData Central (raw single ingredients per 100g), and Open Food Facts (packaged products and barcodes via `src/lib/nutritionLookup.ts`); and compose multi-ingredient dishes with cooked-weight yield or per-serving macro math (`RecipeBuilderModal.tsx`, `recipeTotals`, `cookedPer100g`, `perServingMacros`). A food used in a meal shall not be deletable.

#### FR-HEALTH-016: Meals Built from Foods
A meal with foods shall calculate its description and macros from them; a meal without foods shall keep the typed values.

#### FR-HEALTH-017: Meal Ticks and Daily Totals
Users shall be able to tick off meals for today or a past date, and see eaten totals against daily targets and the planned totals. Future dates show planned totals.

#### FR-HEALTH-018: Food Data Ownership
`foods`, `meal_items` and `meal_logs` shall enforce row-level security limited to the owner.

#### FR-HEALTH-019: Grocery Items
Users shall be able to manage grocery items with a weekly amount, unit and optional price in EGP, and fill them from the foods in the next seven days of meals.

#### FR-HEALTH-020: Grocery Task
The system shall create one task in a "Grocery" list with each item as a subtask, for a weekly, biweekly or monthly period, scaling amounts and prices by the days covered. It shall not create a task overlapping the dates of an existing grocery task.

#### FR-HEALTH-021: Repeating Grocery Task
When a repeating grocery task is completed, the database shall create the next period's task with its subtasks, skipping periods already over. A failure shall not block completing the task.

#### FR-HEALTH-022: Grocery Data Ownership
`grocery_items` and `grocery_runs` shall enforce row-level security limited to the owner.

#### FR-HEALTH-023: Exercise and Meal Photos
Exercises may carry photos and written steps, shown in the day's workout and its logging form. Meals may carry a photo.

#### FR-HEALTH-025: Exercise Guide
An exercise shall show a looping demonstration from its photos (pausable, and still when reduced motion is requested), the muscles worked and the written technique, on any day and in the library.

#### FR-HEALTH-028: Offline Exercise Demos
A demo seen once shall be kept on the device (Cache API `exercise-demos`), and users shall be able to download the demos of their library, of a program, or of the whole database.

#### FR-HEALTH-026: Meal Foods
A meal built from foods shall show each food with its photo, amount, calories and protein.

#### FR-HEALTH-027: Choice Lists
Workout names, muscle groups, units, meal times and grocery items shall be chosen from lists, with a typed value allowed when none fits.

#### FR-HEALTH-024: Per-Set Rep Targets
A planned exercise may set a rep target for each set. A heavier weight shall be suggested only when every set reached its target, keeping each set's weight step.

#### FR-HEALTH-029: Exercise Alternatives
From a day's workout (`WorkoutSection.tsx`) or a planned workout slot (`ExercisePlan.tsx`), users shall be able to browse all same-muscle movements from the bundled exercise database (`alternativesFor`, `src/data/exerciseDb.ts`, `src/data/muscles.ts`), ranked offline with no AI: primary-muscle matches first and secondary-muscle matches second, scored by muscle region (upper/lower chest, front/side/rear shoulders), force, mechanic, shared secondary muscles, shared name words and demo availability, excluding movements already in that workout and excluding stretching/cardio unless the target has the same category. If an exercise cannot be matched to the catalog or a muscle, users shall be able to pick a muscle manually (`ExerciseAlternatives.tsx`). Users shall be able to apply an alternative for one day (when no sets are logged yet, persisted locally on the device in `useDaySwapStore` for 30 days) or replace the planned slot (which requires an internet connection, resets per-set rep targets and notes, and clears local day swaps for that slot from today onward; adding a catalog exercise not yet in the user's library also requires an internet connection).

#### FR-HEALTH-030: Meal Swaps, Food Pool, and Allergen Exclusions
Users shall be able to swap a meal from Today or Plan (`MealSwapModal.tsx`) using deterministic offline generation with no AI:
- **New meal (`generateMeals`, `src/lib/mealGen.ts`):** fits bundled dish templates (`src/data/mealTemplates.ts`: 30 breakfast, 30 main, 30 snack) to the meal's calorie and macro targets (or a user-entered 100–2000 kcal target when the meal has no calories), returning options within 5% of target calories with seeded pagination ("More options").
- **Single food swap (`swapOptions`, `toPoolPortion`):** for meals built from foods, matches each ingredient to `FOOD_POOL` and returns up to 10 same-role alternatives scaled to match calories within 15% (or grams for vegetables), ranked by closest macros.
- **Food data (`src/data/foodDb.ts`, `src/data/foodDb.json`, `scripts/build-food-db.mjs`):** consists of 203 USDA FoodData Central SR Legacy (CC0) foods per 100 g plus three Egyptian staples from `FOOD_STARTER_CATALOG` (Ful Medames, Baladi Bread, Quraish Cheese).
- **Allergen exclusions (`useMealPrefsStore.ts`):** toggling any of the 10 exclusions (dairy, eggs, fish, shellfish, nuts, peanuts, gluten, red meat, soy, sesame) filters both swap modes and is persisted per user on this device only (`localStorage`).

#### FR-HEALTH-031: Day Meals, History Preservation, and Known Limit
Applying a meal swap ("Just this day" or "Change the plan") shall require an internet connection and migration `20261204000000_biometrics_day_meals.sql` (owner-only RLS table `day_meals` and `replace_plan_meal` RPC); if the table is unavailable or the device is offline, apply actions shall be disabled (`useDayMeals.ts`, `MealSwapModal.tsx`). Reusing or inserting library foods on apply (`src/lib/foodMatch.ts`) shall match by unit and macros within max(5%, 0.5). Changing a planned meal via `replace_plan_meal` shall snapshot the previous meal into `day_meals` (`source = 'snapshot'`) for every date up to today that ticked it in `meal_logs`, so ticked days keep their old totals. If today was ticked it keeps what was eaten (an existing swap becomes a snapshot); if not, today's row is removed and today shows the new meal (`applyDayMeals` in `src/lib/nutrition.ts`). Past days cannot be swapped. A different meal on today or a future date (a single-day swap, or today's kept meal once unticked) may be reset to the plan meal (`useResetDayMeal`). A single food swap keeps the calories of the user's own food, prefers foods suited to the meal's time of day, and warns when the meal still holds a food with an excluded allergen. Before an edit in `MealForm` that changes foods, amounts, description or macros, or a food edit that changes name, unit or nutrition, the client shall call `snapshot_meal_history` / `snapshot_food_history` (migration `20261205020000_biometrics_meal_history.sql`, `src/lib/mealHistory.ts`) so that every date up to today that ticked an affected meal keeps its old totals; if that call fails the edit shall not be made, except when the function does not exist yet (migration not applied), where the edit proceeds without history protection. Foods that cannot be matched to the bundled pool shall be checked for excluded allergens by name (`src/lib/allergens.ts`) and listed with a note that they cannot be fully checked. In privacy mode the swap modal shall blur food names and nutrition figures. In Arabic, bundled foods shall be shown by their Arabic names (`src/lib/foodNames.ts`).

#### FR-HEALTH-032: Workout Day Skip, One-Off Off Day, and Schedule Shift
Users shall be able to mark an unlogged workout day (from 7 days before today onward) as skipped ("Not going today" on today, "Mark as skipped" on past eligible dates) or as a one-off off day ("Take off day" on today, "Mark as off day" on future dates, or via "Change this day" → "Rest day" with the "Shift following days forward" toggle; hidden for new off days while `useDayLogs` is loading or if any set is logged for that date, but always kept visible for an existing off day so editing other fields such as Fasting preserves the off day without writing a forced `''` rest override, removing it only when explicitly toggled off, replaced with a workout, or reset to plan). Skipped dates (`skippedWorkoutDays`) and one-off off days (`offWorkoutDays`) — sorted unique `yyyy-MM-dd` strings, kept mutually exclusive — shall persist locally in `useUIStore` and sync via `user_app_settings` (`parsePersistedUiFromRemote` in `src/lib/userAppSettings.ts`). In `resolveDay` (`src/lib/bioPlan.ts`), a skipped or off date shall resolve with `skipped: true` or `offDay: true`, `workout: null`, and `gymTime: null` (taking precedence over any per-date workout override), and each subsequent date shall shift its planned workout and rest weekday backward by the deduplicated count of earlier skipped and off dates (`subDays(date, shift)`), while fasting, Hijri date, day kind, and meals remain anchored to the calendar date. On shifted days (`shift > 0`), `TodayView.tsx` and `PlanView.tsx` shall display the shift count with a confirmed "Reset schedule" action (`setWorkoutScheduleShifts([], [])`) followed by an inline "Undo" restore that only clears or restores the two shift lists (letting normal plan sync rewrite today and future only, never rewriting recorded past gym history), while per-date skip/off actions sync via `requestPlanSync` (`{ kind: 'skip' | 'off', date }`), allow per-date "Undo skip" (`unskipWorkoutDay`) and "Undo off day" (`removeOffWorkoutDay`), and show "Skipped" or "Off day" in the hero card and week strip (including `aria-label`). Arabic (`ar`) and Egyptian Arabic (`ar-EG`) strings shall live in `src/lib/i18n/phrases/skip-day.json` and `src/lib/i18n/phrases/workouts-upgrade.json`.

---

#### FR-HEALTH-033: Plan Habits (Gym, Meals, Fasting)
When the database has `habits.plan_schedule`, the Plan tab shall offer "Show in my day" for Gym, Meals and Fasting, each off by default, shown as a habit or as a task, with optional reminders. Each is one habit per user with a fixed id derived from the user id. The app shall store the dates it is due (today and 30 days ahead, plus up to 60 past days not yet recorded) only after a successful online read of the plan, day changes and skipped days. A recorded past date shall change only through an explicit action on it: a per-date change rewrites that date; a skip or its removal rewrites the gym from that date. A skipped gym day is not due and breaks no streak. Switching an item off keeps its history, and the days it was off are not due. Plan habits earn points and count in adherence like other habits, and cannot be ticked ahead of their day. Ticking Meals today ticks today's planned meals; unticking it, ticking a past date and rescuing a streak write no meal ticks. Ticking every planned meal, saving a set or pressing "Mark workout done" or "Fast kept" records the habit.

#### FR-HEALTH-034: Plan Habits in Calendar and Reminders
Due plan items shall appear in the calendar as read-only items that open the Health screen. Reminders (before the gym, a time to log meals, the evening before a run of fasts, and at Maghrib) shall offer Done, "Not going" or "In 30 min" buttons as fitting; a press shall be recorded with the user id, applied once the app is ready, retried on failure and discarded after three days. Privacy mode shall hide plan details in reminder text, the calendar and lists. The server push and calendar feed read the saved dates and behave as before without the migration; server push text names no workout or fasting reason.

#### FR-HEALTH-035: Unsaved Settings
A settings change that could not be saved shall stay marked on the device, be sent again on reconnect or next start, and not be replaced by the server copy before then.

---

#### FR-HEALTH-036: Rest Timer
Set logging shall offer a rest countdown of the slot's rest time that keeps correct time across backgrounding, gives a haptic when it ends and, in the phone apps with notifications already allowed and reminders on, schedules a notification for that moment. Stopping the timer cancels it; a reminder refresh does not.

### 3.10 Notes & Knowledge Management

#### FR-NOTE-001: Note Creation
Users shall be able to create rich-text notes with titles and body content.

#### FR-NOTE-002: Folder Organization
Users shall be able to organize notes into folders.

#### FR-NOTE-003: Note CRUD
Users shall be able to create, read, update, and delete notes.

#### FR-NOTE-004: Folder CRUD
Users shall be able to create and rename note folders.

#### FR-NOTE-004a: Multi-Select & Bulk Delete (PC Web)
The notes list on PC web shall support a "Select" mode with per-note checkboxes, a "Select all" action scoped to the currently active folder/filter view, and a confirmed bulk-delete action.

#### FR-NOTE-005: Note Date Display
Notes shall display creation and update dates.

#### FR-NOTE-006: Platform-Optimized Responsive Views
The system shall deliver tailored user experiences per target platform:
- **PC Desktop (`Notes.web.tsx`)**: 3-column layout (folder sidebar, search/notes list, markdown live editor) with fixed viewport height and independent column scrolling, `/` search shortcut, word/character counter, pin toggles.
- **iOS Native (`Notes.ios.tsx`)**: Apple Notes aesthetic, grouped inset card lists, iOS header navigation, touch gestures, haptics (`triggerHaptics`), 3D long-press context menus, elevated FAB new note button, and AI action toolbar positioned safely above the LiquidTabBar.

#### FR-NOTE-007: Cognitive Brain Dump AI Processor
The system shall provide a Cognitive Brain Dump processor (`BrainDumpModal.tsx`) with:
- Stream-of-consciousness raw thought capture & speech-to-text dictation.
- Automated AI classification detecting **Tasks**, **Habits**, and **Calendar Events** with 1-click creation buttons (+ Add Task, + Add Habit, + Add Event).
- Mental clarity score (1-100), mood/sentiment tags, executive summary, and key insights.

#### FR-NOTE-007a: Raw Thought Preserved as Task Detail
Any task created from a Brain Dump — via the manual per-task "Add Task" action, the AI Organizer's "Add Task" button, the batch "Sync Tasks" export, or the "Organize & File" / nightly auto-organizer flow — shall have its `description` field populated with the raw brain dump text it was extracted from (the source note's raw entries since its last organize pass, or the exact text last sent to the AI organizer when no note is attached), so the original context remains attached to the task.

#### FR-NOTE-007b: Auto-Organizer Creates Real Tasks, Not Just Checkboxes
The "Organize & File" action and the nightly `braindump-organizer` cron shall create real `tasks` rows for each AI-extracted action item (deduplicated by title against tasks already linked to that note via `source_note_id`), in addition to listing them as `- [ ] title` checkboxes in the organized note body. Re-running organize on an already-organized note shall extract only the genuine raw entries appended since the last pass (the text after the note's `### 🕒 Raw Thoughts Log` marker), not the AI's own prior summary/checkboxes, so repeated re-organizes cannot compound the note body into something the AI reads as "nothing new to extract."

#### FR-NOTE-007c: Auto-Organizer Extracts Dates From Task Text
For each AI-extracted action item, the `braindump-organizer` extraction prompt shall also request a `due_date` computed from any day or date named in the item's text (a weekday, "tomorrow", a written date, or a numeric `D/M` date interpreted as DAY/MONTH — e.g. "10/9" means 10 September, not October 9th), relative to the run's date boundary. If the model omits `due_date`, a deterministic numeric-date regex on the task title shall be tried as a fallback. Only when neither yields a date shall the created task default to today's date — it shall not be hardcoded to today regardless of what the text says.

#### FR-NOTE-007d: Automatic `#braindump` Tagging & Cross-Status Deduplication
All tasks extracted or synced from Brain Dumps shall be automatically associated with the user's `#braindump` tag (`color: #8b5cf6`). To prevent task duplication when notes are re-organized or updated:
- The system shall query all existing tasks for the user across ALL statuses (`is_completed = true`, `is_completed = false`, `is_wont_do = true`).
- A task shall be treated as a duplicate and skipped if its normalized title matches an existing task, or if string similarity exceeds 60%, or if its raw thought SHA-256 hash has already been processed.
- Marking a braindump task as completed or won't-do shall not cause it to reappear or be re-created upon subsequent brain dump organizes.

#### FR-NOTE-007e: Brain Dump Modal Text Selection
The Brain Dump modal interface shall allow standard mouse and touch text selection (`user-select: text`) on all prompt responses, captured notes, and thought logs, ensuring users can copy and highlight contents.

#### FR-NOTE-007f: Batch Task Selection & Deletion with Offline-Cache Sync
The Tasks management interface and `useBatchDeleteTasks` hook shall provide unified batch deletion:
- When deleting multiple tasks, child subtasks (`parent_id`) shall be cascaded and deleted before parent rows to fulfill PostgreSQL foreign key constraints.
- Deletions shall simultaneously purge from the React Query memory cache, Supabase remote storage, and local IndexedDB offline storage (`idbSaveTasks`) to prevent deleted tasks from resurrecting upon browser reload.
- The "Select Brain Dump" batch selector shall detect when the user is inside the `#braindump` tag view and select all visible tasks (active, completed, won't do), and shall match tasks across the full list via `tag_ids`, `description`, or `source_note_id`.

#### FR-NOTE-008: Note Pinning & Metadata
The database schema (`public.notes`) shall support `is_pinned`, `is_brain_dump`, `ai_analysis` (jsonb), and `tags` (text[]) for organizing thoughts.

#### FR-NOTE-009: iOS Back Tap & Deep Link Integration
The system shall register a URL scheme listener (`lifeos://braindump?text=`) in `App.ios.tsx` to handle iPhone Back Tap gestures via Apple Shortcuts, pre-filling text and triggering auto-classification upon app launch.

#### FR-NOTE-010: Server-Side AI Brain Dump Organizer
The system shall provide a server-side cron service (`braindump-organizer` Supabase Edge Function & `public.process_midnight_braindumps()` pg_cron job) executing nightly to summarize unorganized past brain dumps with configured AI providers and write structured notes to the `Organized Brain Dumps` folder. This automation shall be **opt-in and default OFF** per user (`brainDumpAutoOrganizeEnabled` in Settings > AI Assistant > Automations); the Edge Function shall only process notes belonging to users who have explicitly enabled it, shall resolve each note's AI provider keys strictly from that note's own owner (never falling back to another user's settings or API keys), and shall scope all related reads/writes (task lists, tags, organized-notes folder, duplicate cleanup) to that same user.

#### FR-NOTE-011: Browser Extension Companion & Chronos Screentime Tracker
The system shall provide a Manifest V3 browser extension companion (`extension/`) supporting:
- **Chronos Screentime Tracker:** Tracking active website domains and URLs in the background and batch syncing stats to `screentime_daily_website_stats`.
- **Real-time Screentime:** Aggregated active screentime for today displayed prominently at top.
- **Smart Web Clipper:** Extracting title, URL, user selection, and article content with auto-detection of default destination note (`"Projects I wanna try"`).
- **Today's Action Hub:** Quick task adder with priority/due time, today's pending tasks, and 1-tap habit completion toggles.
- **1-Click Sync:** Auto-detecting and importing auth credentials and Supabase configuration from open lifeOS tabs.

#### FR-NOTE-012: In-App AI Note Organizer & Smart Action Extractor
The system shall provide an in-app AI Note Organizer Sheet (`AINoteOrganizerSheet.tsx` in `Notes.web.tsx`):
- **Custom Prompt Instructions:** Enabling custom user prompts and instruction modifiers.
- **Append vs Replace Toggle:** Allowing users to choose whether to append organized results or replace note content.
- **Cognitive Action Items Extractor:** Parsing raw timestamps and bullets into discrete actionable tasks (e.g. calls, meetings, coding branches, emails, events).
- **Context-Aware Scheduling:** Suggesting realistic due dates (e.g. mapping explicit dates like "Oct 2"), times distributed across awake slots based on sleep tracking metrics, and mapping to existing user task lists and tags.
- **Interactive Review & Batch Creation:** Displaying an interactive task confirmation table where users can edit titles, dates, times, lists, and tags before committing them to the database.

#### FR-NOTE-013: Note Image Attachments
The system shall allow users to attach images to any note across desktop/web and iOS layouts (`Notes.web.tsx` and `Notes.ios.tsx`):
- Support multiple image attachments stored as a JSONB array (`attachments`) on `public.notes`.
- Display interactive thumbnail galleries directly beneath note content with lightbox modal preview.
- Support add and remove actions during note editing, persisting on note save.
- Integrate with Cloudflare R2 object storage and offline data URL caching.

---

### 3.11 Focus Sessions

#### FR-FOCUS-001: Focus Timer
Users shall be able to start focus sessions with a configurable timer.

#### FR-FOCUS-002: Task Selection
Users shall be able to select a specific task to focus on during a session.

#### FR-FOCUS-003: Focus Phase Tracking
Focus sessions shall track phases (Preparation, Focus, Break).

#### FR-FOCUS-004: Focus History
The system shall record completed focus sessions with duration and associated task.

#### FR-FOCUS-005: Picture-in-Picture (Desktop)
On desktop, the system shall support a floating PiP window for focus timer visibility while using other apps.

#### FR-FOCUS-006: Session Persistence
Focus session state shall persist across page refreshes.

#### FR-FOCUS-007: Large Text Layout
At 320dp width with a 160% text zoom, in English and Arabic, the Focus screen shall wrap the timer, progress, task title and task total rather than overlap or push them outside their cards, and shall show the focused task title in full, laid out in the title's own direction. Buttons in the Android app (`Button.android.tsx`) and shared segmented controls shall grow or wrap with their labels, and the Dashboard getting-started checklist and weekly review header shall wrap. Timer readings (`Xm Ys`, `Xs`) shall be shown in Arabic units in Arabic.

---

### 3.12 Prayer Times & Habits

#### FR-PRAYER-001: Prayer Time Calculation
The system shall calculate Islamic prayer times (Fajr, Sunrise, Dhuhr, Asr, Maghrib, Isha) using the Adhan library based on user-configured latitude/longitude.

#### FR-PRAYER-002: Location Modes
Users shall be able to select location mode: GPS/device location or city search with manual coordinates.

#### FR-PRAYER-003: Prayer Tracking
Users shall be able to log prayer status for each of the 5 daily prayers with statuses: On Time, Late, Missed, Excused.

#### FR-PRAYER-004: Prayer Notification Settings
Users shall be able to configure push notification preferences per prayer with pre-alarm offsets and sound selection.

#### FR-PRAYER-005: Prayer Status Penalty System
The system shall calculate adherence penalties for late/missed prayers:
- Missed/Overdue prayers deduct 50 points.
- Late prayers deduct 25 points (yielding a 50% refund, i.e. +25 points, if changing from Missed to Late).
- Prayed/Done prayers deduct 0 points (yielding a 100% refund, i.e. +50 points, if changing from Missed to Prayed).

#### FR-PRAYER-006: Prayer Backlog
The system shall display a prayer backlog for missed prayers with make-up tracking.

#### FR-PRAYER-007: Prayer Widget
Dashboard shall display upcoming prayer with countdown and quick-action buttons.

#### FR-PRAYER-008: Prayer Notifications (Edge Function)
Supabase Edge Functions shall dispatch prayer notifications to all subscribed devices at calculated prayer times.

#### FR-PRAYER-009: Quiet Hours
Prayer notifications shall respect quiet hours configuration (e.g., no notifications during sleep).

#### FR-PRAYER-010: Dynamic Qadaa Backlog & Dual-Velocity Engine
The system shall provide a dynamic Qadaa make-up prayer tracking system:
1. Calculate missed prayers from puberty/takleef through current age based on the 4 Sunni Madhabs (Shafi'i, Maliki, Hanbali, Hanafi) or actual known age of puberty.
2. Provide precision toggles for Lunar Hijri years (354.37 d/yr) vs Solar years (365.25 d/yr) and Hanafi Witr (6 prayers/day).
3. Allow user-defined daily capacity commitment ($D$).
4. Compute and update dynamic multi-year completion dates in real-time.
5. Provide dual-velocity tracking comparing planned target ETA vs actual 7-day rolling velocity ($V_{7\text{d}}$).
6. Enable 1-tap full-day batch logging (`+1 يوم كامل`), single-prayer quick actions, and instant undo.

#### FR-PRAYER-011: Deep Qadaa Habit & Task Synchronization
1. The system shall support 1-tap inline Qadaa logging directly within the daily prayer rows (`CompactPrayerHabit`), allowing instantaneous logging after daily prayers.
2. The system shall provide an option (`auto_sync_habit`, default true) to automatically synchronize with a daily "قضاء الصلوات اليومية" habit in the habit tracking engine, updating adherence when the daily pace is completed.
3. The system shall provide both manual and automatic task pushing (`auto_push_tasks`) to schedule today's remaining Qadaa prayers as individual tasks in the user's task list.
4. Qadaa tasks shall be scheduled **BEFORE the real obligatory prayer time** by an adjustable offset (`task_offset_minutes`, default 60 minutes, configurable to 15, 30, 45, 60, 90, 120 minutes) based on calculated Adhan times.
5. Checking off a Qadaa task as completed in the Tasks view shall automatically detect the prayer key and increment the corresponding Qadaa log count and recalculate velocity.
6. Any daily prayer marked as Missed or Skipped in the daily tracker (or Prayer Backlog) shall automatically increment the user's corresponding Qadaa backlog target by +1. If subsequently restored to Prayed or Late, it shall decrement the backlog target by 1.
7. Pushed Qadaa tasks shall explicitly register `reminders_enabled: true` to trigger local native device notifications before prayer time.
8. The daily prayer card shall render an unobtrusive milestone completion percentage badge when user backlog progress is active.

#### FR-PRAYER-012: Anti-Slop Prayer Cards & High-Tactile Interface
1. Prayer and Qadaa cards shall adhere to anti-slop guidelines: neutral surfaces, 1px subtle borders, no rainbow gradients or artificial drop-shadows.
2. KPIs and counts shall use large tabular typography rather than saturated icon boxes.
3. Emojis shall be removed from all status badges and metric indicators.
4. Action buttons shall provide tactile, ergonomic stepping with clear hover, active, and disabled states.

---

### 3.12.1 Quran Memorizer & Smart Sheikh Halqah Notes

#### FR-QURAN-001: Dual Wird Management
The system shall display and track active Memorization Wird (ورد الحفظ) and Reading Wird (ورد التلاوة) with progress logs and streak counters.

#### FR-QURAN-002: Smart Automated Wird Detection for Halaqa Notes
When launching the Sheikh Halqah Note creation interface, the system shall automatically detect today's active wird page, identify the corresponding Surah, and compute smart start and end Ayah ranges.

#### FR-QURAN-003: 1-Click Wird Preset Pills
The Halqah Note modal shall present quick preset pills to switch between today's Memorization Wird and Reading Wird in a single click.

#### FR-QURAN-004: Direct Card & Reader Action Buttons
The system shall render direct "📝 تدوين ملاحظة" action buttons on Memorization/Reading cards and in the Quran Reader toolbar to launch smart note recording.

#### FR-QURAN-005: iOS-Native Mushaf Page View & Maximized Text Area
The page view shall display Quran pages with minimal border padding and native liquid glass controls, maximizing the visible Arabic calligraphy area while preserving authentic Surah headers and verse markers.

#### FR-QURAN-DOCK-001: Quran Player on Android and iOS
The Android and iOS apps shall keep the app's bottom bar on the Quran screen, with a round play/pause button beside it that shows progress through the selected ayah range (published by `QuranMemorizerMain` only while on `/quran`, so it never replaces Android's Add button on other routes). A long press on the button, or a tap on the ayah being recited, shall open the player sheet: play, pause, stop, previous and next, from and to ayah, reciter, verse and range repeats, recitation pause, speed and cumulative memorization. The sheet and bar shall never cover the app's drawers or dialogs. Full-screen reading shall hide the app bar.

#### FR-QURAN-DOCK-002: Follow Along, Range Selection and System Controls
During playback the reader shall turn to the page of each ayah as it is recited. The long-press menu on an ayah shall offer starting or ending the recitation range there. A playing or paused recitation shall show lock screen or notification controls (play, pause, next, previous, stop) and continue with the app in the background.

#### FR-QURAN-PLAYER-001: Persistent Cross-Route Quran Player, Mini Controls Slot, 20-Minute Pause Expiry & Swipe-Down Sheet
1. **Cross-Route Persistence:** `QuranPlayerProvider` (`lib/quran-memorizer/src/player/QuranPlayerProvider.tsx`) shall be mounted once inside each app shell (`AppShell.web.tsx`, `AppShell.ios.tsx`, `AppShell.android.tsx`, and standalone `lib/quran-memorizer/src/main.tsx`), owning selection (`selectedSurah`, `startAyah`, `endAyah`), `reciter`, `repeatSettings`, `useQuranAudio`, `useQuranMediaSession`, and the single lazy-loaded, `document.body`-portalled `QuranPlayerSheet` (registered with `useBackLayer`). Navigating away from `/quran` (including in-app router navigations replacing `window.location.href` in `App.ios.tsx` and `DashboardQuickView.web.tsx`) shall not pause, reset, or duplicate playback. Sign-out unmounts the shell and stops playback.
2. **Brain-Dump Slot Replacement & Fallback Access:** While `sessionActive` is true, `QuranMiniPlayerButton` (`src/components/QuranMiniPlayerButton.tsx`) shall appear in the Brain Dump slot (top bar on web mobile, iOS, and Android; web desktop sidebar). App shells (`AppShell.{web,ios,android}.tsx`) shall subscribe only to `useQuranSessionActive()` via its dedicated context so shells do not re-render on ayah advances. On iOS when offline, the player button shall sit beside the offline `!` indicator rather than replacing it. Brain Dump shall remain accessible via shortcuts, Command Palette, and mobile drawer / Android More sheet, and shall return to its slot when no session is active. Tap/click shall toggle play/pause; long press (450 ms) and desktop right-click shall open `QuranPlayerSheet` without toggling playback.
3. **20-Minute Pause Expiry:** A paused session shall be retained for 20 minutes via a single `setTimeout` plus a `visibilitychange` deadline check (no polling/intervals). Resuming within 20 minutes shall restart the same ayah and cancel expiry. Expiry shall invoke `useQuranAudio.endSession()`—clearing the active session, pending delay, sleep timer, repeat counters, mini button, and lock-screen controls—while preserving `currentAyahIndex` and `quran_last_position_v1`.
4. **Session-Safe Reader Return & Deep Links:** `QuranPlayerProvider` shall always listen for `lifeos:openQuran` and own selection state, while `QuranMemorizerMain` owns and re-reads `activeTab`; both writers read-merge-write only their own keys in `quran_last_position_v1`. Explicit page requests (Khatmah open-reader, deep links including reading/memorization links with no marker) shall register a one-shot pending page that wins when `QuranReaderView` mounts; otherwise `QuranReaderView` shall derive its page from the active session only if playback moved while unmounted, preserving browsed pages while paused. `QuranReaderView` shall sync `surahNumber` from the displayed page when no session is active, skipping sync while a session is active and not firing merely because a session just ended.
5. **Swipe-Down Sheet Dismissal:** `QuranPlayerSheet` shall dismiss on a downward swipe past its threshold (`SWIPE_DISMISS_THRESHOLD`), following the finger during drag and snapping back below threshold, while yielding to internal vertical scrolling (`scrollTop > 0`), horizontal chip scrollers (`[data-hscroll]`), and `<select>` controls. Backdrop tap, close button (`X`), and Android system back shall remain functional.

#### FR-QURAN-006: Compact iOS Toolbar, Dynamic Surah Fehres & Isolated Gesture Navigation
The reader shall provide an iOS-native liquid glass header with compact Surah and Juz dropdowns, dynamic Fehres (Index) pill button reflecting the active Surah on the current Medina Mushaf page across all view modes, and an iOS bottom sheet for secondary controls. The Fehres sheet shall be keyboard-aware with visual viewport tracking and non-intrusive focus management on iOS. Left-to-right swipe gestures on the Quran reader shall be strictly isolated to page turning, suppressing global sidebar drawer triggers. Navigating or deep-linking to an Ayah shall auto-scroll and highlight the verse within the view.

#### FR-QURAN-007: Ayah-Enriched Relative Wird Notifications & Deep Link Routing
The system shall automatically compute dynamic relative Wird information—including Medina Mushaf page number, exact Surah name, and latest Ayah number—inside both desktop local notifications and remote Web Push notifications scheduled for Quran Memorization Habits, Quran Reading Habits, and Sheikh Halqah Calendar Events. For habits tied to specific Surahs (such as Surat Al-Mulk and Surat Al-Kahf), notifications and UI habit cards shall provide direct clickable references (e.g. `📖 سورة الملك (ص 562)`, `📖 سورة الكهف (ص 293)`) deep-linking directly to `/quran?surah=..&page=..&ayah=1&tab=reader`. Tapping or clicking the notification shall route the user directly to the target Medina Mushaf page and verse.

#### FR-QURAN-008: Immersive Fullscreen Mushaf Reader with Audio Pill HUD, Multi-Surah Support & Pinch-to-Zoom
The system shall provide dedicated full-page fetching (`fetchPageVerses`) guaranteeing complete Medina Mushaf pages without cutting multi-page or shared-page surahs. In Fullscreen mode, the system shall provide two-finger touch pinch-to-zoom scaling (`0.65x` to `2.0x`), desktop sticky controls, and a mobile safe-area floating bottom HUD styled identically to the Audio Player floating pill (`backdrop-blur-2xl` glass geometry) with full audio controls (Play/Pause, Next/Prev Ayah, Audio Controls & Repeats drawer trigger), page navigation, and font zoom tools, avoiding top notch / Dynamic Island interference.

#### FR-QURAN-009: 12-Hour Non-Repeating Quran Hadith Modal & Adaptive Surah Headers
The system shall automatically present an inspiring Hadith dialog exclusively on mobile devices at 12-hour intervals. The Hadith shall be selected from an authentic Quran-virtues collection using a non-repeating queue, rendered with enhanced Arabic typography in adaptive light and dark modes (avoiding washed out colors or low contrast), and display the source/narrator in Cairo font (`font-cairo`). This modal is disabled on desktop/PC to prevent duplication with the Dashboard Hadith widget. Furthermore, Surah title headers in reader and fullscreen modes shall render with theme-adaptive amber gradients (`from-amber-100/80` in light mode, `from-amber-950/20` in dark mode) ensuring optimal contrast across system appearance changes.

#### FR-QURAN-010: Per-Ayah Mastery Toggling & Elevated Fullscreen Controls
The system shall support marking and toggling individual ayahs as memorized (`motqan`) with isolated verse-level precision rather than blanket-marking entire chapter sections. Player settings, surah picker, and tools drawers shall be elevated to layer `z-[10000+]` above fullscreen viewports with native iOS keyboard avoidance.

#### FR-QURAN-011: Dynamic Day-by-Day Weekly Planner Wird & Spaced Repetition (مراجعة) Badges
The system shall dynamically calculate and display day-specific projected Wird pages and weekly partitioned Spaced Repetition review portions across the 7 days of the Weekly Planner habit grid for Quran habits (`ورد أساسي: ص XX سورة YY • مراجعة: ZZ`), with single-click deep navigation directly to each day's target Medina Mushaf page.

#### FR-QURAN-012: Reversed Khatmah Sequential Traversal (الناس إلى البقرة)
In reverse khatmah plans (Surahs 114 to 1), page progression within any surah shall advance forward sequentially from its first page to its last page. Once the current surah's final page is completed, the cursor shall automatically transition to the first page (`pageStart`) of the next lower-numbered chapter.

#### FR-QURAN-013: On-Device Streaming Quran Recitation & Memorization Checker (`@tilawa/core` + `onnxruntime-web`)
Across Web, iOS (Capacitor WKWebView), and Android (Capacitor WebView), the Quran Memorizer shall provide a `recitation` (`التسميع`) tab powered by lazy-loaded `@tilawa/core/web` and `onnxruntime-web@1.31.1`:
1. Streams live microphone audio (`RECORD_AUDIO` on Android, `NSMicrophoneUsageDescription` + synchronous `prepareMicrophone()` gesture acquisition on iOS/Web) directly into the on-device ONNX FastConformer model without transmitting audio off-device.
2. Downloads and verifies the quantized ONNX model (~68 MB `full` or ~25 MB `lite`, `auto` tier default) and Quran phoneme reference once into the Cache API (`tilawa-models`), executing 100% offline thereafter, with local cache inspection and one-tap cache clearing. The ONNX Runtime WebAssembly file is served from the app itself (bundled in native builds; cached by the service worker on first use on the web). Downloads that fail in transit are retried twice before an error naming the failed stage is shown. The model and reference are downloaded through the app's own domain (`/tilawa/*`, rewritten by Vercel to `tilawa.dev`), alternating with the direct address on retry, because some networks cannot reach `tilawa.dev`.
3. Supports both **Memorization Passage** mode (Surah + Ayah range with optional Blind/Hide-Words reveal) and **Free Recitation** mode (automatic Surah/Ayah lock across the full Mushaf), highlighting words live in Uthmani script (falling back to IndexedDB offline verses).
4. Flags memorization mistakes (`wrong_word`, `omitted_word`, `added_word`, `skipped_passage`) with real-time state transitions (`suspected` → `confirmed` / `resolved`), localized labels (`en`, `ar`, `ar-EG`), and one-tap export to Sheikh Halqah Notes and spaced-repetition grading.

#### FR-QURAN-013: 3D Ayah Action Context Menu, Bidirectional Habit Sync & Smooth Tafseer Sheet
Long-pressing any verse in the reader shall trigger an iOS 3D lift visual effect and open a frosted glass context menu providing 5 distinct actions: Hide Ayah (temporary session test), Set Memorization Checkpoint, Set Reading Checkpoint, Bookmark to Notes, and Explain (Tafsir Al-Muyassar sheet drawer). Setting a checkpoint shall immediately update `quran_khatmah_plans` and localStorage with the exact Ayah and page, update the linked habit's description with the latest Ayah position, and mark today's habit log completed. Conversely, completing a Quran habit advances the Wird and updates the checkpoint accordingly. The menu shall support native iOS hold-and-slide-to-select touch gestures with global touchmove/touchend tracking, haptic tick feedback, and release-to-choose execution. Selected ayahs shall use a non-intrusive underline without layout shift or wiggles, and Tafsir Al-Muyassar shall slide smoothly from the bottom.

#### FR-QURAN-014: Full Offline-First Quran Storage & In-Settings Full Downloader
All 604 Medina Mushaf pages with Arabic text and Tafsir Al-Muyassar shall be cached locally in IndexedDB (`quran_pages` store). Settings shall provide a dedicated one-tap downloader with real-time progress and verification for text and tafsir. Offline queueing shall handle plan mutations and note bookmarks when disconnected, and auth session state shall be bootstrapped synchronously from localStorage to guarantee instant offline app launches without network stalls.

#### FR-QURAN-018: Offline Recitation Audio, Downloaded Indicators, Auto-Download, Artwork, Sleep Timer and Continuous Play
Users shall be able to download, resume and delete a reciter's ayah audio for one surah or the whole Mushaf (Cache API `quran-audio`, `ReciterDownloads.tsx`, `quranAudioDownloader.ts`, `src/lib/mediaCache.ts`). Downloaded ayahs shall play without a connection. Wherever audio downloads are listed (`ReciterDownloads.tsx`), any active download shall remain visible with its target, progress, and stop control even after switching reciter or surah, and starting another manual download shall never silently abort or replace a running manual download. Deleting a surah while that reciter's whole-Mushaf job is running shall stop the Mushaf job first so the surah is not silently re-fetched. The reciter picker (`QuranPlayerSheet.tsx`, `AudioPlayerBar.tsx`) and player shall clearly indicate in Arabic which reciters have the current surah saved (`السورة محفوظة`) and which have the whole Mushaf saved (`المصحف محفوظ`) using a single-pass, incrementally updated in-memory cache index (`quranAudioIndex.ts`) that honors mid-scan removals and re-verifies only the current surah via `cache.match()` when the player sheet or download list opens (no polling, no full rescan). Settings (`Settings.{web,ios,android}.tsx`, stored per device in `useUIStore.quranAutoDownloadAudio` and excluded from `user_app_settings` cross-device sync, default OFF) shall offer an **Auto-download Quran audio** toggle: when enabled, playing a surah shall save only that surah (never the whole Mushaf) for the current reciter in the background—using `@capacitor/network` on native Capacitor iOS/Android to download only on `connectionType === 'wifi'` and abort immediately on network changes, disabling auto-download with an explanation on iOS web/PWA where network type cannot be detected, allowing desktop browsers and the Tauri desktop app (skipping when offline, `saveData`, or cellular/none), running at most one download at a time with zero polling, sharing in-flight jobs with manual downloads to prevent duplicates, suppressing automatic re-download in the same session after a surah is stopped or deleted, pausing auto-download for the session with a one-time storage notice on `QuotaExceededError`, and exempting `https://everyayah.com/data/` and Cloudflare R2 reciter thumbnails (`RECITER_THUMBNAIL_BASE_URL`) from `src/lib/api-limiter.ts`. Per-surah Quran artwork (`src/lib/quranArtwork.ts` — loading only the current reciter's square 1024×1024 PNG thumbnail from Cloudflare R2 via a single base URL constant with recitation/bitrate variants mapped to their base sheikh key, `crossOrigin="anonymous"`, a short timeout, and Cache API offline persistence in `QURAN_RECITER_IMAGE_CACHE` via `src/lib/mediaCache.ts`) shall render the reciter thumbnail as the card background with a bottom readability gradient, Arabic surah name, reciter name, and the lifeOS mark (`public/brand/lifeos-mark-outline.svg`) in the bottom third, falling back cleanly to the generated geometric Arabic calligraphic artwork whenever the image is missing, CORS-blocked, offline without cache, or slow—never blocking playback, never polling, awaiting `document.fonts.load` with a timeout, and never permanently caching fallback renders—in `QuranPlayerSheet`, Web/iOS Media Session API `MediaMetadata.artwork` (`src/lib/quranMediaSession.ts`), and Android's `MediaPlaybackService` notification/metadata. The player shall offer a sleep timer, and an option to continue with the next surah when the played range ends at the surah's last ayah.

#### FR-QURAN-015: Khatma Stats (Time-in-Mushaf & Completion Counters)
The system shall track cumulative time spent with the mushaf reader open and visible, and shall increment a reading-khatma counter whenever the reading wird advances past page 604, and a memorization-khatma counter whenever the memorization plan reaches its configured end boundary. These stats (`total_reading_seconds`, `reading_khatmas_completed`, `memorization_khatmas_completed` on `quran_khatmah_plans`) shall be shown as a stats card in the Khatmah tab, stored local-first, and synced cross-device by taking the max of local and remote values per field.

#### FR-QURAN-016: Reading Position Preservation on Habit Completion
Completing the daily reading-wird habit shall not overwrite a manually-set reading checkpoint that is already further along than the page the auto-advance would compute, except when that advance completes a khatma (wraps past page 604), in which case the marker shall always reset to the new starting page.

#### FR-QURAN-017: Fullscreen Mushaf Page-Turn Scroll Reset
Turning pages while the fullscreen Mushaf reader is active shall reset that view's own independently-scrolling container to its top (not just the window), and shall land the newly-loaded page's first ayah at the top of the viewport rather than centering it, so page transitions land cleanly at the top of the new page.

---

### 3.12.2 Azkar & Daily Supplications (الأذكار والأدعية النبوية)

#### FR-AZKAR-001: Auto-Offline Database
The system shall bundle 345 authenticated Azkar and supplications directly into the client assets and store favorite bookmarks (`azkar_favorites`) and daily progress logs (`azkar_daily_logs`) in IndexedDB (`lifeos-indexeddb`). All categories, searches, and recitation views shall function with 100% fidelity without internet connectivity.

#### FR-AZKAR-002: Contextual Sleep-Linked Recommendation
The system shall compute the recommended category based on current time and biometric sleep data:
- Prioritize **أذكار النوم (Sleep Azkar)** 90 minutes prior to user's usual bedtime (`avgBedtimeMinutes` from Sleep Module).
- Prioritize **أذكار الاستيقاظ (Waking Azkar)** during early morning hours (04:00 - 07:00).
- Prioritize **أذكار الصباح (Morning Azkar)** from Fajr until Dhuhr (05:00 - 12:30).
- Prioritize **أذكار المساء (Evening Azkar)** from Asr until sunset/sleep.
- Prioritize **الأذكار بعد السلام من الصلاة (Prayer Azkar)** midday and between prayers.

#### FR-AZKAR-003: Interactive Tactile Counting & Platform Gestures
The recitation view shall provide an interactive countdown card with large tap targets, a circular progress ring drawn around the tap counter, animated completion progress, haptic feedback on devices supporting vibration, completion chime sounds, and auto-advance capability. Tapping shall be recognized via the platform's dedicated tap gesture rather than a native click handler, since a native click is unreliable on the same element as an active drag/swipe gesture. On iOS, swipe gestures shall support RTL Arabic reading order (swipe left advances to next, swipe right returns to previous) with dual distance-and-velocity thresholds, drag lock to prevent vertical pull-to-refresh jitter, and touch drag guards ensuring swipe gestures never inadvertently increment the recitation counter. Progress writes shall be persisted to IndexedDB in a single read-modify-write transaction per tap (rather than separate read and write transactions) and shall update the in-memory query cache directly rather than triggering a network refetch, so rapid repeated tapping (tasbih runs of 33-100+) neither drops counts nor gets throttled by the API egress limiter.

#### FR-AZKAR-004: Digital Subhah / Tasbih Mode
The system shall provide an interactive digital Tasbih modal with a circular countdown ring, customizable repetition targets (33, 100, open/infinity), common preset supplications, and keyboard (Spacebar) support.

#### FR-AZKAR-005: Diacritic-Insensitive Search
The system shall provide instant client-side full-text search across all 345 Azkar normalizing Arabic diacritics (tashkeel), hamza variations, and taa-marbutah.

#### FR-AZKAR-006: Dashboard Widget Integration
The Dashboard shall display an Azkar widget showing the current recommended category, today's completion count, progress bar, and direct navigation to `/azkar`.

#### FR-AZKAR-007: Auto-Completed Habit Sync with Night Grace Window
Completing a Morning, Evening, or Sleep Azkar category shall auto-mark the matching user Habit (matched by title/description via `getAzkarHabitCategory`) as done for the day via a `habit_logs` row with `source: 'azkar_auto'`. For Evening and Sleep Azkar specifically, a completion occurring between midnight and 06:00 shall be credited to the previous calendar day rather than the new one, so reading night azkar late does not leave the new day's habit falsely pre-completed before the user has done anything on it. This grace window applies only to the auto-completed habit log's date; the raw Azkar reading/counting screen and its per-day progress log are unaffected and always follow the literal calendar day, so users can read Azkar as many times as they like without restriction.

---

### 3.12.3 Cognitive Brain Dump & Asynchronous Thought Vault

#### FR-DUMP-001: Instant Quick-Capture & Append
The system shall support instant thought saving in less than 100ms via `Cmd+Enter` or voice dictation, allowing thoughts to be appended directly to today's journal or saved as discrete atomic notes without blocking on AI analysis.

#### FR-DUMP-002: Thought Inbox & Review
The system shall provide a search-enabled Thought Inbox displaying all captured brain dump notes with timestamp metadata and status tags (`Pending / Unprocessed` vs `Organized`).

#### FR-DUMP-003: Deferred AI Batch Planning
The system shall allow users to select single or multiple captured thoughts during planning sessions to trigger batch AI structuring, extracting actionable tasks, recurring habits, and calendar events with 1-click database synchronization.

#### FR-DUMP-004: Unified Single Daily Journal Lifecycle
The system shall maintain strictly one unified Brain Dump Journal note per day (`Brain Dump Journal (YYYY-MM-DD)`). When organized via the Supabase midnight cron (`process_midnight_braindumps` + `braindump-organizer` Edge Function) or client-side batch organizer, the existing daily note shall be updated in-place (incorporating the AI summary, key takeaways, and action items above the raw thoughts log) without creating duplicate notes.

#### FR-DUMP-005: Smart Awake-Time Task Distribution & Bi-directional Note-Task Sync
The system shall intelligently analyze extracted brain dump action items and automatically:
1. Map them to matching user task lists (e.g. `Work`, `Learn`, `Personal`) and tags (e.g. `servixa`, `ischool`, `research`, `urgent`).
2. Distribute tasks across conflict-free awake hours across up to 35 days / next month (respecting user sleep/wake metrics, scheduled tasks with due times, and calendar events) with 1-click individual or batch addition.
3. Establish bi-directional sync via `source_note_id` so that checking off a task in To-Do list or Dashboard automatically toggles the corresponding checkbox (`- [ ]` <-> `- [x]`) in the organized Brain Dump note and vice-versa.

#### FR-DUMP-007: Remote Apple Shortcuts / Supabase Endpoint
The system shall expose the `append-braindump` Supabase Edge Function and `append_to_daily_braindump` stored procedure to append thoughts from iOS Apple Shortcuts, Siri dictation, or external webhooks directly into the active day's journal with timestamps.

---

### 3.13 Analytics, Reports & Wraps

#### FR-ANALYTICS-001: Daily Analytics
The system shall provide daily analytics aggregating tasks completed, habits adherence, sleep duration, screen time, and financial spending.

#### FR-ANALYTICS-002: Top Statistics
The system shall display top apps, top websites, top spending categories, and top merchants.

#### FR-ANALYTICS-003: Range Analytics
Users shall be able to view analytics across configurable date ranges.

#### FR-ANALYTICS-004: Weekly Reports
The system shall automatically generate weekly reports comparing current week to previous week across all tracked domains (sleep, screen time, tasks, habits, finance).

#### FR-ANALYTICS-005: Monthly Reports
The system shall automatically generate monthly reports with trend analysis, outlier detection, and best/worst day identification.

#### FR-ANALYTICS-006: Report Scoring
Reports shall include an overall week/month score computed from weighted domain metrics.

#### FR-ANALYTICS-007: Delta Badges
Reports shall display delta badges (improvement/decline arrows with percentages) for key metrics.

#### FR-ANALYTICS-008: Score Rings
Reports shall include animated SVG score rings for visual metric representation.

#### FR-ANALYTICS-009: Suggestions Engine
Reports shall include AI-generated suggestions based on identified patterns and outliers.

#### FR-ANALYTICS-010: Report Notifications
Users shall receive push notifications when weekly/monthly reports are ready.

#### FR-ANALYTICS-011: Wrapped Reports
The system shall generate periodic "Wrapped" reports (Weekly Wrap, Monthly Wrap) with summary statistics and shareable insights.

#### FR-ANALYTICS-012: Wrap Notification Tracking
The system shall track when wraps are viewed and notified to prevent duplicate notifications.

#### FR-ANALYTICS-013: Deep Insights
The system shall provide deep insights panel showing correlations between habits, tasks, sleep, and screen time.

#### FR-ANALYTICS-014: Habits Analytics
Dedicated analytics view for habit adherence trends, day-of-week patterns, and streak analysis.

#### FR-ANALYTICS-015: Digital Analytics
Dedicated analytics view for screen time trends, app usage patterns, and website visit analytics.

#### FR-ANALYTICS-016: Health-Wealth Analytics
Cross-domain analytics comparing health metrics (sleep duration and quality) and financial patterns. The system shall compute impulse expenditure deltas comparing restricted sleep nights (<6.5h) to restorative sleep nights (7h+), display statistical Pearson correlation coefficient ($r$), and visualize trends via a dual-axis Recharts ComposedChart with daily expense bars and sleep hour lines.

#### FR-ANALYTICS-017: Points Analytics
Analytics view showing points earned/consumed over time, reward redemption history, and balance trends.

#### FR-ANALYTICS-018: Day Details Modal
Users shall be able to click on any day in analytics charts to view detailed breakdown of that day's data.

#### FR-ANALYTICS-019: Animated Counters
Numeric displays in analytics shall animate (count up) on initial render for engagement.

#### FR-ANALYTICS-020: Report Targets
Users shall be able to set per-domain targets (sleep hours, screen hours, task count, habit percentage) for report comparisons.

#### FR-ANALYTICS-021: Autopilot Targets
The system shall support "autopilot" mode for targets that automatically adjust based on historical performance.

---

### 3.14 Points & Gamification

#### FR-POINTS-001: Points Earning
Users shall earn points for completing tasks on time, maintaining habits, achieving sleep goals, and staying under screen time limits.

#### FR-POINTS-002: Points Balance
The system shall maintain a real-time points balance per user.

#### FR-POINTS-003: Points Transaction History
All point additions and deductions shall be recorded with timestamps and reasons.

#### FR-POINTS-004: Daily Points Sync
A background worker shall calculate and award daily points based on the day's achievements.

#### FR-POINTS-005: Custom Rewards
Users shall be able to create custom rewards that can be redeemed with points.

#### FR-POINTS-006: Reward Redemption
Users shall be able to redeem points for custom rewards.

#### FR-POINTS-007: Rescue Tasks with Points
Users shall be able to spend points to "rescue" overdue tasks.

#### FR-POINTS-008: Streak Rescue Cost
Rescuing broken habit streaks shall cost points with exponential cost increase based on streak length.

#### FR-POINTS-009: Points Eligibility
The system shall determine date eligibility for points (e.g., no double-counting).

#### FR-POINTS-010: Task Completion Penalty Rules
The system shall calculate points based on a date-only logic for task completion. Tasks completed on or before their due date (regardless of the specific due time on that day) shall earn positive points and avoid late penalties. Reductions/penalties shall only apply if a task is marked completed after its due date has passed.

---

### 3.15 Settings & Customization

#### FR-SET-001: Theme Management & System/iOS Appearance Synchronization
The system shall support three theme modes: System Auto, Light, and Dark.
- In System Auto mode (default), the app shall dynamically match the host device (iOS / Android / Desktop) color scheme using `prefers-color-scheme` listeners and native app resumption hooks.
- The optional attribution/status `AppFooter` ("Made by Ghassan" and GitHub repo link) shall be hidden by default across all platforms (`showAppFooter: false` in `useUIStore` and `userAppSettings`), remaining opt-in via Settings.
- The system shall automatically synchronize the native status bar (`@capacitor/status-bar`), virtual keyboard (`@capacitor/keyboard`), and HTML `theme-color` / `color-scheme` properties with the active appearance and iOS safe area header (`#1c1c1e` dark / `#f9f9f9` light), preventing title bar color mismatches.

#### FR-SET-002: Accent Color Selection
Users shall be able to select from 6 accent themes: Zinc (default), Blue, Green, Violet, Rose, Amber.

#### FR-SET-003: Custom Accent Themes (CSS)
Each accent theme shall fully tint the application background, cards, borders, primary colors, and rings.

#### FR-SET-004: Prayer Location Settings
Users shall be able to configure prayer location via device GPS or manual city search.

#### FR-SET-005: Prayer Notification Settings
Per-prayer notification preferences including offset times, sound selection, and vibration.

#### FR-SET-006: Mobile Nav Customization
Users shall be able to reorder the 5 mobile navigation slots.

#### FR-SET-007: Desktop Nav Customization
Users shall be able to reorder and toggle visibility of desktop sidebar navigation items.

#### FR-SET-008: Dashboard Widget Customization
Users shall be able to reorder and toggle visibility of dashboard widgets.

#### FR-SET-009: Page Widget Customization
Sleep (`Sleep.web.tsx`, `Sleep.ios.tsx`) and Habits (`Habits.web.tsx`, `Habits.ios.tsx`) pages shall support widget ordering and visibility customization across all viewports via `<PageWidgetsSection />` (`src/components/settings/PageWidgetsSection.tsx`), supporting segmented page tabs (`?widgets=habits|sleep` deep-links), plain-English widget cards, drag-and-drop plus arrow reordering, `Compact` / `Show All` / `Reset` presets, and all-hidden recovery banners on both Settings and target pages.

#### FR-SET-010: Default Tab Configuration
Users shall be able to set any page as the default landing tab.

#### FR-SET-011: Default Task View
Users shall be able to set a default task view/list.

#### FR-SET-012: Privacy Mode Toggle
Users shall be able to enable privacy mode which blurs sensitive financial data.

#### FR-SET-013: Analytics Tips Toggle
Users shall be able to show/hide analytics tips.

#### FR-SET-014: Report Targets Configuration
Users shall be able to set and modify report targets for sleep, screen time, tasks, and habits.

#### FR-SET-015: Autopilot Toggle
Users shall be able to enable/disable autopilot target adjustment.

#### FR-SET-016: Wrap Notifications Toggle
Users shall be able to enable/disable weekly/monthly wrap notifications.

#### FR-SET-017: User App Settings Sync
User settings shall synchronize to the database so they persist across devices.

#### FR-SET-018: Platform UI Override (Desktop)
Desktop users shall be able to override whether the app renders in the web, Windows or Linux desktop style.

#### FR-SET-019: Sidebar Collapse
Desktop users shall be able to collapse/expand the sidebar.

#### FR-SET-020: Keyboard Shortcuts Modal
The system shall provide a modal displaying available keyboard shortcuts.

#### FR-SET-021: Settings Complexity Toggle (Essentials vs All Settings)
Settings (`Settings.web.tsx`, `Settings.ios.tsx`) shall support a persisted `settingsComplexityMode` (`'simple' | 'advanced'`, defaulting to `'simple'` / **Essentials**), surfacing 7 core everyday sections (`account`, `appearance`, `prayer`, `goals`, `layout`, `shortcuts`, `help`) by default and revealing advanced sections (`privacy`, `ai`, `alerts`, `data`, `engine`, `logs`, etc.) automatically on user search, `?section=` deep-links, or toggling **All Settings**.

---

### 3.16 Notifications

#### FR-NOTIF-001: Push Notifications (Web)
The system shall support web push notifications via Service Worker and VAPID.

#### FR-NOTIF-002: Push Notifications (iOS)
The system shall support native iOS push notifications via Capacitor Push Notifications plugin.

#### FR-NOTIF-003: Local Notifications (iOS)
The system shall schedule and manage native iOS local notifications for tasks, habits, events and prayers, and refresh them when data changes, on resume and when the date changes. It shall keep at most 60 reminders plus snoozes within the iOS limit of 64, giving each kind a guaranteed share, and shall not cancel a snooze unless its item has been completed. Notification text and buttons shall follow the app language. When the user turns reminders off, nothing shall be scheduled until they turn them on. Marking a prayer from a reminder shall store `Prayed` or `Late`.

#### FR-NOTIF-004: Local Notifications (Desktop)
The desktop app shall raise task, habit and calendar event reminders as native notifications while it is running (including when hidden in the tray). Settings shall allow reminders to be switched off and a test notification to be sent.

#### FR-NOTIF-005: Task Reminders
Users shall receive push notifications at task due times with "Mark Done" and "Postpone 1 Hour" action buttons.

#### FR-NOTIF-006: Habit Reminders
Users shall receive push notifications at configured habit reminder times.

#### FR-NOTIF-007: Prayer Notifications
Users shall receive push notifications at calculated prayer times with pre-alarm offsets.

#### FR-NOTIF-008: Calendar Event Notifications
Users shall receive push notifications before scheduled calendar events.

#### FR-NOTIF-009: Report Notifications
Users shall receive push notifications when weekly/monthly reports are ready.

#### FR-NOTIF-010: Notification Action Buttons
Push notifications shall include action buttons for quick interaction (Mark Done, Postpone, etc.).

#### FR-NOTIF-011: Notification Deep Links
Tapping notifications shall navigate to the relevant page with context (task ID, habit ID, prayer name).

#### FR-NOTIF-012: Badge Count (iOS)
The system shall update the iOS app badge count based on pending notifications.

#### FR-NOTIF-013: Quiet Hours
Notifications shall respect quiet hours configuration to avoid disturbance during sleep.

#### FR-NOTIF-014: Favicon Dynamic Update
The web app favicon shall dynamically update to show notification counts.

---

### 3.17 Offline Support & Data Sync

#### FR-OFFLINE-001: Offline Queue
When offline, create/update/delete operations shall be queued in IndexedDB.

#### FR-OFFLINE-002: Queue Replay
When connectivity is restored, the system shall automatically replay queued operations to Supabase.

#### FR-OFFLINE-003: React Query Cache
The system shall persist React Query cache to localStorage with 7-day max age.

#### FR-OFFLINE-004: Online/Offline Detection
The system shall detect network status and display an offline banner when disconnected.

#### FR-OFFLINE-005: Background Sync (PWA)
The Service Worker shall support `sync` events to trigger offline queue processing.

#### FR-OFFLINE-006: Sync Status Indicator
The system shall display sync status (last sync time, pending queue length).

#### FR-OFFLINE-007: Sync on Reconnect
The system shall process the offline queue when the browser/app detects network reconnection.

#### FR-OFFLINE-008: Conflict Handling
If an offline operation fails due to server-side conflicts, it shall remain in the queue for retry. A habit, meal or prayer tick the database can never accept (deleted parent, invalid value) shall be dropped.

#### FR-OFFLINE-009: Offline Ticks
Habit ticks, meal ticks and reminder "Done" presses that cannot be sent shall be queued, shown at once and replayed later; the latest state per item and date wins. Points shall be paid only when a write changes the completion state.

#### FR-OFFLINE-010: Foreground Refresh (Phone Apps)
The phone apps shall not refetch all queries on a timer. After at least five minutes away they shall refetch only tasks, habits, habit logs, calendar events, prayers and meal ticks.

---

### 3.18 Deep Links & Integrations

#### FR-DL-001: Custom URL Scheme
The iOS app shall respond to `lifeos://` deep links.

#### FR-DL-002: Route Navigation via Deep Link
Deep links to `lifeos://dashboard`, `lifeos://tasks`, `lifeos://calendar`, `lifeos://finance` shall navigate to respective routes.

#### FR-DL-003: Transaction Deep Link
`lifeos://add-transaction?amount=X&category=Y&description=Z&type=W` shall queue a new transaction.

#### FR-DL-004: iOS 6 Lite Mode
The system shall provide a lightweight HTML page for iOS 6 compatibility with legacy auto-login support.

#### FR-DL-007: Homescreen App Shortcuts & Web Share Target
The application shall support native long-press launcher shortcuts (Quick Expense, Brain Dump, New Task, Quran) across both iOS (via `UIApplicationShortcutItems`), Android Native (via `res/xml/shortcuts.xml`, `MainActivity.onNewIntent`, and `src/lib/androidShortcuts.ts` resolving cold-start launch URLs before `PublicHome` redirects), and Web / PWA (via W3C Web App Manifest `shortcuts`). On web and mobile platforms, the app shall support Web Share Target to ingest shared text, URLs, and titles directly into Brain Dump capture.

#### FR-AND-001: Native Android Bank SMS Broadcast Receiver
The Android native application shall register `SmsBroadcastReceiver` (priority `999`). While a user is signed in, it shall store incoming messages that have a digit (any script) and name a currency (Egyptian, Gulf and other codes, symbols and Arabic words) and don't come from a phone number in an on-device queue encrypted with an Android Keystore key, and enqueue a one-off, network-constrained WorkManager job (`SmsHandoffWorker`). It shall make no network request. Sign-out shall wipe the queue.

#### FR-AND-008: On-device Bank SMS to Transactions & Full Historical Sync
The app shall drain the queue on start, on resume and when the hand-off job signals a running WebView, using the parsing and categorization rules in `supabase/functions/_shared/smsParsing.ts` (shared with `process-sms`) plus the Android refinements in `src/lib/androidSms/bankSms.ts`. It shall ignore OTPs, promotions, declined payments and phone-number senders when creating transactions. A message whose first part confirms money moved and whose remainder is an advert shall be read from the first part only (`withoutTrailingAd` in `smsParsing.ts`, used identically by `process-sms`): it shall not be ignored as a promotion, and no amount, currency or wording in the advert shall be used (the bank may still be detected from the whole message). Arabic-Indic digits shall be normalised before any amount is read. Messages the app is unsure about, including every one not clearly in Egyptian pounds, shall go to the review list (FR-AND-024). Only parsed fields shall be uploaded to `transactions`, through the finance hooks in one batch per page (with paginated 1,000-row dedup context in `fetchSmsImportContext`). Each message shall be identified by a hash of sender, amount, currency, timestamp minute and reference or last four digits, stored in `transactions.processing_notes` and in a local list, and checked against both and against existing `source = 'sms'` rows, so replays are no-ops. A failed upload shall leave messages queued. An empty queue shall cause no Supabase request. The Integrations hub (`AndroidSmsBackfill`) shall provide a selectable historical inbox range (`60 days`, `6 months`, `1 year`, `All time` default) using cursor-paginated native `backfillSmsChunk` (`SmsInbox.page`) with live progress, Stop/Cancel support, re-runnability without a permanent one-time lock, and automatic fallback to `backfillSms` on older APKs.

#### FR-AND-024: SMS Needs-review List
A message shall be recorded without asking only when it is clearly in EGP and either the rules read it from a known bank or wallet sender with no disagreement from the classifier (probability 0.9 or higher) and no guessed direction, or the owner earlier confirmed the same wording from that sender exactly as read. Other messages with money in them shall be kept in a list on the phone (encrypted plugin store, at most 300, wiped on sign-out, no database column and no upload of the text) with prefilled fields, and shall not count anywhere until confirmed. A message shall be dropped as not money only when the rules read no transaction and the classifier is confident it is not one. Declines recognised by `classifySms`, OTPs, due notices and phone senders shall never be listed. The list shall not repeat a message or one that already has its row. A foreign amount shall never be prefilled as the EGP amount. On `/sms-review` the owner shall confirm (amount, direction, merchant, category; needs a connection) or dismiss as "Not a transaction" or "Declined"; both feed on-device learning, and redacted sharing only under the existing opt-in with the text shown first. Editing the amount or direction of, or deleting, a recorded transaction shall withdraw the trust in its wording.

#### FR-AND-025: SMS Test Sample Export
Only on request from `/sms-review`, the app shall build up to 100 JSON lines from listed and remembered bank messages, masked on the phone (`testExport.ts`): allow-listed wording and currencies kept, other words and name positions replaced consistently, digit runs replaced by random digits of the same shape, links removed, unknown sender IDs replaced. The exact text shall be shown in an editable field and shall leave the phone only through the share sheet or clipboard on the user's tap. `scripts/sms-bench/label.ts`, `gate.ts`, `current.ts` and `score.py` shall label and score such a file locally.

#### FR-AND-021: On-device SMS Model
The Android app shall run a local neural model (`src/lib/smsModel/`) during SMS import. Kind, direction, bank and field predictions are used only at probability 0.9 or higher. The model shall not import an OTP, promotion or declined message, and shall not reject a message whose wording confirms money moved. If the model fails to load, the rules alone shall apply.

#### FR-AND-022: On-device Learning from the Owner
The app shall keep imported message texts in local storage and learn from the owner's direction and category edits and deletions of imported transactions. On first use it shall learn once from saved transactions that have `raw_sms`, using only rows the current rules also read as transactions. A direction set by hand shall override the rules for messages with identical wording (ignoring words containing digits). A learned category shall apply only at probability 0.8 or higher, when no user rule matches and it agrees with the cash flow. Learned data shall not be uploaded.

- **Default-on sharing & Cross-device AI Training Corpus (`sms_ai_corpus`):** On native Android, agreeing to the bank SMS disclosure (version 3, or prior v1/v2 consent on existing accounts unless opted out) shall enable sharing (`smsSharing`). While enabled (`src/lib/smsModel/corpus.ts`), every non-personal financial SMS read by Android (recorded, review, ignored OTP/promo/declined, and re-scanned duplicates; excluding phone-number senders) is uploaded with its raw `sender`, `body`, `source`, `received_at`, parser triage fields, and subsequent owner labels (`confirmReview`, `dismissReview`, `ReportSmsButtons`, `useUpdateTransaction`) to `public.sms_ai_corpus` (deduplicated per `(user_id, content_hash)`, no daily/lifetime cap, offline retry queue, plus one-time migration of remembered local device messages via `syncRememberedMessagesToCorpus`). On iOS Shortcuts / automations, `process-sms` records every incoming message (including skipped promos, OTPs, declines, foreign currency, and duplicates) into `sms_ai_corpus`. Migration `20261209000002_sms_ai_corpus.sql` also backfills existing accounts' historical `transactions` rows. Redacted correction templates continue uploading to `sms_training_samples` (`20261205010000_sms_training_samples.sql`). Opting out in Settings deletes the user's rows from `sms_ai_corpus`, `sms_training_samples`, and `sms_sharing_consent`.

#### FR-AND-009: Android Permissions Onboarding
On the native Android app, the first time a user reaches a signed-in route the app shall show `/permissions` once per user per install (never in demo mode). The screen shall have one row for each of: notifications (`POST_NOTIFICATIONS`), SMS (`RECEIVE_SMS`, `READ_SMS`), usage access, Health Connect (read steps, sleep, weight, exercise; background read is also requested) and battery optimisation (opens the system list; no exemption permission is declared). Each row shall have a single **Allow** action and show the granted state, re-read on open, after each request and on app resume. When a runtime request is denied and Android will not ask again, the row shall explain how to grant it in system settings and open them. For SMS on Android 13+ with an app not installed from the Play Store, it shall state that the step can't be automated, list the "Allow restricted settings" steps and open `ACTION_APPLICATION_DETAILS_SETTINGS`. Health Connect shall show as unavailable below Android 9; when it is missing or outdated, **Allow** shall open its Play Store listing. The app shall declare a permission rationale activity. The screen shall be skippable and reachable from Settings. On other platforms `/permissions` shall redirect to `/`.

#### FR-AND-014: Android Health Connect Sync
On Android 9+ the app shall read sleep, steps, weight and exercise sessions from Health Connect natively (`connect-client`). A WorkManager job (`HealthSyncWorker`, every 3 hours, network connected, battery not low) shall run it when `READ_HEALTH_DATA_IN_BACKGROUND` is granted; **Sync now** on the Health and Sleep screens shall run it on demand. Sleep, daily steps + weight and workouts shall each keep their own changes token, saved only after a successful upload. A missing or expired token shall re-read the last 30 days. Only changed nights, dates and workouts shall be uploaded, with the user's own session; with nothing new there shall be no request. Sleep shall go to `upload-sleep` (stages mapped to Core, Deep, REM, Awake; of overlapping sessions read in one sync only the most detailed is sent; rows already on the server are not removed). Daily rows shall be upserted into `health_daily` and workouts into `health_workouts`; while a table doesn't exist the group shall report it is waiting for a database update and be retried later. The screens shall show the last sync time and result, availability with a Play Store link, and access buttons. Sign-out shall cancel the job and clear tokens and status. Deleted sleep and workout records are not propagated.

#### FR-AND-002: Native Android Background & Foreground Screen Time Sync & Auto-Detected Devices
The Android native application shall implement `ScreenTimeWorker` (4h periodic) and foreground-resume / manual **Sync Now** uploads via `ScreenTimeSync`. When `PACKAGE_USAGE_STATS` is granted (`unsafeCheckOpNoThrow` on API 29+), `ScreenTimeSync` shall aggregate today's foreground time from `UsageEvents` (falling back to `INTERVAL_DAILY` on OEMs with pruned events) and POST deltas to `/functions/v1/upload-screentime`. The Screen Time UI (`screentimePlatform.ts`, `Screentime.web.tsx`, `Screentime.ios.tsx`) shall treat `'android'` as a first-class device platform alongside iOS, Windows, and Linux, and shall automatically detect each account's active platforms (`detectActiveScreentimePlatforms`) from logged data so single-device accounts (e.g. Android-only or iOS-only) never see empty rows, chart series, category segments, or platform filter pills for unused devices.

#### FR-AND-003: Native Android Bridge Plugin
The Android application shall provide a custom Capacitor plugin `LifeOSAndroidBridge` allowing the web runtime to synchronize authenticated user credentials, query automation status (SMS & UsageStats permissions), request system usage access settings, and trigger immediate screen time uploads.

#### FR-AND-004: Native Android Start and Sign-in Flow
On the native Android app (`Capacitor.getPlatform() === 'android'`), `/` shall redirect to the dashboard (or the user's default tab) when a session exists, and to `/login` otherwise. The web build shall keep the marketing landing page. Google OAuth shall redirect to `lifeos://auth/callback`. The app shall handle that link from `appUrlOpen` and from `App.getLaunchUrl()` on cold start, set up the session (`exchangeCodeForSession` for `?code=`, `setSession` for implicit-flow tokens), and then open `/dashboard`. Each callback URL shall be handled only once. Sessions shall persist across restarts through WebView localStorage.

#### FR-AND-006: Android Edge-to-Edge System Bars
The native Android app shall run edge-to-edge on all API levels (`EdgeToEdge.enable` in `MainActivity`). It shall use Capacitor 8 core `SystemBars` with `insetsHandling: "css"`, so the bar insets reach the page as `env(safe-area-inset-*)` and `--safe-area-inset-*`; it shall not rely on `@capacitor/status-bar` `overlaysWebView`/`backgroundColor`. No interactive content shall sit under the status or navigation bar. Status and navigation bar icon colours shall follow the effective in-app theme (`SystemBars.setStyle`), and the native window background shall use the M3 surface colour for the system theme. The activity shall use `windowSoftInputMode="adjustResize"` so the keyboard never covers the focused input. Android-only CSS shall live in `src/index.android.css`; web, iOS and pake styling shall not change.

#### FR-AND-007: Android Material 3 Design Tokens
The Android build shall load Material 3 design tokens that `scripts/android/gen-m3-tokens.mjs` generates into `src/styles/m3-tokens.css`. The generator shall use `@material/material-color-utilities` (scheme TonalSpot) and the seed color in `DESIGN.md`. The tokens shall cover every M3 color role (`--md-sys-color-*`) for light and dark. Dark shall apply under `prefers-color-scheme: dark` unless the in-app theme is light, and always under the `.dark` class. The tokens shall also cover the M3 type scale, shape corners and motion easing and duration. They shall be mapped into Tailwind 4 `@theme` as `m3-`-namespaced utilities, in android mode only. Web, iOS and pake styling shall not change. A unit test shall fail if the committed stylesheet differs from the generator output.

#### FR-AND-010: Android Dynamic Color (Material You)
On Android 12 (API 31) and newer, `LifeOSAndroidBridge.getSystemPalettes` shall return the system tonal palettes (`system_accent1/2/3_*`, `system_neutral1/2_*`); below API 31 it shall return `palettes: null`. The app shall derive every M3 color role except the four error roles from them, for light and dark, and override `--md-sys-color-*` at startup and on app resume. It shall keep the seed palette when palettes are unavailable or invalid, the native call fails, or the user turns **Wallpaper colours** off in Settings → Android. The setting shall default to on, be stored on the device only, and be shown only in the Android app. Web, iOS and pake shall not change.

#### FR-AND-011: Android App Shell (M3 Navigation)
The Android build shall use `AppShell.android.tsx`. It shall show a Material 3 navigation bar (80dp plus the bottom inset, active indicator pill, labels) with four destinations (by default Dashboard, Tasks, Habits, Finance; see FR-ANDROID-SET-001) and More. **More** shall open a modal bottom sheet listing every other route, following the user's module order and visibility (Settings → Layout), with Settings always last and the AI assistant hidden when AI is off. A pending weekly or monthly wrap shall badge More and mark Analytics in the sheet. The navigation bar shall be hidden on `/chat`. A Material 3 small top app bar shall show the screen title, Brain dump and Settings actions, and a back arrow on non-primary routes (to the dashboard when there is no history). Its container shall change from `surface` to `surface-container` while page content is scrolled under it. The web "Mobile Navigation" setting shall be hidden in the Android app. Web, iOS and pake shall not change.

#### FR-AND-012: Android Back Navigation
The Android app shall set `android:enableOnBackInvokedCallback="true"` and handle system back (gesture and button) in this order: (1) close the topmost open layer (sheet, dialog, drawer, popover menu, selection mode, product tour; the setup wizard steps back one screen, and on its first screen back backgrounds the app); (2) on the start destination (`/`, the user's default tab, or `/login` when signed out), or while auth is loading, background the app with `minimizeApp`, never finishing the activity; (3) otherwise pop the in-app history; (4) with no history, replace the screen with the start destination. Components shall register layers with `useBackLayer`. Web, iOS and pake behaviour shall not change.

#### FR-AND-013: Android Haptics and Motion
The Android app shall play haptics through one helper (`useHaptics` / `src/lib/haptics.ts`, `@capacitor/haptics`): a selection tick on navigation and segment changes, a success effect on completing a task or habit or turning a toggle on, a light impact on undoing it, a medium impact on long-press, and a heavy impact on destructive confirmation. It shall play nothing while the system touch feedback setting (`Settings.System.HAPTIC_FEEDBACK_ENABLED`) is off, re-reading it at start and on resume. Motion shall use the Material 3 easing and duration tokens: fade-through between navigation-bar destinations and on replace, shared-axis X into and out of other screens (mirrored in RTL), emphasized-decelerate sheet entry, emphasized-accelerate exit for the M3 bottom sheet, and a FAB entry animation. Under `prefers-reduced-motion` screens, sheets and the FAB shall only cross-fade. Web, iOS and pake behaviour shall not change.

#### FR-AND-015: Android Notes
The Android build shall use `Notes.android.tsx`: a single-column list (search, filter chips, cards, FAB) and a full-screen editor at `/notes?note=<id>`, so the app bar and system back return to the list. The editor shall save a changed, non-empty draft when it is left, when the app is hidden and on **Save**, shall create a new note at most once, shall not write an unchanged note, and shall not write a deleted one. Folder create, rename and delete shall be offered in a bottom sheet, and bulk delete through a selection mode (long-press or **Select**), both with confirmation before deleting. Tapping a checklist row in preview shall toggle it; when a linked task exists, the task toggle shall write the note body. Web, iOS and pake shall not change.

#### FR-AND-016: Android Settings Section
In the Android app, Settings shall show an **Android** section with: a link to `/permissions` and the number of capabilities allowed; the wallpaper colours switch; the last screen time and Health Connect sync outcome and the bank SMS permission state; **Sync now**, which runs only the syncs that are allowed; and the native app version and build with the web bundle version. Status shall be read when the screen opens, after **Sync now** and on app resume, never by polling. The app shall hide the platform style, system tray, footer and Browser Extension options. Controls on the screen shall have touch targets of at least 48dp.

#### FR-AND-021: Android Text Size and Font
In the Android app, Settings › Appearance shall offer text sizes of 85, 100, 115 and 130% of the phone's font size and the typefaces Cairo, System, Serif and Amiri. The choice shall apply to the whole app at once and be saved with the other settings. Quran text and monospaced text shall keep their own faces.

#### FR-AND-022: Android Azkar Reader
The Android Azkar screen shall not scroll as a page. The category chooser and position count shall stay at the top and the counter directly above the navigation bar. Every zekr shall open at its first line, with its text reduced (not below 14px) until it fits; longer text shall scroll.

#### FR-AND-023: Android Charts, Finance Scope and Digits
Charts in the Android app shall show their tooltip on tap, draw no focus outline, and size their axes to the labels so the plot spans the card. On Finance the month stepper and bank selector shall share a row, wrapping only when needed. Numbers shall use Western digits in every language.

#### FR-AND-017: Android Secondary Screens
In the Android app, the Quran, Azkar, Qadaa, Weekly planner, Focus, Points, Analytics and Chat routes shall resolve their colours to Material 3 roles (except dialogs rendered outside the page), show no title that repeats the top app bar, and fit a 360dp-wide screen. Buttons shall be at least 48dp high and wide (the Quran reader's inline controls excepted), and hover-only buttons shall be visible. Azkar and Qadaa shall be laid out right to left, with numbers, percentages and dates kept in reading order. Cairo, Amiri and Scheherazade New shall be bundled in the app. Routes without the navigation bar shall keep their content above the bottom system bar. System back shall close Quran sheets, modals and full-screen reading. The Focus picture-in-picture control shall be hidden. Web, iOS and pake layouts shall not change.

#### FR-AND-018: Android Notifications
The Android app shall create the notification channels `tasks`, `habits`, `prayers`, `finance` and `health`, and schedule task, calendar event, habit and prayer reminders with `syncAllLocalNotifications` when their data changes and on app resume, never by polling. Calendar events use the `tasks` channel. Reminders shall use exact alarms only when the user has allowed them, and shall never open the exact-alarm system screen without a user tap. Scheduling shall not request the notification permission (the permissions screen and Settings do). At most 100 reminders, snoozes included, are pending. Snoozed reminders shall survive a re-sync. A tap shall open the matching route inside the app. Sign-out shall cancel pending and delivered reminders. When a bank SMS is queued while the app is not visible, the native side shall post a `finance` notification with the message count and no message text, and remove it when the app is opened or the queue is empty. Settings → Notifications shall replace the web push section. No remote push is registered without `android/app/google-services.json`. Web, iOS and pake shall not change.

#### FR-AND-019: Android App Identity
The Android app shall be named lifeOS and provide an adaptive launcher icon with background, foreground and monochrome layers drawn from the brand mark, plus vector launcher icons for API 24–25. Launch shall use the androidx SplashScreen API with the brand tile colour (`#161618`) and the mark, without an added delay. The notification status icon shall be the single-colour mark. `versionName` shall equal the `package.json` version and `versionCode` shall be `major * 10000 + minor * 100 + patch`; the build shall fail if the version can't be mapped.

#### FR-AND-020: Android Release Signing
The release build shall read its signing configuration (`storeFile`, `storePassword`, `keyAlias`, `keyPassword`) from the file named by `LIFEOS_KEYSTORE_PROPERTIES` (default `/mnt/data/toolchain/secrets/keystore.properties`), outside version control. If the file is missing, unreadable or incomplete, or the keystore does not exist, the release APK shall be left unsigned and debug builds shall not fail. Release builds shall be minified with R8, keeping Capacitor plugins and the app's classes. The build script shall verify a signed release APK with `apksigner`. `make-keystore.sh` shall generate a random password without printing it and shall never overwrite an existing keystore.

#### FR-AND-005: Android Debug Demo Mode (screenshot harness)
A debug Android build made with `DEMO=1` (`VITE_DEMO_MODE=1`) shall start with a fake signed-in session and in-memory fixture data for tasks, habits, finance, calendar, health, sleep, notes and settings (`src/lib/demo/`). In this mode the app shall make no network calls to Supabase. The build shall get no real backend config, and native workers shall not be configured. Demo mode shall turn on only when the Vite mode is `android` and the build type is `debug`. Release, web, iOS, pake and normal Android builds shall behave the same as without it.

#### FR-AND-008: Android Brand Identity, Adaptive Icons, Recents Switcher & Splash Screen
The Android application shall generate all launcher and recents icons 1:1 from the exact iOS `AppIcon-512@2x.png` (`scripts/android/gen-brand-assets.mjs`): adaptive icons (`ic_launcher_foreground` at 72% safe-zone scale, `#232325` background, Android 13+ monochrome `ic_launcher_monochrome`), legacy & round mipmaps (`mdpi`–`xxxhdpi`), explicit `<activity>` icons + `MainActivity.applyRecentsTaskDescription()` using the raster `drawable-nodpi/ic_recents_icon.png` for the Android Recents App Switcher, clean solid `Theme.SplashScreen` (`@color/lifeos_window_background` + `@drawable/ic_splash_empty`, handing off at `launchShowDuration: 0` to the circular loading spinner in `index.html` and `LifeLoader.tsx`), solid `<layer-list>` fallback (`drawable/splash.xml`), and monochrome status-bar notification icon (`ic_stat_lifeos`). `otaUpdater.ts` shall read only the Android manifest on Android, never the iOS one (see FR-ANDROID-OTA-001). `versionName` and `versionCode` in `android/app/build.gradle` shall derive from `package.json`.

#### FR-AND-009: Android Material 3 Shell, Native Gestures, Dashboard Parity, Haptics & Local Notifications
The Android build (`mode=android`, falling back `.android` → `.ios` → `.web`) shall start from `App.ios.tsx` (with its Android integrations) and use `AppShell.android.tsx` (Material 3 64dp Top App Bar, 80dp Navigation Bar with 64×32dp animated active indicator pill, Modal Navigation Drawer, Quick Create Bottom Sheet), `PullToRefresh.android.tsx`, `SwipeableRow.android.tsx`, `Button.android.tsx`, `m3Ripple.ts` (Material 3 touch ripples; not currently installed), `MainActivity` WebView `OVER_SCROLL_NEVER`, and `DashboardQuickView.android.tsx` matching the compact mobile iOS Dashboard layout (omitting the desktop/web Hadith and Azkar top banners). It shall declare `POST_NOTIFICATIONS`, `VIBRATE`, `SCHEDULE_EXACT_ALARM`, `RECEIVE_BOOT_COMPLETED`, and `android:enableOnBackInvokedCallback="true"`, create Android notification channels (`lifeos-tasks`, `lifeos-habits`, `lifeos-prayers`, `lifeos-events`, `lifeos-general`), resolve `usePushNotifications.android.ts` onto Capacitor `LocalNotifications`, and trigger native haptics (`triggerHaptics` with Android vibrate fallback) on navigation, optimistic mutations, swipes, and pull-to-refresh.

#### FR-DL-005: InBody Sync Integration
Supabase Edge Function shall sync InBody data from external APIs.

#### FR-DL-006: Screen Time Upload Integration & Unified Device Sync Hub
Supabase Edge Functions shall parse and ingest screen time data from external trackers, the Browser Extension, Chronos PC trackers, and native Android WorkManager workers. The frontend (`DeviceSyncHub` in `src/components/integrations/DeviceSyncHub.tsx`, mounted in Settings `#settings-shortcuts`, Screen Time empty states, and Setup Wizard Step 3) shall provide:
- **Browser Extension 1-Click Auto-Pairing**: Automatic session sync via `lifeos_extension_sync` in `localStorage` and `window.postMessage` (`LIFEOS_EXTENSION_PING`, `LIFEOS_EXTENSION_PAIR_REQUEST`) bridged through `extension/content.js` and `extension/background.js`, eliminating manual Project ID, User ID, and token entry.
- **Windows / Linux Chronos Zero-Edit Setup**: Downloadable pre-filled `chronos.config.json` and 1-line PowerShell / Bash setup commands embedding the active `user_id`, Supabase URL, and anon key.
- **iPhone / Watch Personalized Shortcuts & Android Native Controls**: Pre-filled `user_id` shortcut URLs on iOS and native `LifeOSAndroidBridge` permission/status/sync actions (`requestUsageStatsPermission`, `requestPermissions({ permissions: ['sms'] })`, `triggerScreenTimeSyncNow`) on Android.

#### FR-DL-007: Sleep Data Upload Integration
Supabase Edge Functions shall parse and ingest sleep data from Chronos and other formats.

#### FR-DL-008: Reminder Sync Integration
Supabase Edge Function shall sync iOS reminders/tasks via external API.

#### FR-DL-009: Calendar Feed Token
The system shall generate secure tokenized URLs for iCal calendar feeds.

#### FR-DL-010: Automated Task Creation Webhook Integration
Supabase Edge Function (`create-task`) shall accept automated POST requests from iOS Mail Automations, Apple Shortcuts, and external webhooks to create tasks with intelligent parsing of subject, body, due date/time, priorities, lists, subtasks, and tags.

#### FR-DL-012: Automated Note Ingestion Webhook
Supabase Edge Function (`ingest-note`, `verify_jwt = false`) shall accept `POST` requests authenticated via `Bearer <INGEST_TOKEN>` and store social saves/phone shares (`facebook_saved`, `instagram_saved`, `phone_share`) into the single-owner (`INGEST_USER_ID`) Notes `Inbox` folder (auto-creating the folder with concurrent-insert fallback if missing), deduplicated via the `src:<source>:<external_id>` tag.

#### FR-DL-011: Google Analytics Model Context Protocol (MCP) & Deep Telemetry Integration
The system shall support the official Google Analytics Model Context Protocol server (`googleanalytics/google-analytics-mcp`), exposing Google Analytics 4 Admin and Data API tools over standard input/output (stdio JSON-RPC). The system shall provide automated environment isolation (`tools/google-analytics-mcp/.venv`), automated setup (`tools/google-analytics-mcp/setup.sh`), environment variable resolution (`scripts/run-google-analytics-mcp.sh`), protocol diagnostics (`scripts/test-google-analytics-mcp.py`), and a CLI query client (`scripts/query-google-analytics.mjs`) compatible with Antigravity, Claude Code, and Cursor. Furthermore, the web application shall deeply integrate Google Analytics 4 (`G-E33S655RMQ`) via `gtag.js` in `index.html`, automated client-side route transition tracking via `<GoogleAnalyticsTracker />`, user ID session attribution via `useAuth()`, domain event helpers in `src/lib/gtag.ts`, and automated credentials linking and property provisioning via `scripts/setup-ga4-property.py` (`pnpm analytics:link`).

#### FR-TOUR-001: Opt-In Introductory Feature Tour & Interactive Tips
The application shall provide an opt-in 6-step guided tour using `react-joyride` triggered via **"Take 30s tour"** (`restartTour()`), gated on `isRemoteUiSettingsReady` and `location.pathname === '/dashboard'`, with viewport-specific selectors (`isMobile` checks preventing hidden desktop sidebar matches) and visibility filtering. The tour shall sequentially spotlight:
1. Spiritual anchor banners (`[data-tour="spiritual-banners"]`)
2. 24-hour day progress timeline (`[data-tour="day-progress"]`)
3. Core quick metrics cards (`[data-tour="metric-cards"]`)
4. Due today checklist & prayer action stream (`[data-tour="due-today"]`)
5. Cognitive brain dump AI capture (`[data-tour="brain-dump"]` on desktop or `[data-tour="mobile-brain-dump"]` on mobile)
6. LifeOS module navigation & Settings (`[data-tour="sidebar-nav"]` / `[data-tour="mobile-nav"]`, falling back to `[data-tour="settings-nav"]` / `[data-tour="mobile-menu"]`)
Completion/skip status (`hasCompletedTour`) shall be persisted to `useUIStore`. Users shall be capable of launching or restarting the tour at any time via the Getting Started checklist, Setup Wizard Step 3, or Settings.

---

### 3.19 AI Assistant & Copilot

#### FR-AI-001: Model API Call Execution & Native Transport
The system shall communicate with configured AI models via direct native HTTPS calls using `CapacitorHttp` on mobile/iOS with browser-standard User-Agent and headers (completely bypassing CORS and eliminating external proxy hops), or via the local/serverless `/api/ai` proxy on web browsers.

#### FR-AI-002: Dynamic Context Aggregation
The system shall compile user-scoped tasks, habits, recent notes, calendar events, financial transactions, and wellness statistics (sleep metrics, screentime, health scans) as Markdown text to feed into the AI system prompt.

#### FR-AI-003: Ingestion Toggles
The system shall allow users to select which data sources (Tasks, Calendar, Habits, Notes, Finance, Health) are sent to the AI router.

#### FR-AI-004: Quick Action Parsing
The system shall parse structured action tags in the AI response (e.g. `[ACTION:create_task|...]`, `[ACTION:create_event|...]`, `[ACTION:create_note|...]`, `[ACTION:create_transaction|...]`) and hide them from the chat bubble text.

#### FR-AI-005: Interactive Action Execution
The system shall render parsed action items as Action Cards with check/execution buttons linked to Supabase database mutations (e.g., creating tasks or calendar events).

#### FR-AI-006: Analysis Templates
The system shall provide quick templates ("Plan My Day", "Health Coach", "Expense Audit", "Notes Synthesizer") to start pre-configured chat queries.

#### FR-AI-007: Onboarding & Setup Redirects
If AI is disabled or keys are missing, the system shall block the chat view and display instructions redirecting to the settings screen.

#### FR-AI-008: Voice Dictation Ingestion
The system shall support recording and transcribing user voice dictation in Arabic/English dialect and passing it as the initial prompt to the AI Assistant.

#### FR-AI-009: Dashboard voice shortcut
The system shall provide a voice assistant option directly inside the floating quick action menu (FAB) on the Dashboard, rendering a premium recording indicator overlay and routing the transcript to `/chat` on completion.

#### FR-AI-010: AI Visibility Toggle Rules
When the AI Integration setting (`aiEnabled`) is disabled, the system shall dynamically hide all AI-related entrypoints, shortcuts, icons, and menus (including the Sidebar link, the Quick Add mic icon, the Dashboard FAB voice assistant, the row context voice dictate menu, and the Analytics AI coach card) to ensure all AI functionality disappears from the UI.

#### FR-AI-011: Analytics AI Hints
The system shall include an AI Coaching & Insights panel inside the Analytics Overview tab. This panel shall pass the range's computed metrics and mathematical Pearson correlation coefficients (across sleep, screen time, tasks, habits, and expenses) to the AI service on-demand to generate highly useful, mathematically grounded, and actionable suggestions.

#### FR-AI-012: Multi-Model Fallbacks & Cascading Queue
The system shall support cascading through prioritized candidate models across Dahl Inference API and Bynara API Router whenever a model encounters HTTP 429 (Rate Limit), HTTP 402, HTTP 404, HTTP 5xx, or network timeouts.

#### FR-AI-013: Model Health Tracking & Cooldown Penalty (Neglect)
The system shall maintain a persistent health ledger for all LLMs in localStorage. When a model fails with HTTP 429, it shall be placed in a timed cooldown state (5-30 minutes) and neglected in future request candidate queues until the cooldown expires.

#### FR-AI-014: Best Model Caching & Self-Healing
The system shall automatically record the fastest, most reliable model upon successful completion, storing it as the primary active model for subsequent requests. When cooldown timers expire, neglected models shall automatically self-heal and re-enter the eligible pool.

#### FR-AI-015: Chat & Thread Timestamps
The system shall display a human-readable timestamp on every chat message (`h:mm a`) and on every saved thread in the Chat History sidebar (time-only for threads updated today, `MMM d, h:mm a` for older threads), so users can tell when a conversation or message occurred.

#### FR-AI-016: Upstream Error Sanitization
When an AI provider or gateway returns a non-JSON error body (e.g. an HTML error/timeout page from an intermediary proxy), the system shall detect and discard the raw HTML rather than surfacing it as the failure message, since chat content is rendered through a markdown-to-HTML pipeline and raw HTML would otherwise inject foreign markup into the page and corrupt its styling.

#### FR-AI-015: Model Diagnostics & Health Inspector
The system shall provide a model benchmarking interface in Settings to run ping tests across all catalog models, displaying latency, success counts, failure counts, and live cooldown timers.

---

### Privacy, Consent and Account Deletion
- The system shall serve `/privacy`, `/terms` and `/delete-account` without sign-in.
- The web landing page footer, sign-in/sign-up pages and account settings shall link to `/privacy` and `/terms`.
- On Android the system shall obtain affirmative consent through a full-screen disclosure before requesting SMS, usage or health access and before sending data to an AI provider.
- The system shall not send analytics events for transactions imported from SMS by the Android app.
- Account deletion shall remove the user's stored image attachments before deleting the account.

## 4. Non-Functional Requirements

### 4.1 Performance

#### NFR-PERF-001: First Contentful Paint
The application shall render the first contentful paint within 1.5 seconds on a 4G connection.

#### NFR-PERF-002: Route Transition
Route transitions shall complete within 300ms on average.

#### NFR-PERF-003: Animation Frame Rate
All UI animations shall run at 60fps (task-enter, modal-slide, checkmark-draw).

#### NFR-PERF-004: Query Staleness
React Query cached data shall be considered stale after 15 minutes, triggering background refetch.

#### NFR-PERF-005: Garbage Collection
React Query shall retain unused cache entries for 24 hours before garbage collection (supporting offline cache durability).

#### NFR-PERF-006: Bundle Size
The production JavaScript bundle shall be optimized with code splitting, tree-shaking, and lazy loading of route components.

#### NFR-PERF-007: Image Optimization
All uploaded/ingested images shall be automatically optimized; static assets shall support WebP/AVIF where possible.

#### NFR-PERF-008: Precaching Limits
Service Worker precaching shall exclude files larger than 3MB and glob patterns `favicon.svg`, `sw.ts`.

#### NFR-PERF-009: Optimistic Interactions
Toggle actions (completing tasks, logging habits, and backlog prayer status updates) shall apply state transitions client-side immediately (within 50ms), and execute Supabase mutations in the background. If mutations fail, client-side state shall rollback to its previous state.

### 4.2 Reliability & Availability

#### NFR-REL-001: PWA Offline Support
The application shall function as a standalone PWA with offline navigation and cached assets.

#### NFR-REL-002: Service Worker Update
The PWA shall check for service worker updates on load and app visibility changes, throttled to 30-second intervals.

#### NFR-REL-003: Update Reload Guard
Service worker updates shall trigger page reload, guarded against infinite reload loops via sessionStorage debounce.

#### NFR-REL-004: OTA Updates (iOS and Android)
The iOS and Android apps shall check for and apply Capacitor OTA updates on app startup.

#### NFR-REL-005: API Retry Logic
Failed network requests shall retry up to 2 times (excluded when offline).

#### NFR-REL-006: Graceful Degradation
When Supabase is unreachable, the app shall display cached data and queue mutations for later sync.

#### NFR-REL-007: Error Boundaries
Critical UI errors shall be caught by React error boundaries with fallback UI.

### 4.3 Security

#### NFR-SEC-001: Row-Level Security
All Supabase tables shall enforce RLS policies ensuring data isolation between users.

#### NFR-SEC-002: Token-Based Auth
All API requests shall include valid JWT Supabase auth tokens.

#### NFR-SEC-003: Secure Config Storage
No secrets (Supabase keys, tokens) shall be committed to source control. Environment variables shall be used.

#### NFR-SEC-004: iCal Token Security
Calendar feed URLs shall include cryptographically random tokens preventing unauthorized access.

#### NFR-SEC-005: XSS Prevention
User-generated content (task descriptions, notes, event titles) shall be sanitized before rendering.

#### NFR-SEC-006: CSRF Protection
Supabase auth requests are inherently protected by JWT; custom API routes shall validate request origins.

#### NFR-SEC-007: Password Requirements
Signup password shall require minimum 8 characters with at least one uppercase, one lowercase, and one number.

#### NFR-SEC-008: Privacy Mode
Sensitive financial data shall support blur-on-render with hover-to-reveal for public screen protection.

#### NFR-SEC-009: Session-Aware Request Deduplication
The client-side API egress limiter (`src/lib/api-limiter.ts`) shall key its in-flight request deduplication cache by the request's `Authorization` header in addition to method, URL, and body, so that two different authenticated sessions hitting the same REST endpoint within the dedupe window can never be handed each other's cached response. The system shall also flush this cache on every sign-in, sign-out, and detected account switch (`clearAllUserDataCache`), preventing any residual cross-account data leakage on the same device.

### 4.4 Scalability

#### NFR-SCL-001: Horizontal Scaling
Vercel serverless functions and Supabase shall scale horizontally with user load.

#### NFR-SCL-002: Database Indexing
All frequently queried columns (user_id, date, created_at) shall be indexed in PostgreSQL.

#### NFR-SCL-003: Edge Function Limits
Supabase Edge Functions shall complete within regional timeout limits (default 150s).

#### NFR-SCL-004: Batch Processing
Offline queue replay shall support batch processing to reduce API call volume.

### 4.5 Usability

#### NFR-USE-001: Zero UI Tax
All CRUD operations shall be accessible within 2 clicks/taps via a consistent "details sheet" pattern.

#### NFR-USE-002: Keyboard Shortcuts
The application shall support keyboard navigation and shortcuts (global Ctrl/Cmd+Enter to submit forms).

#### NFR-USE-003: Touch Targets
All interactive elements on touch devices shall have minimum 25px touch targets (Apple HIG).

#### NFR-USE-004: Prevent iOS Zoom
All input fields on mobile shall use font-size >= 16px to prevent iOS zoom-on-focus.

#### NFR-USE-005: Theme Consistency
The application shall maintain consistent theming across all pages with no FOUC (inline theme script in HTML head). Tailwind CSS v4's `@custom-variant dark (&:where(.dark, .dark *));` shall bind dark styling directly to the document root `<html class="dark">` class rather than OS media queries, ensuring that user theme selections (Light, Dark, System) apply consistently across all modal sheets, sub-views, and standalone widgets (`HabitStatsModal`, `WeeklyPlanner`, `KhatmahPlannerView`, `AudioPlayerBar`, `QuranReaderView`).

#### NFR-USE-006: Loading States
All async data fetching and route loading states shall display unified loading indicators via `Spinner` and `SectionLoader` (`src/components/ui/Spinner.tsx`), including `LoadingScreen` and section/widget loading gates.

#### NFR-USE-007: Native Feel (iOS)
iOS builds shall feel native with liquid glass effects, haptic feedback, keyboard-aware layout, and safe area handling.

#### NFR-USE-008: Feedback on Actions
All user actions (task completion, habit log, transaction save) shall provide immediate visual and haptic feedback.

#### NFR-USE-009: Unified Section Geometry, Module Titles, Add Actions & Transitions
Primary application routes shall share consistent container framing (`w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12`), unified plain headers via `PageHeader` (`src/components/ui/PageHeader.tsx`, matching Finance's `text-3xl font-bold tracking-tight` title without icon boxes, divider bars, or nav-card wrappers), unified icon-only `+` primary add buttons via `AddButton` (`src/components/ui/AddButton.tsx`, excluding the Dashboard Quick Add FAB), equal-height dashboard summary rows (`h-full` + `items-stretch`), rounded `Xh Ym` progress/chart tooltips, `--color-*` chart token legibility across themes, balanced Analytics Overview KPI grids (`Net Cash Flow` pairing with `Total Income`), and uniform section transitions (`.section-slide-in` at `200ms cubic-bezier(0.22, 1, 0.36, 1)` with subtle vertical entrance and `prefers-reduced-motion` support).

### 4.6 Maintainability

#### NFR-MNT-001: TypeScript Strict Mode
The application shall use TypeScript strict mode with `noUnusedLocals`, `noUnusedParameters`, and `noUncheckedSideEffectImports`.

#### NFR-MNT-002: Platform Abstraction
Platform-specific code (iOS, web, Android, desktop) shall be isolated via Vite's `.platform` resolution plugin avoiding conditional logic in shared code.

#### NFR-MNT-003: Monorepo Structure
Workspace packages (`lib/api-client-react`, `lib/api-spec`, `lib/api-zod`, `lib/db`) shall maintain clear boundaries and independent versioning.

#### NFR-MNT-004: Test Coverage
All utility functions and complex components shall have associated `.test.ts` or `.test.tsx` files.

#### NFR-MNT-005: Code Linting
All source code shall pass ESLint with recommended TypeScript, React Hooks, and React Refresh configurations.

#### NFR-MNT-006: Documentation
Each source file shall be documented in `CODEBASE_DOCUMENTATION.md` with purpose, functions, and line counts.

### 4.7 Portability

#### NFR-PORT-001: Browser Support
Web builds shall support Safari 13+, Chrome 80+, Firefox 75+, Edge 80+.

#### NFR-PORT-002: iOS Legacy Support
An iOS 6 lite mode shall provide basic HTML access for legacy devices.

#### NFR-PORT-003: Cross-Platform Build
The same React codebase shall build for web, iOS, and desktop via platform-specific Vite configurations.

#### NFR-PORT-004: Database Portability
SQLite (browser) and PostgreSQL (server) shall share compatible schema definitions via Drizzle ORM.

### 4.8 Accessibility

#### NFR-ACC-001: Semantic HTML
All components shall use semantic HTML elements (`<button>`, `<nav>`, `<main>`, `<article>`) with appropriate ARIA roles.

#### NFR-ACC-002: Focus Management
Modals and sheets shall trap focus, maintain focus order, return focus on close, and verify that backdrop dismissal only triggers when both pointer press and release originate on the backdrop (`Modal`, `DetailsSheet`, `ConfirmSheet`, `TasbihCounterModal`). Global `:focus-visible` styles in `App.css` use radius-following `box-shadow` rings rather than square `outline` strokes so rounded controls and inputs (such as Task title inputs) preserve rounded focus rings.

#### NFR-ACC-003: Color Contrast
All text shall meet WCAG AA contrast ratios (4.5:1 for normal text, 3:1 for large text) in both light and dark themes.

#### NFR-ACC-004: Keyboard Navigation
All interactive elements shall be fully operable via keyboard alone.

#### NFR-ACC-005: Screen Reader Labels
All icon buttons and non-text controls shall have descriptive `aria-label` attributes.

#### NFR-ACC-006: Web Build Automated Checks
The web build shall have zero axe-core WCAG 2.0/2.1 A and AA violations on the dashboard, tasks, habits, calendar, notes, settings, screen time, finance and azkar routes in both light and dark themes, with one known exception: `meta-viewport` (pinch zoom is disabled in the shared `index.html`).

#### NFR-ACC-007: Class-Based Dark Variant
`src/index.web.css` shall define `@custom-variant dark (&:where(.dark, .dark *));` so `dark:` utilities follow the app theme (`html.dark`) and not the OS color scheme. The iOS stylesheet and `index.css` define the same variant.

#### NFR-ACC-008: Minimum Text Size
Web UI text shall be at least 12px (`text-caption`). Secondary text colors shall use `ink-2` / `ink-3` (or the light-theme `muted-foreground`, 5.5:1 on the secondary surface) so they meet NFR-ACC-003.

---

## 5. External Interface Requirements

### 5.0 Desktop Application Requirements
- **FR-DESKTOP-001:** Google sign-in and account linking shall open in the system browser and return to the app through `lifeos://auth/callback`.
- **FR-DESKTOP-002:** AI requests and calendar subscriptions shall be sent by the desktop shell rather than through the web server proxy.
- **FR-DESKTOP-003:** Links that open a new window shall open in the system browser, and downloads shall be saved to the Downloads folder under a name that does not overwrite an existing file.
- **FR-DESKTOP-004:** At startup a release build shall check `latest.json` on the latest GitHub release, offer to install a newer version, and accept only packages signed with the update key.
- **FR-DESKTOP-005:** A version tag shall build Windows and Linux packages and add them, with the update manifest, to that tag's GitHub release without removing files other workflows attached.

### 5.1 User Interfaces
- **Web:** Responsive SPA with PWA manifest, installable on mobile/desktop
- **iOS:** Native wrapper via Capacitor with WebView rendering, native status bar, keyboard handling, and push notifications
- **Desktop:** Tauri application (`src-tauri/`) for Windows (MSI, NSIS) and Linux (`.deb`, AppImage) running the web screens, with a system tray, hide-on-close, a single instance and the `lifeos://` link scheme. On Linux the window is undecorated: an in-page title bar following GNOME's button layout and edge resize handles are shown on every screen, backdrop blur is disabled, and microphone and location requests are granted.

### 5.2 Hardware Interfaces
- **iOS:** Camera/Photos (for profile), Haptics, Push Notifications, Local Notifications, Badge, Deep Links
- **Desktop:** System notifications, microphone, location, Downloads folder, clipboard

### 5.3 Software Interfaces
| Interface | Technology | Purpose |
|-----------|-----------|---------|
| Supabase Client | `@supabase/supabase-js` | Auth, database queries, realtime subscriptions |
| Supabase Edge Functions | Deno/TypeScript | Notifications, SMS parsing, data sync, calendar feeds |
| Vercel API Routes | TypeScript/Vercel | Cron jobs, proxy, calendar task feeds |
| Bynara AI Router | Fetch API | OpenAI-compatible endpoint for tasks NLP, notes tools, receipt parsing, and wellness coaching |
| iCal Parser | Custom | Parse external calendar subscriptions |
| Adhan Library | `adhan` npm | Islamic prayer time calculation |
| Date Utilities | `date-fns` | Date formatting, manipulation, parsing |
| Charts | `recharts` | Analytics visualizations |
| React Query | `@tanstack/react-query` | Server state management, caching, synchronization |
| Zustand | `zustand` | Client state management with persistence |
| Push API | Web Push/VAPID | Browser push notifications |

### 5.4 Communication Interfaces
- **HTTPS:** All API calls over TLS 1.2+
- **WebSockets:** Supabase realtime for live data updates
- **Push Protocol:** VAPID for web push, APNs for iOS push

---

## 6. Data Requirements

### 6.1 Data Models
The system manages the following core entities (as defined in `src/types/schema.ts`):

#### User & Auth
- `users` (Supabase Auth managed)
- `user_app_settings` — theme, accent, nav order, widget visibility, targets

#### Tasks
- `tasks` — title, description, due_date, due_time, priority, recurrence, list_id, tag_ids, completed, archived
- `task_lists` — name, order, color
- `tags` — name, color

#### Habits
- `habits` — name, description, frequency, type, color, detox_config, archived
- `habit_logs` — habit_id, date, value, duration, status

#### Calendar
- `calendar_events` — title, date, time, timezone, location, recurrence, type, description
- `ical_subscriptions` — url, name, last_synced

#### Finance
- `transactions` — amount, category, description, date, time, direction, bank_id, type
- `user_banks` — name, icon, order
- `investment_accounts` — name, type, balance
- `investment_transactions` — account_id, amount, type, date

#### Health
- `inbody_scans` — weight, bmi, skeletal_muscle, body_fat, visceral_fat, bmr, date
- `body_measurements` — date, waist_cm, chest_cm, arm_cm, thigh_cm
- `sleep_sessions` — start_time, end_time, quality, score
- `sleep_stages` — session_id, type, start_time, end_time

#### Screen Time
- `screentime_app_stats` — app_name, category, duration, sessions, switches, date
- `screentime_website_stats` — domain, duration, sessions, date
- `screentime_daily_summaries` — date, total_duration, total_sessions, total_switches

#### Prayer
- `prayer_habits` — prayer_name, notification settings
- `prayer_logs` — prayer_name, date, status
- `prayer_notification_settings` — prayer_id, offset, sound, enabled

#### Notes
- `notes` — title, body, folder_id, created_at
- `note_folders` — name, order

#### Points
- `points_transactions` — user_id, amount, reason, date
- `custom_rewards` — name, cost, icon, color

#### Focus
- `focus_sessions` — task_id, start_time, end_time, duration, phase

### 6.2 Data Persistence
- **Primary:** Supabase PostgreSQL (cloud-synced)
- **Offline Queue:** IndexedDB (`lifeos_offline_queue` store)
- **Cache:** localStorage (React Query persisted cache, UI store state)
- **PWA Assets:** Service Worker CacheStorage (JS, CSS, HTML, icons, fonts)

### 6.3 Data Retention
- Deleted habits are soft-deleted (archived flag) to preserve historical data.
- Offline queue entries are removed after successful replay.
- React Query cache expires after 7 days.
- Analytics data is aggregated from raw tables; raw data retained per user preference.

### 6.4 Data Migration
- Zustand UI store uses migration functions to handle schema changes across app versions.
- Supabase database migrations managed via Supabase CLI.

---

*End of Software Requirements Specification*

### iOS UI conventions (Capacitor build)

The iOS build (`pnpm build:ios`) is styled to feel native and is driven mostly from `src/index.ios.css`, which only applies in `mode=ios`, so shared screens are restyled without touching the web or desktop builds.

- **Colors:** Apple system color tokens (`systemBackground`, `secondarySystemBackground`, `separator`, `systemBlue`, `systemRed`). Accent themes tint only controls (`primary`, `accent`, `ring`), not surfaces. `dark:` utilities follow the in-app theme (`html.dark`).
- **Shape:** one radius scale (8 chips, 12 controls, 20 cards, 28 sheets). `.liquid-glass-card` is a solid grouped surface; glass is reserved for the tab bar, headers and sheets. Bordered boxes nested in cards render as plain inset fills.
- **Touch:** controls under 44pt get an invisible tap-area extension on coarse pointers (not between tightly packed controls); every button has a pressed state; hover-only controls stay visible; inputs are 16px; checkboxes render as iOS switches.
- **Text:** `font-black/extrabold` render as 700, sub-11px text renders as 11px, uppercase and wide tracking render as normal case, light-mode pastel text colors are darkened.
- **System UI:** `window.alert` is replaced by a bottom toast (`src/lib/iosToast.ts`); `LiquidTabBar` shows labels; on `/quran` the tab bar stays and the play button sits beside it (FR-QURAN-DOCK-001).
- **Accessibility:** reduced motion and reduced transparency are honored globally.

### App-Wide Localization & RTL (`en` / `ar` / `ar-EG`)

- **FR-I18N-001 (Language Selection & Sync):** The system shall support `'en'` (English), `'ar'` (Modern Standard Arabic), and `'ar-EG'` (Egyptian Arabic) in `useUIStore.language`, normalized and synced across devices via `src/lib/userAppSettings.ts`, and surfaced via `LanguageSelector` in `Settings.web.tsx` and `Settings.ios.tsx` as well as the public/auth pages (`src/components/landing/i18n.ts`).
- **FR-I18N-002 (Global RTL & Typography):** Selecting `'ar'` or `'ar-EG'` shall set `<html dir="rtl" lang="...">`, apply Cairo Arabic typography and normal letter spacing (`src/styles/rtl.css`), mirror directional controls (back arrows, swipe rows, portaled FABs), and isolate emails, URLs, numbers, and code blocks in LTR.
- **FR-I18N-003 (Whole-UI Translation):** `src/lib/i18n/` (`dictionaries.ts`, `phraseMap.ts`, `onboardingCopy.ts`, `index.ts`) and `src/components/I18nSync.tsx` shall translate typed keys (`t()`), the per-area phrase files in `src/lib/i18n/phrases/*.json` (loaded only outside English; whole strings, `{0}` templates, and case-insensitive matches for multi-word strings), weekday/date formatters (`formatWeekdayShort`, `formatMonthDay`), Setup Wizard flows (including the interactive Qadaa age/gender/4-madhhab/daily-capacity calculator), prayer statuses (`Prayed` → `صليت`), and exact-match UI strings/patterns across all screens without mutating user-entered data, code blocks, or Quranic text.
- **FR-AND-015 (Android Soft Keyboard Modal Lift):** `useAndroidKeyboardInset` (`src/hooks/useAndroidKeyboardInset.ts`) shall lift bottom-sheet modals (`Modal.tsx`, including `BrainDumpModal`) cleanly above the Android soft keyboard using overlay `paddingBottom: var(--keyboard-height)` while zeroing `--modal-safe-bottom` and skipping offset whenever the layout viewport already shrank via `adjustResize`.

### Lockscreen Actions, Swap Upgrades, Yearly Wrap & Layout Fixes
- **FR-NOTIF-LOCK-001 (Cross-Platform Lockscreen Done/Skip):** Tasks, habits, and prayers shall expose **Done** and **Skip** notification actions across Android (`LockscreenReminderReceiver` + `LockscreenActionReceiver` + `LockscreenActionWorker` + `NativeSession`), iOS (`LifeOSLockscreenNotificationHandler` + `LifeOSKeychainStore` + `LifeOSNativeSession` + `LifeOSIosBridgePlugin`), Web Push (`src/sw.ts` + `useNotificationUrlAction`), and Desktop (`useDesktopLocalNotifications` + `AppShell.web.tsx`), backed by `habit_logs.skipped` and `public.perform_notification_action`. Completed native background actions are drained on resume (`AndroidNotifications.tsx`) to refresh React Query caches.
- **FR-HLTH-SWAP-001 (Specific Exercise Substitution):** `muscles.ts` and `exerciseDb.ts` (`groupedAlternativesFor`, `targetRegionFor`) shall classify primary muscle sub-regions (e.g., `upper`/`mid`/`lower` chest, `front`/`side`/`rear` shoulders, arm/back/leg/core heads). `ExerciseAlternatives.tsx` shall default to exact target-area substitutes with an explicit toggle to expand to the full primary muscle, and `WorkoutSection.tsx` shall filter the inline quick-swap dropdown to same-muscle exercises.
- **FR-HLTH-MEAL-001 (Expanded Meal Swap):** `mealTemplates.ts` and `mealGen.ts` (`generateAllMeals`, `categorizeMeal`, `toSwapPortion`) shall provide `>= 20` fitted alternatives across normal, high-calorie, low-calorie, and allergen-restricted meals, plus search, category filter chips, pagination, shuffle, and macro-role inference for custom foods in `MealSwapModal.tsx`.
- **FR-ANL-WRAP-001 (Yearly Wrap):** `/yearly-wrap` and `/yearly-wrap/:year` (wired in `App.web.tsx`, `App.ios.tsx`, `androidNav.ts`, `Analytics.tsx`, and `DashboardAnnualReview.tsx`) shall render `YearlyWrap.tsx` backed by `analytics_yearly_wrap(target_year)` (`useYearlyWrap.ts`) across Tasks, Habits, Prayers, Workouts, and Quran with Story/Overview modes and PNG poster export/share (`yearlyWrapCard.ts`).
- **FR-UI-FIX-001 (Bio-Metrics & Brain Dump):** `TodayView.tsx` shall render a single `Take off day` button paired symmetrically with `Change this day` in one row (`grid auto-cols-fr grid-flow-col`), and `BrainDumpModal.tsx` (`[data-nowrap-tabs]` in `src/index.ios.css`) shall keep tab labels and numeric badges single-line on narrow viewports.

#### FR-FIN-ACC-001: Registered Banks, Cards and One Account Spelling
Settings › Bank accounts shall let the user create banks and register each card or account by its last digits (`user_banks.accounts`, stored `****dddd`). The transaction form shall choose bank and card/account from these lists (plus numbers the ledger already found) and shall not accept typed numbers. `normalizeAccountLabel` (`src/lib/finance/accountFormat.ts`) shall write every number as `****dddd` (two numbers joined by `/`; mobile numbers left whole) and `analyzeLedger` shall apply it on read. A stored row without a bank shall be placed at the bank that owns its card number. Promotional messages (`isPromotionalMessage`) shall never become transactions.
