# lifeOS — Product Requirements Document (PRD)

**Version:** 1.0.0  
**Status:** Active Development  
**Scope:** Complete product specification for lifeOS, the personal life operating system.

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [Product Vision](#2-product-vision)
3. [Target Users](#3-target-users)
4. [Product Principles](#4-product-principles)
5. [Feature Domains](#5-feature-domains)
6. [User Journeys & Use Cases](#6-user-journeys--use-cases)
7. [Feature Specifications](#7-feature-specifications)
8. [Platform Strategy](#8-platform-strategy)
9. [Design & UX Requirements](#9-design--ux-requirements)
10. [Gamification & Engagement](#10-gamification--engagement)
11. [Monetization (Future)](#11-monetization-future)
12. [Success Metrics](#12-success-metrics)
13. [Release Roadmap](#13-release-roadmap)
14. [Appendix A: Entity Definitions](#appendix-a-entity-definitions)
15. [Appendix B: Notification Matrix](#appendix-b-notification-matrix)
16. [Appendix C: Platform Comparison](#appendix-c-platform-comparison)

---

## 1. Executive Summary

**lifeOS** is a unified personal operating system that consolidates task management, habit tracking, calendar scheduling, financial monitoring, health tracking, digital wellbeing, and cross-domain analytics into a single cohesive dashboard. Rather than forcing users to context-switch between 5-10 separate apps, lifeOS provides one home where **intent** (plans) and **evidence** (actuals) coexist, enabling a tight feedback loop for continuous self-improvement.

**Key Differentiators:**
- **Unified Execution:** Tasks, habits, schedule, and metrics under one roof
- **Tighter Feedback Loop:** Plan → Execute → Review Trends → Adjust
- **Zero UI Tax:** Consistent "details sheet" pattern for lightning-fast CRUD
- **Data Ownership:** User-scoped analytics, strict auth, self-hosted Supabase option
- **Multi-Platform:** Web/PWA, iOS (Capacitor), Desktop (Tauri), all from one React 19 codebase

---

## 2. Product Vision

> "An OS for your life where your intent and your evidence live together. Iterate on your routines with the same clarity, precision, and ease you use to ship high-quality software."

### North Star
A person opens their phone first thing in the morning and sees exactly what they need to know for the day: tasks due, habits to track, prayer times, sleep quality from last night, spending yesterday, and screen time patterns. They act, log, and move on — all in under 2 minutes. On Sunday evening, they review a generated weekly report that surfaces insights they'd never have noticed manually.

### 10-Year Vision
As lifeOS accumulates years of personal data, it becomes a genuine "operating system" for life decisions: predicting burnout before it happens, suggesting optimal sleep windows based on historical performance, automatically adjusting budgets based on income patterns, and surfacing habit correlations that unlock breakthroughs.

---

## 3. Target Users

### Primary Persona: **The Intentional Optimizer**
- Age 22-40, tech-savvy, values data-driven self-improvement
- Currently uses 4-8 separate apps for productivity, finance, health, and spirituality
- Frustrated by context switching, data silos, and subscription fatigue
- Wants one unified view of their life data
- Willing to invest time in setup for long-term payoff

### Secondary Persona: **The Muslim Professional**
- Needs prayer time tracking integrated with daily schedule
- Wants to track prayer consistency alongside work habits
- Values halal financial tracking with bank SMS automation
- Seeks spiritual accountability through streak tracking and notifications

### Tertiary Persona: **The Health-Focused Achiever**
- Tracks sleep, fitness, body composition (InBody)
- Wants correlations between sleep quality and daily productivity
- Uses screen time data to protect deep work
- Needs all health metrics in one place with trend visualization

---

## 4. Product Principles

### P1: One Home for Execution
No module shall require leaving the app. Every domain (tasks, habits, finance, etc.) is first-class and feels native to the core experience.

### P2: Evidence Before Opinion
The app surfaces actual data trends before making suggestions. Reports show what happened before recommending what to change.

### P3: Zero UI Tax
Every CRUD operation takes ≤2 taps/clicks. Consistent patterns (detail sheets, command palette, global shortcuts) across all modules.

### P4: Respect the User's Attention
Notifications are smart, batched, and actionable. Quiet hours are honored. The app never pings for engagement — only for relevance.

### P5: Privacy as Default
All data is user-scoped via RLS. No analytics tracking without consent. Privacy mode for financial data in public spaces.

### P6: Offline is Normal
The app works without connectivity. Sync happens silently when online. Users never lose data due to network issues.

### P7: Platform Native Feel
Web feels like a premium web app. iOS feels native with haptics, gestures, and safe areas. Desktop feels like a desktop app with PiP and keyboard shortcuts. The iOS app uses the bundled Cairo font and its top bar colour fills the area around the notch.

### P8: Progressive Disclosure
Simple by default, powerful by choice. Beginners see basic views. Power users unlock advanced features through settings and shortcuts.

---

## 5. Feature Domains

### 5.1 Command Center (Dashboard)
**Purpose:** Bird's-eye view of the user's life. The landing page after login.

- **Quick View Mode:** Today's timeline (tasks due, habits scheduled, events, prayer times) with countdowns and quick actions. Supports an anchored right-click context menu on desktop portaled directly to document body to accurately open on the entry clicked (for tasks, habits, events, prayers, completed items) with actions for Open/Insights, toggle completion, copy title, wont-do, and delete.
- **Quick View Top Row (PC Web):** On desktop the row under the Hadith/Azkar banners is a 12-column grid: Day progress, a single "Today's targets" card, and "This week". The targets card shows Tasks, Habits & Prayers, Sleep and Screen time once each (value, progress bar against its target, status in text and color) and links to each module; it replaces the earlier pair of an icon-tile card and a separate targets card that repeated the same four numbers. Cards, the Due today panel, marker tooltips and the task context menu all use the web design tokens (no blur, gradients or entrance fades).
- **Quick View Motion (PC Web):** Dashboard cards rise into place once on load in sequence; the points balance, target values and weekly average count to their value and roll when it changes; target bars fill from the left, the day bar wipes in from midnight to now with a breathing "now" marker, and weekly bars grow from the baseline. The Hadith card deals its text in word by word and the Azkar card draws a progress ring. Only a card that is itself a link lifts on hover (2px, border one step stronger); there is no pointer-follow light. Nothing overshoots, and all of it is disabled under reduced-motion settings.
- **Web Design Tokens Follow the Theme:** The web design tokens (`src/styles/tokens.web.css`) take their surfaces, text and accent from the app theme variables, so token-based cards match the rest of the app in dark, light and every accent theme, and a change to the card style there applies to every token-based card at once.
- **Sign-in and Sign-up Pages:** Both share one layout: logo and language switch on top, Continue with Google first, then email and password, then quiet links. Sign in adds "Try the demo account" (signs straight in to the public demo account) and "Use offline, no account"; an offline banner appears only when the device is offline, and the email-verification hint only with a sign-in error. Sign up asks for the user's name (saved on the account and used for greetings and the welcome email), then email and one password with a show/hide control. Four live requirements replace a confirm-password box: 8 or more characters, upper and lower case, a number, and not common or built from the name or email. Each check fills and its tick draws the moment it is met, and a four-segment bar fills with them, keeps its button enabled and says what is missing when pressed early, and ends on a "Check your email" screen with the three steps. On desktop a brand panel sits beside the form. The pages follow the app theme.
- **Signed-in Name:** The sidebar and the profile tour show the name the sign-in provider sent (for Google, the account's full name), and fall back to the part of the email before the @ only when there is none.
- **Input Focus:** Every text field shows a keyboard focus indicator shaped like its own corners: a bordered field outlines at its own radius, and a borderless field inside a rounded box (such as the chat capsule) lights that box instead of drawing a square stroke inside it.
- **Fast Duplicate Check:** Adding a task checks for duplicates on the device first: nothing similar creates the task at once, a near-identical title shows the merge prompt at once, and only a partial match asks the AI, which is given 3.5 seconds before the task is created anyway.
- **iOS Sheet Fit:** Content inside iOS sheets (long words, date and time fields, wide rows) wraps or shrinks to the sheet width instead of being clipped.
- **Welcome Email:** When an account is confirmed (at once for Google, after the email link otherwise) the user gets one short Arabic email from info@life-os.social: a greeting, a reminder to renew the intention, three first steps and a privacy line. A failure never blocks sign-up.
- **Account Recovery and Security:** The sign-in page has a "Forgot password?" link that emails a reset link, and a page to choose the new password. Settings, Account lets users change their name, email and password (a dialog asking for the current password, then the new one with the live rules, an option to sign out other devices, and a clear done state; the emailed reset link is offered if they forgot the current one), link or remove Google, sign out other devices, turn two-step verification (authenticator app) on or off, and delete their account after typing DELETE and their email. With two-step verification on, sign-in asks for the 6-digit code before the app opens.
- **Branded Auth Emails:** The confirmation, password-reset, magic-link, email-change and invite emails share the welcome email's look (plain card, lifeOS wordmark, one dark button) with Arabic first and an English copy below. The templates live in `supabase/templates/` and are pasted into the Supabase dashboard (Authentication, Email Templates).
- **Time Added on Tasks:** The created-at time on task rows is hidden by default and can be turned on in Settings ("Time added on tasks"). The task details sheet still shows it.
- **Arabic on the Public Pages:** The landing, sign-in and sign-up pages are available in English and Arabic with a language switch (remembered on the device, defaulting to Arabic for Arabic browsers). Arabic renders right-to-left with its own copy, Hijri date and 12-hour time. The product UI shown inside the landing frames stays in English because the app itself is not translated yet.
- **Legal Pages in Arabic:** `/privacy`, `/terms` and `/delete-account` follow the chosen language: Arabic (one Modern Standard Arabic text for both Arabic options) is shown right-to-left, with an Arabic/English switch on each page.
- **Public Landing Page (Web):** Signed-out visitors at `/` get a dark page built from live lifeOS UI and organised around a Muslim’s day. Top to bottom: a nav that draws in to a floating dock on scroll and shows today’s Hijri date and local 12-hour time; a hero with a 3D dashboard frame (including the five prayers) that flattens as the page scrolls; four trust facts (row-level security, offline, privacy mode, public source); a pinned 3D prism that turns from Fajr to Isha through Prayers and qadaa, Tasks, Focus, Finance, Quran & Azkar and Sleep; six use cases; a working assistant demo where proposed actions run only on Execute; "Everything in one place", a feed of items that arrived on their own (with a pause control) beside the nine sources that feed lifeOS and the 12 modules; the XP sandbox; the wiki graph; and a footer with product links, downloads, the privacy policy, terms of service and the language switch. Buttons are keycaps and text links; section label pills are not used. All motion is disabled under reduced-motion settings.
- **Strategic Mode:** Long-term view with configurable horizon (30/90/180 days), goal progress, and upcoming milestones
- **Annual Review Mode:** Year-in-review with reflections, trends, and note-taking per year
- **Widgets:** Daily Hadith (comprehensive collection of 365+ authentic hadiths guaranteeing a unique hadith every single day with zero repetition across the entire year, full diacritics, Cairo typography, category badges, copy, shuffle avoiding recent items, English translation, and polished high-contrast light and dark appearance), Prayer (next prayer countdown), Stats (daily summary), Overdue (urgent tasks), Events (upcoming calendar), Quick Stats (tasks/habits/screentime/finance mini-cards), Habits (today's habit checklist)
- **Customization:** Reorder, toggle visibility of widgets. Per-page widget system extends to Sleep and Habits pages.

### 5.2 Tasks & Goals
**Purpose:** More than a to-do list. Task management tied to goals and calendar.

- Smart Lists: Today, Week, Upcoming, All Tasks, Completed, Won't Do
- Lists (Projects): Custom lists with color coding, drag ordering, and shared collaboration across Web and iOS native views (invite users by email via `ShareModal` to co-manage whole todo lists in real-time)
- Tags: Multi-tag support for cross-cutting categorization
- **Search:** A search toggle in the Tasks page header (PC web, iOS, and desktop) expands into an inline text input that filters the currently active view (smart list, custom list, or tag) by task title, description, and tag names, case-insensitively; clearing or closing the search (X button or Escape) restores the unfiltered view. Search applies across List, Board, and Timeline display modes on PC web.
- Natural Language Input: "Submit report tomorrow at 3pm !!" creates a high-priority task due tomorrow at 15:00
- Subtasks: Extracted from markdown `- [ ]` checkboxes in description
- Recurrence: Daily, weekly, monthly with end conditions
- Weekly Planner: Drag tasks onto specific days of the week
- Task-to-Habit Conversion: Promote a recurring task to a formal habit
- Calendar Feed: Export tasks as iCal for external calendar subscription
- **Smart Unscheduled Tasks Scheduler:** 1-click schedule button that analyzes unscheduled tasks and calculates conflict-free awake time slots across the upcoming week or month, strictly avoiding sleep hours (derived from user sleep metrics) and avoiding clashes with existing tasks and calendar events. Smart duration estimation parses task titles/descriptions for explicit duration patterns (`2h`, `45m`) and semantic keyword matching (calls/texts → 15m, study/code → 60m, workout/meeting → 45m, journaling → 25m). Tasks are evenly paced across the horizon to prevent 3–4 day compression (daily cap = `ceil(taskCount / horizonDays)`). On apply, `duration_minutes` is persisted per task. The modal shows estimated duration badges on each proposed item and uses a proper Loader2 spinner (instead of rotating Wand2) during apply.
- **Reorganize Modes (This Week & Selected Tasks):** The Schedule modal offers reorganization modes — "Reorganize This Week" and "Reorganize Selected" — that re-spread existing tasks across a wider or narrower horizon ("Stretch Over Week" vs "Stretch Over Month") using the conflict-free awake-slot engine, treating all other active tasks and calendar events as fixed obstacles. Users can also select arbitrary tasks in batch mode and trigger "Reorganize" directly from the selection action bar or header.
- **Responsive Task Modal / DetailsSheet:** Seamless platform adaptation rendering as an interactive bottom slide sheet on iOS/mobile with touch dismiss gestures, and as a clean, centered desktop modal dialog (`sm:` breakpoint) on PC web. Background layout jiggle on desktop is fixed by skipping `body/html overflow` toggling (which removes the OS scrollbar) on screens ≥ 640px.
- **Dashboard-Matched Row Styling (PC Web):** Task rows on the Tasks page share the Dashboard's entry styling — a persistent bordered/shadowed card (with a tinted completed state) and a larger `size-11` circular toggle with a focus ring and subtask progress indication, instead of the previous flat, border-on-hover-only row with a small 20px checkbox.
- **Scrolling Task Titles:** Task row titles (PC web, iOS, and desktop) use the same `MarqueeTitle` component as Dashboard entries — a long title stays clipped to one line and scrolls horizontally on hover (or touch-hold on mobile) to reveal the full text, instead of wrapping and growing the card.
- **Date-Aware Scheduling:** The Smart Unscheduled Tasks Scheduler and Reorganize modes detect an explicit date named in a task's title (a weekday, "tomorrow", a written date, or a numeric `D/M` date — interpreted as DAY/MONTH, e.g. "10/9" = 10 September) and pin that task to the named date instead of dropping it into whichever slot the free-slot algorithm finds next; the numeric-date parser (`parseTaskInput`) also runs at Quick Add time so typed dates like "10/9" are captured as `due_date` immediately rather than never being recognized.
- **Multi-Select & Batch Processing (PC Web & iOS):** Dedicated "Select" mode in the header allowing users to batch select tasks. Features quick action shortcuts including "Select All", "Select Brain Dump" (to quickly isolate and clean up auto-generated tasks), and "Deselect". Batch operations include Batch Complete, Batch Won't Do, Batch Reorganize (spread selected tasks evenly into open awake slots), Batch Move to List, Batch Add Tag, and Batch Permanent Delete with confirmation.
- **Created Timestamp Visibility:** Every task displays when it was created ("Added <time>") both as a subtle Clock badge on task list cards and as an informative metadata field in the Task Details sheet.
- **Defensive Rendering & Robust Error Recovery:** All task items across web, iOS, and desktop platforms implement comprehensive null, undefined, date-string, and tag-array defensive checks, preventing malformed or offline cached records from crashing the view. Database mutation hooks (`useUpdateTask`, `useToggleTask`, `useDeleteTask`, `useBatchDeleteTasks`) strictly validate UUID formats, preventing non-UUID pseudo-tasks (such as habit tasks) from producing PostgreSQL syntax errors (HTTP 400). The global `ErrorBoundary` renders actionable error diagnostics, single-tap clipboard copy, and direct Dashboard recovery.
- **Image Attachments:** Support attaching images to tasks via the Task Details sheet with thumbnail preview, lightbox zoom, multi-file selection, and Cloudflare R2 / offline storage integration.
- iOS Features: Swipe to complete/delete, pull-to-refresh

### 5.3 Habits Engine
**Purpose:** Build routines that stick with advanced tracking types.

- **Boolean Habit:** Simple check-off (e.g., "Read Quran")
- **Numeric Habit:** Track a number (e.g., "Drink 8 glasses of water")
- **Timer Habit:** Track duration (e.g., "Study for 2 hours")
- **Detox Habit:** Progressive reduction with automatic target calculation (incremental or exponential decay from start value to target over weeks)
- **Prayer Habit:** Track 5 daily prayers with status: On Time, Late, Missed, Excused
- Streak tracking with current and best streak display
- **Interactive Habit Stats & Adherence Modal:** Clicking any habit across mobile cards, desktop matrix tables, or today views opens an in-depth analytics modal displaying:
  - Current streak and longest streak records.
  - Multi-window adherence gauges (7-day, 30-day, and 90-day completion rates).
  - 30-day chronological activity heatmap matrix with color-coded daily completion states.
  - Strongest day of the week analysis based on historical logs.
  - Quick action to edit habit details directly from the modal.
- Streak Rescue: Spend points to restore a broken streak (cost = 2^(streak_length)), verified via native in-app `ConfirmSheet` dialogs with real-time balance checks and immediate optimistic streak restoration without browser popups.
- Adherence heatmap calendar (GitHub-style contribution graph)
- Insights: Average adherence, best/worst day of week, trend direction
- Archiving: Soft-delete habits preserving all history

### 5.4 Calendar & Scheduling
**Purpose:** Own your time. Native events + external calendars.

- Full calendar view (month/week/day) with event display
- Hijri calendar (web, desktop, Android, and iOS): Umm al-Qura dates beside the Gregorian ones in the day cells, the period title and the selected-day panel, in English or Arabic; a "Hijri" toggle (on by default) and a -2 to +2 day moon-sighting adjustment, both kept on this device
- Event creation with recurrence, timezone, location
- iCal subscription: Subscribe to external calendars (work, school, family) — parsed, cached, displayed inline
- Calendar export: Download `.ics` files for backup/sharing
- Task-calendar link: Toggle to show task deadlines on calendar
- Event notifications with pre-event reminders

### 5.5 Financial Hub
**Purpose:** Absolute clarity on money. Spending, budgeting, investments.

- Transaction logging: Income/expense with category, description, amount, direction (In/Out)
- Cash flow summary: Total income, total expenses, net balance
- Category breakdown: Pie/bar chart of spending by category
- Bank management: Multiple bank accounts with **automatic bank detection** (`bankDetection.ts`, `useSyncDetectedBanks`, `process-sms`) — no hardcoded banks are seeded on new accounts; banks are automatically detected and registered in `user_banks` whenever bank SMS alerts arrive or transactions are logged (with inline free-text + autocomplete bank entry in the transaction modal), while Settings → Bank accounts still lets users rename or remove accounts.
- **Accounts inside each bank:** The Banks tab (and Settings → Bank accounts) lists the account and card numbers found at each bank. InstaPay is never shown as a bank: those messages are filed under the bank that sent them, or the bank that already uses that account number. When a bank has exactly one number seen on transfers and one seen on card purchases they are shown as one account; otherwise you choose "Same account as…", and any joined number can be separated again. Picking a bank lets you filter by account.
- **Transfers between your own accounts:** Money leaving one account and arriving in another within a few minutes (including wallet top-ups and paying your own card), and transfers addressed to your own name (including masked names), are marked **Own transfer** and are not counted as income or spending in totals, categories or reports. Viewing a single bank still counts money that really left or arrived. Any transaction can be switched with "Transfer between my accounts". Card bill reminders ("to be paid before…") are not transactions.
- Investment tracking: Separate investment accounts and transactions from daily spending
- **Dynamic Investment Platforms:** Investment platforms (accounts) are fully user-managed — add, rename, or remove them from a "Platforms" panel on the Investments tab. Thndr and Fawry are seeded once as starting suggestions only, not a fixed/hardcoded set; removing a platform also deletes its transactions (confirmed with a count before removal), while renaming keeps all transactions linked (they reference the platform by id, not by name).
- **Investment Transaction Types:** Each investment transaction is tagged Deposit, Withdrawal, Profit, or Loss (shown as a badge in the list) instead of a plain Income/Expense toggle, so platform gains/losses are distinguishable from cash moved in or out.
- **Investment Correction Transactions:** A "Correction" action on the Investments tab reconciles a platform's recorded balance to its real balance (entered by the user) by inserting an adjustment transaction tagged `Correction` — mirrors the existing bank Correction Transaction flow on the Transactions tab.
- **Transaction Fees & Delete All:** Each outgoing transaction gets a fee worked out from editable per-bank fee rules (default InstaPay 0.1%, min 0.5, max 20) and counted in all spending totals; rules live in Finance › Fees & data. The same place has "Delete all transactions" (type `DELETE`), which clears only what the user sees and leaves the SMS data used for AI training untouched.
- **Manual OTA Check:** Settings › About › "Check for updates" fetches and applies the newest over-the-air bundle on demand (installed app only) and reports the outcome.
- **Bank & Card Picker:** Banks and their cards/accounts are created in Settings › Bank accounts (last 4 digits). Adding a transaction picks the bank and card from that list instead of typing; every number is written one way (`****0050`). SMS rows saved without a bank are placed by their card number, and promotional texts are no longer saved as transactions.
- **Bank SMS Automation (`process-sms`):** Forward bank SMS to a Supabase Edge Function → parsed with rule-based patterns (lazy wildcards, robust to POS terminal noise like `*` in merchant strings) → categorized with the user's transaction rules → auto-inserted, registering the detected bank. Every incoming SMS (including skipped promotions, OTPs, declines, foreign-currency notices, and duplicates, along with its `sender` name) is also recorded in `sms_ai_corpus` for AI model training. SMS text is not sent to any AI service during parsing. A receipt that ends with an advert (for example an Orange Cash top-up, `تم شحن بنجاح لرقم … بقيمة X`, followed by an offer) is read from the receipt only, so the advert's prices never become the amount and the message is not discarded as a promotion; Orange Cash Arabic top-ups are recorded as `Mobile Top-up` expenses with the recharged number as the entity. The ledger is in Egyptian pounds, so a message whose amount is in another currency, or where no amount can be told from a card or account number, is not recorded. Shared SMS guardrails (`smsGuard.ts`) classify declined, reversed, refunded, and unreadable (reversed-character) messages across the edge function, Android SMS parser, manual paste parser, and read-time ledger: declined and unreadable SMS are never recorded, reversals and refunds are treated as income, and previously saved declined rows or matched expense+reversal pairs (within 14 days on the same bank and amount) are excluded from totals on read (`Declined: not counted` / `Reversed: not counted`) with per-row `'normal'` override support.
- **Needs review for unfamiliar bank SMS (Android):** Messages the app is unsure about (a new bank or wording, readers that disagree, another currency such as riyals, dirhams or dinars) are listed on the phone with prefilled fields instead of being recorded or dropped. The owner adds, corrects or dismisses them; a wording confirmed as read is recorded by itself next time. Money is kept in Egyptian pounds, so other currencies are entered by hand. From the same screen the owner can export masked test samples to help measure how well their banks are read; nothing is sent unless they share it. Arabic-Indic digits are read everywhere.
- **On-device SMS model that learns (Android):** A ~300 KB neural network reads each bank SMS on the phone (type, direction, bank, amount, counterparty) and assists the rules. It learns from the owner: once from previously saved SMS transactions, then from every direction or category edit and every deletion of an imported transaction. Learned categories are used when the model is at least 80% sure and neither a user rule nor a known merchant decides; the default "Other"/IPN categories are never learned, and reversals and refunds are never overridden. Message texts and learned data stay on the device; no AI service is used. Not used by the iOS Shortcut path.
- **Quick Cash Expense Automation (`quick-expense`):** iOS Shortcut & Back Tap endpoint for immediate cash logging (<100ms). Checks learned expense `transaction_rules` first, then a built-in brand list (only when the whole description is a brand name, which is then not sent to AI), then falls back to background AI category classification (Bynara & Dahl fallback cascade with retry) reasoning generally about Franco-Arabic and Egyptian transit/dining terms rather than exact keyword matches.
- Transaction rules: Auto-categorize based on description patterns. Manually recategorizing a transaction in the Finance UI automatically learns a rule for that merchant (including other branch numbers), so future SMS/cash transactions from it are categorized correctly without needing AI. All conditions of a rule must match, and an expense rule never applies to incoming money.
- **Merchant knowledge:** A built-in list of common (mainly Egyptian) merchants and keywords, in English and Arabic, categorizes expenses no rule covers.
- **Apply to past transactions & suggestions:** After a correction, other transactions of the same merchant are offered in a preview; "Suggested categories" (shown only when suggestions are available) reviews uncategorized ones, including on-device guesses from the user's own labels (marked "Guess"). Nothing changes without a tap; only "Other" rows can be preselected (guesses never are); transfers and quick expenses without a merchant are skipped; every bulk change offers Undo and reports partial failure. Needs a connection.
- Privacy mode: Blur financial data in public (hover-to-reveal)
- Real-time updates: Supabase realtime subscription refetches data on table changes
- **Desktop-width Layout:** The page body is capped at `max-w-7xl` and centered (matching Dashboard) instead of stretching edge-to-edge on wide screens. The Banks tab and the Investments tab's transaction list render as responsive multi-column grids (`md:`/`lg:`/`xl:` breakpoints) on desktop instead of staying a single narrow stacked list regardless of viewport width; the main Transactions table already had a dedicated desktop table view.
- **Single Category Breakdown:** The spending-by-category breakdown is shown once, as its own standalone "By Category" list card. It's no longer duplicated as a tab inside the grouped chart card (which now defaults to its "Over time" tab and still offers "By account").

### 5.6 Sleep Tracking
**Purpose:** Optimize recovery. Track and visualize sleep quality.

- Manual sleep session logging: Start/end times, sleep score
- Sleep stage tracking: Deep, Light, REM, Core, Awake with timeline visualization
- Sleep data import: Upload Chronos-format sleep data via Edge Function
- Sleep metrics dashboard: Duration, score, stage breakdown, trends
- Weekly summaries with averages
- Sleep goal: Configurable target (default 8 hours)

### 5.7 Digital Wellbeing (Screen Time)
**Purpose:** Take back your attention.

- **Screen time data upload & zero-friction Device Sync Hub (`DeviceSyncHub`):** Pre-configured 1-click pairing for the Browser Extension (`window.postMessage` + `lifeos_extension_sync` automatic session handoff), downloadable pre-filled `chronos.config.json` & PowerShell/Bash 1-line setup commands for Windows/Linux PCs (Chronos), pre-filled personalized URLs for iPhone/Apple Watch Shortcuts (`process-sms`, `upload-sleep`, `lifeos://`), and direct native permission & sync controls on Android (`LifeOSAndroidBridge`), embedded in both Settings and Screen Time empty states.
- **Settings Simplicity Mode (`Essentials` vs `All Settings`):** Normal users start in `Essentials` mode (`settingsComplexityMode: 'simple'`, displaying 7 core sections: Account, Appearance, Prayer Location & Notifications, Focus & Goals, Navigation & Layout, Connected Devices & Shortcuts, and Support & Guides) while power-user configuration (AI providers, Data & Storage, Privacy, Alerts, Desktop Engine, System Logs) stays one toggle away in `All Settings` (`'advanced'`) or reveals automatically when searching or opening direct `?section=` deep-links.
- App usage: Duration, session count, switches per app (categorized)
- Website visits: Duration, sessions per domain
- Daily summary: Total usage, top apps, top websites
- Screen time goal: Configurable limit (default 8 hours)
- Multi-Platform support & Automatic Device Detection: Native tracking across Android, iOS, Windows, and Linux (Ubuntu / Debian / Fedora / Arch) with automatic per-account device detection (`detectActiveScreentimePlatforms`) so accounts only see summary rows, chart series, category segments, platform filter pills, and insights for device platforms that actually have logged data (e.g., an Android-only or iOS-only account never sees empty Windows/Linux rows or filters).
- **Smarter app categories:** A shared classifier (`appCategories.ts`) categorizes apps on read, so past days improve too: the user's choice, then known packages and names (English and Arabic), then on Android the system's own app category (read on the device, not uploaded), then the tracker's category, keywords, and an on-device guess from the user's other choices. Tapping an app changes its category for all days (synced with settings); doubtful ones show "Guess", unknown ones can be filtered with "Needs review".
- **Normalized Categories, Readable Charts & Light-Mode Contrast:** TikTok (by app name or package ID) is `Social` on read, ingestion (`upload-screentime`), and via migration `20261205000000_tiktok_is_social.sql`. `screentimeCategory.ts` localizes screen time category labels in Arabic without colliding with Finance phrases (search matches raw and localized labels). Recharts wrappers stay LTR in RTL mode with RTL tooltips and theme-aware tick/legend colors across web, iOS, and Android, fixed per-platform Screen Time series colors, non-overlapping axis ticks, darker light-mode semantic card/pill text and accent contrast tokens, and cleaner Focus timer/cycle wrapping.

### 5.8 Health & Body Metrics
**Purpose:** Track physical wellness over time.

- InBody scan logging: Weight, BMI, skeletal muscle mass, body fat %, visceral fat level, BMR
- Historical trend charts with delta comparisons
- InBody sync via Edge Function (external API integration)
- Health dashboard with latest metrics and improvement/decline indicators
- Bio-Metrics plan (web, desktop, Android, and iOS): a Today view with fasting state, gym time, workout and meals; a weekly training schedule; fasting rules (weekly days, white days 13-15, Ramadan, no fasting on Eid or the days of Tashreeq, moon-sighting offset); meals and targets for fasting and non-fasting days; a per-date override (including an optional "Shift following days forward" toggle when changing a workout day to Rest); and skipping a workout day ("Not going today" / "Mark as skipped") or taking a one-off off day ("Take off day" / "Mark as off day") for unlogged workout days within the last 7 days or future, which marks that date as Skipped or Off day and re-propagates later workouts and rest days forward by one day while keeping fasting and meals on their calendar dates (cumulative across multiple skips/off days without double-counting, reversible via "Undo skip" / "Undo off day" or "Reset schedule" with an inline Undo, and synced in user UI settings and plan habits).
- Plan items as habits or tasks (web, desktop, Android, and iOS; opt-in, needs the `plan_habits` migration): gym, meals and fasting from the plan appear in habits, tasks and the calendar, with their own reminders and quick buttons, and earn points like other habits. A skipped gym day never breaks a streak.
- Rest timer (web, desktop, Android, and iOS): a countdown between sets with a haptic and, in the phone apps, a notification when the app is away.
- Workouts (web, desktop, Android, and iOS): a searchable, muscle-filterable exercise library; a built-in database of more than 800 exercises (free-exercise-db, public domain) with two-frame movement demos, form cues, equipment filter and variants of each movement, shared by all users and searchable offline (`ExerciseCatalogModal`); ready-made programs (Push/Pull/Legs, Upper/Lower 2-day and 4-day A/B, Full body 2-day and 3-day A/B/C, 5x5 strength, 5-day Bro split, dumbbells, bodyweight, Cardio & HIIT, and Mobility & recovery) and expanded workout type choices copied into any workout with a variant chosen per exercise (`ProgramsModal`); demos saved on the device when seen or downloaded in one tap; sets logged offline and sent on reconnect (changing the plan needs a connection); sets, rep range and rest for each workout; set logging in reps and kg; per-exercise all-time max weight (with reps and date) and true last-session sets across all history shown both at logging time and in the Plan tab (fetched via low-egress PostgREST embedded limits without scanning full history); muscle-based suggested warm-up blocks from the exercise database and percentage-based warm-up sets (50%/70%/85% or 50%/75% of working weight rounded to the exercise's increment), both checkable and dismissable, with warm-up sets excluded from max weight and weight suggestions; a swap for one day; a heavier weight suggested when every planned set reaches the top of the rep range.
- Food and nutrition (web, desktop, Android, and iOS): a searchable food library with calories, protein, carbs and fat per amount; live nutrition lookup across offline Egyptian/gym staples, USDA FoodData Central (raw single ingredients per 100g), and Open Food Facts (packaged products & barcodes); a Composed Dish / Recipe Builder (`RecipeBuilderModal`) supporting ingredient decomposition and cooked-weight yield math (e.g., Shakshuka per-100g cooked or per-serving); meals built from foods or typed by hand; meals ticked off per day, with eaten totals against targets.
- Guides (web, desktop, Android, and iOS): exercise photos and steps, per-set rep targets (such as 12-10-8) with notes, and meal photos; a looping demonstration with muscles worked; each meal's foods as items with photos; choice lists instead of typed fields.
- Grocery to to-do (web, desktop, Android, and iOS): a weekly item list with optional prices, filled by hand or from the meal plan; creates a task in a "Grocery" list with items as subtasks, for a week, two weeks or a month, with scaled amounts and an estimated total; optionally creates the next one when ticked off; never two tasks for the same days.
- Exercise alternatives (web, desktop, Android, and iOS): from any workout slot on a day or in the plan, opens all same-muscle movements from the bundled exercise database ranked offline with no AI — primary-muscle matches first and secondary-muscle matches second, ordered by muscle region, force, mechanic, shared secondary muscles, shared words and demo availability, with search, equipment filter and muscle fallback for unrecognized custom exercises; apply for just this day (saved on the device when no sets are logged yet; works offline if the exercise is already in the library) or replace in the plan (requires an internet connection, resets per-set rep targets and notes, and clears today's and future local day swaps for that slot).
- Meal swaps and food pool (web, desktop, Android, and iOS): swap any meal from Today or Plan using two offline, non-AI modes — "New meal" fits 90 bundled dish templates (breakfast, main, snack) to the meal's macros (or a typed 100–2000 kcal target) within 5% of target calories, and "Swap a food" replaces a single meal ingredient with same-role alternatives scaled to match calories (within 15%) or grams for vegetables; built on 208 USDA FoodData Central SR Legacy (CC0) foods per 100 g plus eight starter-catalog staples (Ful Medames, Baladi Bread, Quraish Cheese, whey protein, garlic, tomato paste, mixed green salad, black coffee); allergen exclusions (10 chips) are kept on this device only. Applying a meal swap ("Just this day" or "Change the plan") requires database migration `20261204000000` (`day_meals` and `replace_plan_meal`) and an internet connection; changing the plan snapshots the previous meal so ticked days (including today, if already ticked) keep their old totals. Past days cannot be swapped; a different meal on today or a future date can be reset to the plan meal once it is not ticked or is a single-day swap. Food swaps keep your own food's calories and warn about excluded allergens still in the meal; foods the app cannot match are judged by their name (English or Arabic) and always listed with a note to read the label. Drinks swap weight for weight with other drinks. Editing a meal by hand, or a food's name or nutrition, keeps the old totals on days that already ticked it (needs migration `20261205000000`; until then such edits behave as before). Shipped foods show Arabic names in Arabic, and privacy mode blurs foods and numbers in the swap window. Known limit: deleting a meal still removes its ticks.

### 5.9 Notes & Knowledge
**Purpose:** Personal knowledge base.

- Rich-text notes with title, markdown preview/editing, date, and body
- Platform-Specific UI/UX:
  - **PC/Web Desktop View (`Notes.web.tsx`)**: 3-column layout (folder sidebar, search & notes list, editor/reader pane) with fixed viewport height, independent column scrolling, keyboard shortcuts (`/`), word/char counts, pin indicators, and folder management.
  - **iOS Native View (`Notes.ios.tsx`)**: Apple Notes aesthetic, grouped inset card lists, iOS header, swipe gestures, haptic feedback, 3D long-press touch context menus, screen navigation, elevated FAB new note button and AI organizer toolbar positioned above the LiquidTabBar.
- **Cognitive Brain Dump AI Processor**: Unstructured stream-of-consciousness thought capture with voice dictation, automated AI analysis (mental clarity score 1-100, sentiment/mood, core summary, key insights).
- **Auto-Classification (Tasks, Habits, Events)**: Automatically detects tasks, recurring habits, and calendar events with 1-click action buttons (+ Add Task, + Add Habit, + Add Event).
- **Global 1-Click Access & iOS Back Tap**: Instant access from anywhere via header button, desktop sidebar shortcut (`Alt+B`), Command Palette (`Cmd+K`), and **iOS Back Tap / Apple Shortcut deep link** (`lifeos://braindump?text=`).
- Folder organization with custom folder names, pinned notes, and brain dump categorization.
- Database schema extensions (`is_pinned`, `is_brain_dump`, `ai_analysis`, `tags`).
- **Full-Content Search:** The search box (both platforms) matches against note title AND body content, not just titles — made more visually prominent on PC web (larger input, clearer placeholder) since it was previously easy to miss.
- **Multi-Select & Bulk Delete (PC Web):** A "Select" mode in the notes list adds per-note checkboxes, a "Select all" action scoped to whatever folder/filter is currently active, and a bulk-delete confirmation — the notes list also now uses the same rounded-card visual style (`rounded-xl border`) as Tasks/Dashboard entries instead of a flat divided list.
- **Image Attachments:** Dedicated attachment gallery per note with thumbnail previews, lightbox viewing, and Cloudflare R2 / offline storage integration across both web and iOS views.

### 5.10 Focus Mode
**Purpose:** Deep work sessions with task linkage.

- Configurable focus timer with task selection
- Phase tracking: Preparation → Focus → Break
- Picture-in-Picture window on desktop for timer visibility
- Session history with duration and associated task
- State persistence across page refreshes via Zustand
- Large text on phones: at 320dp width and a 160% system font size the timer, progress, task title and buttons wrap instead of overlapping or leaving their cards; the focused task title is shown in full, and timer durations read in Arabic units

### 5.11 Prayer Times & Spiritual Tracking
**Purpose:** Seamless prayer tracking integrated into daily flow.

- Prayer time calculation using Adhan library (5 prayers + Sunrise)
- Location modes: Device GPS or manual city search with geocoding
- Prayer tracking: Log status per prayer (On Time, Late, Missed, Excused)
- Prayer backlog: Track missed prayers for make-up (qada)
- **Dynamic Qadaa (قضاء الصلوات الفائتة) & Deep Habit/Task Integration:** Comprehensive long-term make-up prayer tracking engine:
  - **Takleef Baseline Calculator:** Computes missed prayers from puberty/takleef to current age across the 4 Sunni Madhabs (Shafi'i, Maliki, Hanbali, Hanafi) or actual known age of puberty.
  - **Lunar (Hijri) & Solar Precision:** Toggle for classical Islamic lunar years (354.37 days/yr) vs solar years (365.25 days/yr).
  - **Hanafi Witr Option:** Optional toggle to include Witr prayer (6 prayers/day).
  - **User-Driven Daily Capacity ($D$):** Interactive commitment setting ($D$ prayers/day) with instant multi-year projection.
  - **Dual-Velocity Forecasting:** Real-time side-by-side comparison of planned target finish date vs. actual 7-day rolling velocity ($V_{7\text{d}}$) with schedule delta indicators (ahead/behind).
  - **Direct Inline Qadaa Logging:** 1-tap `+1 قضاء` action embedded in daily prayer cards (`CompactPrayerHabit`), eliminating context switching.
  - **Automated Habit Synchronization:** Configurable toggle (`auto_sync_habit`) that auto-creates and automatically synchronizes progress towards the daily "قضاء الصلوات اليومية" habit when Qadaa prayers are performed.
  - **Auto-Increment on Missed/Skipped Prayers:** Any daily prayer marked as Missed or Skipped in the daily tracker automatically increments the user's Qadaa target backlog (+1 owed prayer), and decrements when marked as Prayed/Late.
  - **Auto-Push & Pre-Prayer Scheduling:** Configurable auto-push option (`auto_push_tasks`) that automatically generates daily Qadaa tasks scheduled **BEFORE the real prayer** time using an adjustable offset (`task_offset_minutes`, default 60 min, with options for 15, 30, 45, 60, 90, 120 min), ensuring users are prompted to perform make-up prayers prior to the current obligatory prayer time. Completing a Qadaa task automatically increments the corresponding Qadaa prayer count and updates velocity in real time. Automatically registers native `reminders_enabled` to synchronize with local device notifications.
  - **Milestone & Progress Badging:** Embedded real-time overall progress percentage badge and streak indicators in daily habit cards and backlog views.
  - **Anti-Slop Modern UI/UX:** Flat, calm surfaces with 1px borders, large tabular numbers, zero rainbow gradients or emoji badges, and ergonomic tactile steppers. Full mobile browser layout support with safe-area insets and `100dvh` viewport handling.
  - **Fast Multi-Prayer Actions:** Single-tap `+1 يوم كامل` batch logging, individual prayer `+1` / `+5`, and instant undo.
- Prayer widget on Dashboard with countdown
- Per-prayer notification settings: Pre-alarm offset, sound, enabled/disabled
- Prayer notifications dispatched via Supabase Edge Functions at calculated times
- Quiet hours respected for night prayers (configurable)

### 5.12 Cross-Domain Analytics
**Purpose:** Connect the dots across life domains.

- Daily analytics: Aggregated view of tasks, habits, sleep, screen time, finance
- Weekly reports: Auto-generated every Sunday comparing current vs previous week
- Monthly reports: Trend analysis, outlier detection, best/worst days
- Deep insights: Correlation analysis between habits ⟷ sleep ⟷ tasks ⟷ screen time
- Digital analytics: Screen time trends, app/website usage patterns
- Habits analytics: Adherence trends, day-of-week patterns, streak visualization
- Health-wealth analytics: Sleep quality and duration vs. daily spending patterns, featuring impulse expenditure delta calculations (<6.5h sleep vs. 7h+ rest), statistical Pearson correlation coefficient ($r$), and an interactive dual-axis Recharts timeline composed chart (expense bars paired with sleep duration hours line).
- Points analytics: Earning/consumption trends, reward history
- Score rings and delta badges for visual impact
- Suggestions engine: Pattern-based recommendations
- Day details modal: Click any chart day for full breakdown

#### 5.12.1 Google Analytics MCP Server Integration
**Purpose:** Expose real-time product telemetry, user acquisition, and traffic analytics to AI agents and development workflows via the official Google Analytics Model Context Protocol (MCP) server.

- **Embedded Tooling:** Cloned and installed official `googleanalytics/google-analytics-mcp` inside `tools/google-analytics-mcp/` with dedicated Python 3.12 virtual environment and automated setup script (`pnpm analytics:setup`).
- **Standardized Server Runner:** `scripts/run-google-analytics-mcp.sh` sources environment variables, handles relative credential file paths, and manages stdio execution with fallback paths.
- **MCP Client Diagnostic & Query CLI:** `scripts/test-google-analytics-mcp.py` provides automated JSON-RPC handshake verification; `scripts/query-google-analytics.mjs` allows querying real-time visitors, 30-day traffic, and account metadata directly via `pnpm analytics:query`.
- **Cross-Agent Availability:** Configured in project `.mcp.json` (for Claude Code, Cursor, Windsurf) and machine-level `~/.gemini/config/mcp_config.json` (for Antigravity AI).
- **Core MCP Tools:** `get_account_summaries`, `get_property_details`, `list_google_ads_links`, `list_property_annotations`, `get_custom_dimensions_and_metrics`, `run_report`, `run_realtime_report`, `run_funnel_report`, `run_conversions_report`, and `create_property_annotation` (with `--allow-write`).
- **Deep Frontend SPA Telemetry (`G-E33S655RMQ`):** Embedded global Google tag (`gtag.js`) in `index.html`, synchronized with React Router via `<GoogleAnalyticsTracker />` in `src/App.web.tsx` for client-side route transitions, and user ID binding via `useAuth()`.
- **Domain Event Helpers (`src/lib/gtag.ts`):** Standardized, typed telemetry for task creations, task completions, habit streaks, focus sessions, prayer fulfillment, and financial transactions.
- **Automated Property Linking & Provisioning:** `scripts/setup-ga4-property.py` (`pnpm analytics:link`) scans local credentials JSON, resolves the property matching `G-E33S655RMQ`, and supports programmatically creating new GA4 properties and web data streams (`--create`).

### 5.13 Quran Memorizer, Khatmah Planner & Smart Sheikh Halqah Notes
**Purpose:** Manage Quran memorization, daily reading wirds, revision schedules, and smart Sheikh recitation session notes.

- **Dual Daily Wird Cards:** Track Memorization Wird (ورد الحفظ) and Reading Wird (ورد التلاوة) with streaks and progress sync.
- **Reversed Khatmah Sequential Traversal (الناس إلى البقرة):** In reverse khatmah plans (Surah 114 descending to Surah 1), within each individual surah, pages advance forward from its beginning to its end, and upon completing the surah, the cursor jumps to the first page of the next lower-numbered surah.
- **3D Long-Press Ayah Action Menu with Slide-to-Select, Animated Tafseer Drawer & Habit Sync:** Long-pressing any ayah triggers an iOS-style 3D lift effect and opens a frosted glass context menu with 5 core actions (Hide Ayah session-only, Memorization Checkpoint, Reading Checkpoint, Bookmark to Notes, Tafseer). Supports native iOS hold-and-slide-to-select touch gestures with global touchmove/touchend tracking, haptic tick feedback, and direct release-to-choose execution. The Quran Fehres (Surah, Juz, and Page picker) is keyboard-aware with dynamic visual viewport adaptation and non-intrusive focus management on mobile iOS. Setting a Memorization (`mem_checkpoint`) or Reading (`read_checkpoint`) checkpoint immediately captures the exact Medina Mushaf page and Ayah number, synchronizes to `quran_khatmah_plans` and localStorage, updates the linked habit's description (e.g. `آخر موضع حفظ: سورة الجن (الآية 28) • صفحة 572`), and marks the habit as completed for today. Conversely, completing a Quran habit in the habit tracker advances the wird, updates the habit description with the next target page and Ayah, and updates the checkpoint accordingly.
- **Dynamic Surah Tracking & Fehres Synchronization:** The reader header, Fehres (Index) pill button, and Fehres modal dynamically identify the active Surah on the displayed page (accurately reflecting pages starting a new Surah, such as page 596 or 604) without restriction to ayah view mode. Switching pages dynamically updates the parent Surah selection and Fehres title. Navigating to an Ayah automatically scrolls the reader to center and highlight the target verse.
- **Full Offline-First Quran Storage & In-Settings Full Downloader:** Complete offline reading for all 604 Medina Mushaf pages with Arabic text and Tafsir Al-Muyassar cached persistently in IndexedDB (`quran_pages` store). Settings includes a dedicated one-tap downloader with real-time page progress and verification (focused purely on text and tafsir, excluding large audio files). Offline queueing enables progress logging and notes creation with zero internet connection, and instant localStorage session bootstrapping guarantees app startup in <2s offline.
- **Offline Listening (Web, iOS, Android, Desktop):** The player sheet downloads the chosen reciter's audio for the current surah or the whole Mushaf, resumes a stopped download, and deletes it (stopping an overlapping Mushaf job first so a deleted surah is not re-fetched). Wherever audio downloads are listed, any active download remains visible with its target, progress, and stop control even after switching reciter or surah, and a running manual download is never silently replaced by starting another. Downloaded ayahs play with no connection. 29 reciter options, including teaching, Mujawwad and smaller-download versions. Both the reciter picker and player display clear Arabic offline indicators (`السورة محفوظة` for the current surah, `المصحف محفوظ` for the whole Mushaf) backed by a single-pass, incrementally updated in-memory cache index that re-verifies only the current surah against the Cache API when opening the player sheet or download list without polling or rescanning everything. Settings › Data Management adds a per-device (never cross-device synced) opt-in **Auto-download Quran audio** toggle (off by default) that saves only the currently playing surah in the background—using `@capacitor/network` Wi-Fi-only detection on native iOS/Android (aborting immediately if Wi-Fi drops), disabled with a clear explanation on iOS web/PWA where network type cannot be detected, and supported on desktop browsers/app (skipping offline, `saveData`, and cellular)—running strictly one download at a time, sharing in-flight jobs with manual downloads, not re-downloading a surah stopped or deleted in the same session, pausing for the session with a one-time notice if storage quota is exceeded, and bypassing the Supabase API egress limiter. The player and lock-screen/notification controls (Web/iOS Media Session API and Android `MediaPlaybackService`) display per-surah Quran artwork: when the current reciter's square 1024×1024 thumbnail loads from Cloudflare R2 (mapped across all 29 reciter options/variants to the 22 base sheikh keys, loaded strictly one reciter at a time with `crossOrigin="anonymous"`, a short timeout, Cache API offline caching in `quran-reciter-images`, and API egress limiter bypass), it renders as the card background with a bottom readability gradient, Arabic surah name, reciter name, and the lifeOS mark in the bottom third; if missing, CORS-blocked, offline without cache, or slow, it falls back seamlessly to the generated geometric Arabic calligraphic artwork without delaying playback or permanently caching fallback renders (awaiting web fonts with a timeout and retrying cleanly on a later session or surah with no polling). A sleep timer (10 to 60 minutes) pauses recitation, and an optional setting continues into the next surah when a range ends at the surah's last ayah.
- **iOS-Native Liquid Glass Navigation & Full-Bleed Mushaf View:** Renders an ultra-compact, native-feeling header with compact Surah and Juz pickers, iOS segmented control pills, and an iOS bottom sheet for secondary controls (repeat range slider, tafseer, blind testing, and halqah notes). Minimal edge padding maximizes visible Arabic calligraphy by over 35%.
- **Sidebar Swipe Gesture Isolation:** On the Quran route, the global sidebar swipe-to-open drawer and tab horizontal swipe transitions are isolated, ensuring left-to-right touch gestures turn pages smoothly without opening the drawer.
- **Smart Automated Wird Detection for Halaqa Notes:** Opening note creation automatically detects today's active wird page and calculates precise Surah & Ayah range.
- **Ayah-Enriched Relative Wird Notifications & Deep Link Routing:** Local/desktop notifications (`useDesktopLocalNotifications`) and remote Web Push notifications (`habit-notifications-dispatch` Edge Function) for Quran Memorization Habits, Quran Reading Habits, and Sheikh Recitation Calendar Events dynamically compute the user's latest Wird, including the Medina Mushaf page number, exact Surah name, and latest Ayah number (e.g. `حان وقت ورد الحفظ — سورة الجن (الآية 28) • صفحة 572`). Tapping or clicking the notification deep links directly to `/quran?page=..&surah=..&ayah=..&mode=..&tab=reader` in the service worker and app router, automatically opening the reader and focusing on the target Ayah.
- **Specific Surah Habit Deep Linking (Surat Al-Mulk & Surat Al-Kahf):** Dedicated habits for individual Surahs (such as daily Surat Al-Mulk and weekly Friday Surat Al-Kahf) render an interactive clickable reference badge (e.g. `📖 سورة الملك (ص 562)` and `📖 سورة الكهف (ص 293)`) across the Habits tracker and Dashboard Quick View. Tapping the badge or clicking the tailored push/local notification instantly launches the Quran reader at the exact Surah and Medina Mushaf page.
- **Immersive Fullscreen Mushaf Reader (PC & Mobile):** Full-screen reading mode with full-page multi-surah fetching (`fetchPageVerses`) preventing ayah cutoffs across surah boundaries, two-finger pinch-to-zoom dynamic scaling (`0.65x` to `2.0x`), desktop top controls, mobile safe-area floating thumb HUD (preventing top notch / status bar overlap), Tajweed/Tafsir toggles, and keyboard shortcuts (`Escape`, `ArrowLeft`/`ArrowRight`, `+`/`-`).
- **1-Click Quick Preset Pills:** Preset pills in the note creation modal to switch between today's memorization wird and reading wird.
- **12-Hour Non-Repeating Hadith of the Day (Mobile Only):** Displays an inspiring Hadith dialog on mobile every 12 hours from a non-repeating queue, featuring enhanced Arabic typography, Cairo font for the narrator, adaptive light and dark presentation, and zero desktop overlap (PC already features the Hadith widget in Dashboard).
- **Surah Title Banners:** Displays Quran chapter headers with authentic Islamic paper gradients and amber typography adapted dynamically for both light and dark themes.
- **Per-Ayah Mastery Toggling & Elevated Fullscreen Controls:** Users can mark and toggle individual ayahs as memorized (`motqan`) with isolated verse-level precision. Audio player bar, audio settings drawer, and surah picker modals are elevated to `z-[10000+]` above fullscreen viewports with native iOS keyboard avoidance.
- **Dynamic Day-by-Day Weekly Planner Wird & Spaced Repetition Badges:** Renders day-specific projected Wird targets (`ورد أساسي: ص XX سورة YY`) and weekly rotated Spaced Repetition review portions (`مراجعة: XX`) for each individual day in the Weekly Planner, with 1-click deep routing to each day's target Medina Mushaf page.
- **Recitation Session Logs:** Log Sheikh feedback, ratings (ممتاز, جيد جداً, جيد, يحتاج تثبيت), and detailed mistake/mutashabihat notes synced with lifeOS Notes engine.
- **Live Offline AI Quran Recitation Tracking (`@tilawa/core` + `onnxruntime-web`):** Cross-platform (Web, iOS, Android) streaming microphone recitation engine integrated in the Quran `التسميع` (Live Recitation) tab. Uses the on-device quantized ONNX FastConformer model (`spliced-clean@1-int8` ~68 MB full / `spliced-clean-lite@1-int8` ~25 MB lite, cached via browser Cache API for 100% offline execution after initial download) to follow recitation word-by-word, support both Memorization Passage mode (with Blind/Hide-Words reveal) and Free Recitation mode, flag memorization mistakes (`wrong_word`, `omitted_word`, `added_word`, `skipped_passage`) with localized feedback (English, Arabic, Egyptian Arabic), and save flagged mistakes directly to Halqah Notes.
- **Android Floating Pill Navigation Dock & Compact Sync Strips:** The Android Material 3 bottom navigation bar renders as a centered floating `64dp` pill dock; on Finance (`/finance`) and Habits (`/habits`), a companion `64dp` circular lavender `+` button sits directly beside the pill bar on the same horizontal row (`10px` gap), replacing redundant floating/header create buttons. Android Screen Time (`AndroidUsageAccessCard`) and Health Connect (`HealthConnectCard`) status cards render as compact single-row strips with inline `Sync now` / permission pills.
- **Persistent Quran player (Web, iOS, Android, Desktop):** Playback continues uninterrupted when navigating away from `/quran` (including in-app deep links and dashboard shortcuts) and stops on sign-out. While a playback session exists, a compact player controls button with progress ring occupies the Brain Dump slot in the top bar (web mobile, iOS — beside the offline `!` indicator — and Android) and web desktop sidebar; Brain Dump remains reachable via its keyboard shortcut (`Alt+B` / `Ctrl+B`), Command Palette, and mobile drawer / Android More sheet, and returns to the slot once no session is active. Tap/click toggles play/pause; long press (and desktop right-click) opens the lazy-loaded player sheet (range, reciter, offline downloads, sleep timer, repeats, pause, speed, cumulative memorization). On Android and iOS `/quran`, the bottom bar keeps the play/pause dock button beside it without replacing Android's Add button on other routes. A paused session stays active for 20 minutes (checked via a single timeout plus `visibilitychange` deadline check), then ends—clearing the top-bar button and lock-screen controls while preserving the last saved surah/ayah position; resuming within 20 minutes restarts the same ayah. Returning to `/quran` during an active or paused session preserves playback and any explicit page request (Khatmah open-reader or deep links) or browsed page while paused, deriving the session's surah/ayah page only when playback moved while the reader was unmounted; with no session active, the selected surah stays synced with the displayed page without firing merely because a session ended. The player sheet supports swipe-down dismissal (finger tracking, threshold dismiss, snap-back below threshold) without interfering with internal scroll, horizontal chip scrollers, or `<select>` menus, alongside backdrop tap, X, and Android system back.
- **Android text size and font:** Settings › Appearance sets the app-wide text size (85, 100, 115 or 130% of the phone's size) and typeface (Cairo, System, Serif, Amiri). Quran text keeps its own face.
- **Android Azkar reader:** The category chooser and position count stay pinned at the top and the counter sits just above the navigation bar. Each zekr opens at its first line and its text shrinks (down to 14px) to fit the space between them; longer ones scroll.
- **Android charts and Finance scope:** Tapping a chart shows its values without a focus box, plots span their card, and the month stepper and bank selector share one row.
- **Digits:** Numbers are written with Western digits (0-9) in every interface language.
- **Khatma Stats (إحصائيات الختمة):** Tracks total time spent in the mushaf reader (accumulated while the reader is open and the tab is visible, persisted to `quran_khatmah_plans.total_reading_seconds`), and separately counts completed full-Quran read-throughs (`reading_khatmas_completed`, incremented when the reading wird advances past page 604) and completed memorization passes (`memorization_khatmas_completed`, incremented when the memorization plan reaches its end boundary). Displayed as a stats card at the top of the Khatmah tab. Local-first with cross-device sync via `useQuranCloudSync` taking the max of local/remote per field so a fresh device or stale fetch can't regress progress.
- **Reading Position Preservation on Habit Completion:** Completing the daily reading-wird habit no longer blindly resets the tracked reading marker to ayah 1 of the newly-advanced page — if the user had already manually marked a further-along position while actually reading (via the "Reading Checkpoint" ayah action), that real position is preserved instead of being overwritten, so wird reminder notifications keep reflecting genuine progress rather than resetting on every habit checkbox tap.
- **Fullscreen Mushaf Page-Turn Scroll Fix:** In the immersive fullscreen reader, turning from the end of one page to the next now resets the fullscreen container's own scroll position (it scrolls independently of the window) and lands the new page's first ayah at the top of the viewport instead of centering it, so auto-scroll page transitions land cleanly at the top of the new page rather than mid-scroll.

### 5.14 Azkar & Daily Supplications (الأذكار والأدعية النبوية)
**Purpose:** Provide comprehensive, 100% offline-compatible daily supplications and prophetic remembrances based on authenticated sources (osamayy/azkar-db), integrated with user sleep rhythms, interactive tactile counting, and digital tasbih.

- **Auto-Offline Compatible by Default:** Complete database of 345 authenticated Azkar across 35+ categories (Morning, Evening, Sleep, Waking, After Prayer, Ruqyah, Travel, Forgiveness, etc.) bundled directly in the client bundle and persisted into IndexedDB (`lifeos-indexeddb` stores: `azkar_favorites` & `azkar_daily_logs`). Zero network connection required for reading, searching, counting, or tracking.
- **Sleep-Module-Linked Contextual Recommendation:** Intelligently recommends the relevant category based on time-of-day and personal biometric sleep patterns:
  - **Sleep Azkar (أذكار النوم):** Dynamically triggered 90 minutes before the user's usual bedtime calculated directly from the Sleep Module (`avgBedtimeMinutes` from sleep stages).
  - **Waking Azkar (أذكار الاستيقاظ):** Displayed during early morning hours (04:00 - 07:00).
  - **Morning Azkar (أذكار الصباح):** Prioritized from Fajr until Dhuhr.
  - **Evening Azkar (أذكار المساء):** Prioritized from Asr until sunset/sleep.
  - **Prayer Azkar (الأذكار بعد الصلاة):** Available during midday and after prayer times.
- **Tactile Interactive Counter Card (`ZekrCard`):** Full card tap target with progressive completion countdown, haptic feedback (`navigator.vibrate` / Capacitor), optional sound chime on finishing, auto-advance to next zekr upon target completion, and expandable virtue/reference details (`الفضل والمرجع`).
- **Digital Tasbih (السبحة الإلكترونية):** Full-screen floating circular counter with animated radial progress ring, selectable targets (33, 100, open/infinity), quick preset supplications, spacebar key support on desktop, and vibration feedback.
- **Offline Full-Text Search with Diacritic Normalization:** Fast local search filtering text regardless of Arabic Tashkeel or Alef/Yaa/Taa-Marbutah variations.
- **Bookmarks & Favorites:** One-tap bookmarking to quickly access personal favorite supplications offline.
- **Interactive Recitation & Counting:** Large touch targets, sound completion chimes, vibration haptics, and auto-advance capability. On iOS, native card sliding supports RTL Arabic navigation (swipe left advances to next, swipe right returns to previous) with velocity and offset thresholds, zero-padding edge-to-edge layout, and drag isolation preventing unwanted tap increments and vertical pull-to-refresh jitter.
- **Dashboard Spiritual Widget (`AzkarDashboardWidget`):** Live dashboard widget indicating today's recommended Azkar progress, completed count, and one-click deep link to recitation.
- **Auto-Completed Habit Sync with Night Grace Window:** Finishing a Morning/Evening/Sleep Azkar category auto-marks the matching user Habit as done for the day. Evening and Sleep Azkar completed between midnight and 6 AM are credited to the previous calendar day's habit instead of the new day's, so reading night azkar late doesn't leave the new day's habit falsely pre-completed before anything has been done on it.

### 5.15 Cognitive Brain Dump & Asynchronous Thought Vault
**Purpose:** Frictionless, instant thought capture with deferred AI planning, smart conflict-free awake-time task distribution, and bi-directional checklist synchronization.

- **Instant Quick-Save & Append (<100ms):** Quick thought capture with `Cmd+Enter` keyboard shortcut and voice dictation. Users can append thoughts to today's daily log or save discrete atomic cards without waiting for AI analysis.
- **Thought Inbox & Search:** Chronological stream of all captured thoughts with full-text search, time stamps, and organization status badges (`Pending / Unprocessed` vs `Organized`).
- **Unified Single Daily Journal Lifecycle:** Maintains strictly one unified daily Brain Dump Journal note (`Brain Dump Journal (YYYY-MM-DD)`). When organized via midnight cron or batch organizer, structured AI insights and action items are formatted above the raw thought log in-place without creating duplicate notes.
- **Smart Awake-Time Task Distribution Engine:** Analyzes action items against user wake/bedtimes (from sleep tracking metrics), existing scheduled tasks, and calendar events to distribute tasks into open, conflict-free awake slots with recommended lists (`Work`, `Learn`, etc.) and tags (`#servixa`, etc.). Weekly redistribution and the Tasks page's "Reorganize This Week" mode both harvest overdue tasks as well as current-week items, regardless of whether the task was created manually or by AI/Brain Dump.
- **Bi-Directional Note & Task List Sync:** Tasks created from Brain Dumps maintain bi-directional linking via `source_note_id`. Toggling a task as complete in the To-Do list, Tasks page, or Dashboard automatically checks off the corresponding `- [x]` item in the organized Brain Dump note and vice-versa.
- **iOS Triple-Tap Back Tap Integration:** Launch LifeOS directly into Brain Dump quick-capture from any screen or app via `lifeos://braindump?text=`.
- **Remote Brain Dump Append Endpoint (`append-braindump`):** Supabase Edge Function and PostgreSQL RPC (`append_to_daily_braindump`) allowing iOS Apple Shortcuts, Siri, OpenClaw bots (`BD <text>`), and external webhooks to append thoughts directly to today's unified Brain Dump note with automated timestamps.
- **Raw Thought Carried Into Task Details:** Any task created from a Brain Dump — whether via the manual "Add Task" action, the AI Organizer, a batch "Sync Tasks" export, or the "Organize & File" / nightly auto-organizer flow — has its `description` populated with the original raw thought text it was extracted from, so the full context is always one tap away on the task itself instead of being lost once the note is organized.
- **Auto-Organizer Now Creates Real Tasks:** Both the manual "Organize & File" action and the nightly `braindump-organizer` cron now actually insert real Task rows for extracted action items (deduped by title against tasks already linked to that note via `source_note_id`), instead of only baking `- [ ] title` checkboxes into the organized note's text with no underlying task.
- **Fixed Compounding Re-Organize Body:** Re-running organize (manually or via the nightly cron) on a note that was already organized previously now extracts only the genuine raw entries appended since (from after the `### 🕒 Raw Thoughts Log` marker) instead of re-feeding the AI its own prior summary/checkboxes nested inside that marker — previously, repeated re-organizes buried the real content one level deeper each time until the AI saw nothing new to extract.
- **Date-Aware Auto-Organizer:** The AI extraction prompt for each action item now also asks for a `due_date` computed from any day/date named in the text (weekday, "tomorrow", written date, or numeric `D/M` — DAY/MONTH, not month/day), falling back to a deterministic numeric-date regex on the title if the model omits it, and only defaulting to today's date when no day is mentioned at all — previously every auto-organized task was hardcoded to today's date regardless of what the text said.
- **Universal `#braindump` Tagging:** All tasks generated from Brain Dumps (via manual extraction, batch sync, or the automated organizer) are automatically tagged with `#braindump` (color `#8b5cf6`), allowing instant filtering and mass cleanup.
- **Cross-Status Deduplication & Idempotency:** The organizer checks existing tasks across ALL statuses (active, completed, won't do) using normalized titles and fuzzy similarity (>60% Dice/Jaccard metric) as well as raw content SHA-256 hashing. Once an action item has been created, marking it as completed or won't-do will NEVER result in it being re-created on subsequent brain dump processing.
- **Batch Processing & IndexedDB Persistence:** Batch task deletion via `useBatchDeleteTasks` purges target tasks and cascades child subtasks across React Query cache, Supabase DB, and offline IndexedDB persistence (`idbSaveTasks`) simultaneously, preventing deleted tasks from resurfacing upon page reload.
- **Tag-Aware Brain Dump Selection:** The "Select Brain Dump" action intelligently detects if the user is already inside the `#braindump` tag view and selects all visible tasks across active, completed, and won't-do sections, while also detecting notes originating via `source_note_id`.
- **Full Text Selection in Modal:** The Brain Dump capture and review modal explicitly supports native text selection across web and mobile views (`.braindump-selectable`, `select-text`), ensuring users can highlight, copy, and excerpt notes seamlessly.

### 5.13 Gamification (Points System)
**Purpose:** Behavioral reinforcement through reward mechanics.

- Points earned for: On-time task completion, habit adherence, meeting sleep goals, staying under screen time limits
- Real-time points balance
- Points transaction history (audit trail)
- Daily points sync worker (background calculation)
- Custom rewards: Users create rewards with point costs
- Reward redemption flow
- Task rescue: Spend points to un-overdue a task
- Streak rescue: Spend exponentially increasing points to restore broken streaks (detox habits excluded; checkboxes show standard checkmarks)

### 5.14 AI Assistant & Copilot
**Purpose:** An intelligent chatbot companion that aggregates workspace data (tasks, habits, notes, events, transactions, sleep, screentime) as context to answer user queries, offer life-coaching, and execute database changes directly.

- **Conversational UX:** Premium chat interface with backdrop-blur, custom avatars, scroll-anchoring, and slide-in animations.
- **Deterministic User Profile Avatars (Blobatar):** Every user is automatically assigned a deterministic geometric Blobatar avatar generated from their email or user ID. The avatar is displayed consistently in Settings, the navigation sidebar, and the mobile drawer header, giving each user a personalized profile picture with zero external storage requirements.
- **First-Use Personalized Onboarding & Opt-In Tour (`OnboardingWizardModal` & `AppJoyrideTour`):** On first use (gated on `isRemoteUiSettingsReady` so returning users on new browsers never see a flash), a skippable 3-step Setup Wizard asks what the user wants to focus on (Prayers & Salah-centered planning, Quran & Azkar, Jannah habits & progressive Detox for leaving harmful habits, honest time/life insights across Screen Time & Sleep, Tasks & Focus, Finance, Notes), their daily workflow style, and optional free-text goals. A Hybrid Smart Recommendation Engine (`generateSmartOnboardingSetup` in `src/lib/onboardingRecommendations.ts`) uses fast-tier AI (`askAIFast`) bounded by a strict **3.5-second** `AbortController` timeout—falling back silently to a deterministic keyword-aware recommender (`buildRecommendedSetup`) if offline or slower—to propose initial sidebar modules, Jannah & Detox starter habits, Today starter tasks, daily targets, and prayer city calibration (GPS or city search). Users then land on a personalized Dashboard with a dismissible `GettingStartedChecklist` and actionable module empty states, and can launch the streamlined 6-step viewport-aware `AppJoyrideTour` on demand via any **"Take 30s tour"** button or re-run the wizard from Settings.
- **Default Pinned Navigation Items:** The drawer navigation's initial pinned items highlight Habits (`/habits`), Screen Time (`/screentime`), Quran (`/quran`), and Azkar (`/azkar`), ensuring priority routines and spiritual anchors are reachable in a single tap.
- **Agentic Quick Actions:** Parse structured tags from the AI response (e.g. `[ACTION:create_task|...]`) to render interactive cards. Users can click "Execute" to write directly to their database.
- **Onboarding Redirection:** Renders instructions and direct settings links if AI integration or API keys are missing.
- **Shortcut Templates:** Quick-prompt buttons for daily schedules, weekly sleep/screentime coaching, expense auditing, and note synthesizing.
- **Voice Dictation Integration:** Global dictation shortcut integrated inside the floating action button (FAB) quick menu. The speech recognition (optimized for English/Arabic) transcribes the user's voice prompt and routes it directly to the AI Assistant chat thread, automatically triggering query execution or coaching responses.
- **AI Toggle Integration Visibility:** When the user disables the AI Integration setting, all AI-related entrypoints, shortcuts, icons, and menus (including the Sidebar link, the Quick Add mic icon, the Dashboard FAB voice assistant, the row context voice dictate menu, and the Analytics AI coach card) are dynamically hidden.
- **AI Coaching & Hints:** An AI Coaching & Insights panel is added to the Analytics Overview page. Utilizing mathematical Pearson correlation coefficients computed across sleep, screentime, tasks, habits, and finance metrics, the coach generates highly useful, mathematically grounded, and actionable suggestions tailored to user performance.
- **Multi-Provider AI Fallbacks & Smart Health Routing:** Seamless integration across **Dahl Inference API** (MiniMax M2.7, Kimi K2.6, DeepSeek V4 Flash) and **Bynara API Router** (20 frontier & flash models). Features an intelligent self-healing routing queue that automatically cascades to healthy candidates upon encountering HTTP 429 rate limits, server 5xx errors, or timeouts. Failing models are assigned timed cooldown penalties and neglected in subsequent candidate queues, while the fastest working model is automatically cached in memory and used for all future requests. Includes a real-time Model Diagnostics & Health Inspector in Settings with 1-click benchmarking.
- **Timestamps:** Every chat message shows its send time, and the Chat History sidebar shows each saved thread's last-activity time (or date + time for older threads), so past conversations are easy to place in time.
- **Resilient Error Display:** If an AI provider or an intermediary gateway fails with a non-JSON (e.g. HTML) error body, the raw markup is never rendered into the chat — it would otherwise inject foreign styling into the page — and a plain, readable error message is shown instead.
- **Brain Dump Auto-Organizer Opt-In:** The nightly server-side job that summarizes Brain Dump notes with AI is off by default and only runs for users who explicitly enable "Auto-organize Brain Dump notes" under Settings > AI Assistant > Automations. It only ever processes that user's own notes using that user's own AI keys.

---

### Privacy and consent
- Public privacy policy (`/privacy`), terms of service (`/terms`) and account-deletion page (`/delete-account`), linked from the landing footer, sign-in, sign-up and account settings.
- On Android, a disclosure screen asks for consent before SMS, app usage and Health Connect access and before the first AI request. "Not now" leaves the feature off.
- Account deletion also removes uploaded images.

## 6. User Journeys & Use Cases

### Journey 1: Morning Routine (2-minute check)
1. User opens app → Dashboard Quick View loads
2. Sees prayer countdown + quick log buttons → Taps to log Fajr (On Time)
3. Sees 3 tasks due today in order of urgency → Taps first to open detail sheet
4. Sees sleep score from last night (7.2/10) → No action needed
5. Reviews today's habits checklist → Taps "Read 10 pages" to log
6. Closes app. Total time: 90 seconds.

### Journey 2: Weekly Review (Sunday evening)
1. User navigates to Analytics
2. Views Weekly Report (auto-generated)
3. Sees score ring: 72/100 (up from 65 last week)
4. Reviews delta badges: Sleep +12%, Screen Time -8%, Tasks completed +5
5. Reads AI suggestions: "You sleep best on days with <2h social media"
6. Adjusts screen time target from 8h to 7h for next week
7. Views habit heatmap → Notices Friday is consistently weak for gym habit
8. Sets Friday gym reminder notification

### Journey 3: Bank SMS Automation
1. User receives bank SMS: "You have spent EGP 500 at CARREFOUR"
2. SMS is auto-forwarded to lifeOS Edge Function
3. Parser extracts: amount=500, merchant=CARREFOUR, balance=...
4. Transaction auto-inserted with category inferred as "Groceries"
5. User opens Finance → Sees transaction already logged
6. Reviews category breakdown → Groceries at 15% of monthly spending

### Journey 4: Offline Mode
1. User is on a flight (no connectivity)
2. Creates 3 new tasks, logs 2 habits, adds a transaction
3. All operations queued in IndexedDB with offline banner showing
4. Lands, connects to WiFi
5. Offline queue auto-replays → All data synced to Supabase
6. React Query cache invalidated → UI updates with server-confirmed data

---

## 7. Feature Specifications

### 7.1 Authentication Flow & 100% Offline Resilience
```
[Login/Signup Page]
  → Online: Email+Password or Google OAuth → Supabase Auth JWT session
  → Offline: Direct Offline Mode / "Continue in Offline Mode" → Local UUID session
  → AuthContext updates global state & synchronously hydrates from `lifeos_offline_session`
  → iOS keyboard open → page layouts shrink to the space above it and stay scrollable
  → Online and server session rejected (refresh token gone) → login screen; unsynced offline writes kept for the same user
  → user_app_settings fetched (or local fallback) and applied (theme, accent, nav)
  → Instant Redirect to Dashboard (no loading flash on offline restarts)
```
- **Session Preservation When Offline:** On network disconnect, Supabase token expiry, or transient fetch errors during background token refresh, `AuthContext` guarantees the active user session is never cleared. The app stays 100% functional offline indefinitely without being kicked to the login screen.
- **Offline Workspace Access:** Users can access the app with zero internet connection via "Continue to Offline Workspace" or offline credentials. Mutations are optimistically rendered and queued in IndexedDB via `addToOfflineQueue` for replay upon reconnect.
- **Explicit Sign-Out Contract:** Sessions and local user caches are only purged upon explicit, user-initiated logout via `signOut()`.

### 7.2 Dashboard State Machine
```
State: Quick_View → Strategic → Annual_Review
  ↓ cycleDashboardMode() on double-tap/settings
Each state:
  - Loads different widget layout
  - Fetches different data queries
  - Quick_View: today's timeline
  - Strategic: horizon-based tasks
  - Annual_Review: year aggregation + notes
```

### 7.3 Task Lifecycle
```
Create → Active → Complete/Overdue/Archived
  ↓
Recurring: Spawns next instance on completion
  ↓
Can convert to Habit at any time
```

### 7.4 Habit Logging Flow
```
Scheduled Date Arrives
  → User logs (check/number/timer)
  → habit_logs row inserted
  → Streak recalculated
  → Analytics updated
  → Points awarded (if eligible)
```

### 7.5 Notification Dispatch Architecture
```
Supabase Edge Functions (scheduled via cron):
  prayer-notifications-dispatch → Queries prayer times per user → Sends push
  habit-notifications-dispatch → Queries habit schedules → Sends push
  calendar-notifications-dispatch → Queries upcoming events → Sends push
  send-task-reminders → Queries task due times → Sends push
  report-notification-dispatch → Triggers weekly/monthly report ready
  braindump-organizer → Server-side AI summarization and organization of past brain dumps

Client Handlers:
  Service Worker (web): Receives push → Shows notification with actions
  Capacitor Push (iOS): Receives push → Shows native notification
  Desktop app: reminders raised by the running app as native notifications
```

Phone apps (iOS and Android) schedule reminders on the device for the next 7 days and refresh them when data changes, on resume and at midnight. Each kind of reminder has a guaranteed share of the iOS limit of 64; snoozes survive a refresh. Reminders and their buttons use the app language. Turning reminders off stays off. A tap opens the matching screen without reloading the app.

### 7.6 Offline Sync Flow
```
User Action (create/update/delete)
  → isOnline() ? Direct Supabase call : Queue in IndexedDB
  → Queue entry: { id, op, entity, payload, timestamp }

On Reconnect:
  → processOfflineQueue() iterates entries
  → replayOne(entry) calls Supabase
  → Success: Remove from queue
  → Failure: Keep in queue for retry
  → Update lastSyncAt timestamp
  → Invalidate React Query cache
```

Habit and meal ticks, and "Done" pressed on a reminder, are queued when they cannot be sent. The phone apps drain the queue on start, reconnect and return, and do not refetch everything on a timer.

### 7.7 Personalized Onboarding Wizard & Opt-In Feature Tour
- **Personalized First-Run Setup (`OnboardingWizardModal`):** Gated by `isRemoteUiSettingsReady` and persisted via `hasCompletedOnboarding` (automatically inferred for legacy users with `hasCompletedTour: true`), the 3-step wizard captures initial focus areas, workflow style, optional free-text intention/detox goals, and prayer location (GPS/city search). Fast-tier AI tailors the setup within a 3.5s SLA (`askAIFast`) with instant deterministic fallback (`buildRecommendedSetup`).
- **Getting Started Checklist & Actionable Empty States:** A dismissible `GettingStartedChecklist` card on Quick View tracks live first-day milestones alongside actionable empty states across Tasks, Habits (Jannah & Detox starter packs), Sleep, Screen Time, and Finance.
- **Opt-In 6-Step Guided Tour (`react-joyride`):** Triggered explicitly via **"Take 30s tour"** (wizard Step 3, Getting Started checklist, or Settings), running on `/dashboard` with viewport-specific selectors for:
  - Spiritual Anchor (`[data-tour="spiritual-banners"]`)
  - 24-Hour Day Progress timeline (`[data-tour="day-progress"]`)
  - Core Quick Metrics (`[data-tour="metric-cards"]`)
  - Due Today checklist & Salah action stream (`[data-tour="due-today"]`)
  - Cognitive Brain Dump (`[data-tour="brain-dump"]` / `[data-tour="mobile-brain-dump"]`)
  - Focused Module Navigation & Settings (`[data-tour="sidebar-nav"]` / `[data-tour="mobile-nav"]` / `[data-tour="settings-nav"]` / `[data-tour="mobile-menu"]`)
- **Persistence & Replayability:** Onboarding & tour state (`hasCompletedOnboarding`, `hasDismissedGettingStarted`, `onboardingProfile`, `onboardingChecklistExtras`, `hasCompletedTour`) is persisted in Zustand and synced to Supabase `user_app_settings`. Users can re-run the Setup Wizard or replay the 30s tour anytime via Settings.

---

### Shared SMS Learning & AI Training Corpus (on by default after SMS consent, Android + iOS Shortcut)
Agreeing to the bank SMS disclosure turns sharing on; the switch in Settings turns it off and it stays off (and existing Android accounts with prior SMS consent are enrolled on update unless they opted out).
Non-personal financial SMS read on Android (recorded, review, ignored OTP/promo/declined, and re-scanned historical messages, excluding phone-number senders) and SMS forwarded via iOS Shortcut (`process-sms`) are saved with their raw `sender` name, message body, parser labels, and owner corrections in `sms_ai_corpus` (without the 20/day or 500-total cap), alongside redacted correction templates in `sms_training_samples`. Migration `20261209000002_sms_ai_corpus.sql` also backfills existing accounts' historical `transactions` SMS rows and one-time Android memory upload syncs remembered device messages. Opting out in Settings stops collection and deletes the user's rows from `sms_ai_corpus`, `sms_training_samples`, and `sms_sharing_consent`.

## 8. Platform Strategy

### 8.1 Web/PWA
- Target: Modern browsers, installable as PWA (Desktop / Mobile web)
- Router: BrowserRouter
- Service Worker: Workbox-based injectManifest with precaching
- Push: Web Push API with VAPID
- Storage: localStorage + IndexedDB
- App Shortcuts: W3C Web App Manifest shortcuts for Quick Expense (`/finance?quick=expense`), Brain Dump (`/dashboard?open=braindump`), New Task (`/tasks?quick=add`), and Quran (`/quran`)
- Web Share Target: Ingest shared text, links, and titles directly into Brain Dump capture
- Technical SEO & Discovery: Structured Schema.org (`WebApplication` JSON-LD), compliant `public/robots.txt` with explicit AI crawler definitions (GPTBot, ClaudeBot, PerplexityBot), `public/sitemap.xml`, and complete Open Graph / Twitter Card metadata.
- Viewport & Mobile Web Ergonomics: Native `100dvh` viewport boundary, liquid tab bar bottom clearance (`pb-28 sm:pb-12`), dynamic safe-area insets (`env(safe-area-inset-*)`), zero horizontal jitter across mobile browsers, and the optional `AppFooter` ("Made by Ghassan" / GitHub repo bar) hidden by default across all platforms (`showAppFooter: false`).
- Base URL: `/`

### 8.2 Android Native (Capacitor & WorkManager)
- Target: Android 7.0+ (API 24+)
- Router: BrowserRouter
- Start & sign-in: no marketing landing page — `/` opens the dashboard when signed in, otherwise `/login`. Email/password sign-in runs inside the WebView. Google sign-in opens the system browser and returns through `lifeos://auth/callback`, which becomes a Supabase session (`src/lib/androidAuth.ts`). The session is stored in an encrypted on-device store (Android Keystore), not in WebView localStorage. It survives app restarts, and the app's background jobs use the same session.
- Background sync uses the user's own session: after sign-in, the app gives its native side the backend address and the signed-in session. Screen time uploads are sent as that user, and the native side renews the session by itself while the app is closed. Signing out wipes the session and stops background sync. No backend address is built into the native code.
- Edge-to-edge: the app draws behind transparent status and navigation bars on every Android version. Content is padded by the bar sizes so it never sits under them. Bar icons turn light or dark with the app theme, and the keyboard pushes content up instead of covering the focused field.
- Material 3 design tokens & full Android M3 ports: the Android app has its own Material 3 color, type, shape and motion tokens (`src/styles/m3-tokens.css` mapped into `src/index.android.css`), applied across every core and secondary screen (Dashboard, Tasks with haptic swipe rows, Habits, Finance with segmented controls and SMS badges, Calendar, Health, Sleep, Screen Time with Usage Access status card, Notes, Settings, Quran, Azkar, Qadaa, Weekly Planner, Focus, Points, Analytics, Chat) as well as portaled dialogs and FABs.
- Wallpaper colours (Material You): on Android 12 and newer, the Material 3 screens take their colours from the phone's wallpaper, in light and dark. A wallpaper change is picked up when you return to the app. **Settings → Android → Wallpaper colours** turns it off (on by default, remembered per device, not synced). Older Android versions use the brand palette.
- Navigation: a Material 3 bottom bar with four pages (by default **Dashboard, Tasks, Habits, Finance**) and **More**. More opens a bottom sheet with every other section (in your Settings → Layout order and visibility; Settings is always there). A dot on More means a weekly or monthly wrap is waiting. A top bar shows the screen name, Brain dump and your profile, adds a back arrow outside the four main sections, and changes shade when you scroll. The bar is hidden in the AI assistant and Quran. On Dashboard, Tasks, Habits and Finance a **+** button animates in beside the bar (Dashboard asks what to add). **Settings → Bottom bar** picks and orders the four pages; the choice syncs with the account. Settings opens as a searchable, grouped list that shows one section at a time.
- Back button and back gesture: Back first closes whatever is on top (a sheet, dialog, drawer, menu, selection mode or the tour; during setup it goes to the previous step). Otherwise it returns to the previous screen. On the start screen (your default tab, or sign-in when signed out) it sends the app to the background without closing it. A screen opened with no history goes to the start screen instead of leaving the app.
- Haptics & Motion: Material 3 timing (`prefers-reduced-motion` honoured) and system-aware haptics (`useHaptics` respecting Android's Touch feedback setting) on nav switching, completions, toggles, swipes, long-presses, and destructive confirms.
- Notes, Settings → Android, Notifications, App identity (vector adaptive + monochrome icons, SplashScreen API, version derived from `package.json`), Release build (`BUILD_TYPE=release` with R8 + `make-keystore.sh`), Demo build (`DEMO=1`), On-device bank SMS → transactions (CIB, NBE, Banque Misr, QNB, HSBC, Banque du Caire, ABK, ADIB, SAIB, InstaPay messages, Vodafone/Orange Cash; selectable historical inbox sync with 60 days / 6 months / 1 year / All time + chunked progress + Cancel; `sms_ai_corpus` AI training capture), Permissions onboarding (`/permissions`), Health Connect sync (sleep, steps, weight, workouts), Native Background Screen Time Worker (`ScreenTimeWorker` + Android first-class device bucket in `screentimePlatform.ts`), and Android over-the-air updates (own `version-android.json` feed; a bundle that needs newer native code waits for a new APK).
- App Shortcuts: Android static `shortcuts.xml` long-press launcher shortcuts for Add Expense, Brain Dump, New Task, and Quran.
- Deep Links: `lifeos://` custom URL scheme (`lifeos://finance?quick=expense`, `lifeos://braindump`, `lifeos://tasks?quick=add`, `lifeos://quran`).
- Native Bridge Plugin: `LifeOSAndroidBridge` providing user authentication sync, permission inspection, and immediate screentime triggers.

### 8.2 iOS Native (Capacitor)
- Target: iOS 13+
- Router: BrowserRouter (with native navigation)
- Push: Capacitor Push Notifications (APNs)
- Local Notifications: Capacitor Local Notifications
- Haptics: Capacitor Haptics
- Keyboard: Capacitor Keyboard (resize: none, style: dark)
- App Shortcuts: UIApplicationShortcutItems (3D / Haptic Touch long-press launcher shortcuts for Add Expense, Brain Dump, New Task, and Dashboard)
- Deep Links & OAuth: `lifeos://` URL scheme (`lifeos://finance?action=new`, `lifeos://braindump`, `lifeos://tasks?action=new`, `lifeos://quran`, and `lifeos://auth/callback` for Supabase Google OAuth handoff).
- Status Bar: Synced with app theme
- Badge: Updated based on notification count
- OTA: Capacitor Updater (manual checks)

### 8.3 Desktop (Tauri, Windows and Linux)
- Target: Windows (MSI and NSIS installers), Linux (`.deb` and AppImage). The shell lives in `src-tauri/`.
- Same screens as the web app: the desktop build uses the `.web` files unless a `.desktop` file exists.
- System tray: closing the window hides it to the tray; the Settings toggle turns the icon off, and closing then quits.
- One running instance: launching again brings the open window forward.
- Local notifications: reminders for tasks, habits and events are raised by the running app through native notifications.
- Google sign-in opens the system browser and returns through the `lifeos://auth/callback` link.
- AI providers and calendar subscriptions are requested by the shell, so no server proxy or CORS support is needed.
- External links open in the system browser; backups and calendar exports are saved to Downloads.
- Updates: at startup the app checks the latest GitHub release and offers to install a newer signed version.
- Upgrades from the earlier Pake builds keep the same application identifier and profile folder.

#### 8.3.1 Linux Desktop (GNOME / Adwaita) UI
- **Native Styling:** GNOME / Adwaita styling through the `linux` platform UI override, applied automatically in the desktop app.
- **CSS Blur Disabled:** Backdrop blur is disabled on Linux to keep WebKitGTK rendering fast and legible.
- **Window Controls:** The window has no native decorations. An in-page title bar (on every screen, including sign-in) follows GNOME's configured button layout, and edge handles resize the window.
- **Microphone and Location:** The shell grants both to the app, for Quran recitation and prayer times.

### 8.4 Browser Extension (Companion & Web Clipper)
- Target: Chrome, Brave, Edge, Firefox (Manifest V3)
- Chronos Screentime Companion: Accurately tracks active website domains and URLs in background, logging duration and sessions to `screentime_daily_website_stats`.
- Real-time Screentime: Aggregated active screen time for today displayed at top of popup.
- Web Clipper: Smart capture of title, URL, selection, article text with custom prompt instructions.
- Target Note Selection: Defaults to `"Projects I wanna try"` (or user setting) with auto-detect.
- Daily Action Hub: Today's pending tasks, quick task creator with priority/time, and 1-tap habit completion toggles.
- Auth & Sync: 1-Click credential sync from open lifeOS tabs + direct Supabase PostgREST client.
- Storage: Chrome sync/local storage.
- Base URL: `./` (relative paths)

### 8.4 Platform Resolution (Build-Time)
```
Vite Custom Plugin:
  .platform imports → resolved to .ios, .web, .android or .desktop
  index.css → resolved to index.ios.css, index.web.css, index.android.css
  Desktop fallback: If .desktop.tsx doesn't exist, use .web.tsx
```

---

## 9. Design & UX Requirements

### 9.1 Design System
- **Framework:** Tailwind CSS v4 with custom `@theme` directives and explicit root variant (`@custom-variant dark (&:where(.dark, .dark *));`) ensuring class-based theme toggles accurately override OS-level dark media queries across all components.
- **Theme Modes:** System Auto (matches iOS/device appearance automatically with dynamic `prefers-color-scheme` listener), Light mode, and Dark mode (`#09090b` background).
- **Comprehensive Component Theme Parity:** Full light/dark semantic color consistency across previously dark-locked components, including the Habit Stats & Adherence modal (`HabitStatsModal`), the Weekly Planner days matrix and top banners (`WeeklyPlanner`), the Khatma planner dual daily wird cards (`KhatmahPlannerView`), Surah chapter banners and navigation elements (`QuranReaderView`), and the desktop & mobile audio player bar and settings drawer (`AudioPlayerBar`).
- **Title Bar & Status Bar Integration:** Native status bar (`@capacitor/status-bar`), virtual keyboard (`@capacitor/keyboard`), and HTML `theme-color` / `color-scheme` dynamically synchronize with the active theme and iOS safe area header (`#1c1c1e` dark / `#f9f9f9` light), ensuring seamless visual integration without title bar glitches.
- **Accent Themes:** 6 options (Zinc, Blue, Green, Violet, Rose, Amber) — full app tinting
- **Border Radius:** XL (0.75rem), iOS Squircle (28px)
- **Typography:** System font stack, 16px minimum on mobile inputs
- **Animations:**
  - Task enter: 140ms fade + translateY
  - Checkmark draw: 180ms SVG stroke animation
  - Modal sheet: 350ms cubic-bezier(0.32, 0.72, 0, 1)
  - Section transition: Unified 200ms cubic-bezier(0.22, 1, 0.36, 1) fade + 6px vertical rise (`.section-slide-in`), respecting `prefers-reduced-motion`
  - Report elements: Staggered count-up and section-in

### 9.2 UI Patterns
- **Details Sheet:** iOS-style slide-up modal for all CRUD. Consistent across every module. Backdrop dismissal verifies both `mousedown` and `click` originated on the backdrop so dragging text selection outside the sheet never closes it unexpectedly.
- **Command Palette:** ⌘K for global search and command execution.
- **Loading Screen & Unified Spinner:** Full-screen overlay and route/widget async states share the unified `Spinner` and `SectionLoader` primitives (`src/components/ui/Spinner.tsx`).
- **Offline Banner:** Subtle top banner when network is disconnected.
- **Privacy Mode:** `blur(4px)` on financial data, clears on hover.
- **Liquid Glass (iOS):** Backdrop-filter blur + SVG refraction filter for native feel.
- **Optimistic Interactions:** State toggling (tasks completion, habits logging, and backlog prayer status updates) transitions state client-side immediately, resolving Supabase mutations in the background to ensure a zero-latency experience.

### 9.3 Responsive Breakpoints & Mobile Browser UX
- Mobile: < 768px (bottom nav, single column, touch-optimized)
  - **Dynamic Viewport Height (`100dvh`):** Full adaptation to mobile browser URL/navigation bars collapsing and expanding, eliminating bottom clipping and layout shifts across Chrome, Safari, and Firefox.
  - **Scroll-Preserving Gesture Hygiene:** Elimination of accidental center-screen swipe tab switching during vertical thumb scrolling, preserving standard vertical page flow and horizontal card interactions.
  - **Frosted Native-Feel Bottom Navigation & Floating Glass Drawer:** Backdrop-blur (`backdrop-blur-2xl`) container with active indicator pills and safe-area inset compensation. The mobile navigation drawer on web adopts the iOS floating glassmorphic card design (`z-[280]` on `z-[270]` backdrop), floating 12px from edges with `rounded-[24px]` and `backdrop-blur-xl`. This ensures the sidebar is rendered cleanly above the bottom navigation bar (`z-50`) without being obscured or trapped underneath. Features pinned quick-access items row (`pinnedNavItems`), compact 44px touch targets (`min-h-[2.75rem]`), and dedicated profile/settings card.
  - **Tasks Lists Drawer Mobile Layering:** The Tasks lists drawer and mobile backdrop are elevated to `z-[280]` / `z-[270]`, ensuring list switching remains unobstructed by bottom navigation bars.
  - **Contextual Mobile Header:** Displays active route title (e.g. Dashboard, Tasks, Habits, Focus, Calendar, Analytics) with quick actions and profile navigation.
  - **Stabilized Mobile FAB:** Increased scroll delta threshold (35px) preventing rapid flickering/resizing during normal touchscreen jitter, positioned comfortably above the bottom navigation bar.
  - **Virtual Keyboard Resizing:** Viewport meta `interactive-widget=resizes-content` ensuring forms and sheets resize cleanly without layout distortion on mobile browser keyboards.
- Tablet: 768px - 1024px (collapsible sidebar, 2-column grids)
- Desktop: > 1024px (full sidebar, multi-column layouts, keyboard shortcuts)

### 9.4 iOS-Specific UX
- Safe area insets respected (notch, home indicator)
- Keyboard-aware layout with CSS `--keyboard-height` variable
- Pull-to-refresh on scrollable lists
- Swipe actions for quick task/habit actions
- Haptic feedback on task completion, habit log, and transaction save
- Liquid glass card styling with native backdrop-filter

### 9.5 Desktop-Specific UX
- Keyboard shortcuts modal (⌘/Ctrl + ?)
- Global Ctrl/Cmd + Enter to submit any form
- Picture-in-Picture focus timer window
- System tray integration (hide on close)


### 9.6 Web Design System (web build)
- **Single source of truth:** `src/styles/tokens.web.css`, imported only by `src/index.web.css` (the iOS stylesheet is unaffected). Tokens use new names (`ds-*`, `text-caption`, `rounded-control`) so adoption is opt-in per component.
- **Semantic colors:** surface, raised, sunken, separator, hover, three text levels (`ink`, `ink-2`, `ink-3`), one accent, and status colors (`success`, `warning`, `danger`). Text levels and status colors meet 4.5:1 on page and raised surfaces in both themes.
- **Type scale:** caption 12px (the minimum; no 9-11px text), label 14, body 16, title 18, heading 24, display 32. Section labels use sentence case, not uppercase tracked micro-labels.
- **Radius:** `rounded-control` (10px) for buttons, inputs and rows; `rounded-card` (14px) for cards; `rounded-pill` for chips and switches.
- **Elevation and motion:** a border plus at most one soft shadow; no gradients, glows or colored shadows. State changes 120ms, entrances 200ms; all motion is disabled under `prefers-reduced-motion`.
- **Primitives** (`src/components/ui/`): `Button`, `AddButton` (canonical icon-only `+` button used across module headers), `IconButton` (label required), `Spinner` / `SectionLoader`, `PageHeader`, `Switch`, `Segmented` (arrow-key navigation), `Card` / `SectionTitle` / `ListRow`, `EmptyState`, `Skeleton` / `SkeletonRows`, and `Toast` with `toast.undoable()`. Web components use `ui/cn.ts`, a class merger that knows the custom scale.
- **Unified Section Layout, Module Titles & Focus Rings:** Feature routes share the standard `w-full max-w-7xl mx-auto px-3 sm:px-6 pb-28 sm:pb-12` container geometry and Finance-style plain `PageHeader` (`text-3xl font-bold tracking-tight` + muted subtitle, without icon boxes, header divider bars, or nav-card wrappers). Global `:focus-visible` uses radius-following `box-shadow` rings in `@layer base`. Dashboard top-row cards (`Day progress`, `Today's targets`, `This week`) stretch to equal heights (`h-full`) and display rounded `Xh Ym` durations on bars and hover/touch tooltips, while Sleep and Analytics charts bind SVG axis/tooltip colors directly to `--color-*` theme tokens and pair `Total Income` with `Net Cash Flow`.
- **Desktop shell:** the sidebar is expanded with labels on first visit at 1280px and wider, and the user's collapse choice persists. Collapsed icons show their name on hover. Brain dump and Wrap entries use neutral styling with a static dot instead of pulsing indicators.
- **Calendar:** feed subscription links live in a collapsed "Calendar feeds" section of the day panel.

---

## 10. Gamification & Engagement

### 10.1 Points Economy
| Action | Points Earned |
|--------|---------------|
| Complete task on time | +10 |
| Complete high-priority task on time | +15 |
| Log habit for the day | +5 per habit |
| Maintain 7-day streak | +20 bonus |
| Meet sleep goal | +10 |
| Stay under screen time limit | +10 |
| Weekly report viewed | +5 |
| Missed/Overdue prayer penalty | -50 |
| Late prayer penalty | -25 (refunds 25 points if updated from Missed) |
| Prayed prayer penalty | 0 (refunds 50 points if updated from Missed) |

### 10.2 Points Spending
| Action | Points Cost |
|--------|-------------|
| Rescue overdue task | -50 |
| Rescue broken streak | -2^(streak_length) |
| Redeem custom reward | -cost |

### 10.3 Engagement Mechanics
- **Streaks:** Visual fire indicators, rescue mechanic for invested users
- **Reports:** Weekly/Monthly Wraps with shareable stats
- **Suggestions:** AI-generated insights create "aha!" moments
- **Autopilot:** Target self-adjustment reduces manual maintenance
- **Wrap Notifications:** Push when reports are ready creates re-engagement loops

### 10.4 Retention Hooks
- Daily points calculation (reason to open daily)
- Prayer notifications (religious obligation drives daily open)
- Habit reminders (scheduled consistency)
- Weekly reports (Sunday evening ritual)

---

## 11. Monetization (Future)

### 11.1 Free Tier
- All core features: Tasks, Habits, Calendar, Finance, Sleep, Screen Time, Health, Notes, Focus, Prayer, Analytics
- Up to 3 iCal subscriptions
- Basic reports (weekly)

### 11.2 Pro Tier (Future)
- Unlimited iCal subscriptions
- Advanced analytics (correlation analysis, forecasting)
- Custom report templates
- Export data (CSV, PDF)
- Priority support
- Advanced automation rules

### 11.3 Revenue Model
- Subscription-based (monthly/annual)
- Self-hosted option for privacy-conscious users (open-core model)

---

## 12. Success Metrics

### 12.1 User Engagement
- **DAU/MAU Ratio:** Target > 30% (daily prayer/habit tracking drives this)
- **Session Duration:** Average 3-5 minutes (morning check + evening review)
- **Feature Adoption:** % of users using >3 modules in first week
- **Retention:** D1, D7, D30 retention rates

### 12.2 Product Quality
- **App Store Rating:** Target 4.5+ stars
- **Crash Rate:** < 0.1% per session
- **Sync Success Rate:** > 99.5% offline queue replay
- **PWA Install Rate:** % of web users installing PWA

### 12.3 Business Metrics
- **Sign-up Conversion:** % of landing page visitors signing up
- **Activation:** % of new users completing first task + first habit log within 24h
- **Churn:** Monthly churn rate target < 5%

---

## 13. Release Roadmap

### Phase 1: Foundation (Completed)
- [x] Authentication (email, Google OAuth)
- [x] Task management with smart lists
- [x] Habit tracking (boolean, numeric, timer, detox)
- [x] Calendar with iCal subscriptions
- [x] Finance tracking with categories
- [x] Sleep tracking
- [x] Screen time tracking
- [x] Health/InBody tracking
- [x] Notes with folders
- [x] Prayer times with notifications
- [x] PWA offline support
- [x] iOS native build (Capacitor)
- [x] Desktop build (Tauri)

### Phase 2: Intelligence (Completed)
- [x] Weekly/Monthly reports
- [x] Cross-domain analytics
- [x] Points & gamification
- [x] Autopilot targets
- [x] Deep insights
- [x] Bank SMS automation
- [x] Bank Statement Parsing & Smart Database Reconciliation
- [x] Edge Function notifications
- [x] AI NLP Quick Add & Subtask Breakdown (Bynara)
- [x] AI Notes Summarization, Refinement & Wiki Linker (Bynara)
- [x] AI Finance SMS / Receipt Parser (Bynara)
- [x] AI Wellbeing Correlation Coach (Bynara)
- [x] AI-powered coaching suggestions (Pearson correlation hints)

### Phase 3: Ecosystem (Planned)
- [ ] Public API for third-party integrations
- [ ] Zapier/Make.com integration
- [ ] Wearable device sync (Apple Health, Fitbit)
- [ ] Social accountability (optional habit sharing)
- [ ] Advanced forecasting (sleep quality prediction)

### Phase 4: Scale (Future)
- [ ] Teams/Family plans
- [ ] White-label option
- [ ] Marketplace for habit templates
- [ ] Localized for 10+ languages
- [ ] Self-hosted enterprise edition

---

## Appendix A: Entity Definitions

### A.1 Task Entity
```typescript
interface Task {
  id: string;
  user_id: string;
  title: string;
  description?: string; // Supports markdown checkboxes for subtasks
  due_date?: string;    // ISO date
  due_time?: string;    // HH:MM
  priority: 'high' | 'medium' | 'low';
  recurrence?: string;  // RRule string
  list_id?: string;     // FK to task_lists
  tag_ids: string[];    // FKs to tags
  attachments?: Array<{ id: string; url: string; name: string; size?: number; type?: string }>;
  completed: boolean;
  archived: boolean;
  created_at: string;
  updated_at: string;
}
```

### A.2 Habit Entity
```typescript
interface Habit {
  id: string;
  user_id: string;
  name: string;
  description?: string;
  frequency: 'daily' | 'weekly' | string[]; // string[] = specific days
  type: 'boolean' | 'numeric' | 'timer' | 'detox' | 'prayer';
  color?: string;
  detox_config?: {
    start_value: number;
    target_value: number;
    mode: 'incremental' | 'exponential';
  };
  archived: boolean;
  created_at: string;
  updated_at: string;
}
```

### A.3 Habit Log Entity
```typescript
interface HabitLog {
  id: string;
  habit_id: string;
  user_id: string;
  date: string;         // ISO date
  value?: number;       // For numeric habits
  duration?: number;    // Seconds, for timer habits
  status?: string;      // For prayer habits
  created_at: string;
}
```

### A.4 Transaction Entity
```typescript
interface Transaction {
  id: string;
  user_id: string;
  type: 'income' | 'expense';
  category: string;
  amount: number;
  description: string;
  date: string;
  time: string;
  direction: 'In' | 'Out';
  bank_id?: string;
  is_recurring: boolean;
  created_at: string;
  updated_at: string;
}
```

### A.5 Calendar Event Entity
```typescript
interface CalendarEvent {
  id: string;
  user_id: string;
  title: string;
  date: string;
  time?: string;
  timezone?: string;
  location?: string;
  recurrence?: string;  // RRule
  type: 'event' | 'task' | 'prayer' | string;
  description?: string;
  created_at: string;
  updated_at: string;
}
```

### A.6 Sleep Stage Entity
```typescript
interface SleepStage {
  id: string;
  session_id: string;
  user_id: string;
  type: 'deep' | 'light' | 'rem' | 'core' | 'awake';
  start_time: string;   // ISO datetime
  end_time: string;     // ISO datetime
  created_at: string;
}
```

### A.7 Screen Time App Stat Entity
```typescript
interface ScreentimeAppStat {
  id: string;
  user_id: string;
  app_name: string;
  category: string;
  duration: number;     // Seconds
  sessions: number;
  switches: number;
  date: string;         // ISO date
  created_at: string;
}
```

### A.8 Prayer Log Entity
```typescript
interface PrayerLog {
  id: string;
  user_id: string;
  prayer_name: 'Fajr' | 'Sunrise' | 'Dhuhr' | 'Asr' | 'Maghrib' | 'Isha';
  date: string;         // ISO date
  status: 'on_time' | 'late' | 'missed' | 'excused';
  created_at: string;
  updated_at: string;
}
```

### A.9 Points Transaction Entity
```typescript
interface PointTransaction {
  id: string;
  user_id: string;
  amount: number;       // Positive = earned, Negative = spent
  reason: string;
  date: string;         // ISO date
  created_at: string;
}
```

### A.10 Focus Session Entity
```typescript
interface FocusSession {
  id: string;
  user_id: string;
  task_id?: string;
  start_time: string;   // ISO datetime
  end_time?: string;    // ISO datetime
  duration?: number;    // Seconds
  phase: 'preparation' | 'focus' | 'break' | 'completed';
  created_at: string;
}
```

### A.11 Note Entity
```typescript
interface Note {
  id: string;
  user_id?: string | null;
  title: string;
  body: string;
  note_date: string;
  folder_id?: string | null;
  is_pinned?: boolean;
  is_brain_dump?: boolean;
  ai_analysis?: Record<string, unknown> | null;
  tags?: string[];
  attachments?: Array<{ id: string; url: string; name: string; size?: number; type?: string }>;
  created_at: string;
  updated_at: string;
}
```

---

## Appendix B: Notification Matrix

| Notification Type | Trigger | Channels | Action Buttons | Deep Link |
|-------------------|---------|----------|----------------|-----------|
| Task Reminder | Due time reached | Web Push, iOS Push, Desktop | Mark Done, Postpone 1h | /tasks?taskId=X |
| Habit Reminder | Scheduled time | Web Push, iOS Local, Desktop | Mark Done | /habits?habitId=X |
| Prayer Time | Calculated prayer time | Web Push, iOS Push, Desktop | Log Status | /habits?prayerName=X |
| Calendar Event | Pre-event offset | Web Push, iOS Local, Desktop | View Event | /calendar?eventId=X |
| Weekly Report | Sunday 9 AM | Web Push, iOS Push | View Report | /analytics |
| Monthly Report | 1st of month 9 AM | Web Push, iOS Push | View Report | /analytics |
| Wrap Ready | Auto-generated | Web Push, iOS Push | View Wrap | /analytics |

---

## Appendix C: Platform Comparison

| Feature | Web/PWA | iOS Native | Desktop (Tauri) |
|---------|---------|------------|----------------|
| Installable | Yes (PWA) | App Store / TestFlight | DMG/MSI/AppImage/.deb |
| Offline Support | Service Worker + Cache | Service Worker + Cache | Service Worker + Cache |
| Push Notifications | Web Push (VAPID) | APNs (Capacitor) | Simulated polling |
| Local Notifications | Service Worker | Capacitor Local Notifications | setInterval polling |
| Haptic Feedback | No | Yes (Capacitor) | No |
| Status Bar Control | No | Yes (syncs with theme) | No |
| Keyboard Shortcuts | Yes | Yes | Yes |
| PiP Focus Timer | No | No | Yes |
| System Tray | No | No | Yes |
| Deep Links | HTTPS only | `lifeos://` scheme | N/A |
| Biometric Auth | WebAuthn | Face ID / Touch ID | N/A |
| OTA Updates | Service Worker | Capacitor Updater | App updater |
| Router | BrowserRouter | BrowserRouter | HashRouter |
| Base Path | `/` | `/` | `./` |
| Default Theme | Dark | Dark | Dark |

---

## Appendix D: API Endpoints

### Vercel Serverless Routes
| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/proxy` | GET | Proxy external URLs (iCal feeds, images) |
| `/api/calendar/tasks` | GET | Generate iCal feed for tasks (token-authenticated) |
| `/api/cron/send-task-reminders` | POST | Cron: dispatch task reminders |
| `/api/cron/habit-notifications-dispatch` | POST | Cron: dispatch habit reminders |
| `/api/cron/prayer-notifications-dispatch` | POST | Cron: dispatch prayer notifications |
| `/api/cron/calendar-notifications-dispatch` | POST | Cron: dispatch calendar reminders |
| `/api/cron/braindump-organizer` | POST | Cron: auto-organize past brain dumps with AI |

### Supabase Edge Functions
| Endpoint | Purpose |
|----------|---------|
| `calendar-feed` | Generate iCal feed for calendar events |
| `send-task-reminders` | Query and dispatch task reminder pushes |
| `habit-notifications-dispatch` | Query and dispatch habit reminder pushes |
| `prayer-notifications-dispatch` | Calculate and dispatch prayer time pushes |
| `calendar-notifications-dispatch` | Query and dispatch calendar event pushes |
| `report-notification-dispatch` | Trigger report ready notifications |
| `braindump-organizer` | Server-side AI summarization and organization of past brain dumps |
| `process-sms` | Parse bank SMS and insert transactions |
| `upload-screentime` | Parse and ingest screen time data |
| `upload-screentime-chronos` | Parse Chronos-format screen time data |
| `upload-sleep` | Parse Chronos-format sleep data |
| `sync-inbody` | Sync InBody scan data from external API |
| `sync-reminders` | Sync iOS reminders/tasks |
| `create-task` | Automated task creation webhook/API for email triggers, iOS Shortcuts, and external automations |
| `ingest-note` | Ingest social saves and phone shares (`facebook_saved`, `instagram_saved`, `phone_share`) into the Notes `Inbox` folder with tag-based deduplication |
| `send-test-notification` | Send test push notification |

---

## Appendix E: File Size by Domain

Based on `CODEBASE_DOCUMENTATION.md` analysis:

| Domain | Primary Files | Approx. Lines | Complexity |
|--------|---------------|---------------|------------|
| Task Management | 4 route files (web/ios) + hooks | ~6,500 | High |
| Calendar | 4 route files + hooks | ~5,200 | High |
| Finance | 4 route files + hooks + tests | ~5,800 | High |
| Habits | 4 route files + hooks (web/ios) | ~3,600 | Medium-High |
| Analytics | 9 component files + hooks | ~2,800 | Medium |
| Dashboard | 5 component files | ~5,400 | High |
| Prayer | 3 habit hooks (web/ios) + widget + backlog | ~1,400 | Medium |
| Screen Time | 3 route files + hooks | ~2,700 | Medium |
| Sleep | 4 route files + hooks | ~1,900 | Medium |
| Health | 1 route + hooks | ~600 | Low |
| Notes | 1 route + hooks | ~500 | Low |
| Focus | 1 route + store + components | ~800 | Low |
| Points | 1 route + hooks | ~830 | Medium |
| Settings | 3 route files | ~2,700 | Medium |
| UI Primitives | 8 component files + index | ~900 | Low |

---

*End of Product Requirements Document*

### iOS look and feel
The iOS app follows Apple Human Interface Guidelines: system colors, a single corner-radius scale, solid grouped cards, labelled floating tab bar, 44pt touch targets, switches for on/off settings, and toast messages instead of native alerts.

### Whole-App Localization (English, Modern Standard Arabic & Egyptian Arabic)
- Supported languages across Web, iOS, Desktop, and Android: **English (`en`)**, **Modern Standard Arabic (`ar` — العربية الفصحى)**, and **Egyptian Arabic (`ar-EG` — العامية المصرية)**.
- Switching languages in **Settings → Appearance → Language** (or from the public/auth pages) updates `<html lang dir>` live, persists in `useUIStore.language`, and syncs across devices via `user_app_settings`.
- Arabic modes (`ar` and `ar-EG`) automatically enable right-to-left (`dir="rtl"`) layout, bundled Cairo Arabic typography (`src/styles/rtl.css`), directional icon/FAB mirroring, LTR isolation for emails/numbers/code, Arabic/Egyptian weekdays (`سبت`/`حد`) and prayer labels (`صليت`), a fully localized Setup Wizard (with RTL-swapped Next/Back actions and an interactive Qadaa calculator covering age, gender, all 4 madhhabs with fiqh differences, and daily Qadaa pace alongside the 5 daily prayers), and translated labels across navigation, shells, settings, auth, onboarding, Android native cards, and all core modules without touching user-entered content or Quranic script.

### Cross-Platform Lockscreen Actions, Meal & Workout Swap Upgrades, Yearly Wrap, and UI Polish (Web, Desktop, iOS, Android)
- **Lockscreen Done & Skip Actions (Tasks, Habits & Prayers)**:
  - **Android**: Native `AlarmManager` + `LockscreenReminderReceiver` posts task, habit, and prayer alerts with `PendingIntent.getBroadcast` **Done**, **Skip**, and **Snooze** buttons (`setShowsUserInterface(false)` / `setAuthenticationRequired(false)`), dispatching silently via `LockscreenActionReceiver` + `LockscreenActionWorker` using the shared Keystore `NativeSession`.
  - **iOS**: `LifeOSLockscreenNotificationHandler` (`UNUserNotificationCenterDelegate`) executes Done/Skip in the background via `URLSession` using the Keychain-synced Supabase session (`LifeOSKeychainStore` + `LifeOSNativeSession`), holding `completionHandler` until completion and retrying offline actions automatically.
  - **Web/PWA & Desktop PC**: `src/sw.ts` attaches Done/Skip actions to task, habit, and prayer Web Push notifications (with `date`, `prayerHabitId`, `habitId` dispatched by edge functions), handled by `useNotificationUrlAction`; Desktop (`useDesktopLocalNotifications` + `AppShell.web.tsx`) surfaces prayer alerts and interactive Done/Skip toast actions.
  - **Database**: `habit_logs.skipped` (`NOT (completed AND skipped)`) and `perform_notification_action` atomic RPC (`20261209000001_lockscreen_actions_and_habit_skip.sql`).
- **Expanded Meal Swap Alternatives**: `MEAL_TEMPLATES` expanded from 90 to 175 templates across all slots (`b01–b60`, `m01–m70`, `s01–s55`), `generateAllMeals` with high-calorie scaling + dynamic composition fallback, `toSwapPortion` macro-role inference for custom/external foods, and `MealSwapModal` search, category filter chips (`Poultry`, `Meat`, `Seafood`, `Eggs & Dairy`, `Plant-based`), pagination (`More options`), and `Shuffle`.
- **Specific Muscle & Area Workout Substitution**: Expanded anatomical sub-region taxonomy in `src/data/muscles.ts` (including inverted push-up chest biomechanics, mid/upper/lower chest, front/side/rear shoulders, lats vertical/horizontal, triceps/biceps heads, hamstring curl vs hinge, gastroc/soleus calves, upper/lower/obliques/core abs), `groupedAlternativesFor` in `src/data/exerciseDb.ts`, exact-area default filtering + `All {Muscle}` toggle in `ExerciseAlternatives.tsx`, and same-muscle/area quick-swap filtering in `WorkoutSection.tsx`.
- **Yearly Wrap (`/yearly-wrap`)**: 7-slide interactive Story Mode + Full Summary Mode across **Tasks, Habits, Prayers, Workouts, and Quran**, powered by `analytics_yearly_wrap(target_year)` RPC (`20261209000000_analytics_yearly_wrap.sql`), client fallback, `1080×1920` HTML5 Canvas PNG poster generator (`src/lib/yearlyWrapCard.ts`), and cross-platform share/download/copy from Analytics and Dashboard Annual Review.
- **Bio-Metrics & Brain Dump UI Fixes**: `TodayView.tsx` consolidates Today's duplicate `Not going today` / `Take off day` buttons into a single `Take off day` control paired symmetrically with `Change this day` in a single-row `grid-flow-col` layout; `BrainDumpModal.tsx` + `src/index.ios.css` prevent `"Tasks"` mid-word wrapping and multi-digit count badge stacking inside `[data-lifeos-modal]`.

## Body measurements (Bio-Metrics → Scans)

- Log waist, chest, upper arm (flexed) and mid-thigh in cm, one entry per day; any of the four may be left empty.
- Shows the latest value and change for each, a trend chart and the history. Stored per user in `body_measurements`.
