# lifeOS Complete Codebase Documentation

Generated comprehensive documentation covering every source file in the lifeOS project.

## Table of Contents

### .
- [.mcp.json](#-mcp-json)
- [API_EGRESS_FIX.md](#api-egress-fix-md)
- [CLAUDE.md](#claude-md)
- [CODEBASE_DOCUMENTATION.md](#codebase-documentation-md)
- [CODEBASE_SRS.md](#codebase-srs-md)
- [PRD.md](#prd-md)
- [README.md](#readme-md)
- [build-docs.js](#build-docs-js)
- [capacitor.config.json](#capacitor-config-json)
- [codemagic.yaml](#codemagic-yaml)
- [enhance-docs.js](#enhance-docs-js)
- [eslint.config.js](#eslint-config-js)
- [index.html](#index-html)
- [knip.json](#knip-json)
- [package.json](#package-json)
- [pnpm-lock.yaml](#pnpm-lock-yaml)
- [pnpm-workspace.yaml](#pnpm-workspace-yaml)
- [postcss.config.js](#postcss-config-js)
- [tsconfig.app.json](#tsconfig-app-json)
- [tsconfig.base.json](#tsconfig-base-json)
- [tsconfig.json](#tsconfig-json)
- [tsconfig.node.json](#tsconfig-node-json)
- [vercel.json](#vercel-json)
- [vite.config.ts](#vite-config-ts)
- [vitest.config.ts](#vitest-config-ts)

### .agents
- [.agents/AGENTS.md](#-agents-agents-md)

### .agents/rules
- [.agents/rules/db-optimizer.md](#-agents-rules-db-optimizer-md)

### .claude
- [.claude/settings.local.json](#-claude-settings-local-json)

### .github
- [.github/dependabot.yml](#-github-dependabot-yml)

### .github/workflows
- [.github/workflows/backup.yaml](#-github-workflows-backup-yaml)
- [.github/workflows/build-android.yml](#-github-workflows-build-android-yml)
- [.github/workflows/build-desktop.yml](#-github-workflows-build-desktop-yml)
- [.github/workflows/ci.yml](#-github-workflows-ci-yml)
- [.github/workflows/dependabot-auto-merge.yml](#-github-workflows-dependabot-auto-merge-yml)
- [.github/workflows/ota-deploy.yml](#-github-workflows-ota-deploy-yml)

### .vscode
- [.vscode/tasks.json](#-vscode-tasks-json)

### android/app/src/main/assets
- [android/app/src/main/assets/capacitor.config.json](#android-app-src-main-assets-capacitor-config-json)
- [android/app/src/main/assets/capacitor.plugins.json](#android-app-src-main-assets-capacitor-plugins-json)

### android/app/src/main/assets/public
- [android/app/src/main/assets/public/cordova.js](#android-app-src-main-assets-public-cordova-js)
- [android/app/src/main/assets/public/cordova_plugins.js](#android-app-src-main-assets-public-cordova-plugins-js)
- [android/app/src/main/assets/public/index.html](#android-app-src-main-assets-public-index-html)
- [android/app/src/main/assets/public/registerSW.js](#android-app-src-main-assets-public-registersw-js)
- [android/app/src/main/assets/public/sw.js](#android-app-src-main-assets-public-sw-js)

### android/app/src/main/assets/public/assets
- [android/app/src/main/assets/public/assets/index-9gfemQjI.css](#android-app-src-main-assets-public-assets-index-9gfemqji-css)
- [android/app/src/main/assets/public/assets/index-Ddr2vyc2.js](#android-app-src-main-assets-public-assets-index-ddr2vyc2-js)
- [android/app/src/main/assets/public/assets/web-BEB7ICGt.js](#android-app-src-main-assets-public-assets-web-beb7icgt-js)
- [android/app/src/main/assets/public/assets/web-Bq2funfg.js](#android-app-src-main-assets-public-assets-web-bq2funfg-js)
- [android/app/src/main/assets/public/assets/web-Bynbwss5.js](#android-app-src-main-assets-public-assets-web-bynbwss5-js)
- [android/app/src/main/assets/public/assets/web-D5UmMYvz.js](#android-app-src-main-assets-public-assets-web-d5ummyvz-js)
- [android/app/src/main/assets/public/assets/web-KkF8fNIt.js](#android-app-src-main-assets-public-assets-web-kkf8fnit-js)
- [android/app/src/main/assets/public/assets/web-kFiy15pm.js](#android-app-src-main-assets-public-assets-web-kfiy15pm-js)
- [android/app/src/main/assets/public/assets/web-mGO0eZSx.js](#android-app-src-main-assets-public-assets-web-mgo0ezsx-js)

### android/app/src/main/assets/public/ios6-lite
- [android/app/src/main/assets/public/ios6-lite/index.html](#android-app-src-main-assets-public-ios6-lite-index-html)
- [android/app/src/main/assets/public/ios6-lite/legacy-autologin.example.js](#android-app-src-main-assets-public-ios6-lite-legacy-autologin-example-js)
- [android/app/src/main/assets/public/ios6-lite/legacy-autologin.js](#android-app-src-main-assets-public-ios6-lite-legacy-autologin-js)
- [android/app/src/main/assets/public/ios6-lite/legacy-autologin.local.js](#android-app-src-main-assets-public-ios6-lite-legacy-autologin-local-js)

### api
- [api/ai.ts](#api-ai-ts)
- [api/proxy.ts](#api-proxy-ts)

### api/calendar
- [api/calendar/tasks.ts](#api-calendar-tasks-ts)

### api/cron
- [api/cron/braindump-organizer.ts](#api-cron-braindump-organizer-ts)
- [api/cron/calendar-notifications-dispatch.ts](#api-cron-calendar-notifications-dispatch-ts)
- [api/cron/habit-notifications-dispatch.ts](#api-cron-habit-notifications-dispatch-ts)
- [api/cron/prayer-notifications-dispatch.ts](#api-cron-prayer-notifications-dispatch-ts)
- [api/cron/send-task-reminders.ts](#api-cron-send-task-reminders-ts)

### api/lib
- [api/lib/supabaseServer.ts](#api-lib-supabaseserver-ts)

### docs
- [docs/CRON.md](#docs-cron-md)
- [docs/GOOGLE_ANALYTICS_MCP.md](#docs-google-analytics-mcp-md)
- [docs/PRD.md](#docs-prd-md)
- [docs/README.md](#docs-readme-md)

### extension
- [extension/README.md](#extension-readme-md)
- [extension/background.js](#extension-background-js)
- [extension/content.js](#extension-content-js)
- [extension/manifest.json](#extension-manifest-json)

### extension/lib
- [extension/lib/aiClient.js](#extension-lib-aiclient-js)
- [extension/lib/envConfig.js](#extension-lib-envconfig-js)
- [extension/lib/supabaseClient.js](#extension-lib-supabaseclient-js)

### extension/options
- [extension/options/options.html](#extension-options-options-html)
- [extension/options/options.js](#extension-options-options-js)

### extension/popup
- [extension/popup/popup.css](#extension-popup-popup-css)
- [extension/popup/popup.html](#extension-popup-popup-html)
- [extension/popup/popup.js](#extension-popup-popup-js)

### ios/App/App
- [ios/App/App/capacitor.config.json](#ios-app-app-capacitor-config-json)

### ios/App/App/Assets.xcassets
- [ios/App/App/Assets.xcassets/Contents.json](#ios-app-app-assets-xcassets-contents-json)

### ios/App/App/Assets.xcassets/AppIcon.appiconset
- [ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json](#ios-app-app-assets-xcassets-appicon-appiconset-contents-json)

### ios/App/App/Assets.xcassets/Splash.imageset
- [ios/App/App/Assets.xcassets/Splash.imageset/Contents.json](#ios-app-app-assets-xcassets-splash-imageset-contents-json)

### ios/App/CapApp-SPM
- [ios/App/CapApp-SPM/README.md](#ios-app-capapp-spm-readme-md)

### lib/api-client-react
- [lib/api-client-react/package.json](#lib-api-client-react-package-json)
- [lib/api-client-react/tsconfig.json](#lib-api-client-react-tsconfig-json)

### lib/api-client-react/src
- [lib/api-client-react/src/custom-fetch.ts](#lib-api-client-react-src-custom-fetch-ts)
- [lib/api-client-react/src/index.ts](#lib-api-client-react-src-index-ts)

### lib/api-client-react/src/generated
- [lib/api-client-react/src/generated/api.schemas.ts](#lib-api-client-react-src-generated-api-schemas-ts)
- [lib/api-client-react/src/generated/api.ts](#lib-api-client-react-src-generated-api-ts)

### lib/api-spec
- [lib/api-spec/openapi.yaml](#lib-api-spec-openapi-yaml)
- [lib/api-spec/orval.config.ts](#lib-api-spec-orval-config-ts)
- [lib/api-spec/package.json](#lib-api-spec-package-json)

### lib/api-zod
- [lib/api-zod/package.json](#lib-api-zod-package-json)
- [lib/api-zod/tsconfig.json](#lib-api-zod-tsconfig-json)

### lib/api-zod/src
- [lib/api-zod/src/index.ts](#lib-api-zod-src-index-ts)

### lib/api-zod/src/generated
- [lib/api-zod/src/generated/api.ts](#lib-api-zod-src-generated-api-ts)

### lib/api-zod/src/generated/types
- [lib/api-zod/src/generated/types/healthStatus.ts](#lib-api-zod-src-generated-types-healthstatus-ts)
- [lib/api-zod/src/generated/types/index.ts](#lib-api-zod-src-generated-types-index-ts)

### lib/db
- [lib/db/drizzle.config.ts](#lib-db-drizzle-config-ts)
- [lib/db/package.json](#lib-db-package-json)
- [lib/db/tsconfig.json](#lib-db-tsconfig-json)

### lib/db/src
- [lib/db/src/index.ts](#lib-db-src-index-ts)

### lib/db/src/schema
- [lib/db/src/schema/index.ts](#lib-db-src-schema-index-ts)

### lib/quran-memorizer
- [lib/quran-memorizer/index.html](#lib-quran-memorizer-index-html)
- [lib/quran-memorizer/package.json](#lib-quran-memorizer-package-json)
- [lib/quran-memorizer/tsconfig.json](#lib-quran-memorizer-tsconfig-json)
- [lib/quran-memorizer/vite.config.ts](#lib-quran-memorizer-vite-config-ts)

### lib/quran-memorizer/src
- [lib/quran-memorizer/src/index.ts](#lib-quran-memorizer-src-index-ts)
- [lib/quran-memorizer/src/main.tsx](#lib-quran-memorizer-src-main-tsx)
- [lib/quran-memorizer/src/standalone.css](#lib-quran-memorizer-src-standalone-css)

### lib/quran-memorizer/src/components
- [lib/quran-memorizer/src/components/AudioPlayerBar.tsx](#lib-quran-memorizer-src-components-audioplayerbar-tsx)
- [lib/quran-memorizer/src/components/BlindModeOverlay.tsx](#lib-quran-memorizer-src-components-blindmodeoverlay-tsx)
- [lib/quran-memorizer/src/components/KhatmahPlannerView.tsx](#lib-quran-memorizer-src-components-khatmahplannerview-tsx)
- [lib/quran-memorizer/src/components/MutashabihatView.tsx](#lib-quran-memorizer-src-components-mutashabihatview-tsx)
- [lib/quran-memorizer/src/components/QuranMemorizerMain.tsx](#lib-quran-memorizer-src-components-quranmemorizermain-tsx)
- [lib/quran-memorizer/src/components/QuranPlayerSheet.tsx](#lib-quran-memorizer-src-components-quranplayersheet-tsx)
- [lib/quran-memorizer/src/components/QuranReaderView.tsx](#lib-quran-memorizer-src-components-quranreaderview-tsx)
- [lib/quran-memorizer/src/components/RevisionScheduler.tsx](#lib-quran-memorizer-src-components-revisionscheduler-tsx)

### lib/quran-memorizer/src/player
- [lib/quran-memorizer/src/player/QuranPlayerProvider.tsx](#lib-quran-memorizer-src-player-quranplayerprovider-tsx)

### lib/quran-memorizer/src/hooks
- [lib/quran-memorizer/src/hooks/useQuranAudio.ts](#lib-quran-memorizer-src-hooks-usequranaudio-ts)
- [lib/quran-memorizer/src/hooks/useQuranMemorizer.ts](#lib-quran-memorizer-src-hooks-usequranmemorizer-ts)

### lib/quran-memorizer/src/services
- [lib/quran-memorizer/src/services/quranApi.ts](#lib-quran-memorizer-src-services-quranapi-ts)
- [lib/quran-memorizer/src/services/quranAudioDownloader.ts](#lib-quran-memorizer-src-services-quranaudiodownloader-ts)
- [lib/quran-memorizer/src/services/quranAudioIndex.ts](#lib-quran-memorizer-src-services-quranaudioindex-ts)
- [lib/quran-memorizer/src/services/quranData.ts](#lib-quran-memorizer-src-services-qurandata-ts)

### lib/quran-memorizer/src/types
- [lib/quran-memorizer/src/types/quran.ts](#lib-quran-memorizer-src-types-quran-ts)

### public/ios6-lite
- [public/ios6-lite/index.html](#public-ios6-lite-index-html)
- [public/ios6-lite/legacy-autologin.example.js](#public-ios6-lite-legacy-autologin-example-js)
- [public/ios6-lite/legacy-autologin.js](#public-ios6-lite-legacy-autologin-js)
- [public/ios6-lite/legacy-autologin.local.js](#public-ios6-lite-legacy-autologin-local-js)

### scratch
- [scratch/test-marked-heading.js](#scratch-test-marked-heading-js)
- [scratch/test-marked-instance.js](#scratch-test-marked-instance-js)
- [scratch/test-marked.js](#scratch-test-marked-js)

### scripts
- [scripts/build-extension.js](#scripts-build-extension-js)
- [scripts/package.json](#scripts-package-json)
- [scripts/query-google-analytics.mjs](#scripts-query-google-analytics-mjs)
- [scripts/run-google-analytics-mcp.sh](#scripts-run-google-analytics-mcp-sh)
- [scripts/setup-ga4-property.py](#scripts-setup-ga4-property-py)
- [scripts/test-google-analytics-mcp.py](#scripts-test-google-analytics-mcp-py)
- [scripts/tsconfig.json](#scripts-tsconfig-json)

### tools/google-analytics-mcp
- [tools/google-analytics-mcp/setup.sh](#tools-google-analytics-mcp-setup-sh)

### scripts/src
- [scripts/src/hello.ts](#scripts-src-hello-ts)

### src
- [src/App.css](#src-app-css)
- [src/App.ios.tsx](#src-app-ios-tsx)
- [src/App.test.tsx](#src-app-test-tsx)
- [src/App.tsx](#src-app-tsx)
- [src/App.web.tsx](#src-app-web-tsx)
- [src/index.css](#src-index-css)
- [src/index.ios.css](#src-index-ios-css)
- [src/index.web.css](#src-index-web-css)
- [src/main.tsx](#src-main-tsx)
- [src/setupTests.ts](#src-setuptests-ts)
- [src/sw.ts](#src-sw-ts)

### src/components
- [src/components/AIChatModal.tsx](#src-components-aichatmodal-tsx)
- [src/components/AINoteOrganizerSheet.tsx](#src-components-ainoteorganizersheet-tsx)
- [src/components/AISettingsSection.tsx](#src-components-aisettingssection-tsx)
- [src/components/AppFooter.ios.tsx](#src-components-appfooter-ios-tsx)
- [src/components/AppFooter.tsx](#src-components-appfooter-tsx)
- [src/components/AppFooter.web.tsx](#src-components-appfooter-web-tsx)
- [src/components/AppJoyrideTour.tsx](#src-components-appjoyridetour-tsx)
- [src/components/AppShell.ios.tsx](#src-components-appshell-ios-tsx)
- [src/components/AppShell.tsx](#src-components-appshell-tsx)
- [src/components/AppShell.web.tsx](#src-components-appshell-web-tsx)
- [src/components/AttachmentManager.tsx](#src-components-attachmentmanager-tsx)
- [src/components/BankAccountsSettingsSection.tsx](#src-components-bankaccountssettingssection-tsx)
- [src/components/BrainDumpGraphView.tsx](#src-components-braindumpgraphview-tsx)
- [src/components/BrainDumpModal.tsx](#src-components-braindumpmodal-tsx)
- [src/components/CommandPalette.tsx](#src-components-commandpalette-tsx)
- [src/components/CompactPrayerHabit.ios.tsx](#src-components-compactprayerhabit-ios-tsx)
- [src/components/CompactPrayerHabit.tsx](#src-components-compactprayerhabit-tsx)
- [src/components/CompactPrayerHabit.web.tsx](#src-components-compactprayerhabit-web-tsx)
- [src/components/DataCard.ios.tsx](#src-components-datacard-ios-tsx)
- [src/components/DataCard.tsx](#src-components-datacard-tsx)
- [src/components/DataCard.web.tsx](#src-components-datacard-web-tsx)
- [src/components/ErrorBoundary.tsx](#src-components-errorboundary-tsx)
- [src/components/FaviconSync.tsx](#src-components-faviconsync-tsx)
- [src/components/FinanceHeroCard.ios.tsx](#src-components-financeherocard-ios-tsx)
- [src/components/FinanceHeroCard.test.tsx](#src-components-financeherocard-test-tsx)
- [src/components/FinanceHeroCard.tsx](#src-components-financeherocard-tsx)
- [src/components/FinanceHeroCard.web.tsx](#src-components-financeherocard-web-tsx)
- [src/components/FocusPiPWindow.tsx](#src-components-focuspipwindow-tsx)
- [src/components/FocusSessionManager.tsx](#src-components-focussessionmanager-tsx)
- [src/components/GoogleAnalyticsTracker.tsx](#src-components-googleanalyticstracker-tsx)
- [src/components/HabitStatsModal.tsx](#src-components-habitstatsmodal-tsx)
- [src/components/KeyboardShortcutsModal.tsx](#src-components-keyboardshortcutsmodal-tsx)
- [src/components/LiquidTabBar.tsx](#src-components-liquidtabbar-tsx)
- [src/components/LoadingScreen.tsx](#src-components-loadingscreen-tsx)
- [src/components/OfflineBanner.tsx](#src-components-offlinebanner-tsx)
- [src/components/PrayerBacklog.ios.tsx](#src-components-prayerbacklog-ios-tsx)
- [src/components/PrayerBacklog.tsx](#src-components-prayerbacklog-tsx)
- [src/components/PrayerBacklog.web.tsx](#src-components-prayerbacklog-web-tsx)
- [src/components/PrayerTimesWidget.tsx](#src-components-prayertimeswidget-tsx)
- [src/components/QadaaWidget.tsx](#src-components-qadaawidget-tsx)
- [src/components/QadaaSetupModal.tsx](#src-components-qadaasetupmodal-tsx)
- [src/components/PullToRefresh.ios.tsx](#src-components-pulltorefresh-ios-tsx)
- [src/components/PullToRefresh.tsx](#src-components-pulltorefresh-tsx)
- [src/components/PullToRefresh.web.tsx](#src-components-pulltorefresh-web-tsx)
- [src/components/QuranDockButton.tsx](#src-components-qurandockbutton-tsx)
- [src/components/QuranMiniPlayerButton.tsx](#src-components-quranminiplayerbutton-tsx)
- [src/components/QuranOfflineDownloader.tsx](#src-components-quranofflinedownloader-tsx)
- [src/components/SwipeableRow.ios.tsx](#src-components-swipeablerow-ios-tsx)
- [src/components/SwipeableRow.tsx](#src-components-swipeablerow-tsx)
- [src/components/SwipeableRow.web.tsx](#src-components-swipeablerow-web-tsx)
- [src/components/TaskDetailsContent.ios.tsx](#src-components-taskdetailscontent-ios-tsx)
- [src/components/TaskDetailsContent.tsx](#src-components-taskdetailscontent-tsx)
- [src/components/TaskDetailsContent.web.tsx](#src-components-taskdetailscontent-web-tsx)
- [src/components/TaskSimilarityMergeModal.tsx](#src-components-tasksimilaritymergemodal-tsx)
- [src/components/navItems.ts](#src-components-navitems-ts)

### src/components/analytics
- [src/components/analytics/AnalyticsDeepInsights.tsx](#src-components-analytics-analyticsdeepinsights-tsx)
- [src/components/analytics/AnalyticsDigital.tsx](#src-components-analytics-analyticsdigital-tsx)
- [src/components/analytics/AnalyticsHabits.tsx](#src-components-analytics-analyticshabits-tsx)
- [src/components/analytics/AnalyticsHealthWealth.tsx](#src-components-analytics-analyticshealthwealth-tsx)
- [src/components/analytics/AnalyticsOverview.tsx](#src-components-analytics-analyticsoverview-tsx)
- [src/components/analytics/AnalyticsPoints.tsx](#src-components-analytics-analyticspoints-tsx)
- [src/components/analytics/AnalyticsReport.tsx](#src-components-analytics-analyticsreport-tsx)
- [src/components/analytics/AnimatedCounter.tsx](#src-components-analytics-animatedcounter-tsx)
- [src/components/analytics/DayDetailsModal.tsx](#src-components-analytics-daydetailsmodal-tsx)

### src/components/azkar
- [src/components/azkar/TasbihCounterModal.tsx](#src-components-azkar-tasbihcountermodal-tsx)
- [src/components/azkar/ZekrCard.tsx](#src-components-azkar-zekrcard-tsx)

### src/components/collaboration
- [src/components/collaboration/ShareModal.tsx](#src-components-collaboration-sharemodal-tsx)

### src/components/dashboard
- [src/components/dashboard/AzkarDashboardWidget.tsx](#src-components-dashboard-azkardashboardwidget-tsx)
- [src/components/dashboard/DashboardAnnualReview.tsx](#src-components-dashboard-dashboardannualreview-tsx)
- [src/components/dashboard/DashboardQuickView.ios.tsx](#src-components-dashboard-dashboardquickview-ios-tsx)
- [src/components/dashboard/DashboardQuickView.tsx](#src-components-dashboard-dashboardquickview-tsx)
- [src/components/dashboard/DashboardQuickView.web.tsx](#src-components-dashboard-dashboardquickview-web-tsx)
- [src/components/dashboard/DashboardStrategic.tsx](#src-components-dashboard-dashboardstrategic-tsx)
- [src/components/dashboard/HadithWidget.tsx](#src-components-dashboard-hadithwidget-tsx)
- [src/components/dashboard/dashboardMotion.tsx](#src-components-dashboard-dashboardmotion-tsx)

### src/components/landing
- [src/components/landing/DayPrism.tsx](#src-components-landing-dayprism-tsx)
- [src/components/landing/HeroFrame.tsx](#src-components-landing-heroframe-tsx)
- [src/components/landing/mocks.tsx](#src-components-landing-mocks-tsx)
- [src/components/landing/AgentDemo.tsx](#src-components-landing-agentdemo-tsx)
- [src/components/landing/IntegrationFeed.tsx](#src-components-landing-integrationfeed-tsx)
- [src/components/landing/i18n.ts](#src-components-landing-i18n-ts)
- [src/components/auth/AuthShell.tsx](#src-components-auth-authshell-tsx)
- [src/components/landing/Logo.tsx](#src-components-landing-logo-tsx)
- [src/components/landing/landing.css](#src-components-landing-landing-css)

### src/components/ui
- [src/components/ui/AddButton.tsx](#src-components-ui-addbutton-tsx)
- [src/components/ui/Button.ios.tsx](#src-components-ui-button-ios-tsx)
- [src/components/ui/Button.tsx](#src-components-ui-button-tsx)
- [src/components/ui/Button.web.tsx](#src-components-ui-button-web-tsx)
- [src/components/ui/ConfirmSheet.tsx](#src-components-ui-confirmsheet-tsx)
- [src/components/ui/DetailsSheet.tsx](#src-components-ui-detailssheet-tsx)
- [src/components/ui/Input.tsx](#src-components-ui-input-tsx)
- [src/components/ui/MarqueeTitle.tsx](#src-components-ui-marqueetitle-tsx)
- [src/components/ui/Modal.tsx](#src-components-ui-modal-tsx)
- [src/components/ui/PageHeader.tsx](#src-components-ui-pageheader-tsx)
- [src/components/ui/Spinner.tsx](#src-components-ui-spinner-tsx)
- [src/components/ui/index.ts](#src-components-ui-index-ts)

### src/components/wiki
- [src/components/wiki/WikiGraphView.tsx](#src-components-wiki-wikigraphview-tsx)
- [src/components/wiki/WikiMarkdown.tsx](#src-components-wiki-wikimarkdown-tsx)

### src/contexts
- [src/contexts/AuthContext.test.tsx](#src-contexts-authcontext-test-tsx)
- [src/contexts/AuthContext.tsx](#src-contexts-authcontext-tsx)

### src/data
- [src/data/azkar.json](#src-data-azkar-json)
- [src/data/shortHadiths.test.ts](#src-data-shorthadiths-test-ts)
- [src/data/shortHadiths.ts](#src-data-shorthadiths-ts)

### src/db
- [src/db/database.ts](#src-db-database-ts)
- [src/db/indexedDb.ts](#src-db-indexeddb-ts)
- [src/db/seed.ts](#src-db-seed-ts)

### src/hooks
- [src/hooks/useAnalytics.ts](#src-hooks-useanalytics-ts)
- [src/hooks/useAuth.ts](#src-hooks-useauth-ts)
- [src/hooks/useAzkar.ts](#src-hooks-useazkar-ts)
- [src/hooks/useCalendar.ts](#src-hooks-usecalendar-ts)
- [src/hooks/useConnectionStatus.ts](#src-hooks-useconnectionstatus-ts)
- [src/hooks/useDashboardUpcomingItems.test.ts](#src-hooks-usedashboardupcomingitems-test-ts)
- [src/hooks/useDashboardUpcomingItems.ts](#src-hooks-usedashboardupcomingitems-ts)
- [src/hooks/useFinance.test.ts](#src-hooks-usefinance-test-ts)
- [src/hooks/useFinance.ts](#src-hooks-usefinance-ts)
- [src/hooks/useHabits.ios.ts](#src-hooks-usehabits-ios-ts)
- [src/hooks/useHabits.ts](#src-hooks-usehabits-ts)
- [src/hooks/useHabits.web.ts](#src-hooks-usehabits-web-ts)
- [src/hooks/useHealthData.ts](#src-hooks-usehealthdata-ts)
- [src/hooks/useIcalSubscriptions.ts](#src-hooks-useicalsubscriptions-ts)
- [src/hooks/useInvestments.test.ts](#src-hooks-useinvestments-test-ts)
- [src/hooks/useInvestments.ts](#src-hooks-useinvestments-ts)
- [src/hooks/useNativeInteraction.ts](#src-hooks-usenativeinteraction-ts)
- [src/hooks/useNativeLocalNotifications.ts](#src-hooks-usenativelocalnotifications-ts)
- [src/hooks/useNativeTraySync.ts](#src-hooks-usenativetraysync-ts)
- [src/hooks/useNotes.ts](#src-hooks-usenotes-ts)
- [src/hooks/usePoints.ts](#src-hooks-usepoints-ts)
- [src/hooks/usePrayerHabits.ios.ts](#src-hooks-useprayerhabits-ios-ts)
- [src/hooks/usePrayerHabits.ts](#src-hooks-useprayerhabits-ts)
- [src/hooks/usePrayerHabits.web.ts](#src-hooks-useprayerhabits-web-ts)
- [src/hooks/usePrayerTimes.ts](#src-hooks-useprayertimes-ts)
- [src/hooks/useQadaaTracker.ts](#src-hooks-useqadaatracker-ts)
- [src/hooks/usePushNotifications.ios.ts](#src-hooks-usepushnotifications-ios-ts)
- [src/hooks/usePushNotifications.ts](#src-hooks-usepushnotifications-ts)
- [src/hooks/usePushNotifications.web.ts](#src-hooks-usepushnotifications-web-ts)
- [src/hooks/useQuranCloudSync.ts](#src-hooks-usequrancloudsync-ts)
- [src/hooks/useReport.test.ts](#src-hooks-usereport-test-ts)
- [src/hooks/useReport.ts](#src-hooks-usereport-ts)
- [src/hooks/useScreentime.ts](#src-hooks-usescreentime-ts)
- [src/hooks/useSleep.ts](#src-hooks-usesleep-ts)
- [src/hooks/useSyncStatus.ts](#src-hooks-usesyncstatus-ts)
- [src/hooks/useTaskCalendarFeed.ts](#src-hooks-usetaskcalendarfeed-ts)
- [src/hooks/useTasks.ios.ts](#src-hooks-usetasks-ios-ts)
- [src/hooks/useTasks.ts](#src-hooks-usetasks-ts)
- [src/hooks/useTasks.web.ts](#src-hooks-usetasks-web-ts)
- [src/hooks/useUserAppSettingsSync.ts](#src-hooks-useuserappsettingssync-ts)
- [src/hooks/useUserBanks.ts](#src-hooks-useuserbanks-ts)

### src/lib
- [src/lib/ai.ts](#src-lib-ai-ts)
- [src/lib/aiFallback.ts](#src-lib-aifallback-ts)
- [src/lib/analytics-utils.ts](#src-lib-analytics-utils-ts)
- [src/lib/api-limiter.ts](#src-lib-api-limiter-ts)
- [src/lib/attachments.ts](#src-lib-attachments-ts)
- [src/lib/calendarExport.ts](#src-lib-calendarexport-ts)
- [src/lib/focusSessionEvents.ts](#src-lib-focussessionevents-ts)
- [src/lib/gtag.ts](#src-lib-gtag-ts)
- [src/lib/icalSubscribe.ts](#src-lib-icalsubscribe-ts)
- [src/lib/listIdFromTagIds.ts](#src-lib-listidfromtagids-ts)
- [src/lib/logger.ts](#src-lib-logger-ts)
- [src/lib/androidAuth.ts](#src-lib-androidauth-ts)
- [src/lib/androidNativeSession.ts](#src-lib-androidnativesession-ts)
- [src/lib/androidPermissions/](#src-lib-androidpermissions)
- [src/lib/androidSystemBars.ts](#src-lib-androidsystembars-ts)
- [src/lib/m3/m3Tokens.ts](#src-lib-m3-m3tokens-ts)
- [src/components/AppShell.android.tsx (Android app shell)](#src-components-appshell-android)
- [Android app identity](#android-app-identity)
- [src/lib/demo/ (Android demo mode)](#src-lib-demo)
- [src/lib/nativeBridge.ts](#src-lib-nativebridge-ts)
- [src/lib/offlineSync.ts](#src-lib-offlinesync-ts)
- [src/lib/otaUpdater.ts](#src-lib-otaupdater-ts)
- [src/lib/prayerGeocoding.ts](#src-lib-prayergeocoding-ts)
- [src/lib/prayerStatus.test.ts](#src-lib-prayerstatus-test-ts)
- [src/lib/prayerStatus.ts](#src-lib-prayerstatus-ts)
- [src/lib/push.ts](#src-lib-push-ts)
- [src/lib/queryClient.ts](#src-lib-queryclient-ts)
- [src/lib/quranArtwork.ts](#src-lib-quranartwork-ts)
- [src/lib/reportSuggestions.ts](#src-lib-reportsuggestions-ts)
- [src/lib/screentimePlatform.ts](#src-lib-screentimeplatform-ts)
- [src/lib/smartTaskScheduler.test.ts](#src-lib-smarttaskscheduler-test-ts)
- [src/lib/smartTaskScheduler.ts](#src-lib-smarttaskscheduler-ts)
- [src/lib/supabase.ts](#src-lib-supabase-ts)
- [src/lib/taskInputSuggestions.test.ts](#src-lib-taskinputsuggestions-test-ts)
- [src/lib/taskInputSuggestions.ts](#src-lib-taskinputsuggestions-ts)
- [src/lib/taskSimilarityAnalyzer.ts](#src-lib-tasksimilarityanalyzer-ts)
- [src/lib/theme.ts](#src-lib-theme-ts)
- [src/lib/userAppSettings.ts](#src-lib-userappsettings-ts)
- [src/lib/utils.test.ts](#src-lib-utils-test-ts)
- [src/lib/utils.ts](#src-lib-utils-ts)
- [src/lib/weeklyCoachScheduler.ts](#src-lib-weeklycoachscheduler-ts)
- [src/lib/wikiData.ts](#src-lib-wikidata-ts)
- [src/lib/wikiStorage.ts](#src-lib-wikistorage-ts)
- [src/lib/wrapHelpers.ts](#src-lib-wraphelpers-ts)

### Android over-the-air updates
The `ota-android` job in `ota-deploy.yml` builds `--mode android` and uploads `update-android-<version>.zip` and `version-android.json`. `scripts/android/ota-min-native.sh` sets `minNativeVersion` from git history. `lib/otaUpdater.ts` picks the manifest by platform.

### Finance ledger (accounts and own-account transfers)
`lib/finance/ledger.ts` annotates transactions on read (`useTransactions` select): resolved `bank`, `account_key`, `is_self_transfer`, `transfer_partner_id`, `is_notice`. Nothing is written back. User choices live in `useUIStore.financeAccountLinks` / `financeTransferOverrides`. `cashFlowFilter` decides what counts as income or spending; `adjustDailyTotals` / `adjustCategoryTotals` correct the analytics views in `useReport`. Sender IDs, payment networks and bill reminders are defined in `supabase/functions/_shared/banks.ts` (shared by `process-sms` and the Android parser). UI: `components/finance/BankAccountList.tsx`, `TransferControls.tsx`. Fees: `lib/finance/fees.ts` (`computeFee`, `flowAmount`, `DEFAULT_FEE_RULES`) derives `Transaction.fee` in `analyzeLedger` from `stores/useFeeRulesStore.ts`; `components/finance/FinanceDataTools.tsx` edits the rules and hosts "Delete all transactions" (`useDeleteAllTransactions` in `useFinance.ts`, which leaves `sms_ai_corpus` alone). Account numbers: `lib/finance/accountFormat.ts` (`normalizeAccountLabel`) gives every number one `****dddd` spelling; `components/finance/BankAccountPicker.tsx` is the transaction form's bank/card selector fed by `user_banks.accounts` (managed in `BankAccountsSettingsSection`, `useSetBankAccounts`); `isPromotionalMessage` / `isNonTransactionNotice` in `_shared/banks.ts` keep marketing texts out.

### Android add button, sheets and keyboard
`addAction()` in `lib/androidNav.ts` maps a screen to the window event its `+` sends; `NavigationBar` animates the button. The Android app starts from `App.ios.tsx` (platform fallback), which mounts every Android integration: keyboard inset, SMS import, back navigation, reminders and tap routing (`AndroidNotifications`), haptics, wallpaper colours, system bar icons, the permissions screen (`AndroidOnboardingGate`, `/permissions`) and sign-in callbacks (`AndroidAuthDeepLinks`). The iOS keyboard, status bar, startup permission prompts and notification scheduling are skipped there. `App.android.test.tsx` guards this wiring. `DetailsSheet` keeps a 12px gap below the status bar.

### Privacy, consent and account deletion
`lib/consent.ts` holds the disclosure text and `ensureConsent(kind)` (`sms`, `usageAccess`, `healthConnect`, `ai`); `components/legal/ConsentHost.tsx`, mounted in `App.ios.tsx`, shows it. It applies to the Android app only and is stored per user on the device. Call it before any new permission request or AI data path. `lib/legal.ts` is the text of the public `/privacy`, `/terms` and `/delete-account` pages (`components/legal/PrivacyPolicyContent.tsx` including `TermsOfServiceContent`, and `routes/Legal.tsx`), linked from the landing footer, the sign-in/sign-up pages and account settings; update it when data collection, terms or a third-party service changes. The `delete-account` function removes the user's R2 uploads (`r2.ts`) before the account.

### Google Play build
`pnpm android:aab` builds the signed bundle (`lifeos-release-latest.aab`). The app does not request a battery-optimisation exemption (the permissions screen opens the system list) and has backup and device transfer turned off (`res/xml/data_extraction_rules.xml`).

### Persistent Quran player, dock, follow along and media controls
`QuranPlayerProvider` (`lib/quran-memorizer/src/player/QuranPlayerProvider.tsx`) is mounted eagerly once inside each app shell (`AppShell.web.tsx`, `AppShell.ios.tsx`, `AppShell.android.tsx`) and standalone `lib/quran-memorizer/src/main.tsx`. It exposes a dedicated `useQuranSessionActive()` context so the three app shells subscribe only to `sessionActive` and do not re-render on every ayah advance. It owns surah/ayah selection, reciter, repeat settings, `useQuranAudio`, `useQuranMediaSession`, `lifeos:openQuran` selection deep links, one-shot pending reader page requests (`requestReaderPage` / `peekPendingReaderPage` / `clearPendingReaderPage`) and unmounted playback movement tracking, 20-minute paused-session expiry (one `setTimeout` + `visibilitychange` deadline check invoking `useQuranAudio.endSession()`, which clears the session, delay, sleep timer, and repeat counters while keeping `currentAyahIndex`), and the single lazy-loaded `QuranPlayerSheet` portalled to `document.body` with `useBackLayer`. `quran_last_position_v1` is read-merge-written independently by `QuranPlayerProvider` (selection fields) and `QuranMemorizerMain` (`activeTab`). While a session is active, `QuranMiniPlayerButton` (`src/components/QuranMiniPlayerButton.tsx`, reusing `usePressOrHold` from `QuranDockButton`) occupies the Brain Dump slot in the top bar (web mobile, iOS — beside the offline `!` indicator — and Android) and web desktop sidebar (tap/click toggles play/pause; long press or desktop right-click opens the sheet); Brain Dump stays reachable in the mobile drawer / Android More sheet and via shortcuts. `QuranMemorizerMain` continues publishing/clearing `useQuranDockStore` in `android` and `ios` modes only while mounted on `/quran` so the dock never replaces Android's Add button on other routes; `AudioPlayerBar` renders only the web/desktop floating/docked bar (no sheet). On mount, `QuranReaderView` honors any one-shot pending page request first (Khatmah open-reader, deep links), otherwise derives its page from the active session (using `getCachedAyahPage` + verse alignment) only if playback moved while the reader was unmounted, and keeps browsed pages while paused. When no session is active, `QuranReaderView` syncs `surahNumber` from the displayed page, skipping sync while a session is active and suppressing sync when a session merely ends. `QuranPlayerSheet` supports finger-following swipe-down dismissal (`SWIPE_DISMISS_THRESHOLD`) with snap-back below threshold while yielding to internal scroll, `[data-hscroll]` chip strips, and `<select>` controls. In-app deep links and quick-view navigations in `App.ios.tsx` and `DashboardQuickView.web.tsx` use React Router navigation instead of `window.location.href` so playback survives them. `useQuranAudio` reuses one `Audio` element and reads the current selection from a ref; `useQuranMediaSession` bridges Web/iOS Media Session API and Android's `MediaPlaybackService`.

### Android text size, font and Azkar fitting
`useAndroidFont` (mounted in `ThemeSync`) sends `useUIStore.appFontScale` to the native `setTextZoom` and sets `--app-font` / `data-app-font` from `lib/appFont.ts`; the controls are `settings/AndroidFontSettings.tsx`. Text size needs an APK that has `setTextZoom`. `useFitText` shrinks the zekr in `Azkar.ios.tsx` (the file Android resolves) to fit its box, and `AppShell.android.tsx` gives `/azkar` a fixed-height layout. Format numbers with `'en-US'` or a `-u-nu-latn` locale.

### Android settings and bottom bar
`Settings.web.tsx` (APK only) shows `AndroidSettingsList` until `?section=<id>` is set, then only that section. `AndroidBottomBarSettings` writes `useUIStore.androidNavItems`; `primaryItems()` in `lib/androidNav.ts` turns it into the four destinations used by `AppShell.android.tsx`.

### ios/App/App/SceneDelegate.swift (MainViewController)
Hides the web view's top scroll edge effect on iOS 26+. `index.ios.css` also gives the page the top bar colour while `.ios-app-header` is shown.

### src/lib/__tests__
- [src/lib/__tests__/aiFallback.test.ts](#src-lib---tests---aifallback-test-ts)

### src/routes
- [src/routes/Analytics.tsx](#src-routes-analytics-tsx)
- [src/routes/Azkar.ios.tsx](#src-routes-azkar-ios-tsx)
- [src/routes/Azkar.tsx](#src-routes-azkar-tsx)
- [src/routes/Azkar.web.tsx](#src-routes-azkar-web-tsx)
- [src/routes/Calendar.ios.tsx](#src-routes-calendar-ios-tsx)
- [src/routes/Calendar.tsx](#src-routes-calendar-tsx)
- [src/routes/Calendar.web.tsx](#src-routes-calendar-web-tsx)
- [src/routes/Chat.tsx](#src-routes-chat-tsx)
- [src/routes/Dashboard.tsx](#src-routes-dashboard-tsx)
- [src/routes/Finance.ios.tsx](#src-routes-finance-ios-tsx)
- [src/routes/Finance.tsx](#src-routes-finance-tsx)
- [src/routes/Finance.web.tsx](#src-routes-finance-web-tsx)
- [src/routes/Focus.tsx](#src-routes-focus-tsx)
- [src/routes/Habits.ios.tsx](#src-routes-habits-ios-tsx)
- [src/routes/Habits.tsx](#src-routes-habits-tsx)
- [src/routes/Habits.web.tsx](#src-routes-habits-web-tsx)
- [src/routes/Health.tsx](#src-routes-health-tsx)
- [Bio-Metrics plan](#bio-metrics-plan)
- [src/routes/Landing.tsx](#src-routes-landing-tsx)
- [src/routes/Login.tsx](#src-routes-login-tsx)
- [src/routes/Notes.ios.tsx](#src-routes-notes-ios-tsx)
- [src/routes/Notes.tsx](#src-routes-notes-tsx)
- [src/routes/Notes.web.tsx](#src-routes-notes-web-tsx)
- [src/routes/Points.tsx](#src-routes-points-tsx)
- [src/routes/Quran.tsx](#src-routes-quran-tsx)
- [src/routes/Screentime.ios.tsx](#src-routes-screentime-ios-tsx)
- [src/routes/Screentime.tsx](#src-routes-screentime-tsx)
- [src/routes/Screentime.web.tsx](#src-routes-screentime-web-tsx)
- [src/routes/Settings.ios.tsx](#src-routes-settings-ios-tsx)
- [src/routes/Settings.tsx](#src-routes-settings-tsx)
- [src/routes/Settings.web.tsx](#src-routes-settings-web-tsx)
- [src/routes/Signup.tsx](#src-routes-signup-tsx)
- [src/routes/Sleep.ios.tsx](#src-routes-sleep-ios-tsx)
- [src/routes/Sleep.tsx](#src-routes-sleep-tsx)
- [src/routes/Sleep.web.tsx](#src-routes-sleep-web-tsx)
- [src/routes/Tasks.ios.tsx](#src-routes-tasks-ios-tsx)
- [src/routes/Tasks.tsx](#src-routes-tasks-tsx)
- [src/routes/Tasks.web.tsx](#src-routes-tasks-web-tsx)
- [src/routes/WeeklyPlanner.tsx](#src-routes-weeklyplanner-tsx)
- [src/routes/Wiki.tsx](#src-routes-wiki-tsx)

### src/stores
- [src/stores/useAzkarStore.ts](#src-stores-useazkarstore-ts)
- [src/stores/useFocusSessionStore.ts](#src-stores-usefocussessionstore-ts)
- [src/stores/useUIStore.ts](#src-stores-useuistore-ts)
- [src/stores/useWikiStore.ts](#src-stores-usewikistore-ts)

### src/types
- [src/types/azkar.ts](#src-types-azkar-ts)
- [src/types/schema.ts](#src-types-schema-ts)
- [src/types/wiki.ts](#src-types-wiki-ts)

### supabase
- [supabase/config.toml](#supabase-config-toml)
- [supabase/supabase_logs (1).json](#supabase-supabase-logs--1--json)

### supabase/.temp
- [supabase/.temp/linked-project.json](#supabase--temp-linked-project-json)

### supabase/functions
- [supabase/functions/deno.d.ts](#supabase-functions-deno-d-ts)
- [supabase/functions/tsconfig.json](#supabase-functions-tsconfig-json)

### supabase/functions/append-braindump
- [supabase/functions/append-braindump/index.ts](#supabase-functions-append-braindump-index-ts)

### supabase/functions/braindump-organizer
- [supabase/functions/braindump-organizer/index.ts](#supabase-functions-braindump-organizer-index-ts)

### supabase/functions/calendar-feed
- [supabase/functions/calendar-feed/index.ts](#supabase-functions-calendar-feed-index-ts)

### supabase/functions/calendar-notifications-dispatch
- [supabase/functions/calendar-notifications-dispatch/index.ts](#supabase-functions-calendar-notifications-dispatch-index-ts)

### supabase/functions/create-task
- [supabase/functions/create-task/index.ts](#supabase-functions-create-task-index-ts)

### supabase/functions/habit-notifications-dispatch
- [supabase/functions/habit-notifications-dispatch/index.ts](#supabase-functions-habit-notifications-dispatch-index-ts)

### supabase/functions/ingest-note
- [supabase/functions/ingest-note/index.ts](#supabase-functions-ingest-note-index-ts)

### supabase/functions/prayer-notifications-dispatch
- [supabase/functions/prayer-notifications-dispatch/index.ts](#supabase-functions-prayer-notifications-dispatch-index-ts)

### supabase/functions/process-sms
- [supabase/functions/process-sms/index.ts](#supabase-functions-process-sms-index-ts)
- [supabase/functions/_shared/smsParsing.ts](#supabase-functions--shared-smsparsing-ts)

### supabase/functions/quick-expense
- [supabase/functions/quick-expense/index.ts](#supabase-functions-quick-expense-index-ts)

### supabase/functions/r2-presign
- [supabase/functions/r2-presign/index.ts](#supabase-functions-r2-presign-index-ts)

### supabase/functions/reconcile-statement
- [supabase/functions/reconcile-statement/index.ts](#supabase-functions-reconcile-statement-index-ts)

### supabase/functions/report-notification-dispatch
- [supabase/functions/report-notification-dispatch/index.ts](#supabase-functions-report-notification-dispatch-index-ts)

### supabase/functions/send-task-reminders
- [supabase/functions/send-task-reminders/index.ts](#supabase-functions-send-task-reminders-index-ts)

### supabase/functions/delete-account
- Deletes the caller's account: identifies the user from their JWT, requires the body `confirm: "DELETE"`, removes their storage files, then `auth.admin.deleteUser` (all `user_id` foreign keys cascade; migration `20261118071837_account_delete_cascade.sql` made the last two cascade).
- Client side: `src/lib/accountSecurity.ts` (reset, password, email, TOTP, identities, delete), `src/components/AccountSecuritySection.tsx` (Settings, Account), `src/routes/ForgotPassword.tsx`, `src/routes/ResetPassword.tsx`, `src/components/auth/MfaGate.tsx`.

### supabase/functions/send-welcome-email
- [supabase/functions/send-welcome-email/index.ts](#supabase-functions-send-welcome-email-index-ts)

### supabase/functions/send-test-notification
- [supabase/functions/send-test-notification/index.ts](#supabase-functions-send-test-notification-index-ts)

### supabase/functions/sync-inbody
- [supabase/functions/sync-inbody/config.toml](#supabase-functions-sync-inbody-config-toml)
- [supabase/functions/sync-inbody/index.ts](#supabase-functions-sync-inbody-index-ts)

### supabase/functions/sync-reminders
- [supabase/functions/sync-reminders/index.ts](#supabase-functions-sync-reminders-index-ts)

### supabase/functions/upload-screentime
- [supabase/functions/upload-screentime/index.ts](#supabase-functions-upload-screentime-index-ts)

### supabase/functions/upload-screentime-chronos
- [supabase/functions/upload-screentime-chronos/index.ts](#supabase-functions-upload-screentime-chronos-index-ts)

### supabase/functions/upload-sleep
- [supabase/functions/upload-sleep/index.ts](#supabase-functions-upload-sleep-index-ts)

### testing
- [testing/output.json](#testing-output-json)

<a name="-agents-agents-md"></a>
### .agents/AGENTS.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 5

---

<a name="-agents-rules-db-optimizer-md"></a>
### .agents/rules/db-optimizer.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 172

---

<a name="-claude-settings-local-json"></a>
### .claude/settings.local.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 19

---

<a name="-github-dependabot-yml"></a>
### .github/dependabot.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 29

---

<a name="-github-workflows-backup-yaml"></a>
### .github/workflows/backup.yaml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 96

---

<a name="-github-workflows-build-android-yml"></a>
### .github/workflows/build-android.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 82

---

<a name="-github-workflows-build-desktop-yml"></a>
### .github/workflows/build-desktop.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 372

---

<a name="-github-workflows-ci-yml"></a>
### .github/workflows/ci.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 121

---

<a name="-github-workflows-dependabot-auto-merge-yml"></a>
### .github/workflows/dependabot-auto-merge.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 31

---

<a name="-github-workflows-ota-deploy-yml"></a>
### .github/workflows/ota-deploy.yml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 151

---

<a name="-mcp-json"></a>
### .mcp.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 8

---

<a name="-vscode-tasks-json"></a>
### .vscode/tasks.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 22

---

<a name="api-egress-fix-md"></a>
### API_EGRESS_FIX.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 189

---

<a name="claude-md"></a>
### CLAUDE.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 84

---

<a name="codebase-documentation-md"></a>
### CODEBASE_DOCUMENTATION.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 7487

---

<a name="codebase-srs-md"></a>
### CODEBASE_SRS.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 1454

---

<a name="prd-md"></a>
### PRD.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 1015

---

<a name="readme-md"></a>
### README.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 134

---

<a name="android-app-src-main-assets-capacitor-config-json"></a>
### android/app/src/main/assets/capacitor.config.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 33

---

<a name="android-app-src-main-assets-capacitor-plugins-json"></a>
### android/app/src/main/assets/capacitor.plugins.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 55

---

<a name="android-app-src-main-assets-public-assets-index-9gfemqji-css"></a>
### android/app/src/main/assets/public/assets/index-9gfemQjI.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**Keyframes:**
- `@keyframes modal-backdrop-in` — CSS animation definition
- `@keyframes modal-sheet-up` — CSS animation definition
- `@keyframes section-slide-in` — CSS animation definition
- `@keyframes loading-bar` — CSS animation definition
- `@keyframes report-count-up` — CSS animation definition
- `@keyframes report-section-in` — CSS animation definition
- `@keyframes report-ring-fill` — CSS animation definition
- `@keyframes spin` — CSS animation definition
- `@keyframes ping` — CSS animation definition
- `@keyframes pulse` — CSS animation definition
- `@keyframes bounce` — CSS animation definition
- `@keyframes task-enter` — CSS animation definition
- `@keyframes checkmark-draw` — CSS animation definition

**CSS Classes/Selectors:** 2, 4, 6, prose, note-selectable, notes-content, braindump-selectable, icon-touch, pointer-events-auto, pointer-events-none, collapse, invisible, visible, sr-only, absolute, fixed, relative, static, sticky, -inset-3 (+742 more)

**Lines:** 3

---

<a name="android-app-src-main-assets-public-assets-index-ddr2vyc2-js"></a>
### android/app/src/main/assets/public/assets/index-Ddr2vyc2.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 780

---

<a name="android-app-src-main-assets-public-assets-web-beb7icgt-js"></a>
### android/app/src/main/assets/public/assets/web-BEB7ICGt.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-bq2funfg-js"></a>
### android/app/src/main/assets/public/assets/web-Bq2funfg.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-bynbwss5-js"></a>
### android/app/src/main/assets/public/assets/web-Bynbwss5.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-d5ummyvz-js"></a>
### android/app/src/main/assets/public/assets/web-D5UmMYvz.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-kkf8fnit-js"></a>
### android/app/src/main/assets/public/assets/web-KkF8fNIt.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-kfiy15pm-js"></a>
### android/app/src/main/assets/public/assets/web-kFiy15pm.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-assets-web-mgo0ezsx-js"></a>
### android/app/src/main/assets/public/assets/web-mGO0eZSx.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="android-app-src-main-assets-public-cordova-js"></a>
### android/app/src/main/assets/public/cordova.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 1

---

<a name="android-app-src-main-assets-public-cordova-plugins-js"></a>
### android/app/src/main/assets/public/cordova_plugins.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 1

---

<a name="android-app-src-main-assets-public-index-html"></a>
### android/app/src/main/assets/public/index.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 62

---

<a name="android-app-src-main-assets-public-ios6-lite-index-html"></a>
### android/app/src/main/assets/public/ios6-lite/index.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 2492

---

<a name="android-app-src-main-assets-public-ios6-lite-legacy-autologin-example-js"></a>
### android/app/src/main/assets/public/ios6-lite/legacy-autologin.example.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 11

---

<a name="android-app-src-main-assets-public-ios6-lite-legacy-autologin-js"></a>
### android/app/src/main/assets/public/ios6-lite/legacy-autologin.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 6

---

<a name="android-app-src-main-assets-public-ios6-lite-legacy-autologin-local-js"></a>
### android/app/src/main/assets/public/ios6-lite/legacy-autologin.local.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 7

---

<a name="android-app-src-main-assets-public-registersw-js"></a>
### android/app/src/main/assets/public/registerSW.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 1

---

<a name="android-app-src-main-assets-public-sw-js"></a>
### android/app/src/main/assets/public/sw.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="api-ai-ts"></a>
### api/ai.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:**
- `trimTrailingSlashes` (Function)
- `normalizeAiBaseUrl` (Function)
- `isAllowedAiHost` (Function)
- `isPrivateOrReservedIp` (Function)

**Function Details:**
- **`trimTrailingSlashes`** — Utility function for trim trailing slashes.
- **`normalizeAiBaseUrl`** — Utility function for normalize ai base url.
- **`isAllowedAiHost`** — Utility function for is allowed ai host.
- **`isPrivateOrReservedIp`** — Utility function for is private or reserved ip.

**Lines:** 194

---

<a name="api-calendar-tasks-ts"></a>
### api/calendar/tasks.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:**
- `normalizeQueryValue` (Function)
- `isValidToken` (Function)
- `sanitizeTimeZone` (Function)
- `escapeText` (Function)
- `sanitizeUrl` (Function)
- `formatUtcStamp` (Function)
- `parseDateParts` (Function)
- `parseTimeParts` (Function)
- `formatDateValue` (Function)
- `formatUtcDateTime` (Function)
- `formatLocalDateOnly` (Function)
- `getTimeZoneOffsetMs` (Function)
- `zonedDateTimeToUtc` (Function)
- `getTaskDateTimes` (Function)
- `foldLine` (Function)

**Function Details:**
- **`normalizeQueryValue`** — Utility function for normalize query value.
- **`isValidToken`** — Utility function for is valid token.
- **`sanitizeTimeZone`** — Utility function for sanitize time zone.
- **`escapeText`** — Utility function for escape text.
- **`sanitizeUrl`** — Utility function for sanitize url.

**Lines:** 434

---

<a name="api-cron-braindump-organizer-ts"></a>
### api/cron/braindump-organizer.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 46

---

<a name="api-cron-calendar-notifications-dispatch-ts"></a>
### api/cron/calendar-notifications-dispatch.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 46

---

<a name="api-cron-habit-notifications-dispatch-ts"></a>
### api/cron/habit-notifications-dispatch.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 46

---

<a name="api-cron-prayer-notifications-dispatch-ts"></a>
### api/cron/prayer-notifications-dispatch.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 46

---

<a name="api-cron-send-task-reminders-ts"></a>
### api/cron/send-task-reminders.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 47

---

<a name="api-lib-supabaseserver-ts"></a>
### api/lib/supabaseServer.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:**
- `getSupabaseAnon` (Function)
- `getSupabaseService` (Function)

**Function Details:**
- **`getSupabaseAnon`** — Utility function for get supabase anon.
- **`getSupabaseService`** — Utility function for get supabase service.

**Lines:** 39

---

<a name="api-proxy-ts"></a>
### api/proxy.ts

**File Purpose:** Vercel serverless API route. Handles server-side logic for API endpoints.

**Functions & Classes:**
- `isPrivateOrReservedAddress` (Function)
- `isAllowedProxyHost` (Function)

**Function Details:**
- **`isPrivateOrReservedAddress`** — Utility function for is private or reserved address.
- **`isAllowedProxyHost`** — Utility function for is allowed proxy host.

**Lines:** 137

---

<a name="build-docs-js"></a>
### build-docs.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `shouldInclude` (Function)
- `analyzeJSContent` (Function)
- `analyzeCSSContent` (Function)
- `getFilePurpose` (Function)
- `generateFileDoc` (Function)

**Function Details:**
- **`shouldInclude`** — Utility function for should include.
- **`analyzeJSContent`** — Utility function for analyze j s content.
- **`analyzeCSSContent`** — Utility function for analyze c s s content.
- **`getFilePurpose`** — Utility function for get file purpose.
- **`generateFileDoc`** — Utility function for generate file doc.

**Lines:** 395

---

<a name="capacitor-config-json"></a>
### capacitor.config.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 33

---

<a name="codemagic-yaml"></a>
### codemagic.yaml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 100

---

<a name="docs-cron-md"></a>
### docs/CRON.md

**File Purpose:** Project documentation. Markdown files describing architecture, requirements, or operational procedures.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 105

---

<a name="docs-google-analytics-mcp-md"></a>
### docs/GOOGLE_ANALYTICS_MCP.md

**File Purpose:** Architectural and operational guide for the official Google Analytics Model Context Protocol (MCP) server integration in lifeOS. Details installation, tools reference, authentication options (Service Account, ADC), and usage guides for Antigravity, Claude Code, and CLI querying.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 115

---

<a name="docs-prd-md"></a>
### docs/PRD.md

**File Purpose:** Project documentation. Markdown files describing architecture, requirements, or operational procedures.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 829

---

<a name="docs-readme-md"></a>
### docs/README.md

**File Purpose:** Project documentation. Markdown files describing architecture, requirements, or operational procedures.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 36

---

<a name="enhance-docs-js"></a>
### enhance-docs.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 422

---

<a name="eslint-config-js"></a>
### eslint.config.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 48

---

<a name="extension-readme-md"></a>
### extension/README.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 71

---

<a name="extension-background-js"></a>
### extension/background.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `cleanDomain` (Function)
- `recordActiveInterval` (Function)

**Function Details:**
- **`cleanDomain`** — Utility function for clean domain.
- **`recordActiveInterval`** — Utility function for record active interval.

**Lines:** 265

---

<a name="extension-content-js"></a>
### extension/content.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `getCleanPageText` (Function)
- `getPageMetadata` (Function)

**Function Details:**
- **`getCleanPageText`** — Utility function for get clean page text.
- **`getPageMetadata`** — Utility function for get page metadata.

**Lines:** 124

---

<a name="extension-lib-aiclient-js"></a>
### extension/lib/aiClient.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AIClient` (Class)

**Lines:** 203

---

<a name="extension-lib-envconfig-js"></a>
### extension/lib/envConfig.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ENV_CONFIG` (React Component)
- `_d` (Function)

**Function Details:**
- **`ENV_CONFIG`** — React component rendering UI for ENV_CONFIG.
- **`_d`** — Utility function for _d.

**Lines:** 41

---

<a name="extension-lib-supabaseclient-js"></a>
### extension/lib/supabaseClient.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `toEmptyUnlessAuthExpired` (Function)
- `setDisconnectedBadge` (Function)
- `SupabaseClient` (Class)

**Function Details:**
- **`toEmptyUnlessAuthExpired`** — Utility function for to empty unless auth expired.
- **`setDisconnectedBadge`** — Utility function for set disconnected badge.

**Lines:** 687

---

<a name="extension-manifest-json"></a>
### extension/manifest.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 65

---

<a name="extension-options-options-html"></a>
### extension/options/options.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 76

---

<a name="extension-options-options-js"></a>
### extension/options/options.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `showToast` (Function)

**Function Details:**
- **`showToast`** — Utility function for show toast.

**Lines:** 58

---

<a name="extension-popup-popup-css"></a>
### extension/popup/popup.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**CSS Classes/Selectors:** dark-theme, app-header, brand-row, brand-title, brand-avatar, brand-name, screentime-pill, header-actions, icon-btn, nav-tabs, nav-tab, active, tab-count-badge, tab-panels, tab-panel, card, page-preview-card, page-preview-header, page-favicon, clean-input (+65 more)

**Lines:** 748

---

<a name="extension-popup-popup-html"></a>
### extension/popup/popup.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 226

---

<a name="extension-popup-popup-js"></a>
### extension/popup/popup.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `showToast` (Function)
- `initTabNavigation` (Function)
- `initClipperControls` (Function)
- `initQuickAddTask` (Function)
- `renderNotesList` (Function)
- `openNoteViewer` (Function)
- `initNotesExplorer` (Function)
- `updateConnectionStatus` (Function)
- `initSettings` (Function)
- `initRefresh` (Function)

**Function Details:**
- **`showToast`** — Utility function for show toast.
- **`initTabNavigation`** — Utility function for init tab navigation.
- **`initClipperControls`** — Utility function for init clipper controls.
- **`initQuickAddTask`** — Utility function for init quick add task.
- **`renderNotesList`** — Utility function for render notes list.

**Lines:** 764

---

<a name="index-html"></a>
### index.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 61

---

<a name="ios-app-app-assets-xcassets-appicon-appiconset-contents-json"></a>
### ios/App/App/Assets.xcassets/AppIcon.appiconset/Contents.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 14

---

<a name="ios-app-app-assets-xcassets-contents-json"></a>
### ios/App/App/Assets.xcassets/Contents.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 6

---

<a name="ios-app-app-assets-xcassets-splash-imageset-contents-json"></a>
### ios/App/App/Assets.xcassets/Splash.imageset/Contents.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 23

---

<a name="ios-app-app-capacitor-config-json"></a>
### ios/App/App/capacitor.config.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 48

---

<a name="ios-app-capapp-spm-readme-md"></a>
### ios/App/CapApp-SPM/README.md

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (Markdown documentation)

**Lines:** 6

---

<a name="knip-json"></a>
### knip.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 28

---

<a name="lib-api-client-react-package-json"></a>
### lib/api-client-react/package.json

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:** None (JSON data/config)

**Lines:** 16

---

<a name="lib-api-client-react-src-custom-fetch-ts"></a>
### lib/api-client-react/src/custom-fetch.ts

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:**
- `trimTrailingSlashes` (Function)
- `setBaseUrl` (Function)
- `setAuthTokenGetter` (Function)
- `isRequest` (Function)
- `resolveMethod` (Function)
- `isUrl` (Function)
- `applyBaseUrl` (Function)
- `resolveUrl` (Function)
- `mergeHeaders` (Function)
- `getMediaType` (Function)
- `isJsonMediaType` (Function)
- `isTextMediaType` (Function)
- `hasNoBody` (Function)
- `stripBom` (Function)
- `looksLikeJson` (Function)
- `ApiError` (Class)
- `ResponseParseError` (Class)
- `CustomFetchOptions` (Type)
- `ErrorType` (Type)
- `BodyType` (Type)
- `AuthTokenGetter` (Type)

**Function Details:**
- **`trimTrailingSlashes`** — Utility function for trim trailing slashes.
- **`setBaseUrl`** — Utility function for set base url.
- **`setAuthTokenGetter`** — Utility function for set auth token getter.
- **`isRequest`** — Utility function for is request.
- **`resolveMethod`** — Utility function for resolve method.

**Lines:** 378

---

<a name="lib-api-client-react-src-generated-api-schemas-ts"></a>
### lib/api-client-react/src/generated/api.schemas.ts

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:**
- `HealthStatus` (Interface)

**Lines:** 11

---

<a name="lib-api-client-react-src-generated-api-ts"></a>
### lib/api-client-react/src/generated/api.ts

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:**
- `useHealthCheck` (React Hook)
- `useHealthCheck` (Function)
- `HealthCheckQueryResult` (Type)
- `HealthCheckQueryError` (Type)

**Function Details:**
- **`useHealthCheck`** — Custom React hook managing healthcheck state and side effects.
- **`useHealthCheck`** — Utility function for use health check.

**Lines:** 102

---

<a name="lib-api-client-react-src-index-ts"></a>
### lib/api-client-react/src/index.ts

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 5

---

<a name="lib-api-client-react-tsconfig-json"></a>
### lib/api-client-react/tsconfig.json

**File Purpose:** Workspace package: API client for React. Auto-generated or custom fetch wrappers for API consumption.

**Functions & Classes:** None (JSON data/config)

**Lines:** 13

---

<a name="lib-api-spec-openapi-yaml"></a>
### lib/api-spec/openapi.yaml

**File Purpose:** Workspace package: API specification. OpenAPI schema and code generation configuration.

**Functions & Classes:** None (configuration file)

**Lines:** 37

---

<a name="lib-api-spec-orval-config-ts"></a>
### lib/api-spec/orval.config.ts

**File Purpose:** Workspace package: API specification. OpenAPI schema and code generation configuration.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 73

---

<a name="lib-api-spec-package-json"></a>
### lib/api-spec/package.json

**File Purpose:** Workspace package: API specification. OpenAPI schema and code generation configuration.

**Functions & Classes:** None (JSON data/config)

**Lines:** 12

---

<a name="lib-api-zod-package-json"></a>
### lib/api-zod/package.json

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:** None (JSON data/config)

**Lines:** 13

---

<a name="lib-api-zod-src-generated-api-ts"></a>
### lib/api-zod/src/generated/api.ts

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:**
- `HealthCheckResponse` (React Component)

**Function Details:**
- **`HealthCheckResponse`** — React component rendering UI for HealthCheckResponse.

**Lines:** 17

---

<a name="lib-api-zod-src-generated-types-healthstatus-ts"></a>
### lib/api-zod/src/generated/types/healthStatus.ts

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:**
- `HealthStatus` (Interface)

**Lines:** 12

---

<a name="lib-api-zod-src-generated-types-index-ts"></a>
### lib/api-zod/src/generated/types/index.ts

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 10

---

<a name="lib-api-zod-src-index-ts"></a>
### lib/api-zod/src/index.ts

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="lib-api-zod-tsconfig-json"></a>
### lib/api-zod/tsconfig.json

**File Purpose:** Workspace package: Zod-validated API types. Runtime type validation schemas for API contracts.

**Functions & Classes:** None (JSON data/config)

**Lines:** 12

---

<a name="lib-db-drizzle-config-ts"></a>
### lib/db/drizzle.config.ts

**File Purpose:** Workspace package: Database schema and Drizzle ORM configuration for type-safe database access.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 15

---

<a name="lib-db-package-json"></a>
### lib/db/package.json

**File Purpose:** Workspace package: Database schema and Drizzle ORM configuration for type-safe database access.

**Functions & Classes:** None (JSON data/config)

**Lines:** 26

---

<a name="lib-db-src-index-ts"></a>
### lib/db/src/index.ts

**File Purpose:** Workspace package: Database schema and Drizzle ORM configuration for type-safe database access.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 17

---

<a name="lib-db-src-schema-index-ts"></a>
### lib/db/src/schema/index.ts

**File Purpose:** Workspace package: Database schema and Drizzle ORM configuration for type-safe database access.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 20

---

<a name="lib-db-tsconfig-json"></a>
### lib/db/tsconfig.json

**File Purpose:** Workspace package: Database schema and Drizzle ORM configuration for type-safe database access.

**Functions & Classes:** None (JSON data/config)

**Lines:** 13

---

<a name="lib-quran-memorizer-index-html"></a>
### lib/quran-memorizer/index.html

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 16

---

<a name="lib-quran-memorizer-package-json"></a>
### lib/quran-memorizer/package.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 26

---

<a name="lib-quran-memorizer-src-components-audioplayerbar-tsx"></a>
### lib/quran-memorizer/src/components/AudioPlayerBar.tsx

**File Purpose:** Floating mobile pill and docked desktop audio player bar rendered on the `/quran` reader tab for non-docked web/desktop builds. Opens the provider-managed `QuranPlayerSheet` via `onOpenSheet` (does not render the sheet itself). Uses `reciter.shortName ?? reciter.name` for compact labels and displays Arabic offline availability indicators (`السورة محفوظة` / `المصحف محفوظ`) from `quranAudioIndex.ts`.

---

<a name="lib-quran-memorizer-src-components-quranplayersheet-tsx"></a>
### lib/quran-memorizer/src/components/QuranPlayerSheet.tsx

**File Purpose:** Lazy-loaded player controls bottom sheet (reciter thumbnail artwork card loaded lazily for the current reciter only from Cloudflare R2 / Cache API with bottom-third readability gradient, surah name, reciter name, and lifeOS mark, falling back to generated per-surah Arabic calligraphic artwork; transport controls, ayah range, reciter selector with Arabic surah/mushaf downloaded indicators, offline downloads, sleep timer, continue-to-next-surah, verse/range repeats, recitation delay, playback speed, cumulative memorization). Supports swipe-down dismissal (`SWIPE_DISMISS_THRESHOLD`) with finger tracking and snap-back while yielding to internal scroll, `[data-hscroll]` chip scrollers, and `<select>` controls.

---

<a name="lib-quran-memorizer-src-player-quranplayerprovider-tsx"></a>
### lib/quran-memorizer/src/player/QuranPlayerProvider.tsx

**File Purpose:** Persistent React context mounted once inside each app shell (`AppShell.{web,ios,android}.tsx`) and standalone `lib/quran-memorizer/src/main.tsx`. Exposes `useQuranSessionActive()` via a dedicated context so app shells subscribe only to `sessionActive` without re-rendering per ayah. Owns Quran playback selection, reciter, repeat settings, `useQuranAudio`, `useQuranMediaSession` (with generated per-surah PNG artwork from `src/lib/quranArtwork.ts`), opt-in background single-surah auto-downloading via `quranAudioDownloader.ts` (driven by `useUIStore.quranAutoDownloadAudio`), 20-minute pause expiry (`PAUSE_EXPIRY_MS` via single `setTimeout` + `visibilitychange`), `lifeos:openQuran` selection deep-link handling, one-shot pending reader page requests and unmounted playback movement tracking, read-merge-write persistence of selection fields to `quran_last_position_v1`, and the single lazy-loaded `document.body`-portalled `QuranPlayerSheet` with `useBackLayer`.

---

<a name="lib-quran-memorizer-src-components-blindmodeoverlay-tsx"></a>
### lib/quran-memorizer/src/components/BlindModeOverlay.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 140

---

<a name="lib-quran-memorizer-src-components-khatmahplannerview-tsx"></a>
### lib/quran-memorizer/src/components/KhatmahPlannerView.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 1268

---

<a name="lib-quran-memorizer-src-components-mutashabihatview-tsx"></a>
### lib/quran-memorizer/src/components/MutashabihatView.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 120

---

<a name="lib-quran-memorizer-src-components-quranmemorizermain-tsx"></a>
### lib/quran-memorizer/src/components/QuranMemorizerMain.tsx

**File Purpose:** Top-level Quran Memorizer route container (Khatmah, Mushaf Reader, Live Recitation, Revision, Mutashabihat). Consumes `useQuranPlayer()` for persistent audio/selection state, owns and read-merge-writes `activeTab` in `quran_last_position_v1`, and publishes/clears `useQuranDockStore` in docked mobile modes while mounted on `/quran`.

---

<a name="lib-quran-memorizer-src-components-quranreaderview-tsx"></a>
### lib/quran-memorizer/src/components/QuranReaderView.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2618

---

<a name="lib-quran-memorizer-src-components-revisionscheduler-tsx"></a>
### lib/quran-memorizer/src/components/RevisionScheduler.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 209

---

<a name="lib-quran-memorizer-src-hooks-usequranaudio-ts"></a>
### lib/quran-memorizer/src/hooks/useQuranAudio.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `useQuranAudio` (React Hook)
- `useQuranAudio` (Function)

**Function Details:**
- **`useQuranAudio`** — Custom React hook managing quranaudio state and side effects.
- **`useQuranAudio`** — Utility function for use quran audio.

**Lines:** 316

---

<a name="lib-quran-memorizer-src-hooks-usequranmemorizer-ts"></a>
### lib/quran-memorizer/src/hooks/useQuranMemorizer.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `useQuranMemorizer` (React Hook)
- `useQuranMemorizer` (Function)

**Function Details:**
- **`useQuranMemorizer`** — Custom React hook managing quranmemorizer state and side effects.
- **`useQuranMemorizer`** — Utility function for use quran memorizer.

**Lines:** 245

---

<a name="lib-quran-memorizer-src-index-ts"></a>
### lib/quran-memorizer/src/index.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 12

---

<a name="lib-quran-memorizer-src-main-tsx"></a>
### lib/quran-memorizer/src/main.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 11

---

<a name="lib-quran-memorizer-src-services-quranapi-ts"></a>
### lib/quran-memorizer/src/services/quranApi.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `getAyahAudioUrl` (Function)

**Function Details:**
- **`getAyahAudioUrl`** — Utility function for get ayah audio url.

**Lines:** 233

---

<a name="lib-quran-memorizer-src-services-quranaudiodownloader-ts"></a>
### lib/quran-memorizer/src/services/quranAudioDownloader.ts

**File Purpose:** Single-flight download coordinator for Quran ayah audio (Cache API `quran-audio`) shared between manual downloads (`ReciterDownloads.tsx`) and per-device opt-in background single-surah auto-downloads (`QuranPlayerProvider.tsx` driven by `useUIStore.quranAutoDownloadAudio`). Uses `@capacitor/network` on native Capacitor iOS/Android (downloading only when `connectionType === 'wifi'` and aborting immediately on `networkStatusChange`), blocks auto-download on iOS web/PWA where network type cannot be detected, allows desktop browsers and the Tauri desktop app (respecting `onLine`, `saveData`, and `cellular`/`none`), never silently replaces a running manual download, treats aborted jobs as non-live, suppresses auto-re-download for stopped or deleted surahs/reciters for the session, aborts an overlapping reciter mushaf job before deleting a surah, and pauses auto-download for the session with a one-time error toast on storage quota errors (`QuotaExceededError`).

**Functions & Classes:**
- `surahDownloadKey` / `mushafDownloadKey` / `targetDownloadKey` (Functions)
- `getSurahAudioUrls` / `getMushafAudioUrls` (Functions)
- `isIosDevice` / `isIosWebAutoDownloadUnavailable` (Functions)
- `canAutoDownloadAudio` / `checkCanAutoDownloadAudio` (Functions)
- `getQuranDownloadState` / `subscribeQuranDownloadState` / `useQuranDownloadState` (Functions)
- `startManualDownload` / `startAutoDownloadSurah` (Functions)
- `cancelDownload` / `cancelAutoDownload` / `removeDownloadedAudio` (Functions)
- `resetQuranAudioDownloader` (Function)
- `QuranDownloadTarget` / `QuranDownloadMode` / `QuranDownloadState` (Types/Interfaces)

**Function Details:**
- **`checkCanAutoDownloadAudio`** — Async platform/network eligibility check using `@capacitor/network` (`wifi` only) on native Capacitor and `canAutoDownloadAudio` on web/desktop (always `false` on iOS web/PWA).
- **`startManualDownload`** — Adopts a matching live auto-download into manual mode, refuses to silently abort another running or pending manual download, and restarts cleanly after a cancelled job finishes draining.
- **`startAutoDownloadSurah`** — Downloads only the playing surah when eligible, not suppressed, not quota-paused, and no manual download is active; handles `QuotaExceededError` by pausing auto-downloads for the session and notifying once.
- **`removeDownloadedAudio`** — Stops any overlapping download (including a reciter's whole-mushaf job when deleting one of its surahs), deletes the Cache API entries, and suppresses automatic re-download for the session.

---

<a name="lib-quran-memorizer-src-services-quranaudioindex-ts"></a>
### lib/quran-memorizer/src/services/quranAudioIndex.ts

**File Purpose:** Single-pass, incrementally updated in-memory index of cached Quran audio in Cache API `quran-audio`. Scans `cache.keys()` once on first load (honoring any removals that occur while the initial scan is in flight), stays synchronized incrementally via `subscribeMediaCache` in `src/lib/mediaCache.ts`, and provides targeted single-surah re-verification (`verifySurahAudioCache`) using `cache.match()` when `QuranPlayerSheet` or `ReciterDownloads` opens (no polling, no full rescan) to reconcile cross-tab changes or browser eviction. Powers O(1) Arabic offline availability badges (`السورة محفوظة` / `المصحف محفوظ`).

**Functions & Classes:**
- `parseAyahAudioUrl` (Function)
- `loadQuranAudioIndex` / `verifySurahAudioCache` (Functions)
- `getQuranAudioIndexSnapshot` / `subscribeQuranAudioIndex` / `useQuranAudioIndex` (Functions)
- `offlineStatusLabel` / `formatReciterOptionLabel` (Functions)
- `resetQuranAudioIndex` (Function)
- `ReciterOfflineStatus` / `QuranAudioIndexSnapshot` (Types/Interfaces)

**Function Details:**
- **`loadQuranAudioIndex`** — Performs a single-pass `cache.keys()` scan once per `CacheStorage` instance, skipping entries deleted mid-scan via `subscribeMediaCache`.
- **`verifySurahAudioCache`** — Re-verifies only the specified reciter and surah via `cache.match()` (deduplicated in-flight, race-safe against concurrent local writes) without scanning all cached keys.
- **`useQuranAudioIndex`** — React `useSyncExternalStore` hook returning the current O(1) snapshot for surah/mushaf saved counts and offline status.

---

<a name="lib-quran-memorizer-src-services-qurandata-ts"></a>
### lib/quran-memorizer/src/services/quranData.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `getSurahForPage` (Function)
- `getCurrentWirdInfo` (Function)
- `getKhatmaStats` (Function)
- `saveKhatmaStats` (Function)
- `addReadingSeconds` (Function)
- `recordKhatmaCompletion` (Function)
- `classifyQuranHabitTitle` (Function)
- `advanceWirdOnHabitComplete` (Function)
- `formatSurahAndAyahSpan` (Function)
- `getQuranWirdAndReviewSummary` (Function)
- `getSpecificSurahHabitTarget` (Function)
- `QuranKhatmaStats` (Interface)
- `QuranWirdSummary` (Interface)
- `QuranHabitTarget` (Interface)
- `AdvancedWirdResult` (Type)

**Function Details:**
- **`getSurahForPage`** — Utility function for get surah for page.
- **`getCurrentWirdInfo`** — Utility function for get current wird info.
- **`getKhatmaStats`** — Utility function for get khatma stats.
- **`saveKhatmaStats`** — Utility function for save khatma stats.
- **`addReadingSeconds`** — Utility function for add reading seconds.

**Lines:** 735

---

<a name="lib-quran-memorizer-src-standalone-css"></a>
### lib/quran-memorizer/src/standalone.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**CSS Classes/Selectors:** font-arabic-title, font-arabic-body, font-cairo, font-arabic-quran

**Lines:** 17

---

<a name="lib-quran-memorizer-src-types-quran-ts"></a>
### lib/quran-memorizer/src/types/quran.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `SurahMeta` (Interface)
- `Ayah` (Interface)
- `Reciter` (Interface)
- `HifdhRecord` (Interface)
- `RepeatSettings` (Interface)
- `MutashabihItem` (Interface)
- `KhatmahPlan` (Interface)
- `LinkedLifeOSTask` (Interface)
- `LinkedLifeOSHabit` (Interface)
- `LinkedLifeOSEvent` (Interface)
- `SheikhHalqahNote` (Interface)
- `ReadingWirdPlan` (Interface)
- `LifeOSIntegrationProps` (Interface)
- `MemorizationStatus` (Type)
- `RatingGrade` (Type)
- `KhatmahGoalType` (Type)
- `KhatmahDirection` (Type)

**Lines:** 142

---

<a name="lib-quran-memorizer-tsconfig-json"></a>
### lib/quran-memorizer/tsconfig.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 21

---

<a name="lib-quran-memorizer-vite-config-ts"></a>
### lib/quran-memorizer/vite.config.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 10

---

<a name="package-json"></a>
### package.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 139

---

<a name="pnpm-lock-yaml"></a>
### pnpm-lock.yaml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 13515

---

<a name="pnpm-workspace-yaml"></a>
### pnpm-workspace.yaml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 106

---

<a name="postcss-config-js"></a>
### postcss.config.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 6

---

<a name="public-ios6-lite-index-html"></a>
### public/ios6-lite/index.html

**File Purpose:** Static asset. Served directly without bundling. Included in the built application.

**Functions & Classes:** None (configuration file)

**Lines:** 2492

---

<a name="public-ios6-lite-legacy-autologin-example-js"></a>
### public/ios6-lite/legacy-autologin.example.js

**File Purpose:** Static asset. Served directly without bundling. Included in the built application.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 11

---

<a name="public-ios6-lite-legacy-autologin-js"></a>
### public/ios6-lite/legacy-autologin.js

**File Purpose:** Static asset. Served directly without bundling. Included in the built application.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 6

---

<a name="public-ios6-lite-legacy-autologin-local-js"></a>
### public/ios6-lite/legacy-autologin.local.js

**File Purpose:** Static asset. Served directly without bundling. Included in the built application.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 7

---

<a name="scratch-test-marked-heading-js"></a>
### scratch/test-marked-heading.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 22

---

<a name="scratch-test-marked-instance-js"></a>
### scratch/test-marked-instance.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `wikiLinkExtension` (Function)

**Function Details:**
- **`wikiLinkExtension`** — Utility function for wiki link extension.

**Lines:** 47

---

<a name="scratch-test-marked-js"></a>
### scratch/test-marked.js

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `wikiLinkExtension` (Function)

**Function Details:**
- **`wikiLinkExtension`** — Utility function for wiki link extension.

**Lines:** 33

---

<a name="scripts-build-extension-js"></a>
### scripts/build-extension.js

**File Purpose:** Build/utility script. Automates development tasks, icon generation, or deployment procedures.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 50

---

<a name="scripts-package-json"></a>
### scripts/package.json

**File Purpose:** Build/utility script. Automates development tasks, icon generation, or deployment procedures.

**Functions & Classes:** None (JSON data/config)

**Lines:** 15

---

<a name="scripts-src-hello-ts"></a>
### scripts/src/hello.ts

**File Purpose:** Build/utility script. Automates development tasks, icon generation, or deployment procedures.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="scripts-tsconfig-json"></a>
### scripts/tsconfig.json

**File Purpose:** Build/utility script. Automates development tasks, icon generation, or deployment procedures.

**Functions & Classes:** None (JSON data/config)

**Lines:** 10

---

<a name="scripts-query-google-analytics-mjs"></a>
### scripts/query-google-analytics.mjs

**File Purpose:** Command-line query client for interacting with Google Analytics via the project's Model Context Protocol (MCP) server. Implements a lightweight stdio JSON-RPC MCP client to inspect available tools, query account summaries, run 30-day traffic reports, and monitor real-time users.

**Functions & Classes:**
- `McpClient` (Class) — Manages stdio subprocess lifecycle, JSON-RPC message exchange, initialization handshake, and tool invocation.
- `main` (Async Function) — CLI dispatcher supporting `tools`, `accounts`, `property`, `report`, and `realtime` commands.

**Lines:** 165

---

<a name="scripts-run-google-analytics-mcp-sh"></a>
### scripts/run-google-analytics-mcp.sh

**File Purpose:** Primary executable runner for the Google Analytics MCP server. Dynamically sources `.env` and `.env.local`, auto-detects root credentials JSON (`service-account.json`, `credentials.json`), resolves relative credential paths, detects the local Python 3.12 virtual environment, and executes `analytics-mcp`.

**Functions & Classes:** None (Bash script)

**Lines:** 53

---

<a name="scripts-setup-ga4-property-py"></a>
### scripts/setup-ga4-property.py

**File Purpose:** Automated property locator and provisioning script for Google Analytics 4. Auto-detects local credential JSON files, connects via Google Analytics Admin API, searches accounts for the property matching measurement ID `G-E33S655RMQ`, writes configurations to `.env`, and supports automated property and web stream creation (`--create`).

**Functions & Classes:**
- `find_credentials_file` (Function) — Scans for service account and OAuth credential files.
- `update_env_file` (Function) — Persists Google Cloud project, GA4 property ID, and measurement ID to `.env`.
- `main` (Function) — Executes account traversal, stream identification, and provisioning logic.

**Lines:** 152

---

<a name="scripts-test-google-analytics-mcp-py"></a>
### scripts/test-google-analytics-mcp.py

**File Purpose:** Automated diagnostics and testing script for the Google Analytics MCP server. Launches the server over stdio, validates JSON-RPC protocol compliance, checks Google Cloud credential configuration, and prints discovered MCP tools and schemas.

**Functions & Classes:**
- `main` (Function) — Performs end-to-end handshake, notifications exchange, and tool listing validation.

**Lines:** 95

---

<a name="tools-google-analytics-mcp-setup-sh"></a>
### tools/google-analytics-mcp/setup.sh

**File Purpose:** Environment initialization script for the cloned Google Analytics MCP server repository in `tools/google-analytics-mcp/`. Automates virtualenv creation (Python 3.12 via `uv` or `python3`) and installs the server in editable mode.

**Functions & Classes:** None (Bash script)

**Lines:** 30

---

<a name="src-app-css"></a>
### src/App.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**Keyframes:**
- `@keyframes task-enter` — CSS animation definition
- `@keyframes checkmark-draw` — CSS animation definition

**CSS Classes/Selectors:** task-item, task-checkmark, task-checkmark__check, font-arabic-title, font-arabic-body, font-cairo, font-arabic-quran, wiki-link, wiki-markdown, wiki-graph-canvas

**Lines:** 207

---

<a name="src-app-ios-tsx"></a>
### src/App.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ProtectedRoute` (React Component)
- `RequireGuest` (React Component)
- `UserAppSettingsBridge` (React Component)
- `ThemeSync` (React Component)
- `AppInner` (React Component)
- `App` (React Component)
- `ProtectedRoute` (Function)
- `RequireGuest` (Function)
- `UserAppSettingsBridge` (Function)
- `ThemeSync` (Function)
- `AppInner` (Function)
- `App` (Function)

**Function Details:**
- **`ProtectedRoute`** — React component rendering UI for ProtectedRoute.
- **`RequireGuest`** — React component rendering UI for RequireGuest.
- **`UserAppSettingsBridge`** — React component rendering UI for UserAppSettingsBridge.
- **`ThemeSync`** — React component rendering UI for ThemeSync.
- **`AppInner`** — React component rendering UI for AppInner.
- **`ProtectedRoute`** — Utility function for protected route.
- **`RequireGuest`** — Utility function for require guest.
- **`UserAppSettingsBridge`** — Utility function for user app settings bridge.
- **`ThemeSync`** — Utility function for theme sync.
- **`AppInner`** — Utility function for app inner.

**Lines:** 578

---

<a name="src-app-test-tsx"></a>
### src/App.test.tsx

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 9

---

<a name="src-app-tsx"></a>
### src/App.tsx

**File Purpose:** Platform abstraction entry point. Delegates to platform-specific App implementation (web, iOS or desktop) via Vite's platform-resolve plugin.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-app-web-tsx"></a>
### src/App.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ProtectedRoute` (React Component)
- `RequireGuest` (React Component)
- `PublicHome` (React Component)
- `AndroidAuthDeepLinks` (React Component)
- `UserAppSettingsBridge` (React Component)
- `ThemeSync` (React Component)
- `AppInner` (React Component)
- `App` (React Component)
- `ProtectedRoute` (Function)
- `RequireGuest` (Function)
- `PublicHome` (Function)
- `UserAppSettingsBridge` (Function)
- `ThemeSync` (Function)
- `AppInner` (Function)
- `App` (Function)

**Function Details:**
- **`ProtectedRoute`** — React component rendering UI for ProtectedRoute.
- **`RequireGuest`** — React component rendering UI for RequireGuest.
- **`PublicHome`** — React component rendering UI for PublicHome. Shows the landing page to signed-out users on the web; on native Android it redirects them to `/login` instead.
- **`AndroidAuthDeepLinks`** — Android only. Listens for `lifeos://auth/callback` (from `appUrlOpen` or the cold-start launch URL), sets up the Supabase session through `src/lib/androidAuth.ts`, and then opens `/dashboard`.
- **`UserAppSettingsBridge`** — React component rendering UI for UserAppSettingsBridge.
- **`ThemeSync`** — React component rendering UI for ThemeSync.
- **`ProtectedRoute`** — Utility function for protected route.
- **`RequireGuest`** — Utility function for require guest.
- **`PublicHome`** — Utility function for public home.
- **`UserAppSettingsBridge`** — Utility function for user app settings bridge.
- **`ThemeSync`** — Utility function for theme sync.

**Lines:** 481

---

<a name="src-components-aichatmodal-tsx"></a>
### src/components/AIChatModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AIChatModal` (Function)

**Function Details:**
- **`AIChatModal`** — Utility function for a i chat modal.

**Lines:** 26

---

<a name="src-components-ainoteorganizersheet-tsx"></a>
### src/components/AINoteOrganizerSheet.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `todayInputDate` (Function)
- `AINoteOrganizerSheet` (Function)
- `ExtractedActionTask` (Interface)

**Function Details:**
- **`todayInputDate`** — Utility function for today input date.
- **`AINoteOrganizerSheet`** — Utility function for a i note organizer sheet.

**Lines:** 665

---

<a name="src-components-aisettingssection-tsx"></a>
### src/components/AISettingsSection.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AISettingsSection` (Function)

**Function Details:**
- **`AISettingsSection`** — Utility function for a i settings section.

**Lines:** 455

---

<a name="src-components-appfooter-ios-tsx"></a>
### src/components/AppFooter.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AppFooter` (Function)

**Function Details:**
- **`AppFooter`** — Utility function for app footer.

**Lines:** 60

---

<a name="src-components-appfooter-tsx"></a>
### src/components/AppFooter.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-appfooter-web-tsx"></a>
### src/components/AppFooter.web.tsx

**File Purpose:** Optional app footer ("Made by Ghassan", GitHub link, sync status). Hidden by default across all platforms (`showAppFooter: false` in `useUIStore.ts` and `userAppSettings.ts`); opt-in via Settings.

**Functions & Classes:**
- `AppFooter` (Function)

**Function Details:**
- **`AppFooter`** — Renders the optional footer when `showAppFooter` is enabled.

**Lines:** 56

---

<a name="src-components-appjoyridetour-tsx"></a>
### src/components/AppJoyrideTour.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AppJoyrideTour` (Function)

**Function Details:**
- **`AppJoyrideTour`** — Opt-in 6-step `react-joyride` feature walkthrough launched via `useUIStore.restartTour()` ("Take 30s tour" in Setup Wizard Step 3, `GettingStartedChecklist`, or Settings). Gated on `isRemoteUiSettingsReady` and `location.pathname === '/dashboard'`, with viewport-aware single selectors (`isMobile` check) and visible-target filtering across Spiritual Banners, 24h Day Progress, Quick Metrics, Due Today, Brain Dump, and Module Navigation/Settings.
- **`OnboardingWizardModal`** (`src/components/onboarding/OnboardingWizardModal.tsx`) — Skippable 3-step first-time setup wizard mounted in `AppShell.web.tsx`, `AppShell.ios.tsx` and the desktop app. Collects focus areas, workflow style, optional Jannah/Detox intention, devices, and daily targets; runs `generateSmartOnboardingSetup` (`src/lib/onboardingRecommendations.ts`) with `askAIFast` (strict 3.5s `AbortController` timeout + deterministic keyword fallback); lets users review/toggle modules, Jannah & Detox habits (`seedStarterHabits`), and starter tasks; calibrates prayer location via GPS/city search; and offers an expandable `<DeviceSyncHub compact />` in Step 3.
- **`GettingStartedChecklist`** (`src/components/dashboard/GettingStartedChecklist.tsx`) — Dismissible Quick View card tracking tailored first-day milestones alongside actionable empty states across `DashboardQuickView`, `Tasks`, `Habits`, `Sleep`, `Screentime`, and `Finance`.
- **`DeviceSyncHub`** (`src/components/integrations/DeviceSyncHub.tsx`) — Unified zero-friction sync hub for Browser Extension (1-click `window.postMessage` pairing + `lifeos_extension_sync` session bridge), Windows/Linux Chronos PC tracker (pre-filled `chronos.config.json` download & 1-line setup commands), iPhone/Watch Shortcuts (pre-filled URLs), and Android native permissions/sync (`LifeOSAndroidBridge`), with collapsible Advanced manual IDs. Integrated into Settings (`settingsComplexityMode`: `'simple'` Essentials vs `'advanced'` All Settings), Screen Time empty states, and Setup Wizard Step 3.
- **`PageWidgetsSection`** (`src/components/settings/PageWidgetsSection.tsx`) — Shared Page Widgets customizer in `Settings.web.tsx` & `Settings.ios.tsx` supporting segmented `Habits`/`Sleep` tabs (`?widgets=` query sync), drag-and-drop + arrow reordering, `Compact`/`Show All`/`Reset` presets, and multi-viewport application in `Habits.web.tsx`, `Habits.ios.tsx`, `Sleep.web.tsx`, and `Sleep.ios.tsx`.

**Lines:** 223

---

<a name="src-components-ui-userblobatar-tsx"></a>
### src/components/ui/UserBlobatar.tsx

**File Purpose:** Deterministic user profile avatar component powered by `@blobatar/react` and `blobatar`.

**Functions & Classes:**
- `UserBlobatar` (Function component)

**Function Details:**
- **`UserBlobatar`** — Renders a deterministic geometric profile picture for each user based on user ID or email seed. Supports an `unbordered` mode to render the raw avatar organically without circular frame/ring boundaries. Embedded across the navigation sidebar, mobile header, drawer profile preview, Settings account card, and the first-use Assistant onboarding guide.

---

<a name="src-components-appshell-ios-tsx"></a>
### src/components/AppShell.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AppShell` (Function)

**Function Details:**
- **`AppShell`** — Utility function for app shell.

**Lines:** 878

---

<a name="src-components-appshell-tsx"></a>
### src/components/AppShell.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-appshell-web-tsx"></a>
### src/components/AppShell.web.tsx

**File Purpose:** Primary application shell and responsive navigation wrapper for web and mobile browsers. Houses the desktop collapsible sidebar, dynamic contextual mobile header, iOS-style floating glassmorphic drawer (`z-[280]` on `z-[270]` backdrop with pinned items and compact 44px rows), bottom frosted navigation bar (`backdrop-blur-2xl`), pull-to-refresh container, global command palette, and audio/focus managers. Built with `100dvh` viewport constraints and scroll-safe touch handling.

**Functions & Classes:**
- `MobileNavLink` (React Component)
- `AppShell` (React Component)

**Function Details:**
- **`MobileNavLink`** — React component rendering an active-pill touch-optimized tab button with smooth scroll-to-top on active press.
- **`AppShell`** — Root layout component orchestrating sidebar, mobile header, bottom navigation bar, and routed child outlets.

**Lines:** 859

---

<a name="src-components-attachmentmanager-tsx"></a>
### src/components/AttachmentManager.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `AttachmentManager` (Function)

**Function Details:**
- **`AttachmentManager`** — Utility function for attachment manager.

**Lines:** 188

---

<a name="src-components-bankaccountssettingssection-tsx"></a>
### src/components/BankAccountsSettingsSection.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `BankAccountsSettingsSection` (Function)

**Function Details:**
- **`BankAccountsSettingsSection`** — Utility function for bank accounts settings section.

**Lines:** 148

---

<a name="src-components-braindumpgraphview-tsx"></a>
### src/components/BrainDumpGraphView.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `BrainDumpGraphView` (Function)

**Function Details:**
- **`BrainDumpGraphView`** — Utility function for brain dump graph view.

**Lines:** 552

---

<a name="src-components-braindumpmodal-tsx"></a>
### src/components/BrainDumpModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `BrainDumpModal` (Function)

**Function Details:**
- **`BrainDumpModal`** — Utility function for brain dump modal.

**Lines:** 1572

---

<a name="src-components-commandpalette-tsx"></a>
### src/components/CommandPalette.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `CommandPalette` (Function)

**Function Details:**
- **`CommandPalette`** — Utility function for command palette.

**Lines:** 274

---

<a name="src-components-compactprayerhabit-ios-tsx"></a>
### src/components/CompactPrayerHabit.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `CompactPrayerHabit` (Function)

**Function Details:**
- **`CompactPrayerHabit`** — Utility function for compact prayer habit.

**Lines:** 144

---

<a name="src-components-compactprayerhabit-tsx"></a>
### src/components/CompactPrayerHabit.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-compactprayerhabit-web-tsx"></a>
### src/components/CompactPrayerHabit.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `CompactPrayerHabit` (Function)

**Function Details:**
- **`CompactPrayerHabit`** — Utility function for compact prayer habit.

**Lines:** 156

---

<a name="src-components-datacard-ios-tsx"></a>
### src/components/DataCard.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `DataCard` (Function)

**Function Details:**
- **`DataCard`** — Utility function for data card.

**Lines:** 69

---

<a name="src-components-datacard-tsx"></a>
### src/components/DataCard.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-datacard-web-tsx"></a>
### src/components/DataCard.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `DataCard` (Function)

**Function Details:**
- **`DataCard`** — Utility function for data card.

**Lines:** 69

---

<a name="src-components-errorboundary-tsx"></a>
### src/components/ErrorBoundary.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ErrorBoundary` (Class)

**Lines:** 93

---

<a name="src-components-faviconsync-tsx"></a>
### src/components/FaviconSync.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `getFaviconFolder` (Function)
- `FaviconSync` (Function)

**Function Details:**
- **`getFaviconFolder`** — Utility function for get favicon folder.
- **`FaviconSync`** — Utility function for favicon sync.

**Lines:** 48

---

<a name="src-components-financeherocard-ios-tsx"></a>
### src/components/FinanceHeroCard.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `FinanceHeroCard` (Function)

**Function Details:**
- **`FinanceHeroCard`** — Utility function for finance hero card.

**Lines:** 122

---

<a name="src-components-financeherocard-test-tsx"></a>
### src/components/FinanceHeroCard.test.tsx

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 64

---

<a name="src-components-financeherocard-tsx"></a>
### src/components/FinanceHeroCard.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-financeherocard-web-tsx"></a>
### src/components/FinanceHeroCard.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `FinanceHeroCard` (Function)

**Function Details:**
- **`FinanceHeroCard`** — Utility function for finance hero card.

**Lines:** 123

---

<a name="src-components-focuspipwindow-tsx"></a>
### src/components/FocusPiPWindow.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `FocusPiPWindow` (Function)

**Function Details:**
- **`FocusPiPWindow`** — Utility function for focus pi p window.

**Lines:** 364

---

<a name="src-components-focussessionmanager-tsx"></a>
### src/components/FocusSessionManager.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `FocusSessionManager` (Function)

**Function Details:**
- **`FocusSessionManager`** — Utility function for focus session manager.

**Lines:** 136

---

<a name="src-components-googleanalyticstracker-tsx"></a>
### src/components/GoogleAnalyticsTracker.tsx

**File Purpose:** Headless Google Analytics 4 tracking component mounted inside `<Router>`. Monitors SPA route transitions via `useLocation()` to send `page_view` events for all lifeOS pages and synchronizes authenticated user IDs from `useAuth()` to `gtag.js`.

**Functions & Classes:**
- `GoogleAnalyticsTracker` (Function) — React component observing route location and auth state.

**Lines:** 28

---

<a name="src-components-habitstatsmodal-tsx"></a>
### src/components/HabitStatsModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 355

---

<a name="src-components-keyboardshortcutsmodal-tsx"></a>
### src/components/KeyboardShortcutsModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `Kbd` (React Component)
- `ShortcutRow` (React Component)
- `Kbd` (Function)
- `ShortcutRow` (Function)
- `KeyboardShortcutsModal` (Function)

**Function Details:**
- **`Kbd`** — React component rendering UI for Kbd.
- **`ShortcutRow`** — React component rendering UI for ShortcutRow.
- **`Kbd`** — Utility function for kbd.
- **`ShortcutRow`** — Utility function for shortcut row.
- **`KeyboardShortcutsModal`** — Utility function for keyboard shortcuts modal.

**Lines:** 167

---

<a name="src-components-liquidtabbar-tsx"></a>
### src/components/LiquidTabBar.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `LiquidTabBar` (React Component)
- `LiquidTabBar` (Function)
- `LiquidTab` (Interface)

**Function Details:**
- **`LiquidTabBar`** — React component rendering UI for LiquidTabBar.
- **`LiquidTabBar`** — Utility function for liquid tab bar.

**Lines:** 172

---

<a name="src-components-loadingscreen-tsx"></a>
### src/components/LoadingScreen.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `LoadingScreen` (Function)

**Function Details:**
- **`LoadingScreen`** — Utility function for loading screen.

**Lines:** 27

---

<a name="src-components-offlinebanner-tsx"></a>
### src/components/OfflineBanner.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `OfflineBanner` (Function)

**Function Details:**
- **`OfflineBanner`** — Utility function for offline banner.

**Lines:** 52

---

<a name="src-components-prayerbacklog-ios-tsx"></a>
### src/components/PrayerBacklog.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `toDateOnly` (Function)
- `PrayerBacklog` (Function)

**Function Details:**
- **`toDateOnly`** — Utility function for to date only.
- **`PrayerBacklog`** — Utility function for prayer backlog.

**Lines:** 332

---

<a name="src-components-prayerbacklog-tsx"></a>
### src/components/PrayerBacklog.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-prayerbacklog-web-tsx"></a>
### src/components/PrayerBacklog.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `toDateOnly` (Function)
- `PrayerBacklog` (Function)

**Function Details:**
- **`toDateOnly`** — Utility function for to date only.
- **`PrayerBacklog`** — Utility function for prayer backlog.

**Lines:** 330

---

<a name="src-components-prayertimeswidget-tsx"></a>
### src/components/PrayerTimesWidget.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `PrayerTimesWidget` (Function)

**Function Details:**
- **`PrayerTimesWidget`** — Utility function for prayer times widget.

**Lines:** 75

---

<a name="src-components-pulltorefresh-ios-tsx"></a>
### src/components/PullToRefresh.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `PullToRefresh` (Function)

**Function Details:**
- **`PullToRefresh`** — Utility function for pull to refresh.

**Lines:** 180

---

<a name="src-components-pulltorefresh-tsx"></a>
### src/components/PullToRefresh.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-pulltorefresh-web-tsx"></a>
### src/components/PullToRefresh.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `PullToRefresh` (Function)

**Function Details:**
- **`PullToRefresh`** — Utility function for pull to refresh.

**Lines:** 127

---

<a name="src-components-qurandockbutton-tsx"></a>
### src/components/QuranDockButton.tsx

**File Purpose:** Circular play/pause + range-progress dock button rendered beside the mobile bottom bar on `/quran` (Android and iOS). Exports shared `usePressOrHold` (`LONG_PRESS_MS = 450`) gesture handling for tap play/pause, long-press sheet opening, and optional desktop right-click sheet opening.

---

<a name="src-components-quranminiplayerbutton-tsx"></a>
### src/components/QuranMiniPlayerButton.tsx

**File Purpose:** Compact persistent Quran player controls button reading `useQuranPlayer()` directly. Renders only while `sessionActive` is true, occupying the Brain Dump slot in the top bar (`web-mobile`, `ios`, `android`) and desktop web sidebar (`web-desktop`, expanded or collapsed). Reuses `usePressOrHold` so tap/click toggles play/pause while long press or desktop right-click opens `QuranPlayerSheet`.

---

<a name="src-components-quranofflinedownloader-tsx"></a>
### src/components/QuranOfflineDownloader.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `QuranOfflineDownloader` (Function)

**Function Details:**
- **`QuranOfflineDownloader`** — Utility function for quran offline downloader.

**Lines:** 146

---

<a name="src-components-swipeablerow-ios-tsx"></a>
### src/components/SwipeableRow.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `SwipeableRow` (Function)

**Function Details:**
- **`SwipeableRow`** — Utility function for swipeable row.

**Lines:** 150

---

<a name="src-components-swipeablerow-tsx"></a>
### src/components/SwipeableRow.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-swipeablerow-web-tsx"></a>
### src/components/SwipeableRow.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `SwipeableRow` (Function)

**Function Details:**
- **`SwipeableRow`** — Utility function for swipeable row.

**Lines:** 131

---

<a name="src-components-taskdetailscontent-ios-tsx"></a>
### src/components/TaskDetailsContent.ios.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `Row` (React Component)
- `SectionLabel` (React Component)
- `Card` (React Component)
- `Divider` (React Component)
- `Row` (Function)
- `SectionLabel` (Function)
- `Card` (Function)
- `Divider` (Function)
- `TaskDetailsContent` (Function)
- `TaskDetailsFormState` (Interface)

**Function Details:**
- **`Row`** — React component rendering UI for Row.
- **`SectionLabel`** — React component rendering UI for SectionLabel.
- **`Card`** — React component rendering UI for Card.
- **`Divider`** — React component rendering UI for Divider.
- **`Row`** — Utility function for row.
- **`SectionLabel`** — Utility function for section label.
- **`Card`** — Utility function for card.
- **`Divider`** — Utility function for divider.
- **`TaskDetailsContent`** — Utility function for task details content.

**Lines:** 1159

---

<a name="src-components-taskdetailscontent-tsx"></a>
### src/components/TaskDetailsContent.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-taskdetailscontent-web-tsx"></a>
### src/components/TaskDetailsContent.web.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `Row` (React Component)
- `SectionLabel` (React Component)
- `Card` (React Component)
- `Divider` (React Component)
- `Row` (Function)
- `SectionLabel` (Function)
- `Card` (Function)
- `Divider` (Function)
- `TaskDetailsContent` (Function)
- `TaskDetailsFormState` (Interface)

**Function Details:**
- **`Row`** — React component rendering UI for Row.
- **`SectionLabel`** — React component rendering UI for SectionLabel.
- **`Card`** — React component rendering UI for Card.
- **`Divider`** — React component rendering UI for Divider.
- **`Row`** — Utility function for row.
- **`SectionLabel`** — Utility function for section label.
- **`Card`** — Utility function for card.
- **`Divider`** — Utility function for divider.
- **`TaskDetailsContent`** — Utility function for task details content.

**Lines:** 1129

---

<a name="src-components-tasksimilaritymergemodal-tsx"></a>
### src/components/TaskSimilarityMergeModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `TaskSimilarityMergeModal` (Function)

**Function Details:**
- **`TaskSimilarityMergeModal`** — Utility function for task similarity merge modal.

**Lines:** 261

---

<a name="src-components-analytics-analyticsdeepinsights-tsx"></a>
### src/components/analytics/AnalyticsDeepInsights.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnalyticsDeepInsights` (Function)

**Function Details:**
- **`AnalyticsDeepInsights`** — Utility function for analytics deep insights.

**Lines:** 283

---

<a name="src-components-analytics-analyticsdigital-tsx"></a>
### src/components/analytics/AnalyticsDigital.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnalyticsDigital` (Function)

**Function Details:**
- **`AnalyticsDigital`** — Utility function for analytics digital.

**Lines:** 137

---

<a name="src-components-analytics-analyticshabits-tsx"></a>
### src/components/analytics/AnalyticsHabits.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnalyticsHabits` (Function)

**Function Details:**
- **`AnalyticsHabits`** — Utility function for analytics habits.

**Lines:** 296

---

<a name="src-components-analytics-analyticshealthwealth-tsx"></a>
### src/components/analytics/AnalyticsHealthWealth.tsx

**File Purpose:** Cross-domain analytics component linking sleep duration and quality metrics with financial transactions. Renders impulse spending metrics (<6.5h vs 7h+ sleep), Pearson correlation coefficients, and an interactive dual-axis Recharts timeline chart with expense bars and sleep hour lines.

**Functions & Classes:**
- `AnalyticsHealthWealth` (Function)

**Function Details:**
- **`AnalyticsHealthWealth`** — Cross-domain analytics visualization rendering health and wealth correlations.

**Lines:** 399

---

<a name="src-components-analytics-analyticsoverview-tsx"></a>
### src/components/analytics/AnalyticsOverview.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnalyticsOverview` (Function)

**Function Details:**
- **`AnalyticsOverview`** — Utility function for analytics overview.

**Lines:** 339

---

<a name="src-components-analytics-analyticspoints-tsx"></a>
### src/components/analytics/AnalyticsPoints.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnalyticsPoints` (Function)

**Function Details:**
- **`AnalyticsPoints`** — Utility function for analytics points.

**Lines:** 279

---

<a name="src-components-analytics-analyticsreport-tsx"></a>
### src/components/analytics/AnalyticsReport.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `DeltaBadge` (React Component)
- `ScoreRing` (React Component)
- `Section` (React Component)
- `ExpandableCard` (React Component)
- `fmtMin` (Function)
- `fmtSec` (Function)
- `DeltaBadge` (Function)
- `ScoreRing` (Function)
- `Section` (Function)
- `ExpandableCard` (Function)
- `AnalyticsReport` (Function)

**Function Details:**
- **`DeltaBadge`** — React component rendering UI for DeltaBadge.
- **`ScoreRing`** — React component rendering UI for ScoreRing.
- **`Section`** — React component rendering UI for Section.
- **`ExpandableCard`** — React component rendering UI for ExpandableCard.
- **`fmtMin`** — Utility function for fmt min.
- **`fmtSec`** — Utility function for fmt sec.
- **`DeltaBadge`** — Utility function for delta badge.
- **`ScoreRing`** — Utility function for score ring.
- **`Section`** — Utility function for section.

**Lines:** 838

---

<a name="src-components-analytics-animatedcounter-tsx"></a>
### src/components/analytics/AnimatedCounter.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `AnimatedCounter` (Function)

**Function Details:**
- **`AnimatedCounter`** — Utility function for animated counter.

**Lines:** 58

---

<a name="src-components-analytics-daydetailsmodal-tsx"></a>
### src/components/analytics/DayDetailsModal.tsx

**File Purpose:** Analytics visualization component. Renders charts, reports, and trend analysis UI.

**Functions & Classes:**
- `DayDetailsModal` (Function)
- `DayDetailsProps` (Interface)

**Function Details:**
- **`DayDetailsModal`** — Utility function for day details modal.

**Lines:** 106

---

<a name="src-components-azkar-tasbihcountermodal-tsx"></a>
### src/components/azkar/TasbihCounterModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `TasbihCounterModal` (Function)

**Function Details:**
- **`TasbihCounterModal`** — Utility function for tasbih counter modal.

**Lines:** 261

---

<a name="src-components-azkar-zekrcard-tsx"></a>
### src/components/azkar/ZekrCard.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ZekrCard` (Function)

**Function Details:**
- **`ZekrCard`** — Utility function for zekr card.

**Lines:** 294

---

<a name="src-components-collaboration-sharemodal-tsx"></a>
### src/components/collaboration/ShareModal.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `ShareModal` (Function)

**Function Details:**
- **`ShareModal`** — Utility function for share modal.

**Lines:** 151

---

<a name="src-components-dashboard-azkardashboardwidget-tsx"></a>
### src/components/dashboard/AzkarDashboardWidget.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:**
- `AzkarDashboardWidget` (Function)

**Function Details:**
- **`AzkarDashboardWidget`** — Utility function for azkar dashboard widget.

**Lines:** 101

---

<a name="src-components-dashboard-dashboardannualreview-tsx"></a>
### src/components/dashboard/DashboardAnnualReview.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:**
- `aggregateScreentimeSecondsByDate` (Function)
- `DashboardAnnualReview` (Function)

**Function Details:**
- **`aggregateScreentimeSecondsByDate`** — Utility function for aggregate screentime seconds by date.
- **`DashboardAnnualReview`** — Utility function for dashboard annual review.

**Lines:** 218

---

<a name="src-components-dashboard-dashboardquickview-ios-tsx"></a>
### src/components/dashboard/DashboardQuickView.ios.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:**
- `DueTodayRow` (React Component)
- `formatDurationMinutes` (Function)
- `timeStringToMinutes` (Function)
- `isoToDayMinutes` (Function)
- `mergeSegments` (Function)
- `intersectSegments` (Function)
- `subtractSegments` (Function)
- `parseDueForSort` (Function)
- `DueTodayRow` (Function)
- `DashboardQuickView` (Function)

**Function Details:**
- **`DueTodayRow`** — React component rendering UI for DueTodayRow.
- **`formatDurationMinutes`** — Utility function for format duration minutes.
- **`timeStringToMinutes`** — Utility function for time string to minutes.
- **`isoToDayMinutes`** — Utility function for iso to day minutes.
- **`mergeSegments`** — Utility function for merge segments.
- **`intersectSegments`** — Utility function for intersect segments.

**Lines:** 2431

---

<a name="src-components-dashboard-dashboardquickview-tsx"></a>
### src/components/dashboard/DashboardQuickView.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-dashboard-dashboardquickview-web-tsx"></a>
### src/components/dashboard/DashboardQuickView.web.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics, timeline items, and quick-view data panels. Features a viewport-portaled right-click context menu anchored directly to timeline entries with boundary-aware clamping and multi-kind actions (task, habit, event, prayer).

**Functions & Classes:**
- `formatDurationMinutes` (Function)
- `timeStringToMinutes` (Function)
- `isoToDayMinutes` (Function)
- `mergeSegments` (Function)
- `intersectSegments` (Function)
- `subtractSegments` (Function)
- `parseDueForSort` (Function)
- `DashboardQuickView` (Function)

**Function Details:**
- **`formatDurationMinutes`** — Utility function for format duration minutes.
- **`timeStringToMinutes`** — Utility function for time string to minutes.
- **`isoToDayMinutes`** — Utility function for iso to day minutes.
- **`mergeSegments`** — Utility function for merge segments.
- **`intersectSegments`** — Utility function for intersect segments.

**Lines:** 1832

---

<a name="src-components-dashboard-dashboardstrategic-tsx"></a>
### src/components/dashboard/DashboardStrategic.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:**
- `horizonBounds` (Function)
- `DashboardStrategic` (Function)

**Function Details:**
- **`horizonBounds`** — Utility function for horizon bounds.
- **`DashboardStrategic`** — Utility function for dashboard strategic.

**Lines:** 121

---

<a name="src-components-dashboard-hadithwidget-tsx"></a>
### src/components/dashboard/HadithWidget.tsx

**File Purpose:** Dashboard widget/component. Displays aggregated life metrics and quick-view data panels.

**Functions & Classes:**
- `HadithWidget` (Function)

**Function Details:**
- **`HadithWidget`** — Utility function for hadith widget.

**Lines:** 178

---

<a name="src-components-dashboard-dashboardmotion-tsx"></a>
### src/components/dashboard/dashboardMotion.tsx

**File Purpose:** Motion helpers for the web dashboard, transform/opacity only and static under `prefers-reduced-motion`. Paired with the `fx-*` classes in `src/styles/effects.web.css` (card lift and pointer spotlight, day-bar wipe, "now" marker ring, weekly bar growth, due-today row hover and tick pop).

**Functions & Classes:**
- `useRise` (Hook)
- `AnimatedNumber` (React Component)
- `GrowBar` (React Component)
- `trackSpotlight` (Function)

**Function Details:**
- **`useRise`** — Returns a function giving a card its staggered entrance props by index.
- **`AnimatedNumber`** — Counts to its value on mount and rolls when the value changes.
- **`GrowBar`** — Progress bar whose fill slides in from the left inside a clipping track.
- **`trackSpotlight`** — Pointer handler that tells the `.fx-card` under the pointer where the pointer is.

**Lines:** 84

---

<a name="src-components-landing-dayprism-tsx"></a>
### src/components/landing/DayPrism.tsx

**File Purpose:** The landing page's pinned "A day in lifeOS" section. While the section is pinned, scroll progress turns a five-sided CSS 3D prism whose faces are live module fragments (Tasks, Focus, Habits, Finance, Sleep); the chapter list beside it follows the scroll and each chapter can be clicked to scroll to its face. Under `prefers-reduced-motion` nothing is pinned or rotated and the chapters render as a plain grid.

**Functions & Classes:**
- `DayPrism` (React Component)
- `Face` (React Component)
- `ChapterHead` (React Component)
- `useFaceSize` (Hook)

**Function Details:**
- **`DayPrism`** — Takes the landing scroll container ref and a heading node; drives rotation from `useScroll({ container, target })`.
- **`Face`** — One prism face; dims as it turns away from the viewer.
- **`ChapterHead`** — Time, module name and title of a chapter.
- **`useFaceSize`** — Face width/height fitted to the viewport.

**Lines:** 195

---

<a name="src-components-landing-heroframe-tsx"></a>
### src/components/landing/HeroFrame.tsx

**File Purpose:** The landing hero's app frame: the dashboard drawn as live HTML in a CSS 3D scene. It starts tipped back and lies flat over the first ~520px of scroll, leans a few degrees toward the mouse pointer, and carries two floating tiles on their own depth. Static under `prefers-reduced-motion`.

**Functions & Classes:**
- `HeroFrame` (React Component)

**Function Details:**
- **`HeroFrame`** — Takes the landing scroll container ref.

**Lines:** 136

---

<a name="src-components-landing-mocks-tsx"></a>
### src/components/landing/mocks.tsx

**File Purpose:** Live UI fragments used by the landing page (demo data, no screenshots, no network calls): task inbox, a working Pomodoro ring, habit heat grid, finance bars and a sleep chart. They only use the `--lp-*` variables from `landing.css`.

**Functions & Classes:**
- `TasksMock` (React Component)
- `FocusMock` (React Component)
- `HabitsMock` (React Component)
- `FinanceMock` (React Component)
- `SleepMock` (React Component)

**Function Details:**
- **`FocusMock`** — Counts down once per second while running; its button pauses and resumes.

**Lines:** 205

---

<a name="src-components-landing-agentdemo-tsx"></a>
### src/components/landing/AgentDemo.tsx

**File Purpose:** A scripted miniature of the AI assistant for the landing page: pick a prompt (one is in Arabic), read the reply, and press Execute on the proposed action cards. No network calls.

**Functions & Classes:**
- `AgentDemo` (React Component)

---

<a name="src-components-landing-integrationfeed-tsx"></a>
### src/components/landing/IntegrationFeed.tsx

**File Purpose:** The landing page's "Everything in one place" section: a feed of items that arrived on their own (one new line every few seconds, with a pause control, still under reduced motion), the nine sources that feed lifeOS with one line each, and the 12 modules.

**Functions & Classes:**
- `IntegrationFeed` (React Component)

---

<a name="src-components-landing-i18n-ts"></a>
### src/components/landing/i18n.ts

**File Purpose:** English (`en`), Modern Standard Arabic (`ar`), and Egyptian Arabic (`ar-EG`) copy for the public pages (landing, sign in, sign up, password recovery, MFA), synchronized with `useUIStore.language` so the chosen dialect carries straight into the signed-in app.

**Functions & Classes:**
- `usePublicLang` (Hook)
- `formatClock` (Function)

**Function Details:**
- **`usePublicLang`** — Returns the copy (`t`), language (`en | ar | ar-EG`), RTL flag, direction, `setLang`, and a 3-way `toggle`.
- **`formatClock`** — 12-hour time and today's Hijri date in the given language.

---

<a name="src-lib-i18n"></a>
### src/lib/smsModel/{redact,vocab,sharing,aggregate}.ts

**File Purpose:** Shared SMS learning, on by default after bank SMS consent (`enableSharingByDefault`). `redact.ts` turns a message into an allow-listed template (`vocab.ts`); `sharing.ts` queues, uploads and deletes samples (`queueSample`, `previewSample`, `flushSamples`, `enableSharing`, `disableSharing`, `retryPendingRevoke`); `aggregate.ts` pools rows for review. UI: `SmsSharingToggle.tsx`, `ReportSmsButtons.tsx`. Owner scripts: `scripts/sms-model/{aggregate,expand,gate}.ts` and `train.ts --templates`.

### src/lib/i18n/phrases/

**File Purpose:** Per-area `{ "English": ["MSA", "Egyptian"] }` JSON files, loaded lazily by `loadExtraPhrases()` and consulted by `translateUiPhrase` after `UI_PHRASES`. Keys with `{0}` match strings built at runtime.

### src/lib/i18n/ & src/components/I18nSync.tsx & src/components/settings/LanguageSelector.tsx

**File Purpose:** App-wide localization engine supporting English (`en`), Modern Standard Arabic (`ar` — العربية الفصحى), and Egyptian Arabic (`ar-EG` — العامية المصرية) with global RTL layout (`src/styles/rtl.css`).

**Modules:**
- `src/lib/i18n/types.ts` — `AppLanguage`, `LANGUAGE_OPTIONS`, `isAppLanguage`, `isRtlLanguage`, `getLanguageOption`.
- `src/lib/i18n/dictionaries.ts` — Typed message keys across navigation, common actions, settings, dashboard, tasks, habits, finance, calendar, health/sleep/screentime, and permissions in `en`, `ar`, and `ar-EG`.
- `src/lib/i18n/phraseMap.ts` — Exact-match UI string and parameterized regex translator (`translateUiPhrase`) covering all modules in MSA (`ar`) and Egyptian Arabic (`ar-EG`).
- `src/lib/i18n/index.ts` — `useI18n`, `translateKey`, `syncDocumentLanguage`.
- `src/components/I18nSync.tsx` — Root-level document `lang`/`dir` synchronizer and React-safe `WeakMap` DOM phrase translator skipping user content, code blocks, and Quranic text.
- `src/lib/i18n/onboardingCopy.ts` — Localized Setup Wizard copy (`en`, `ar`, `ar-EG`), 4-madhhab Qadaa fiqh comparisons (`shafii`, `hanbali`, `hanafi`, `maliki`), and `estimateQadaaTotal` (accounting for gender and Hanafi Witr).
- `src/hooks/useAndroidKeyboardInset.ts` — Android keyboard inset listener syncing `--keyboard-height` and `html[data-keyboard-open="true"]` without double-offsetting `adjustResize`.
- `src/components/settings/LanguageSelector.tsx` — 3-way radio group in Settings → Appearance (Web, iOS, Android).

---

<a name="src-components-auth-authshell-tsx"></a>
### src/components/auth/AuthShell.tsx

**File Purpose:** Shared layout and form parts for the sign-in and sign-up pages on every platform: logo, language switch, form column, desktop brand panel, Google block, email field, password field with show/hide, and submit button.

**Functions & Classes:**
- `AuthShell` (React Component)
- `GoogleBlock` (React Component)
- `EmailField` (React Component)
- `PasswordField` (React Component)
- `SubmitButton` (React Component)
- `useEnter` (Hook)

---

<a name="src-components-landing-logo-tsx"></a>
### src/components/landing/Logo.tsx

**File Purpose:** The lifeOS mark redrawn as vectors with four variants (`outline`, `solid`, `tile`, `accent`). The same drawings are exported as SVG files in `public/brand/`.

**Functions & Classes:**
- `LogoMark` (React Component)

---

<a name="src-components-landing-landing-css"></a>
### src/components/landing/landing.css

**File Purpose:** Landing-only styles. The landing is always dark, so `.lp` carries its own copy of the dark design tokens as `--lp-*` instead of following `html.light`. Also holds the button hover/press step, the focus ring and the hero dot grid, all disabled under `prefers-reduced-motion`.

**Lines:** 48

---

<a name="src-components-navitems-ts"></a>
### src/components/navItems.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `NavItem` (Interface)

**Lines:** 48

---

<a name="src-components-ui-button-ios-tsx"></a>
### src/components/ui/Button.ios.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `Button` (React Component)

**Function Details:**
- **`Button`** — React component rendering UI for Button.

**Lines:** 42

---

<a name="src-components-ui-button-tsx"></a>
### src/components/ui/Button.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-components-ui-button-web-tsx"></a>
### src/components/ui/Button.web.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `Button` (React Component)

**Function Details:**
- **`Button`** — React component rendering UI for Button.

**Lines:** 41

---

<a name="src-components-ui-confirmsheet-tsx"></a>
### src/components/ui/ConfirmSheet.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `ConfirmSheet` (Function)

**Function Details:**
- **`ConfirmSheet`** — Utility function for confirm sheet.

**Lines:** 209

---

<a name="src-components-ui-detailssheet-tsx"></a>
### src/components/ui/DetailsSheet.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `DetailsSheet` (Function)

**Function Details:**
- **`DetailsSheet`** — Utility function for details sheet.

**Lines:** 358

---

<a name="src-components-ui-input-tsx"></a>
### src/components/ui/Input.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `Input` (React Component)
- `Select` (React Component)
- `TextArea` (React Component)

**Function Details:**
- **`Input`** — React component rendering UI for Input.
- **`Select`** — React component rendering UI for Select.
- **`TextArea`** — React component rendering UI for TextArea.

**Lines:** 113

---

<a name="src-components-ui-marqueetitle-tsx"></a>
### src/components/ui/MarqueeTitle.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `MarqueeTitle` (Function)

**Function Details:**
- **`MarqueeTitle`** — Utility function for marquee title.

**Lines:** 84

---

<a name="src-components-ui-modal-tsx"></a>
### src/components/ui/Modal.tsx

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:**
- `Modal` (Function)

**Function Details:**
- **`Modal`** — Utility function for modal.

**Lines:** 267

---

<a name="src-components-ui-addbutton-tsx"></a>
### src/components/ui/AddButton.tsx

**File Purpose:** Canonical icon-only `+` primary add button wrapping `Button` (`size="icon"`) with consistent sizing, stroke weight, accessible `aria-label`, and `title` tooltip across module headers and inline creation inputs (excluding the Dashboard FAB).

**Functions & Classes:**
- `AddButton` (Function)

**Lines:** 27

---

<a name="src-components-ui-pageheader-tsx"></a>
### src/components/ui/PageHeader.tsx

**File Purpose:** UI primitive component providing the canonical Finance-style module page header (`text-3xl font-bold tracking-tight` title, optional `text-muted-foreground` subtitle, and optional right-hand actions slot) used across application sections.

**Functions & Classes:**
- `PageHeader` (Function)

**Lines:** 20

---

<a name="src-components-ui-spinner-tsx"></a>
### src/components/ui/Spinner.tsx

**File Purpose:** UI primitive component providing the unified `Spinner` (`xs | sm | md | lg | xl`) and `SectionLoader` loading indicators used across sections, widgets, pull-to-refresh, and `LoadingScreen`.

**Functions & Classes:**
- `Spinner` (Function)
- `SectionLoader` (Function)

**Lines:** 71

---

<a name="src-components-ui-index-ts"></a>
### src/components/ui/index.ts

**File Purpose:** UI primitive component. Reusable design-system element used across the application.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 7

---

<a name="src-components-wiki-wikigraphview-tsx"></a>
### src/components/wiki/WikiGraphView.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `WikiGraphView` (React Component)
- `buildGraph` (Function)
- `WikiGraphView` (Function)
- `step` (Function)

**Function Details:**
- **`WikiGraphView`** — React component rendering UI for WikiGraphView.
- **`buildGraph`** — Utility function for build graph.
- **`WikiGraphView`** — Utility function for wiki graph view.
- **`step`** — Utility function for step.

**Lines:** 358

---

<a name="src-components-wiki-wikimarkdown-tsx"></a>
### src/components/wiki/WikiMarkdown.tsx

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `WikiMarkdown` (React Component)
- `wikiLinkExtension` (Function)
- `WikiMarkdown` (Function)

**Function Details:**
- **`WikiMarkdown`** — React component rendering UI for WikiMarkdown.
- **`wikiLinkExtension`** — Utility function for wiki link extension.
- **`WikiMarkdown`** — Utility function for wiki markdown.

**Lines:** 88

---

<a name="src-contexts-authcontext-test-tsx"></a>
### src/contexts/AuthContext.test.tsx

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:**
- `Consumer` (React Component)
- `Consumer` (Function)

**Function Details:**
- **`Consumer`** — React component rendering UI for Consumer.
- **`Consumer`** — Utility function for consumer.

**Lines:** 113

---

<a name="src-contexts-authcontext-tsx"></a>
### src/contexts/AuthContext.tsx

**File Purpose:** React Context provider. Manages shared state and provides it to descendant components via React Context API.

**Functions & Classes:**
- `AuthContext` (React Component)
- `getStoredOfflineSession` (Function)
- `persistOfflineSession` (Function)
- `clearOfflineSession` (Function)
- `createOfflineUser` (Function)
- `tryGetLocalSession` (Function)
- `getSessionWithTimeout` (Function)
- `AuthProvider` (Function)
- `AuthState` (Interface)

**Function Details:**
- **`AuthContext`** — React component rendering UI for AuthContext.
- **`getStoredOfflineSession`** — Utility function for get stored offline session.
- **`persistOfflineSession`** — Utility function for persist offline session.
- **`clearOfflineSession`** — Utility function for clear offline session.
- **`isServerSession`** — True when a cached session came from Supabase (not the offline workspace); only such a session is dropped when the server rejects it.
- **`createOfflineUser`** — Utility function for create offline user.
- **`tryGetLocalSession`** — Utility function for try get local session.

**Lines:** 418

---

<a name="src-data-azkar-json"></a>
### src/data/azkar.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 3107

---

<a name="src-data-shorthadiths-test-ts"></a>
### src/data/shortHadiths.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 53

---

<a name="src-data-shorthadiths-ts"></a>
### src/data/shortHadiths.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `getLocalDateString` (Function)
- `getDaysSinceEpoch` (Function)
- `getPermutationIndex` (Function)
- `getDailyHadith` (Function)
- `getRandomHadith` (Function)
- `ShortHadith` (Interface)

**Function Details:**
- **`getLocalDateString`** — Utility function for get local date string.
- **`getDaysSinceEpoch`** — Utility function for get days since epoch.
- **`getPermutationIndex`** — Utility function for get permutation index.
- **`getDailyHadith`** — Utility function for get daily hadith.
- **`getRandomHadith`** — Utility function for get random hadith.

**Lines:** 2696

---

<a name="src-db-database-ts"></a>
### src/db/database.ts

**File Purpose:** Database layer. Manages local database schema, migrations, seeding, or IndexedDB operations.

**Functions & Classes:**
- `loadDB` (Function)
- `saveDB` (Function)
- `round1` (Function)
- `now` (Function)

**Function Details:**
- **`loadDB`** — Utility function for load d b.
- **`saveDB`** — Utility function for save d b.
- **`round1`** — Utility function for round1.
- **`now`** — Utility function for now.

**Lines:** 836

---

<a name="src-db-indexeddb-ts"></a>
### src/db/indexedDb.ts

**File Purpose:** Database layer. Manages local database schema, migrations, seeding, or IndexedDB operations.

**Functions & Classes:**
- `openDb` (Function)
- `IdbQueueEntry` (Interface)
- `IdbQuranPage` (Interface)
- `IdbAzkarDailyRecord` (Interface)

**Function Details:**
- **`openDb`** — Utility function for open db.

**Lines:** 626

---

<a name="src-db-seed-ts"></a>
### src/db/seed.ts

**File Purpose:** Database layer. Manages local database schema, migrations, seeding, or IndexedDB operations.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 45

---

<a name="src-hooks-useanalytics-ts"></a>
### src/hooks/useAnalytics.ts

**File Purpose:** Custom React hook. Encapsulates Analytics.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useAnalyticsDaily` (React Hook)
- `useAnalyticsTop` (React Hook)
- `useAnalyticsDailyRange` (React Hook)
- `dateToYmd` (Function)
- `getRangeBounds` (Function)
- `useAnalyticsDaily` (Function)
- `useAnalyticsTop` (Function)
- `useAnalyticsDailyRange` (Function)
- `AnalyticsDailyFinanceRow` (Interface)
- `AnalyticsDailySleepRow` (Interface)
- `AnalyticsDailyTasksRow` (Interface)
- `AnalyticsDailyHabitsRow` (Interface)
- `AnalyticsDailyScreentimeRow` (Interface)
- `AnalyticsTopAppRow` (Interface)
- `AnalyticsTopDomainRow` (Interface)
- `AnalyticsTopCategoryRow` (Interface)
- `AnalyticsTopMerchantRow` (Interface)
- `AnalyticsRangeDays` (Type)

**Function Details:**
- **`useAnalyticsDaily`** — Custom React hook managing analyticsdaily state and side effects.
- **`useAnalyticsTop`** — Custom React hook managing analyticstop state and side effects.
- **`useAnalyticsDailyRange`** — Custom React hook managing analyticsdailyrange state and side effects.
- **`dateToYmd`** — Utility function for date to ymd.
- **`getRangeBounds`** — Utility function for get range bounds.
- **`useAnalyticsDaily`** — Utility function for use analytics daily.
- **`useAnalyticsTop`** — Utility function for use analytics top.
- **`useAnalyticsDailyRange`** — Utility function for use analytics daily range.

**Lines:** 249

---

<a name="src-hooks-useauth-ts"></a>
### src/hooks/useAuth.ts

**File Purpose:** Custom React hook. Encapsulates Auth.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useAuth` (React Hook)
- `useAuth` (Function)

**Function Details:**
- **`useAuth`** — Custom React hook managing auth state and side effects.
- **`useAuth`** — Utility function for use auth.

**Lines:** 14

---

<a name="src-hooks-useazkar-ts"></a>
### src/hooks/useAzkar.ts

**File Purpose:** Custom React hook. Encapsulates Azkar.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useAllAzkar` (React Hook)
- `useAzkarCategories` (React Hook)
- `useAzkarFavorites` (React Hook)
- `useTodayAzkarProgress` (React Hook)
- `useContextualAzkarCategory` (React Hook)
- `useAzkarRealtime` (React Hook)
- `stripTashkeel` (Function)
- `useAllAzkar` (Function)
- `useAzkarCategories` (Function)
- `useAzkarFavorites` (Function)
- `getTodayStr` (Function)
- `getAzkarHabitDateStr` (Function)
- `useTodayAzkarProgress` (Function)
- `useContextualAzkarCategory` (Function)
- `getAzkarHabitCategory` (Function)
- `useAzkarRealtime` (Function)

**Function Details:**
- **`useAllAzkar`** — Custom React hook managing allazkar state and side effects.
- **`useAzkarCategories`** — Custom React hook managing azkarcategories state and side effects.
- **`useAzkarFavorites`** — Custom React hook managing azkarfavorites state and side effects.
- **`useTodayAzkarProgress`** — Custom React hook managing todayazkarprogress state and side effects.
- **`useContextualAzkarCategory`** — Custom React hook managing contextualazkarcategory state and side effects.
- **`stripTashkeel`** — Utility function for strip tashkeel.
- **`useAllAzkar`** — Utility function for use all azkar.
- **`useAzkarCategories`** — Utility function for use azkar categories.
- **`useAzkarFavorites`** — Utility function for use azkar favorites.
- **`getTodayStr`** — Utility function for get today str.

**Lines:** 509

---

<a name="src-hooks-usecalendar-ts"></a>
### src/hooks/useCalendar.ts

**File Purpose:** Custom React hook. Encapsulates Calendar.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useCalendarEvents` (React Hook)
- `useCreateCalendarEvent` (React Hook)
- `useUpdateCalendarEvent` (React Hook)
- `useDeleteCalendarEvent` (React Hook)
- `useToggleCalendarEvent` (React Hook)
- `useExpandedCalendarEvents` (React Hook)
- `useIcalSubscriptionEvents` (React Hook)
- `useUpcomingEvents` (React Hook)
- `useTasksForCalendar` (React Hook)
- `useCalendarEvents` (Function)
- `useCreateCalendarEvent` (Function)
- `useUpdateCalendarEvent` (Function)
- `useDeleteCalendarEvent` (Function)
- `useToggleCalendarEvent` (Function)
- `useExpandedCalendarEvents` (Function)
- `useIcalSubscriptionEvents` (Function)
- `useUpcomingEvents` (Function)
- `useTasksForCalendar` (Function)

**Function Details:**
- **`useCalendarEvents`** — Custom React hook managing calendarevents state and side effects.
- **`useCreateCalendarEvent`** — Custom React hook managing createcalendarevent state and side effects.
- **`useUpdateCalendarEvent`** — Custom React hook managing updatecalendarevent state and side effects.
- **`useDeleteCalendarEvent`** — Custom React hook managing deletecalendarevent state and side effects.
- **`useToggleCalendarEvent`** — Custom React hook managing togglecalendarevent state and side effects.
- **`useCalendarEvents`** — Utility function for use calendar events.
- **`useCreateCalendarEvent`** — Utility function for use create calendar event.
- **`useUpdateCalendarEvent`** — Utility function for use update calendar event.
- **`useDeleteCalendarEvent`** — Utility function for use delete calendar event.
- **`useToggleCalendarEvent`** — Utility function for use toggle calendar event.

**Lines:** 272

---

<a name="src-hooks-useconnectionstatus-ts"></a>
### src/hooks/useConnectionStatus.ts

**File Purpose:** Custom React hook. Encapsulates ConnectionStatus.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useConnectionStatus` (React Hook)
- `useConnectionStatus` (Function)

**Function Details:**
- **`useConnectionStatus`** — Custom React hook managing connectionstatus state and side effects.
- **`useConnectionStatus`** — Utility function for use connection status.

**Lines:** 28

---

<a name="src-hooks-usedashboardupcomingitems-test-ts"></a>
### src/hooks/useDashboardUpcomingItems.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 66

---

<a name="src-hooks-usedashboardupcomingitems-ts"></a>
### src/hooks/useDashboardUpcomingItems.ts

**File Purpose:** Custom React hook. Encapsulates DashboardUpcomingItems.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useDashboardUpcomingItems` (React Hook)
- `habitMatchesDay` (Function)
- `isHabitShownInQuickView` (Function)
- `useDashboardUpcomingItems` (Function)
- `DashboardUpcomingItem` (Interface)
- `DashboardUpcomingItemKind` (Type)

**Function Details:**
- **`useDashboardUpcomingItems`** — Custom React hook managing dashboardupcomingitems state and side effects.
- **`habitMatchesDay`** — Utility function for habit matches day.
- **`isHabitShownInQuickView`** — Utility function for is habit shown in quick view.
- **`useDashboardUpcomingItems`** — Utility function for use dashboard upcoming items.

**Lines:** 177

---

<a name="src-hooks-usefinance-test-ts"></a>
### src/hooks/useFinance.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 80

---

<a name="src-hooks-usefinance-ts"></a>
### src/hooks/useFinance.ts

**File Purpose:** Custom React hook. Encapsulates Finance.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useTransactionsRealtime` (React Hook)
- `useTransactions` (React Hook)
- `useCreateTransaction` (React Hook)
- `useUpdateTransaction` (React Hook)
- `useDeleteTransaction` (React Hook)
- `useFinancialSummary` (React Hook)
- `useCategoryBreakdown` (React Hook)
- `inferCashDirection` (Function)
- `isCashIn` (Function)
- `isCashOut` (Function)
- `transactionsKey` (Function)
- `useTransactionsRealtime` (Function)
- `filterToCurrentUser` (Function)
- `useTransactions` (Function)
- `useCreateTransaction` (Function)
- `escapeRegExp` (Function)
- `useUpdateTransaction` (Function)
- `useDeleteTransaction` (Function)
- `useFinancialSummary` (Function)
- `computeBreakdownFromTransactions` (Function)
- `getBreakdownFromTransactions` (Function)
- `useCategoryBreakdown` (Function)

**Function Details:**
- **`useTransactionsRealtime`** — Custom React hook managing transactionsrealtime state and side effects.
- **`useTransactions`** — Custom React hook managing transactions state and side effects.
- **`useCreateTransaction`** — Custom React hook managing createtransaction state and side effects.
- **`useUpdateTransaction`** — Custom React hook managing updatetransaction state and side effects.
- **`useDeleteTransaction`** — Custom React hook managing deletetransaction state and side effects.
- **`inferCashDirection`** — Utility function for infer cash direction.
- **`isCashIn`** — Utility function for is cash in.
- **`isCashOut`** — Utility function for is cash out.
- **`transactionsKey`** — Utility function for transactions key.
- **`useTransactionsRealtime`** — Utility function for use transactions realtime.

**Lines:** 369

---

<a name="src-hooks-usehabits-ios-ts"></a>
### src/hooks/useHabits.ios.ts

**File Purpose:** Custom React hook. Encapsulates Habits logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useHabits` (React Hook)
- `useHabit` (React Hook)
- `useCreateHabit` (React Hook)
- `useUpdateHabit` (React Hook)
- `useDeleteHabit` (React Hook)
- `useUnarchiveHabit` (React Hook)
- `useHabitLogs` (React Hook)
- `useTodayHabitLogs` (React Hook)
- `useHabitAverages` (React Hook)
- `useLogHabit` (React Hook)
- `useToggleHabitLog` (React Hook)
- `useHabitStreak` (React Hook)
- `useArchivedHabits` (React Hook)
- `useHabitStreaks` (React Hook)
- `useHabitRescuableStreaks` (React Hook)
- `useHabitInsights` (React Hook)
- `useWeeklyAdherence` (React Hook)
- `getHabitAdherenceWeight` (Function)
- `isHabitScheduledForDate` (Function)
- `clampPct` (Function)
- `useHabits` (Function)
- `useHabit` (Function)
- `useCreateHabit` (Function)
- `useUpdateHabit` (Function)
- `useDeleteHabit` (Function)
- `useUnarchiveHabit` (Function)
- `useHabitLogs` (Function)
- `useTodayHabitLogs` (Function)
- `useHabitAverages` (Function)
- `useLogHabit` (Function)
- `getHabitRescueCost` (Function)
- `getHabitStreak` (Function)
- `HabitInsight` (Interface)

**Function Details:**
- **`useHabits`** — Custom React hook managing habits state and side effects.
- **`useHabit`** — Custom React hook managing habit state and side effects.
- **`useCreateHabit`** — Custom React hook managing createhabit state and side effects.
- **`useUpdateHabit`** — Custom React hook managing updatehabit state and side effects.
- **`useDeleteHabit`** — Custom React hook managing deletehabit state and side effects.
- **`getHabitAdherenceWeight`** — Utility function for get habit adherence weight.
- **`isHabitScheduledForDate`** — Utility function for is habit scheduled for date.
- **`clampPct`** — Utility function for clamp pct.
- **`useHabits`** — Utility function for use habits.
- **`useHabit`** — Utility function for use habit.

**Lines:** 1056

---

<a name="src-hooks-usehabits-ts"></a>
### src/hooks/useHabits.ts

**File Purpose:** Custom React hook. Encapsulates Habits.ts logic for data fetching, state management, or side effects.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-hooks-usehabits-web-ts"></a>
### src/hooks/useHabits.web.ts

**File Purpose:** Custom React hook. Encapsulates Habits logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useHabits` (React Hook)
- `useHabit` (React Hook)
- `useCreateHabit` (React Hook)
- `useUpdateHabit` (React Hook)
- `useDeleteHabit` (React Hook)
- `useUnarchiveHabit` (React Hook)
- `useHabitLogs` (React Hook)
- `useTodayHabitLogs` (React Hook)
- `useHabitAverages` (React Hook)
- `useLogHabit` (React Hook)
- `useToggleHabitLog` (React Hook)
- `useHabitStreak` (React Hook)
- `useArchivedHabits` (React Hook)
- `useHabitStreaks` (React Hook)
- `useHabitRescuableStreaks` (React Hook)
- `useHabitInsights` (React Hook)
- `useWeeklyAdherence` (React Hook)
- `getHabitAdherenceWeight` (Function)
- `isHabitScheduledForDate` (Function)
- `clampPct` (Function)
- `useHabits` (Function)
- `useHabit` (Function)
- `useCreateHabit` (Function)
- `useUpdateHabit` (Function)
- `useDeleteHabit` (Function)
- `useUnarchiveHabit` (Function)
- `useHabitLogs` (Function)
- `useTodayHabitLogs` (Function)
- `useHabitAverages` (Function)
- `useLogHabit` (Function)
- `getHabitRescueCost` (Function)
- `getHabitStreak` (Function)
- `HabitInsight` (Interface)

**Function Details:**
- **`useHabits`** — Custom React hook managing habits state and side effects.
- **`useHabit`** — Custom React hook managing habit state and side effects.
- **`useCreateHabit`** — Custom React hook managing createhabit state and side effects.
- **`useUpdateHabit`** — Custom React hook managing updatehabit state and side effects.
- **`useDeleteHabit`** — Custom React hook managing deletehabit state and side effects.
- **`getHabitAdherenceWeight`** — Utility function for get habit adherence weight.
- **`isHabitScheduledForDate`** — Utility function for is habit scheduled for date.
- **`clampPct`** — Utility function for clamp pct.
- **`useHabits`** — Utility function for use habits.
- **`useHabit`** — Utility function for use habit.

**Lines:** 1053

---

<a name="src-hooks-usehealthdata-ts"></a>
### src/hooks/useHealthData.ts

**File Purpose:** Custom React hook. Encapsulates HealthData.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useInBodyScans` (React Hook)
- `useInBodyScan` (React Hook)
- `useCreateInBodyScan` (React Hook)
- `useUpdateInBodyScan` (React Hook)
- `useDeleteInBodyScan` (React Hook)
- `useHealthMetrics` (React Hook)
- `useInBodyScans` (Function)
- `useInBodyScan` (Function)
- `useCreateInBodyScan` (Function)
- `useUpdateInBodyScan` (Function)
- `useDeleteInBodyScan` (Function)
- `useHealthMetrics` (Function)

**Function Details:**
- **`useInBodyScans`** — Custom React hook managing inbodyscans state and side effects.
- **`useInBodyScan`** — Custom React hook managing inbodyscan state and side effects.
- **`useCreateInBodyScan`** — Custom React hook managing createinbodyscan state and side effects.
- **`useUpdateInBodyScan`** — Custom React hook managing updateinbodyscan state and side effects.
- **`useDeleteInBodyScan`** — Custom React hook managing deleteinbodyscan state and side effects.
- **`useInBodyScans`** — Utility function for use in body scans.
- **`useInBodyScan`** — Utility function for use in body scan.
- **`useCreateInBodyScan`** — Utility function for use create in body scan.
- **`useUpdateInBodyScan`** — Utility function for use update in body scan.
- **`useDeleteInBodyScan`** — Utility function for use delete in body scan.

**Lines:** 214

---

<a name="src-hooks-useicalsubscriptions-ts"></a>
### src/hooks/useIcalSubscriptions.ts

**File Purpose:** Custom React hook. Encapsulates IcalSubscriptions.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useIcalSubscriptions` (React Hook)
- `deriveNameFromUrl` (Function)
- `parseSubscriptions` (Function)
- `useIcalSubscriptions` (Function)
- `IcalSubscription` (Type)

**Function Details:**
- **`useIcalSubscriptions`** — Custom React hook managing icalsubscriptions state and side effects.
- **`deriveNameFromUrl`** — Utility function for derive name from url.
- **`parseSubscriptions`** — Utility function for parse subscriptions.
- **`useIcalSubscriptions`** — Utility function for use ical subscriptions.

**Lines:** 127

---

<a name="src-hooks-useinvestments-test-ts"></a>
### src/hooks/useInvestments.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 43

---

<a name="src-hooks-useinvestments-ts"></a>
### src/hooks/useInvestments.ts

**File Purpose:** Custom React hook. Encapsulates Investments.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `INVESTMENT_TRANSACTION_TYPES` (React Component)
- `useInvestmentAccounts` (React Hook)
- `useEnsureDefaultInvestmentAccounts` (React Hook)
- `useAddInvestmentAccount` (React Hook)
- `useRenameInvestmentAccount` (React Hook)
- `useRemoveInvestmentAccount` (React Hook)
- `useInvestmentTransactions` (React Hook)
- `useCreateInvestmentTransaction` (React Hook)
- `useUpdateInvestmentTransaction` (React Hook)
- `useDeleteInvestmentTransaction` (React Hook)
- `filterToCurrentUser` (Function)
- `useInvestmentAccounts` (Function)
- `useEnsureDefaultInvestmentAccounts` (Function)
- `useAddInvestmentAccount` (Function)
- `useRenameInvestmentAccount` (Function)
- `useRemoveInvestmentAccount` (Function)
- `useInvestmentTransactions` (Function)
- `useCreateInvestmentTransaction` (Function)
- `useUpdateInvestmentTransaction` (Function)
- `useDeleteInvestmentTransaction` (Function)
- `getInvestmentBreakdown` (Function)
- `getInvestmentAccountBalance` (Function)
- `InvestmentTransactionTypeValue` (Type)

**Function Details:**
- **`INVESTMENT_TRANSACTION_TYPES`** — React component rendering UI for INVESTMENT_TRANSACTION_TYPES.
- **`useInvestmentAccounts`** — Custom React hook managing investmentaccounts state and side effects.
- **`useEnsureDefaultInvestmentAccounts`** — Custom React hook managing ensuredefaultinvestmentaccounts state and side effects.
- **`useAddInvestmentAccount`** — Custom React hook managing addinvestmentaccount state and side effects.
- **`useRenameInvestmentAccount`** — Custom React hook managing renameinvestmentaccount state and side effects.
- **`useRemoveInvestmentAccount`** — Custom React hook managing removeinvestmentaccount state and side effects.
- **`filterToCurrentUser`** — Utility function for filter to current user.
- **`useInvestmentAccounts`** — Utility function for use investment accounts.
- **`useEnsureDefaultInvestmentAccounts`** — Utility function for use ensure default investment accounts.
- **`useAddInvestmentAccount`** — Utility function for use add investment account.
- **`useRenameInvestmentAccount`** — Utility function for use rename investment account.

**Lines:** 289

---

<a name="src-hooks-usenativeinteraction-ts"></a>
### src/hooks/useNativeInteraction.ts

**File Purpose:** Custom React hook. Encapsulates NativeInteraction.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useNativeInteraction` (React Hook)
- `useNativeInteraction` (Function)

**Function Details:**
- **`useNativeInteraction`** — Custom React hook managing nativeinteraction state and side effects.
- **`useNativeInteraction`** — Utility function for use native interaction.

**Lines:** 67

---

<a name="src-hooks-usenativelocalnotifications-ts"></a>
### src/hooks/useNativeLocalNotifications.ts

**File Purpose:** Custom React hook. Encapsulates NativeLocalNotifications.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useNativeLocalNotifications` (React Hook)
- `hashCode` (Function)
- `useNativeLocalNotifications` (Function)

**Function Details:**
- **`useNativeLocalNotifications`** — Custom React hook managing nativelocalnotifications state and side effects.
- **`hashCode`** — Utility function for hash code.
- **`useNativeLocalNotifications`** — Utility function for use native local notifications.

**Lines:** 58

---

<a name="src-hooks-usenativetraysync-ts"></a>
### src/hooks/useNativeTraySync.ts

**File Purpose:** Custom React hook. Encapsulates NativeTraySync.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useNativeTraySync` (React Hook)
- `useNativeTraySync` (Function)

**Function Details:**
- **`useNativeTraySync`** — Custom React hook managing nativetraysync state and side effects.
- **`useNativeTraySync`** — Utility function for use native tray sync.

**Lines:** 38

---

<a name="src-hooks-usenotes-ts"></a>
### src/hooks/useNotes.ts

**File Purpose:** Custom React hook. Encapsulates Notes.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useNotes` (React Hook)
- `useNoteFolders` (React Hook)
- `useCreateNoteFolder` (React Hook)
- `useCreateNote` (React Hook)
- `useUpdateNote` (React Hook)
- `useTogglePinNote` (React Hook)
- `useUpdateNoteFolder` (React Hook)
- `useDeleteNoteFolder` (React Hook)
- `useDeleteNote` (React Hook)
- `normalizeNoteInput` (Function)
- `normalizeFolderName` (Function)
- `useNotes` (Function)
- `useNoteFolders` (Function)
- `useCreateNoteFolder` (Function)
- `useCreateNote` (Function)
- `useUpdateNote` (Function)
- `useTogglePinNote` (Function)
- `useUpdateNoteFolder` (Function)
- `useDeleteNoteFolder` (Function)
- `useDeleteNote` (Function)

**Function Details:**
- **`useNotes`** — Custom React hook managing notes state and side effects.
- **`useNoteFolders`** — Custom React hook managing notefolders state and side effects.
- **`useCreateNoteFolder`** — Custom React hook managing createnotefolder state and side effects.
- **`useCreateNote`** — Custom React hook managing createnote state and side effects.
- **`useUpdateNote`** — Custom React hook managing updatenote state and side effects.
- **`normalizeNoteInput`** — Utility function for normalize note input.
- **`normalizeFolderName`** — Utility function for normalize folder name.
- **`useNotes`** — Utility function for use notes.
- **`useNoteFolders`** — Utility function for use note folders.
- **`useCreateNoteFolder`** — Utility function for use create note folder.

**Lines:** 291

---

<a name="src-hooks-usepoints-ts"></a>
### src/hooks/usePoints.ts

**File Purpose:** Custom React hook. Encapsulates Points.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `POINTS_TX_KEY` (React Component)
- `CUSTOM_REWARDS_KEY` (React Component)
- `usePointsTransactions` (React Hook)
- `usePointsBalance` (React Hook)
- `useCustomRewards` (React Hook)
- `useCreateCustomReward` (React Hook)
- `useDeleteCustomReward` (React Hook)
- `useAddPointsTransaction` (React Hook)
- `useRedeemReward` (React Hook)
- `useRescueTask` (React Hook)
- `useDailyPointsSync` (React Hook)
- `getPointsConfig` (Function)
- `savePointsConfig` (Function)
- `isDateEligibleForPoints` (Function)
- `isTaskCompletedOnTime` (Function)
- `usePointsTransactions` (Function)
- `usePointsBalance` (Function)
- `useCustomRewards` (Function)
- `useCreateCustomReward` (Function)
- `useDeleteCustomReward` (Function)
- `useAddPointsTransaction` (Function)
- `useRedeemReward` (Function)
- `useRescueTask` (Function)
- `useDailyPointsSync` (Function)
- `PointsConfig` (Interface)

**Function Details:**
- **`POINTS_TX_KEY`** — React component rendering UI for POINTS_TX_KEY.
- **`CUSTOM_REWARDS_KEY`** — React component rendering UI for CUSTOM_REWARDS_KEY.
- **`usePointsTransactions`** — Custom React hook managing pointstransactions state and side effects.
- **`usePointsBalance`** — Custom React hook managing pointsbalance state and side effects.
- **`useCustomRewards`** — Custom React hook managing customrewards state and side effects.
- **`useCreateCustomReward`** — Custom React hook managing createcustomreward state and side effects.
- **`useDeleteCustomReward`** — Custom React hook managing deletecustomreward state and side effects.
- **`getPointsConfig`** — Utility function for get points config.
- **`savePointsConfig`** — Utility function for save points config.
- **`isDateEligibleForPoints`** — Utility function for is date eligible for points.
- **`isTaskCompletedOnTime`** — Utility function for is task completed on time.
- **`usePointsTransactions`** — Utility function for use points transactions.

**Lines:** 450

---

<a name="src-hooks-useprayerhabits-ios-ts"></a>
### src/hooks/usePrayerHabits.ios.ts

**File Purpose:** Custom React hook. Encapsulates PrayerHabits logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `usePrayerTracker` (React Hook)
- `useSetPrayerStatusAtDate` (React Hook)
- `usePrayerNotificationSettings` (React Hook)
- `getPrayerStatusPenalty` (Function)
- `usePrayerTracker` (Function)
- `useSetPrayerStatusAtDate` (Function)
- `usePrayerNotificationSettings` (Function)
- `PrayerTrackerItem` (Type)

**Function Details:**
- **`usePrayerTracker`** — Custom React hook managing prayertracker state and side effects.
- **`useSetPrayerStatusAtDate`** — Custom React hook managing setprayerstatusatdate state and side effects.
- **`usePrayerNotificationSettings`** — Custom React hook managing prayernotificationsettings state and side effects.
- **`getPrayerStatusPenalty`** — Utility function for get prayer status penalty.
- **`usePrayerTracker`** — Utility function for use prayer tracker.
- **`useSetPrayerStatusAtDate`** — Utility function for use set prayer status at date.
- **`usePrayerNotificationSettings`** — Utility function for use prayer notification settings.

**Lines:** 940

---

<a name="src-hooks-useprayerhabits-ts"></a>
### src/hooks/usePrayerHabits.ts

**File Purpose:** Custom React hook. Encapsulates PrayerHabits.ts logic for data fetching, state management, or side effects.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-hooks-useprayerhabits-web-ts"></a>
### src/hooks/usePrayerHabits.web.ts

**File Purpose:** Custom React hook. Encapsulates PrayerHabits logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `usePrayerTracker` (React Hook)
- `useSetPrayerStatusAtDate` (React Hook)
- `usePrayerNotificationSettings` (React Hook)
- `getPrayerStatusPenalty` (Function)
- `usePrayerTracker` (Function)
- `useSetPrayerStatusAtDate` (Function)
- `usePrayerNotificationSettings` (Function)
- `PrayerTrackerItem` (Type)

**Function Details:**
- **`usePrayerTracker`** — Custom React hook managing prayertracker state and side effects.
- **`useSetPrayerStatusAtDate`** — Custom React hook managing setprayerstatusatdate state and side effects.
- **`usePrayerNotificationSettings`** — Custom React hook managing prayernotificationsettings state and side effects.
- **`getPrayerStatusPenalty`** — Utility function for get prayer status penalty.
- **`usePrayerTracker`** — Utility function for use prayer tracker.
- **`useSetPrayerStatusAtDate`** — Utility function for use set prayer status at date.
- **`usePrayerNotificationSettings`** — Utility function for use prayer notification settings.

**Lines:** 868

---

<a name="src-hooks-useprayertimes-ts"></a>
### src/hooks/usePrayerTimes.ts

**File Purpose:** Custom React hook. Encapsulates PrayerTimes.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `usePrayerTimes` (React Hook)
- `usePrayerTimes` (Function)
- `PrayerTimeData` (Interface)

**Function Details:**
- **`usePrayerTimes`** — Custom React hook managing prayertimes state and side effects.
- **`usePrayerTimes`** — Utility function for use prayer times.

**Lines:** 96

---

<a name="src-hooks-useqadaatracker-ts"></a>
### src/hooks/useQadaaTracker.ts

**File Purpose:** Core business logic and data hook for the Dynamic Qadaa (قضاء الصلوات) module. Manages Fiqh calculations across the 4 Sunni Madhabs, lunar/solar year conversion, user-driven daily commitment $D$, real-time target forecasting, actual 7-day rolling velocity ($V_{7\text{d}}$), automated habit synchronization (`ensureQadaaHabit`, `syncQadaaHabitProgress`), automated task generation (`pushTasks`, `auto_push_tasks`), and pre-prayer task offset scheduling (`task_offset_minutes`).

**Functions & Classes:**
- `useQadaaTracker` (React Hook)
- `calculateQadaaBaseline` (Function)
- `formatDurationFromDays` (Function)
- `QadaaCalculationParams` (Interface)

**Lines:** ~570

---

<a name="src-lib-qadaasync-ts"></a>
### src/lib/qadaaSync.ts

**File Purpose:** Integration bridge between the Dynamic Qadaa engine, the daily Habit tracker, and the Task execution engine. Provides title parsing, auto-creation of Qadaa habits, daily pace logging, pre-prayer task offset calculation (`calculateQadaaTaskDueTime`), task generation with native reminder synchronization (`reminders_enabled`), task toggle synchronization, and auto-increment/decrement of Qadaa targets on missed/restored prayers.

**Functions & Classes:**
- `detectQadaaPrayerFromTaskTitle` (Function)
- `ensureQadaaHabit` (Function)
- `syncQadaaHabitProgress` (Function)
- `calculateQadaaTaskDueTime` (Function)
- `pushQadaaTasksForToday` (Function)
- `syncQadaaFromTaskToggle` (Function)
- `syncQadaaTargetOnMissedPrayer` (Function)

**Lines:** ~380

---

<a name="src-hooks-usepushnotifications-ios-ts"></a>
### src/hooks/usePushNotifications.ios.ts

**File Purpose:** Custom React hook. Encapsulates PushNotifications logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `usePushNotifications` (React Hook)
- `usePushNotifications` (Function)

**Function Details:**
- **`usePushNotifications`** — Custom React hook managing pushnotifications state and side effects.
- **`usePushNotifications`** — Utility function for use push notifications.

**Lines:** 145

---

<a name="src-hooks-usepushnotifications-ts"></a>
### src/hooks/usePushNotifications.ts

**File Purpose:** Custom React hook. Encapsulates PushNotifications.ts logic for data fetching, state management, or side effects.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-hooks-usepushnotifications-web-ts"></a>
### src/hooks/usePushNotifications.web.ts

**File Purpose:** Custom React hook. Encapsulates PushNotifications logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `usePushNotifications` (React Hook)
- `usePushNotifications` (Function)

**Function Details:**
- **`usePushNotifications`** — Custom React hook managing pushnotifications state and side effects.
- **`usePushNotifications`** — Utility function for use push notifications.

**Lines:** 106

---

<a name="src-hooks-usequrancloudsync-ts"></a>
### src/hooks/useQuranCloudSync.ts

**File Purpose:** Custom React hook. Encapsulates QuranCloudSync.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useQuranCloudSync` (React Hook)
- `useQuranCloudSync` (Function)

**Function Details:**
- **`useQuranCloudSync`** — Custom React hook managing qurancloudsync state and side effects.
- **`useQuranCloudSync`** — Utility function for use quran cloud sync.

**Lines:** 361

---

<a name="src-hooks-usereport-test-ts"></a>
### src/hooks/useReport.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 78

---

<a name="src-hooks-usereport-ts"></a>
### src/hooks/useReport.ts

**File Purpose:** Custom React hook. Encapsulates Report.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useWeeklyReport` (React Hook)
- `useMonthlyReport` (React Hook)
- `avg` (Function)
- `buildDayMetrics` (Function)
- `computeOutliers` (Function)
- `computeBestWorstDay` (Function)
- `computeWeekScore` (Function)
- `computeHabitsByDow` (Function)
- `getWeekBounds` (Function)
- `getMonthBounds` (Function)
- `dateRange` (Function)
- `useWeeklyReport` (Function)
- `useMonthlyReport` (Function)
- `emptyReport` (Function)
- `DayMetrics` (Interface)
- `Outlier` (Interface)
- `TopApp` (Interface)
- `TopCategory` (Interface)
- `ReportData` (Interface)

**Function Details:**
- **`useWeeklyReport`** — Custom React hook managing weeklyreport state and side effects.
- **`useMonthlyReport`** — Custom React hook managing monthlyreport state and side effects.
- **`avg`** — Utility function for avg.
- **`buildDayMetrics`** — Utility function for build day metrics.
- **`computeOutliers`** — Utility function for compute outliers.
- **`computeBestWorstDay`** — Utility function for compute best worst day.
- **`computeWeekScore`** — Utility function for compute week score.

**Lines:** 666

---

<a name="src-hooks-usescreentime-ts"></a>
### src/hooks/useScreentime.ts

**File Purpose:** Custom React hook. Encapsulates Screentime.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useScreentimeAppStats` (React Hook)
- `useScreentimeWebsiteStats` (React Hook)
- `useScreentimeDailySummaries` (React Hook)
- `useTodayScreentime` (React Hook)
- `useScreentimeMetrics` (React Hook)
- `isPcLockApp` (Function)
- `isBrowserApp` (Function)
- `useScreentimeAppStats` (Function)
- `useScreentimeWebsiteStats` (Function)
- `useScreentimeDailySummaries` (Function)
- `useTodayScreentime` (Function)
- `useScreentimeMetrics` (Function)

**Function Details:**
- **`useScreentimeAppStats`** — Custom React hook managing screentimeappstats state and side effects.
- **`useScreentimeWebsiteStats`** — Custom React hook managing screentimewebsitestats state and side effects.
- **`useScreentimeDailySummaries`** — Custom React hook managing screentimedailysummaries state and side effects.
- **`useTodayScreentime`** — Custom React hook managing todayscreentime state and side effects.
- **`useScreentimeMetrics`** — Custom React hook managing screentimemetrics state and side effects.
- **`isPcLockApp`** — Utility function for is pc lock app.
- **`isBrowserApp`** — Utility function for is browser app.
- **`useScreentimeAppStats`** — Utility function for use screentime app stats.
- **`useScreentimeWebsiteStats`** — Utility function for use screentime website stats.
- **`useScreentimeDailySummaries`** — Utility function for use screentime daily summaries.

**Lines:** 477

---

<a name="src-hooks-usesleep-ts"></a>
### src/hooks/useSleep.ts

**File Purpose:** Custom React hook. Encapsulates Sleep.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useSleepMetrics` (React Hook)
- `useLastNightSleepMinutes` (React Hook)
- `useSleepMinutesForDay` (React Hook)
- `useSleepStages` (React Hook)
- `stageIs` (Function)
- `groupSegmentsByNight` (Function)
- `useSleepMetrics` (Function)
- `useLastNightSleepMinutes` (Function)
- `overlapMinutesForDay` (Function)
- `useSleepMinutesForDay` (Function)
- `useSleepStages` (Function)

**Function Details:**
- **`useSleepMetrics`** — Custom React hook managing sleepmetrics state and side effects.
- **`useLastNightSleepMinutes`** — Custom React hook managing lastnightsleepminutes state and side effects.
- **`useSleepMinutesForDay`** — Custom React hook managing sleepminutesforday state and side effects.
- **`useSleepStages`** — Custom React hook managing sleepstages state and side effects.
- **`stageIs`** — Utility function for stage is.
- **`groupSegmentsByNight`** — Utility function for group segments by night.
- **`useSleepMetrics`** — Utility function for use sleep metrics.
- **`useLastNightSleepMinutes`** — Utility function for use last night sleep minutes.
- **`overlapMinutesForDay`** — Utility function for overlap minutes for day.

**Lines:** 195

---

<a name="src-hooks-usesyncstatus-ts"></a>
### src/hooks/useSyncStatus.ts

**File Purpose:** Custom React hook. Encapsulates SyncStatus.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useSyncStatus` (React Hook)
- `useSyncStatus` (Function)

**Function Details:**
- **`useSyncStatus`** — Custom React hook managing syncstatus state and side effects.
- **`useSyncStatus`** — Utility function for use sync status.

**Lines:** 54

---

<a name="src-hooks-usetaskcalendarfeed-ts"></a>
### src/hooks/useTaskCalendarFeed.ts

**File Purpose:** Custom React hook. Encapsulates TaskCalendarFeed.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useTaskCalendarFeed` (React Hook)
- `getBrowserTimeZone` (Function)
- `generateToken` (Function)
- `buildFeedUrl` (Function)
- `feedPayload` (Function)
- `useTaskCalendarFeed` (Function)
- `TaskCalendarFeed` (Interface)

**Function Details:**
- **`useTaskCalendarFeed`** — Custom React hook managing taskcalendarfeed state and side effects.
- **`getBrowserTimeZone`** — Utility function for get browser time zone.
- **`generateToken`** — Utility function for generate token.
- **`buildFeedUrl`** — Utility function for build feed url.
- **`feedPayload`** — Utility function for feed payload.
- **`useTaskCalendarFeed`** — Utility function for use task calendar feed.

**Lines:** 143

---

<a name="src-hooks-usetasks-ios-ts"></a>
### src/hooks/useTasks.ios.ts

**File Purpose:** Custom React hook. Encapsulates Tasks logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useTaskLists` (React Hook)
- `useTags` (React Hook)
- `useTasks` (React Hook)
- `useTasksByList` (React Hook)
- `useTasksByProject` (React Hook)
- `useTasksByTag` (React Hook)
- `useOverdueTasks` (React Hook)
- `useTodayTasks` (React Hook)
- `useUpcomingTasks` (React Hook)
- `useWeekTasks` (React Hook)
- `useCompletedTasks` (React Hook)
- `useCreateTask` (React Hook)
- `useCreateSubtask` (React Hook)
- `useUpdateTask` (React Hook)
- `useToggleTask` (React Hook)
- `useDeleteTask` (React Hook)
- `useBatchDeleteTasks` (React Hook)
- `useCreateTaskList` (React Hook)
- `useUpdateTaskList` (React Hook)
- `useDeleteTaskList` (React Hook)
- `useCreateTag` (React Hook)
- `useUpdateTag` (React Hook)
- `useDeleteTag` (React Hook)
- `useTaskWithSubtasks` (React Hook)
- `useConvertTaskToHabit` (React Hook)
- `isUUID` (Function)
- `extractSubtasksFromDescription` (Function)
- `taskInsertPayload` (Function)
- `taskUpdatePayload` (Function)
- `useTaskLists` (Function)
- `useTags` (Function)
- `useTasks` (Function)
- `useTasksByList` (Function)
- `useTasksByProject` (Function)
- `useTasksByTag` (Function)
- `useOverdueTasks` (Function)
- `useTodayTasks` (Function)
- `useUpcomingTasks` (Function)
- `useWeekTasks` (Function)
- `useCompletedTasks` (Function)

**Function Details:**
- **`useTaskLists`** — Custom React hook managing tasklists state and side effects.
- **`useTags`** — Custom React hook managing tags state and side effects.
- **`useTasks`** — Custom React hook managing tasks state and side effects.
- **`useTasksByList`** — Custom React hook managing tasksbylist state and side effects.
- **`useTasksByProject`** — Custom React hook managing tasksbyproject state and side effects.
- **`isUUID`** — Utility function for is u u i d.
- **`extractSubtasksFromDescription`** — Utility function for extract subtasks from description.
- **`taskInsertPayload`** — Utility function for task insert payload.
- **`taskUpdatePayload`** — Utility function for task update payload.
- **`useTaskLists`** — Utility function for use task lists.

**Lines:** 1316

---

<a name="src-hooks-usetasks-ts"></a>
### src/hooks/useTasks.ts

**File Purpose:** Custom React hook. Encapsulates Tasks.ts logic for data fetching, state management, or side effects.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-hooks-usetasks-web-ts"></a>
### src/hooks/useTasks.web.ts

**File Purpose:** Custom React hook. Encapsulates Tasks logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useTaskLists` (React Hook)
- `useTags` (React Hook)
- `useTasks` (React Hook)
- `useTasksByList` (React Hook)
- `useTasksByProject` (React Hook)
- `useTasksByTag` (React Hook)
- `useOverdueTasks` (React Hook)
- `useTodayTasks` (React Hook)
- `useUpcomingTasks` (React Hook)
- `useWeekTasks` (React Hook)
- `useCompletedTasks` (React Hook)
- `useCreateTask` (React Hook)
- `useCreateSubtask` (React Hook)
- `useUpdateTask` (React Hook)
- `useToggleTask` (React Hook)
- `useDeleteTask` (React Hook)
- `useBatchDeleteTasks` (React Hook)
- `useCreateTaskList` (React Hook)
- `useUpdateTaskList` (React Hook)
- `useDeleteTaskList` (React Hook)
- `useCreateTag` (React Hook)
- `useUpdateTag` (React Hook)
- `useDeleteTag` (React Hook)
- `useTaskWithSubtasks` (React Hook)
- `useConvertTaskToHabit` (React Hook)
- `isUUID` (Function)
- `extractSubtasksFromDescription` (Function)
- `taskInsertPayload` (Function)
- `taskUpdatePayload` (Function)
- `useTaskLists` (Function)
- `useTags` (Function)
- `useTasks` (Function)
- `useTasksByList` (Function)
- `useTasksByProject` (Function)
- `useTasksByTag` (Function)
- `useOverdueTasks` (Function)
- `useTodayTasks` (Function)
- `useUpcomingTasks` (Function)
- `useWeekTasks` (Function)
- `useCompletedTasks` (Function)

**Function Details:**
- **`useTaskLists`** — Custom React hook managing tasklists state and side effects.
- **`useTags`** — Custom React hook managing tags state and side effects.
- **`useTasks`** — Custom React hook managing tasks state and side effects.
- **`useTasksByList`** — Custom React hook managing tasksbylist state and side effects.
- **`useTasksByProject`** — Custom React hook managing tasksbyproject state and side effects.
- **`isUUID`** — Utility function for is u u i d.
- **`extractSubtasksFromDescription`** — Utility function for extract subtasks from description.
- **`taskInsertPayload`** — Utility function for task insert payload.
- **`taskUpdatePayload`** — Utility function for task update payload.
- **`useTaskLists`** — Utility function for use task lists.

**Lines:** 1315

---

<a name="src-hooks-useuserappsettingssync-ts"></a>
### src/hooks/useUserAppSettingsSync.ts

**File Purpose:** Custom React hook. Encapsulates UserAppSettingsSync.ts logic for data fetching, state management, or side effects.

**Functions & Classes:**
- `useUserAppSettingsSync` (React Hook)
- `useUserAppSettingsSync` (Function)

**Function Details:**
- **`useUserAppSettingsSync`** — Custom React hook managing userappsettingssync state and side effects.
- **`useUserAppSettingsSync`** — Utility function for use user app settings sync.

**Lines:** 117

---

<a name="src-hooks-useuserbanks-ts"></a>
### src/hooks/useUserBanks.ts

**File Purpose:** Per-user bank account management with automatic bank detection (`src/lib/bankDetection.ts`) from incoming bank SMS and transactions — no hardcoded default banks are seeded on new accounts.

**Functions & Classes:**
- `DEFAULT_BANK_NAMES` (Constant — empty array; banks are auto-detected)
- `useUserBanks` (React Hook)
- `useSyncDetectedBanks` (React Hook)
- `ensureUserBankRegistered` (Function)
- `useAddBank` (React Hook)
- `useRenameBank` (React Hook)
- `useRemoveBank` (React Hook)

**Function Details:**
- **`useUserBanks`** — Fetches the authenticated user's `user_banks` rows ordered by name.
- **`useSyncDetectedBanks`** — Automatically discovers banks present in the user's `transactions` (from native bank SMS or manual entry) that aren't yet in `user_banks` and registers them silently in the background.
- **`ensureUserBankRegistered`** — Inserts a normalized bank name into `user_banks` (ignoring unique conflicts) whenever a transaction is created/updated with a bank.
- **`useAddBank`** — Adds a bank account manually.
- **`useRenameBank`** — Renames a bank and relinks all matching `transactions.bank` rows to the new name.
- **`useRemoveBank`** — Removes a bank from the selectable list without deleting historical transactions.

**Lines:** 165

---

<a name="src-index-css"></a>
### src/index.css

**File Purpose:** Global CSS stylesheet with Tailwind CSS v4 integration, theming system (dark/light/accent colors), animations, and iOS-specific styles.

**Keyframes:**
- `@keyframes modal-backdrop-in` — CSS animation definition
- `@keyframes modal-sheet-up` — CSS animation definition
- `@keyframes section-slide-in` — CSS animation definition
- `@keyframes loading-bar` — CSS animation definition
- `@keyframes report-count-up` — CSS animation definition
- `@keyframes report-section-in` — CSS animation definition
- `@keyframes report-ring-fill` — CSS animation definition

**CSS Classes/Selectors:** dark, light, prose, note-selectable, notes-content, braindump-selectable, icon-touch, modal-backdrop-ios, modal-sheet-ios, 32, 72, section-slide-in, privacy-mode, recharts-wrapper, recharts-surface, recharts-tooltip-cursor, report-count-up, report-section-in, report-ring-fill, liquid-glass-card (+2 more)

**Lines:** 508

---

<a name="src-index-ios-css"></a>
### src/index.ios.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**Keyframes:**
- `@keyframes modal-backdrop-in` — CSS animation definition
- `@keyframes modal-sheet-up` — CSS animation definition
- `@keyframes section-slide-in` — CSS animation definition
- `@keyframes loading-bar` — CSS animation definition
- `@keyframes report-count-up` — CSS animation definition
- `@keyframes report-section-in` — CSS animation definition
- `@keyframes report-ring-fill` — CSS animation definition

**CSS Classes/Selectors:** dark, light, prose, note-selectable, notes-content, braindump-selectable, icon-touch, modal-backdrop-ios, modal-sheet-ios, 32, 72, section-slide-in, privacy-mode, recharts-wrapper, recharts-surface, recharts-tooltip-cursor, report-count-up, report-section-in, report-ring-fill, liquid-glass-card (+2 more)

**Lines:** 517

---

<a name="src-index-web-css"></a>
### src/index.web.css

**File Purpose:** Stylesheet. Provides CSS rules, animations, and theming for the application.

**Keyframes:**
- `@keyframes modal-backdrop-in` — CSS animation definition
- `@keyframes modal-sheet-up` — CSS animation definition
- `@keyframes section-slide-in` — CSS animation definition
- `@keyframes checkmark-draw` — CSS animation definition
- `@keyframes loading-bar` — CSS animation definition
- `@keyframes report-count-up` — CSS animation definition
- `@keyframes report-section-in` — CSS animation definition
- `@keyframes report-ring-fill` — CSS animation definition

**CSS Classes/Selectors:** dark, css, font-arabic-title, font-arabic-body, font-cairo, font-arabic-quran, light, prose, note-selectable, notes-content, braindump-selectable, icon-touch, modal-backdrop-ios, modal-sheet-ios, 32, 72, section-slide-in, task-checkmark__check, privacy-mode, recharts-wrapper (+24 more)

**Lines:** 760

---

<a name="src-lib---tests---aifallback-test-ts"></a>
### src/lib/__tests__/aiFallback.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 115

---

<a name="src-lib-ai-ts"></a>
### src/lib/ai.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `isNativeOrDesktop` (Function)
- `cleanAiResponse` (Function)
- `extractJSON` (Function)
- `sanitizeUpstreamErrorText` (Function)
- `hostnameMatchesDomain` (Function)

**Function Details:**
- **`isNativeOrDesktop`** — Utility function for is native or desktop.
- **`cleanAiResponse`** — Utility function for clean ai response.
- **`extractJSON`** — Utility function for extract j s o n.
- **`sanitizeUpstreamErrorText`** — Utility function for sanitize upstream error text.
- **`hostnameMatchesDomain`** — Utility function for hostname matches domain.

**Lines:** 455

---

<a name="src-lib-aifallback-ts"></a>
### src/lib/aiFallback.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `getModelDefinition` (Function)
- `getProviderForModel` (Function)
- `loadModelHealthState` (Function)
- `saveModelHealthState` (Function)
- `getModelStat` (Function)
- `isModelInCooldown` (Function)
- `recordModelSuccess` (Function)
- `recordModelFailure` (Function)
- `resetModelHealth` (Function)
- `calculateModelScore` (Function)
- `getFallbackCandidates` (Function)
- `getStoredBestModel` (Function)
- `AIModelDefinition` (Interface)
- `AIProviderConfig` (Interface)
- `ModelHealthStat` (Interface)
- `AIModelHealthState` (Interface)
- `FallbackCandidate` (Interface)
- `AIProviderId` (Type)

**Function Details:**
- **`getModelDefinition`** — Utility function for get model definition.
- **`getProviderForModel`** — Utility function for get provider for model.
- **`loadModelHealthState`** — Utility function for load model health state.
- **`saveModelHealthState`** — Utility function for save model health state.
- **`getModelStat`** — Utility function for get model stat.

**Lines:** 682

---

<a name="src-lib-analytics-utils-ts"></a>
### src/lib/analytics-utils.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `clamp` (Function)
- `pctChange` (Function)
- `sum` (Function)
- `formatSeconds` (Function)
- `formatMinutes` (Function)
- `mean` (Function)
- `stddev` (Function)
- `pearson` (Function)
- `regressionSlope` (Function)
- `regressionIntercept` (Function)
- `addDaysYmd` (Function)
- `eachDateInclusive` (Function)
- `quantile` (Function)
- `aggregateWeekly` (Function)

**Function Details:**
- **`clamp`** — Utility function for clamp.
- **`pctChange`** — Utility function for pct change.
- **`sum`** — Utility function for sum.
- **`formatSeconds`** — Utility function for format seconds.
- **`formatMinutes`** — Utility function for format minutes.

**Lines:** 148

---

<a name="src-lib-api-limiter-ts"></a>
### src/lib/api-limiter.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `now` (Function)
- `pruneReqLog` (Function)
- `estimatePayloadMB` (Function)
- `tableFromUrl` (Function)
- `isCritical` (Function)
- `isHeavyTable` (Function)
- `sleep` (Function)
- `authKeyFromInit` (Function)
- `setBudgetMB` (Function)
- `clearInFlightRequests` (Function)
- `resetEgressCounter` (Function)
- `getStatus` (Function)
- `checkEmergency` (Function)
- `installApiLimiter` (Function)
- `uninstallApiLimiter` (Function)

**Function Details:**
- **`now`** — Utility function for now.
- **`pruneReqLog`** — Utility function for prune req log.
- **`estimatePayloadMB`** — Utility function for estimate payload m b.
- **`tableFromUrl`** — Utility function for table from url.
- **`isCritical`** — Utility function for is critical.

**Lines:** 333

---

<a name="src-lib-attachments-ts"></a>
### src/lib/attachments.ts

**File Purpose:** Image attachments. Validates files and uploads them to Cloudflare R2 with a short-lived link from the `r2-presign` function; falls back to a data URL. No storage key is held in the client.

**Functions & Classes:**
- `validateImageFile` (Function)
- `fileToDataUrl` (Function)
- `generateAttachmentKey` (Function)
- `AttachmentUploadOptions` (Interface)

**Function Details:**
- **`R2_PUBLIC_BASE_URL`** — React component rendering UI for R2_PUBLIC_BASE_URL.
- **`validateImageFile`** — Utility function for validate image file.
- **`fileToDataUrl`** — Utility function for file to data url.
- **`generateAttachmentKey`** — Utility function for generate attachment key.

**Lines:** 118

---

<a name="src-lib-calendarexport-ts"></a>
### src/lib/calendarExport.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `toIcsDate` (Function)
- `icsEscape` (Function)
- `rrule` (Function)
- `buildIcs` (Function)
- `downloadCalendarIcs` (Function)

**Function Details:**
- **`toIcsDate`** — Utility function for to ics date.
- **`icsEscape`** — Utility function for ics escape.
- **`rrule`** — Utility function for rrule.
- **`buildIcs`** — Utility function for build ics.
- **`downloadCalendarIcs`** — Utility function for download calendar ics.

**Lines:** 96

---

<a name="src-lib-focussessionevents-ts"></a>
### src/lib/focusSessionEvents.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `requestFocusManualRecord` (Function)
- `onFocusManualRecord` (Function)

**Function Details:**
- **`requestFocusManualRecord`** — Utility function for request focus manual record.
- **`onFocusManualRecord`** — Utility function for on focus manual record.

**Lines:** 13

---

<a name="src-lib-gtag-ts"></a>
### src/lib/gtag.ts

**File Purpose:** Typed client-side Google Analytics 4 (`gtag.js`) library. Wraps the global `dataLayer` and `window.gtag` functions defensively, handles route transition pageviews, user ID binding, and domain-specific telemetry for tasks, habits, focus sessions, prayers, transactions, and notes.

**Functions & Classes:**
- `gtag` (Function) — Defensive wrapper for `window.gtag`.
- `trackPageView` (Function) — Dispatches pageview events with path and document title.
- `trackEvent` (Function) — Dispatches custom GA4 events with parameters.
- `setUserId` (Function) — Binds or unbinds user ID to active GA session.
- `trackTaskCreated` (Function) — Tracks task creation with priority and due date presence.
- `trackTaskCompleted` (Function) — Tracks task completion events.
- `trackHabitLogged` (Function) — Logs habit completion with streak status.
- `trackFocusSession` (Function) — Logs focus session completion and duration.
- `trackPrayerLogged` (Function) — Logs prayer fulfillment events.
- `trackTransactionLogged` (Function) — Logs financial activity by type and category.
- `trackNoteCreated` (Function) — Logs note creation and attachment presence.

**Lines:** 98

---

<a name="src-lib-icalsubscribe-ts"></a>
### src/lib/icalSubscribe.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `getCacheKey` (Function)
- `readIcalCache` (Function)
- `writeIcalCache` (Function)
- `unfold` (Function)
- `decodeText` (Function)
- `parsePropertyLine` (Function)
- `isDateOnlyProperty` (Function)
- `addDuration` (Function)
- `addOneDay` (Function)
- `parseDurationMinutes` (Function)
- `parseVevent` (Function)
- `parseVtodo` (Function)
- `parseIcalDate` (Function)
- `parseIcalDateTime` (Function)
- `parseIcalToEvents` (Function)
- `IcalEvent` (Interface)

**Function Details:**
- **`getCacheKey`** — Utility function for get cache key.
- **`readIcalCache`** — Utility function for read ical cache.
- **`writeIcalCache`** — Utility function for write ical cache.
- **`unfold`** — Utility function for unfold.
- **`decodeText`** — Utility function for decode text.

**Lines:** 344

---

<a name="src-lib-listidfromtagids-ts"></a>
### src/lib/listIdFromTagIds.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `listIdFromTagIds` (Function)

**Function Details:**
- **`listIdFromTagIds`** — Utility function for list id from tag ids.

**Lines:** 11

---

<a name="src-lib-logger-ts"></a>
### src/lib/logger.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `addSystemLog` (Function)
- `getSystemLogs` (Function)
- `clearSystemLogs` (Function)
- `SystemLog` (Interface)

**Function Details:**
- **`addSystemLog`** — Utility function for add system log.
- **`getSystemLogs`** — Utility function for get system logs.
- **`clearSystemLogs`** — Utility function for clear system logs.

**Lines:** 55

---

<a name="src-lib-androidauth-ts"></a>
### src/lib/androidAuth.ts

**File Purpose:** Android (Capacitor) sign-in helpers. Turns the Google OAuth return link `lifeos://auth/callback` into a Supabase session.

**Function Details:**
- **`isAndroidNative`** — True when running in the native Android app.
- **`parseAuthCallbackUrl`** — Parses a `lifeos://` callback URL into a PKCE code, implicit-flow tokens or an error. Returns null for links that aren't auth callbacks.
- **`completeAuthCallback`** — Calls `exchangeCodeForSession` or `setSession`. Returns an error message, or null on success.
- **`handleAuthDeepLink`** — Parses and completes a callback, handling each URL only once (a cold-start launch URL and `appUrlOpen` can both report the same link).

---

<a name="src-lib-androidnativesession-ts"></a>
### src/lib/androidNativeSession.ts

**File Purpose:** Lets the WebView and the native background jobs (screen time, bank SMS) share the user's Supabase session. On Android, `supabase.ts` stores auth data through the `LifeOSAndroidBridge` plugin instead of localStorage. The plugin keeps that data in `SecureStore.java`, encrypted with AES-GCM under an Android Keystore key. Native code reads the same session and refreshes the access token itself when it is close to expiring (`NativeSession.java`). It then writes the new session back. supabase-js reads storage again before each use, so the WebView never reuses a refresh token that native has already used, which would revoke the session. Web, iOS, pake and demo builds keep localStorage.

**Function Details:**
- **`LifeOSAndroidBridge`** — The plugin. Methods: `configure` (old name `configureUser`), `clearSession`, `storageGetItem`/`storageSetItem`/`storageRemoveItem`, `getAutomationStatus` (includes `lastScreenTimeSync`), `requestUsageStatsPermission`, `triggerScreenTimeSyncNow`, `getPendingSms`/`ackSms`/`backfillSms`/`backfillSmsChunk` (with `smsPending` event), `getPermissionSnapshot`/`requestCapability`/`openSettingsScreen`, `getSystemPalettes`, `getHapticSettings`, `getHealthStatus`/`triggerHealthSyncNow`/`openHealthConnectStore`.
- **`shouldUseNativeAuthStorage`** — True only for the `android` Vite mode on an Android device outside demo mode.
- **`createNativeAuthStorage`** — The supabase-js `auth.storage` adapter. It falls back to localStorage if the bridge fails, and moves sessions that older APKs left in localStorage into the native store.
- **`buildNativeBridgeConfig`** / **`defaultAuthStorageKey`** — Build the URL, anon key and `sb-<ref>-auth-token` storage key passed to `configure`. If the build has no https URL or anon key, they return null instead of a fallback (no backend address is built in).
- **`installNativeSignOutSync`** — On `SIGNED_OUT`, calls `clearSession`, which wipes the secure store and cancels the background workers.

Native side (`android/app/src/main/java/com/ghassanelgendy/lifeos/`): `ScreenTimeSync` (shared by the worker and Sync Now) turns `UsageAggregator` output (foreground time per app since local midnight, from `UsageEvents`) into a payload with `ScreenTimePayload`. The payload has `source: mobile`, `is_cumulative: true` and only the apps whose time grew by 30 s or more. It is POSTed to `upload-screentime` with the user's bearer token. `android/app/src/test/resources/screentime-payload.expected.json` pins the payload. The Java side checks it in `ScreenTimePayloadTest`, and `src/lib/androidScreenTimePayload.test.ts` checks it against the keys the edge function actually reads. `src/lib/screenTimeSyncStatus.ts` formats the last-sync line shown in `DeviceSyncHub`.

---

<a name="src-lib-androidsms"></a>
### src/lib/androidSms/ and src/hooks/useAndroidSmsImport.ts

**File Purpose:** On-device bank SMS → finance transactions (Android APK). Natively, `SmsBroadcastReceiver` and the inbox backfill (`SmsInbox`) put likely bank messages in an encrypted on-device queue (`SmsStore`, logic in `SmsQueue`); `SmsHandoffWorker` tells a running WebView. The message text never leaves the phone.

**Function Details:**
- **`parseBankSms`** (`bankSms.ts`) — Shared parser plus sender-based bank detection, OTP/promotion/declined/foreign-currency filtering and fallbacks for merchant, direction and account. `CONFIRMED_MOVEMENT` and `PROMO_WORDING` live in `_shared/smsParsing.ts`; `withoutTrailingAd()` there cuts an advert that follows a confirmed receipt (used by `TransactionParser.parse`, `parseBankSms`, `triageSms` and `process-sms`). Orange Cash Arabic top-ups (`تم شحن بنجاح لرقم N بقيمة X`) parse as `Mobile Top-up`, entity N, amount X (`بقيمة` amount pattern).
- **`money.ts`** — Currency tokens and the amounts beside them (`detectCurrency` returns `null` when unclear, `moneyMentions`, `movedAmount`, `hasCurrency`). `SmsQueue.isCandidate` must stay at least as wide.
- **`triageSms`** (`triage.ts`) — Decides record, review or ignore; the table is in `docs/variety-loop/DESIGN-SMS-REVIEW.md`.
- **`createReviewStore`** (`reviewStore.ts`), **`smsReviewStore`** (`reviewStorage.ts`) — The bounded review list, kept in the plugin's encrypted store (`demoReview.ts` seeds demo builds).
- **`confirmReview`** / **`dismissReview`** (`reviewActions.ts`) — Record or reject a listed message, teach the on-device model, queue opt-in redacted samples.
- **`buildTestExport`** (`testExport.ts`) — Masked JSON lines for local evaluation with `scripts/sms-bench/label.ts` and `gate.ts`.
- **UI** — Route `/sms-review` (`routes/SmsReview.tsx`, `App.ios.tsx`, which Android starts from), `components/finance/{SmsReviewCard,SmsReviewLink,SmsTestExport}.tsx`, `hooks/useSmsReview.ts`.
- **`smsDedupKey`** / **`matchesExistingRow`** / **`createSeenStore`** (`dedup.ts`) — Message identity, matching against existing rows, and the local seen list.
- **`ingestPendingSms`** (`ingest.ts`) — Pages through the queue, triages, dedups, inserts or lists for review, collects non-personal financial SMS into `sms_ai_corpus` via `collectCorpus`, and acknowledges.
- **`src/lib/smsModel/corpus.ts`** — Uploads Android financial SMS (`sender`, raw `body`, `source`, triage labels, owner corrections) to `public.sms_ai_corpus` (migration `20261209000002_sms_ai_corpus.sql`) with offline retry queue, `syncRememberedMessagesToCorpus` one-time migration for existing accounts, and `updateCorpusOwnerLabel` / `updateCorpusFromTransaction`.
- **`loadPersonalSmsModel` / `loadSmsModel`** (`../smsModel/`) — Lazy-load the on-device model that assists `parseBankSms`. `personal.ts` adds the learned correction and category layer, `learning.ts` stores messages and corrections on the device (recorded by `useUpdateTransaction`/`useDeleteTransaction`), `history.ts` builds first-use examples via `fetchSmsHistory`. Training and evaluation of the shipped weights are in `scripts/sms-model/`.
- **`useAndroidSmsImport`** — Runs the import on start, resume and the `smsPending` event; `useImportSmsTransactions` and paginated `fetchSmsImportContext` live in `useFinance.ts`.
- **`AndroidSmsBackfill`** (`components/integrations/`) — Selectable historical inbox sync (`60 days`, `6 months`, `1 year`, `All time`) in `DeviceSyncHub`, using chunked `backfillSmsChunk` with live progress bar, Stop/Cancel, and legacy `backfillSms` fallback.

---

<a name="src-lib-androidpermissions"></a>
### src/lib/androidPermissions/ and src/routes/PermissionsOnboarding.android.tsx

**File Purpose:** Android permissions onboarding (route `/permissions`, imported as `.platform`; the web file only redirects home). The native half is `Capabilities.java` behind `LifeOSAndroidBridge.getPermissionSnapshot` / `requestCapability` / `openSettingsScreen`, plus `HealthRationaleActivity` for Health Connect.

**Function Details:**
- **`helpAfterRequest`** — Which instructions a row shows after **Allow**, for example the sideload "restricted settings" steps for SMS.
- **`allAvailableGranted`** — True when nothing is left to allow, which turns "Skip for now" into "Done".
- **`shouldShowPermissionsOnboarding`** / **`markPermissionsOnboardingSeen`** — Once per user per install, Android only, never in demo mode.
- **`AndroidOnboardingGate`** (`components/`) — Wraps the signed-in routes in `App.web.tsx` and redirects to `/permissions` on first sign-in.

---

<a name="src-lib-androidhealth"></a>
### src/lib/androidHealth/, src/components/health/HealthConnectCard.tsx and the Health*.kt files

**File Purpose:** Health Connect sync in the Android APK. `Health.android.tsx` and `Sleep.android.tsx` show the web screens with the sync card on top. The sync is native so it can run while the app is closed.

**Function Details:**
- **`HealthConnectCard`** — Last sync line, Sync now, access and Play Store buttons; re-reads status on resume and refetches the `sleep` queries when new sleep has been uploaded.
- **`describeHealthSync`** (`androidHealth/status.ts`) — The status line text.
- **`HealthConnect.kt`** — Availability, granted permissions, background support, Play Store and settings intents.
- **`HealthSync.kt`** / **`HealthSyncWorker.kt`** — One sync (changes tokens per group, uploads to `upload-sleep`, `health_daily`, `health_workouts`) and its 3h WorkManager schedule.
- **`HealthMappers.kt`** / **`HealthSyncRules.kt`** — Pure mapping and decisions, tested by `HealthMappersTest` / `HealthSyncRulesTest`. `health-payloads.expected.json` pins the payloads; `androidHealth/payload.test.ts` checks them against the edge function and the table SQL in `loop/APPROVALS.md`.

---

<a name="src-lib-androidsystembars-ts"></a>
### src/lib/androidSystemBars.ts

**File Purpose:** Android edge-to-edge system bars. `MainActivity` calls `EdgeToEdge.enable`, and Capacitor 8 core `SystemBars` (`insetsHandling: "css"` in `capacitor.config.json`) passes the bar sizes to the page as `env(safe-area-inset-*)` and `--safe-area-inset-*`. `src/index.android.css` (Android-only stylesheet that imports `index.web.css`) removes the PWA body padding so insets aren't counted twice. The native window background follows the system theme (`res/values{,-night}/colors.xml`, M3 surface). The activity uses `adjustResize`, so the keyboard shrinks the WebView instead of covering inputs.

**Function Details:**
- **`systemBarsStyleForTheme`** — Dark app theme → `DARK` (light icons); light → `LIGHT` (dark icons).
- **`syncAndroidSystemBars`** — Called from `ThemeSync` in `App.ios.tsx` (the Android entry) / `App.web.tsx`. Sets status and navigation bar icon colours to match the in-app theme. Does nothing on web, iOS and desktop (iOS keeps `@capacitor/status-bar`).
- **Brand Icons, Recents Switcher, Boot Spinner & Android OTA Guard (`scripts/android/gen-brand-assets.mjs`, `MainActivity.java`, `index.html`, `src/components/LifeLoader.tsx`, `src/lib/otaUpdater.ts`)** — Generates 1:1 launcher & Recents raster PNG (`ic_recents_icon.png`) directly from the iOS `AppIcon-512@2x.png` (removing all legacy stretched `splash.png` files), binds the raster icon to Android's Recents App Switcher via `TaskDescription`, hands off from a solid theme-matched `Theme.SplashScreen` straight to the centered circular loading spinner in `index.html` / `LifeLoader.tsx`, and keeps Android on its own over-the-air feed, never the iOS one.
- **Home-Screen Shortcuts (`src/lib/androidShortcuts.ts`, `MainActivity.onNewIntent`)** — Parses `lifeos://finance?quick=expense`, `lifeos://tasks?quick=add`, `lifeos://braindump`, and `lifeos://quran` from `shortcuts.xml` into concrete routes + modal events. The parser is not currently wired in: the deep link handler in `App.ios.tsx` opens these links itself.

---

<a name="src-lib-m3-m3tokens-ts"></a>
### src/lib/m3/m3Tokens.ts

**File Purpose:** Material 3 design tokens and native Android UX shell. `scripts/android/gen-m3-tokens.mjs` (`pnpm android:tokens`) writes `src/styles/m3-tokens.css`, which `src/index.android.css` imports and maps onto the semantic app theme variables (`--color-*`, `--bg`, `--surface`, `.liquid-glass-card` → M3 tonal surface containers) and defines `.m3-ripple-wave` touch ripples. `src/App.android.tsx` bootstraps native Android lifecycle (axis-locking, bounded Material 3 coordinate ripples via `src/lib/m3Ripple.ts`, notification channels & action listeners, `syncAllLocalNotifications`, `lifeos://` OAuth & shortcut deep links, native back/predictive-back handling, `syncAndroidSystemBars`, and `syncAndroidNativeBridge`), while `MainActivity.java` disables browser-like WebView rubber-banding via `OVER_SCROLL_NEVER`. `src/components/AppShell.android.tsx` (80dp M3 Navigation Bar with 64×32dp active pill, 64dp Top App Bar), `PullToRefresh.android.tsx`, `SwipeableRow.android.tsx`, `Button.android.tsx`, `DashboardQuickView.android.tsx`, `Settings.android.tsx`, `Health.android.tsx`, `usePushNotifications.android.ts`, and `scripts/android/gen-brand-assets.mjs` provide the Material 3 shell, compact iOS-parity Dashboard, native Android local notifications & channels (`lifeos-tasks`, `lifeos-habits`, `lifeos-prayers`, `lifeos-events`, `lifeos-general`), instant optimistic haptics, and branded adaptive icons & Android 12+ splash screens. Web, iOS and pake never load these Android overrides.

**Function Details:**
- **`parseSeedFromDesign`** — Reads the seed hex from DESIGN.md's `Seed:` line.
- **`generateM3ColorRoles`** — All color roles for a seed, light or dark (reusable for runtime dynamic color).
- **`renderM3TokensCss`** — The full generated stylesheet. `m3Tokens.test.ts` snapshots the roles and checks them against the DESIGN.md table. It fails if the committed CSS is out of date (`pnpm exec vitest run src/lib/m3 -u` regenerates it too).

---

<a name="src-lib-m3-dynamiccolor-ts"></a>
### src/lib/m3/dynamicColor.ts and src/lib/androidDynamicColor.ts

**File Purpose:** Material You for the Android app. The native half is `SystemPalettes.java` behind `LifeOSAndroidBridge.getSystemPalettes` (null below API 31). `dynamicColor.ts` is the pure palette → M3 role mapping; `androidDynamicColor.ts` injects the result as a `<style id="m3-dynamic-color">` that outranks `m3-tokens.css`, so theme switches need no JavaScript.

**Function Details:**
- **`parseSystemPalettes`** — Validates the native payload; null unless every shade is a hex color.
- **`deriveDynamicColorRoles`** — All non-error roles for light or dark. Tones that Android doesn't provide (surface containers etc.) keep the nearest shade's hue and chroma (HCT).
- **`renderDynamicColorCss`** — The override stylesheet for light, system dark and `.dark`.
- **`syncAndroidDynamicColor`** — Applies or removes the override; no-op off Android. The color library is loaded lazily.
- **`useAndroidDynamicColor`** (`hooks/`) — Runs the sync at startup, on setting change and on resume. The setting is `useDynamicColorStore` (device-local), shown by `components/settings/AndroidDynamicColorSetting.tsx`.

---

<a name="src-routes-notes-android"></a>
### Android secondary screens (src/index.android.css, `data-m3-page`)

**File Purpose:** Quran, Azkar, Qadaa, Weekly planner, Focus, Points, Analytics and Chat share the web components on Android. Each page root carries `data-m3-page="<name>"`; `index.android.css` uses it to map the colour variables to M3 roles, remove duplicate gutters and titles, enlarge touch targets and fix narrow layouts. The attribute has no styles on other platforms.

**Smoke test:** `scripts/android/bs-smoke.mjs --offline` cuts the device network, enters the app's offline workspace and screenshots each route in light and dark. A route may end in `#<px>` (scroll) or `#regular` (leave the Analytics wrap).

### src/routes/Notes.android.tsx, src/components/notes/ and src/lib/notes.ts

**File Purpose:** The Android Notes screen (list → detail). `lib/notes.ts` holds the pure logic it shares with `Notes.web.tsx`.

**Function Details:**
- **`Notes`** — Search, filter chips, cards, selection mode and FAB. The open note is the `?note=<id>` search param (`&new=1` for a note not yet created).
- **`AndroidNoteEditor`** — Draft editing, markdown preview with tappable checklists, attachments and AI actions. Saves on leave, on app hide and on **Save**.
- **`AndroidFolderSheet`** — Folder create, rename and delete in an M3 bottom sheet.
- **`lib/notes.ts`** — `filterNotes`, `setChecklistItem`, `noteTitle`, preview and date formatting, and draft helpers (`draftFromNote`, `emptyDraft`, `isSameDraft`, `draftPayload`).

---

<a name="src-routes-settings-android"></a>
### src/routes/Settings.android.tsx and src/components/settings/AndroidSettingsSection.tsx

**File Purpose:** Android Settings. The route renders `Settings.web.tsx` with the `androidSection` prop, which adds the **Android** section, hides desktop and browser-extension options and turns on 48dp touch targets (`[data-android-settings]` in `index.android.css`).

**Function Details:**
- **`AndroidSettingsSection`** — Permissions summary, wallpaper colours, background sync status with **Sync now**, and the app version. Reads the native bridge on mount and on resume.
- **`describePermissions`** — "N of M allowed", ignoring capabilities the phone doesn't have.

---

<a name="src-components-appshell-android"></a>
### src/components/AppShell.android.tsx, src/components/m3/ and src/lib/androidNav.ts

**File Purpose:** The Android app shell: Material 3 small top app bar, routed content (inside `PullToRefresh`), navigation bar and the "More" bottom sheet. It replaces the web drawer, sidebar and tab bar in android mode only.

**Function Details:**
- **`AppShell`** — Mounts the same global modals as the web shell and listens for `lifeos:openBrainDump` / `lifeos:openAIChat`. Resets scroll on navigation and sets `data-nav-bar` (used by `index.android.css` to lift the Dashboard FAB).
- **`TopAppBar`, `NavigationBar` / `NavigationBarItem`, `BottomSheet`** (`components/m3/`) — M3 primitives; the sheet is built on `vaul`.
- **`androidNav.ts`** — Pure logic: primary destinations, `moreItems`, `screenTitle`, `showsNavigationBar`, `scrolledUnderAppBar` (ignores horizontal strips and small inner lists).

---

<a name="src-lib-androidback"></a>
### src/lib/backStack.ts, src/lib/androidBack.ts and src/components/AndroidBackNavigation.tsx

**File Purpose:** Android system back button / gesture.

**Function Details:**
- **`useBackLayer(open, onBack)`** — Any overlay or temporary mode registers here while open; the newest is closed first. `onBack: null` means back backgrounds the app. It has no effect on other platforms. New sheets and drawers that don't use `Modal`, `DetailsSheet`, `ConfirmSheet` or the M3 `BottomSheet` must call it.
- **`decideBack` / `startDestination`** — Pure logic: `close-layer`, `background`, `pop` or `go-start`.
- **`AndroidBackNavigation`** — Mounted inside the router in `App.web.tsx` (renders nothing off Android). Listens for the `@capacitor/app` `backButton` event. Backgrounding always uses `minimizeApp()`, because Android 14+ destroys a root activity that wasn't started from the home screen.

---

<a name="src-lib-haptics"></a>
### src/lib/haptics.ts and src/hooks/useHaptics.ts

**File Purpose:** Android haptics. No effect on web or desktop.

**Function Details:**
- **`useHaptics()`** — Returns `haptic(kind)`: `selection`, `confirm`, `toggleOff`, `longPress` or `destructive`.
- **`useAndroidHaptics`** — Mounted once in `ThemeSync` (`App.web.tsx`). Reads the system setting (plugin `getHapticSettings`) at start and on resume, and installs the document listeners.
- **`hapticForClick`** — Declarative haptics: switches and checkboxes work automatically; other controls use `data-haptic="complete"` (with `data-haptic-checked`), `"selection"`, `"destructive"` or `"none"`. `data-haptic-longpress` marks context-menu targets.
- **`systemHapticsEnabled`** — Also gates the older `triggerHaptics` in `nativeBridge.ts`.

**Motion:** `routeTransition` in `lib/androidNav.ts` picks `m3-fade-through` or `m3-shared-axis-forward` / `-back`; the keyframes, sheet and FAB timing and the reduced-motion rules are in `index.android.css`.

---

<a name="android-notifications"></a>
### Android notifications

**File Purpose:** Local reminders in the Android app, reusing the iOS scheduler.

- **`lib/androidNotifications.ts`** — `REMINDER_CHANNELS`, `channelForExtra`, `routeForExtra`, `withAndroidOptions` (channel, status icon `ic_stat_lifeos`, exact alarm only if allowed), `snoozedExtra` / `replaceableReminders`. All are pass-throughs off Android; `lib/nativeBridge.ts` calls them.
- **`components/AndroidNotifications.tsx`** — `AndroidNotifications` and `IosNotifications`, mounted in `App.ios.tsx` (the iOS and Android entry). Runs `syncAllLocalNotifications` on data changes, resume and midnight (`hooks/useResumeRevision.ts`), and clears reminders on sign-out. On Android it also creates channels and registers action buttons and the tap listener; iOS taps go through `components/NotificationTapRouter.tsx` and `hooks/useOpenReminderTap.ts`.
- **`lib/notificationBudget.ts`** — Shares the pending-notification limit between kinds of reminder.
- **`lib/reminderText.ts`**, **`lib/reminderSwitch.ts`** — Reminder wording in `en` / `ar` / `ar-EG`; the saved "reminders off" choice.
- **`lib/offlineSync.ts`** — Also holds the idempotent writes for habit logs, meal logs and prayers (`writeHabitLog`, `writeMealLog`, `writePrayerDone`) and their queued forms.
- **`lib/foregroundSync.ts`**, **`lib/openInAppRoute.ts`**, **`lib/postponeDue.ts`** — Queue draining and selective refresh; router navigation from outside React; local-date postponing.
- **`components/settings/AndroidNotificationSettings.tsx`** — Replaces the web push section of Settings through the `androidNotifications` prop.
- **Native** — `FinanceNotifications.java` posts "bank messages waiting" from `SmsHandoffWorker` when the activity isn't started; `openSettingsScreen({ screen: 'channel', channelId })` opens one channel's settings.

---

<a name="android-app-identity"></a>
### Android app identity

**File Purpose:** Launcher icon, splash screen, status icon, name and version of the APK.

- **Icons (`android/app/src/main/res/`)** — `drawable/ic_launcher_foreground.xml` (foreground, monochrome and splash icon), `mipmap-anydpi-v26/` (adaptive icons), `mipmap-anydpi/` (API 24–25), `drawable/ic_stat_lifeos.xml` (status bar). Colours are in `values/brand.xml`.
- **Splash** — `AppTheme.NoActionBarLaunch` in `values/styles.xml`; `MainActivity` calls `SplashScreen.installSplashScreen` before `super.onCreate`.
- **Version** — `android/app/build.gradle` reads `package.json`.
- **Checks** — `src/lib/androidAppIdentity.test.ts`; `bs-smoke.mjs --identity` screenshots the recents icon and a cold start.

---

<a name="src-lib-demo"></a>
### src/lib/demo/ (Android demo mode)

**File Purpose:** Debug-only Android "demo mode" for real-device screenshots of signed-in screens without touching production. Built with `DEMO=1 bash scripts/android/build-apk.sh` → `/mnt/data/lifeos-apk/lifeos-demo-latest.apk`; smoke-tested with `node scripts/android/bs-smoke.mjs --demo`.

**Function Details:**
- **`demoMode.ts` — `isDemoModeEnabled` / `DEMO_MODE`** — On only when Vite mode is `android`, `VITE_DEMO_MODE=1` and `VITE_ANDROID_BUILD_TYPE=debug` (the build script refuses `DEMO=1` for release). Also builds the fake demo user/session (unsigned JWT, 10-year expiry) and `seedDemoSession` writes it to localStorage under `sb-demo-auth-token`.
- **`demoFixtures.ts` — `buildDemoFixtures`** — In-memory rows for tasks, lists, tags, habits + logs, transactions, banks, calendar events, InBody scans, sleep stages, notes + folders and `user_app_settings`. Dates are relative to today.
- **`demoBackend.ts` — `createDemoBackend`** — A `fetch` that answers PostgREST (`/rest/v1`: filters `eq/neq/gt/gte/lt/lte/is/in/like/ilike/cs/ov`, `not.`, `or/and`, order, limit/offset, single/maybeSingle, counts, insert/upsert/update/delete), GoTrue (`/auth/v1`), Storage and Edge Function calls from memory. It never touches the network.
- **Wiring (`src/lib/supabase.ts`)** — In demo mode the client uses the `.invalid` demo URL and the demo storage key, and gets `global.fetch` = the demo backend. The backend is loaded via dynamic import, so normal builds never load the fixtures. `syncAndroidNativeBridge` does nothing in demo mode. The demo build gets no real backend config.

---

<a name="android-release-signing"></a>
### Android release signing

**File Purpose:** Signed, shrunk release APK. `android/app/build.gradle` reads `$LIFEOS_KEYSTORE_PROPERTIES` (default `/mnt/data/toolchain/secrets/keystore.properties`); without a usable file the release APK stays unsigned. Release uses R8 with `android/app/proguard-rules.pro`. `scripts/android/make-keystore.sh` creates the keystore and properties (random password, never printed, never overwritten). `BUILD_TYPE=release bash scripts/android/build-apk.sh` runs `apksigner verify` and links `lifeos-release-latest.apk`; `lifeos-latest.apk` stays the debug build. `bs-smoke.mjs --native` calls read-only plugin methods; smoke needs WebView debugging, which release builds turn off.

---

<a name="src-lib-nativebridge-ts"></a>
### src/lib/nativeBridge.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `LifeOSAndroidBridge` (React Component)
- `setupDeepLinkListener` (Function)
- `hashCode` (Function)
- `generateEventInstances` (Function)
- `isHabitScheduledForDate` (Function)
- `parseTimeToMinutes` (Function)
- `isInQuietHours` (Function)
- `taskTriggerDate` (Function)
- `setupNotificationActionListeners` (Function)
- `LifeOSAndroidBridgePluginType` (Interface)

**Function Details:**
- **`LifeOSAndroidBridge`** — React component rendering UI for LifeOSAndroidBridge.
- **`setupDeepLinkListener`** — Utility function for setup deep link listener.
- **`hashCode`** — Utility function for hash code.
- **`generateEventInstances`** — Utility function for generate event instances.
- **`isHabitScheduledForDate`** — Utility function for is habit scheduled for date.
- **`parseTimeToMinutes`** — Utility function for parse time to minutes.

**Lines:** 960

---

<a name="src-lib-offlinesync-ts"></a>
### src/lib/offlineSync.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `loadLastSyncFromStorage` (Function)
- `addToOfflineQueue` (Function)
- `isOnline` (Function)
- `getOfflineQueueLength` (Function)
- `getLastSyncAt` (Function)
- `QueuedOp` (Type)

**Function Details:**
- **`loadLastSyncFromStorage`** — Utility function for load last sync from storage.
- **`addToOfflineQueue`** — Utility function for add to offline queue.
- **`isOnline`** — Utility function for is online.
- **`getOfflineQueueLength`** — Utility function for get offline queue length.
- **`getLastSyncAt`** — Utility function for get last sync at.

**Lines:** 170

---

<a name="src-lib-otaupdater-ts"></a>
### src/lib/otaUpdater.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `resolveOtaBundleUrl` (Function)
- `checkAndApplyUpdates` (Function) — returns an `OtaResult` (`updated`, `up-to-date`, `needs-app-update`, `unsupported`, `error`); the Settings › About button (`components/settings/CheckForUpdatesButton.tsx`) shows its message.

**Function Details:**
- **`resolveOtaBundleUrl`** — Utility function for resolve ota bundle url.

**Lines:** 85

---

<a name="src-lib-prayergeocoding-ts"></a>
### src/lib/prayerGeocoding.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `formatOpenMeteoLabel` (Function)
- `GeocodeHit` (Type)

**Function Details:**
- **`formatOpenMeteoLabel`** — Utility function for format open meteo label.

**Lines:** 87

---

<a name="src-lib-prayerstatus-test-ts"></a>
### src/lib/prayerStatus.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 32

---

<a name="src-lib-prayerstatus-ts"></a>
### src/lib/prayerStatus.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `isPrayerStatusComplete` (Function)
- `getPrayerStatusChoices` (Function)

**Function Details:**
- **`isPrayerStatusComplete`** — Utility function for is prayer status complete.
- **`getPrayerStatusChoices`** — Utility function for get prayer status choices.

**Lines:** 10

---

<a name="src-lib-push-ts"></a>
### src/lib/push.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `urlBase64ToUint8Array` (Function)
- `isPushSupported` (Function)
- `isVapidConfigured` (Function)
- `subscriptionToJson` (Function)

**Function Details:**
- **`urlBase64ToUint8Array`** — Utility function for url base64 to uint8 array.
- **`isPushSupported`** — Utility function for is push supported.
- **`isVapidConfigured`** — Utility function for is vapid configured.
- **`subscriptionToJson`** — Utility function for subscription to json.

**Lines:** 69

---

<a name="src-lib-queryclient-ts"></a>
### src/lib/queryClient.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 32

---

<a name="src-lib-quranartwork-ts"></a>
### src/lib/quranArtwork.ts

**File Purpose:** Generates per-surah Quran listening artwork as deterministic palettes and 2D canvas PNG data URLs for Web/iOS Media Session metadata and Android's `MediaPlaybackService`, plus reciter thumbnail resolution for `QuranPlayerSheet.tsx`. Loads only the current reciter's square 1024×1024 thumbnail from Cloudflare R2 via the single `RECITER_THUMBNAIL_BASE_URL` constant (mapping recitation/bitrate variants like `husary_muallim`, `husary_64`, `abdulbasit_mujawwad`, `minshawi_mujawwad`, and `alafasy_64` to the 22 base sheikh keys while preserving `ali_jaber`), using `crossOrigin="anonymous"`, a short timeout (`RECITER_IMAGE_TIMEOUT_MS`), and offline Cache API persistence (`QURAN_RECITER_IMAGE_CACHE` in `src/lib/mediaCache.ts`). When the reciter image loads, draws it full-bleed with a bottom readability gradient, Arabic surah name, reciter name, and the `lifeOS` mark (`public/brand/lifeos-mark-outline.svg`) in the bottom third; on missing/CORS/offline/timeout/tainted-canvas failure, falls back to the generated geometric calligraphic card without permanently caching fallback renders. Explicitly awaits `document.fonts.load` for `"Amiri"` and `"Cairo"` with a timeout so offline launches never stall.

**Functions & Classes:**
- `LIFEOS_ARTWORK_LOGO_URL` / `RECITER_THUMBNAIL_BASE_URL` / `RECITER_THUMBNAIL_KEYS` / `RECITER_IMAGE_TIMEOUT_MS` (Constants)
- `resolveReciterThumbnailKey` / `getReciterThumbnailUrl` / `loadReciterThumbnailSrc` (Functions)
- `getSurahArtworkPalette` / `toArabicIndic` (Functions)
- `renderQuranArtworkDataUrl` / `clearQuranArtworkCache` (Functions)
- `SurahArtworkPalette` / `QuranArtworkInput` / `ResolvedReciterThumbnail` (Interfaces)

**Function Details:**
- **`resolveReciterThumbnailKey` / `getReciterThumbnailUrl`** — Maps any reciter ID (including variants) to its base sheikh key in `RECITER_THUMBNAIL_KEYS` and builds the Cloudflare R2 PNG URL.
- **`loadReciterThumbnailSrc`** — Loads only the requested reciter's thumbnail from `QURAN_RECITER_IMAGE_CACHE` or over CORS with timeout and `AbortSignal` support (no polling, no caching failures), returning an object URL + `revoke` handle.
- **`getSurahArtworkPalette`** — Returns a deterministic jewel-tone color palette for a given surah number.
- **`renderQuranArtworkDataUrl`** — Loads the brand logo, `"Amiri"`/`"Cairo"` fonts (with timeout), and only the current reciter's thumbnail in parallel; draws the reciter photo + bottom-third gradient/text/logo or falls back to generated calligraphic art (including fresh-canvas fallback on taint), caching the PNG data URL (LRU max 8) only when fonts loaded and no expected reciter image fell back.

---

<a name="src-lib-reportsuggestions-ts"></a>
### src/lib/reportSuggestions.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `groupByDow` (Function)
- `generateSuggestions` (Function)
- `Suggestion` (Interface)

**Function Details:**
- **`groupByDow`** — Utility function for group by dow.
- **`generateSuggestions`** — Utility function for generate suggestions.

**Lines:** 156

---

<a name="src-lib-screentimeplatform-ts"></a>
### src/lib/screentimePlatform.ts

**File Purpose:** Screen Time platform normalization and automatic per-account device detection across Android, iOS, Windows, and Linux.

**Functions & Classes:**
- `screentimeDateKey` (Function)
- `screentimeUiPlatform` (Function)
- `platformLabelTracked` (Function)
- `detectActiveScreentimePlatforms` (Function)
- `formatActivePlatformsLabel` (Function)
- `SCREENTIME_PLATFORM_ORDER` (Constant)
- `ScreentimeUiPlatform` (Type)

**Function Details:**
- **`screentimeDateKey`** — Normalizes dates/ISO strings to `YYYY-MM-DD`.
- **`screentimeUiPlatform`** — Maps raw platform strings (`android`, `ios`/`iphone`/`ipados`, `windows`/`win32`, `linux`/`ubuntu`/etc.) into canonical UI buckets.
- **`platformLabelTracked`** — Human-readable label (`Android`, `iOS`, `Windows`, `Linux`).
- **`detectActiveScreentimePlatforms`** — Inspects logged app/website/summary collections and returns only the platforms with data in canonical order (`android`, `ios`, `windows`, `linux`) so single-device accounts never see unused platforms in charts, summaries, or filters.
- **`formatActivePlatformsLabel`** — Formats detected platforms into a natural list (e.g., `Android`, `Android & Windows`, `Android, iOS & Windows`).

**Lines:** 87

---

<a name="src-lib-smarttaskscheduler-test-ts"></a>
### src/lib/smartTaskScheduler.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 73

---

<a name="src-lib-smarttaskscheduler-ts"></a>
### src/lib/smartTaskScheduler.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `timeToMinutes` (Function)
- `minutesToTime` (Function)
- `formatSlotLabel` (Function)
- `estimateTaskDuration` (Function)
- `distributeTasksAcrossAwakeSlots` (Function)
- `findConflictFreeSlotOnDate` (Function)
- `SmartTimeSlot` (Interface)
- `UserScheduleContext` (Interface)
- `SmartScheduleOptions` (Interface)

**Function Details:**
- **`timeToMinutes`** — Utility function for time to minutes.
- **`minutesToTime`** — Utility function for minutes to time.
- **`formatSlotLabel`** — Utility function for format slot label.
- **`estimateTaskDuration`** — Utility function for estimate task duration.
- **`distributeTasksAcrossAwakeSlots`** — Utility function for distribute tasks across awake slots.

**Lines:** 384

---

<a name="src-lib-supabase-ts"></a>
### src/lib/supabase.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 41

---

<a name="src-lib-taskinputsuggestions-test-ts"></a>
### src/lib/taskInputSuggestions.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:**
- `expectedDayMonth` (Function)

**Function Details:**
- **`expectedDayMonth`** — Utility function for expected day month.

**Lines:** 47

---

<a name="src-lib-taskinputsuggestions-ts"></a>
### src/lib/taskInputSuggestions.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `nextDayOfWeek` (Function)
- `parseTimeString` (Function)
- `mapPriorityShortcut` (Function)
- `parseTaskInput` (Function)
- `toDateString` (Function)
- `TaskInputParseResult` (Interface)
- `SuggestionTrigger` (Type)

**Function Details:**
- **`nextDayOfWeek`** — Utility function for next day of week.
- **`parseTimeString`** — Utility function for parse time string.
- **`mapPriorityShortcut`** — Utility function for map priority shortcut.
- **`parseTaskInput`** — Utility function for parse task input.
- **`toDateString`** — Utility function for to date string.

**Lines:** 543

---

<a name="src-lib-tasksimilarityanalyzer-ts"></a>
### src/lib/taskSimilarityAnalyzer.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `normalizeText` (Function)
- `quickLexicalSimilarity` (Function)
- `findLexicalCandidates` (Function)
- `TaskSimilarityMatch` (Interface)
- `TaskSimilarityAnalysisResult` (Interface)

**Function Details:**
- **`normalizeText`** — Utility function for normalize text.
- **`quickLexicalSimilarity`** — Utility function for quick lexical similarity.
- **`findLexicalCandidates`** — Utility function for find lexical candidates.

**Lines:** 219

---

<a name="src-lib-theme-ts"></a>
### src/lib/theme.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `useEffectiveTheme` (React Hook)
- `getSystemTheme` (Function)
- `resolveEffectiveTheme` (Function)
- `useEffectiveTheme` (Function)
- `AppTheme` (Type)
- `ResolvedTheme` (Type)

**Function Details:**
- **`useEffectiveTheme`** — Custom React hook managing effectivetheme state and side effects.
- **`getSystemTheme`** — Utility function for get system theme.
- **`resolveEffectiveTheme`** — Utility function for resolve effective theme.
- **`useEffectiveTheme`** — Utility function for use effective theme.

**Lines:** 78

---

<a name="src-lib-userappsettings-ts"></a>
### src/lib/userAppSettings.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `isRecord` (Function)
- `asBool` (Function)
- `asStr` (Function)
- `asStrOrNull` (Function)
- `asNum` (Function)
- `asStrArray` (Function)
- `normalizeMobileNavItems` (Function)
- `asRecordBool` (Function)
- `asPageOrder` (Function)
- `asPageVisible` (Function)
- `asDashboardMode` (Function)
- `asStrategicHorizonDays` (Function)
- `asAnnualReviewNotesByYear` (Function)
- `parsePersistedUiFromRemote` (Function)

**Function Details:**
- **`isRecord`** — Utility function for is record.
- **`asBool`** — Utility function for as bool.
- **`asStr`** — Utility function for as str.
- **`asStrOrNull`** — Utility function for as str or null.
- **`asNum`** — Utility function for as num.

**Lines:** 199

---

<a name="src-lib-utils-test-ts"></a>
### src/lib/utils.test.ts

**File Purpose:** Unit/integration tests for the corresponding implementation file.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 47

---

<a name="src-lib-utils-ts"></a>
### src/lib/utils.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `CURRENCY_SYMBOL` (React Component)
- `cn` (Function)
- `round1` (Function)
- `formatCurrency` (Function)
- `getDisplayName` (Function): provider profile name, else the email local part
- `formatTime12h` (Function)
- `formatDuration` (Function)
- `formatDayMonth` (Function)

**Function Details:**
- **`CURRENCY_SYMBOL`** — React component rendering UI for CURRENCY_SYMBOL.
- **`cn`** — Utility function for cn.
- **`round1`** — Utility function for round1.
- **`formatCurrency`** — Utility function for format currency.
- **`formatTime12h`** — Utility function for format time12h.
- **`formatDuration`** — Utility function for format duration.

**Lines:** 55

---

<a name="src-lib-weeklycoachscheduler-ts"></a>
### src/lib/weeklyCoachScheduler.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `getAwakeWindow` (Function)
- `harvestUnfinishedWeeklyTasks` (Function)
- `getDayFreeSlots` (Function)
- `scheduleCandidatesIntoNextWeek` (Function)
- `CandidateWeeklyTask` (Interface)
- `DayFreeSlot` (Interface)
- `AwakeInterval` (Interface)

**Function Details:**
- **`getAwakeWindow`** — Utility function for get awake window.
- **`harvestUnfinishedWeeklyTasks`** — Utility function for harvest unfinished weekly tasks.
- **`getDayFreeSlots`** — Utility function for get day free slots.
- **`scheduleCandidatesIntoNextWeek`** — Utility function for schedule candidates into next week.

**Lines:** 337

---

<a name="src-lib-wikidata-ts"></a>
### src/lib/wikiData.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `escapeRegExp` (Function)
- `normalizeTitle` (Function)
- `getSection` (Function)
- `getSubSection` (Function)
- `buildTitleSet` (Function)
- `autoLink` (Function)
- `getWikiPage` (Function)
- `searchWikiPages` (Function)
- `getWikiLinkGraph` (Function)
- `WikiDocPage` (Interface)
- `WikiGraphNodeInfo` (Interface)

**Function Details:**
- **`escapeRegExp`** — Utility function for escape reg exp.
- **`normalizeTitle`** — Utility function for normalize title.
- **`getSection`** — Utility function for get section.
- **`getSubSection`** — Utility function for get sub section.
- **`buildTitleSet`** — Utility function for build title set.

**Lines:** 412

---

<a name="src-lib-wikistorage-ts"></a>
### src/lib/wikiStorage.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `normalizeTitle` (Function)
- `loadPages` (Function)
- `savePages` (Function)
- `getAllPages` (Function)
- `getPageByTitle` (Function)
- `getPageById` (Function)
- `savePage` (Function)
- `deletePage` (Function)
- `sharePage` (Function)
- `unsharePage` (Function)
- `searchPages` (Function)
- `extractWikiLinks` (Function)
- `getLinkGraph` (Function)
- `seedWikiIfEmpty` (Function)

**Function Details:**
- **`normalizeTitle`** — Utility function for normalize title.
- **`loadPages`** — Utility function for load pages.
- **`savePages`** — Utility function for save pages.
- **`getAllPages`** — Utility function for get all pages.
- **`getPageByTitle`** — Utility function for get page by title.

**Lines:** 177

---

<a name="src-lib-wraphelpers-ts"></a>
### src/lib/wrapHelpers.ts

**File Purpose:** Utility library module. Provides helper functions, client configuration, or domain-specific logic.

**Functions & Classes:**
- `getWeeklyWrapKey` (Function)
- `getMonthlyWrapKey` (Function)
- `checkWrapStatus` (Function)

**Function Details:**
- **`getWeeklyWrapKey`** — Utility function for get weekly wrap key.
- **`getMonthlyWrapKey`** — Utility function for get monthly wrap key.
- **`checkWrapStatus`** — Utility function for check wrap status.

**Lines:** 34

---

<a name="src-main-tsx"></a>
### src/main.tsx

**File Purpose:** Application entry point. Bootstraps the React root component into the DOM.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 10

---

<a name="src-routes-analytics-tsx"></a>
### src/routes/Analytics.tsx

**File Purpose:** Page-level route component for the Analytics.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Analytics` (React Component)
- `Analytics` (Function)

**Function Details:**
- **`Analytics`** — React component rendering UI for Analytics.
- **`Analytics`** — Utility function for analytics.

**Lines:** 814

---

<a name="src-routes-azkar-ios-tsx"></a>
### src/routes/Azkar.ios.tsx

**File Purpose:** Page-level route component for the Azkar module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `AzkarRoute` (React Component)
- `AzkarRoute` (Function)

**Function Details:**
- **`AzkarRoute`** — React component rendering UI for AzkarRoute.
- **`AzkarRoute`** — Utility function for azkar route.

**Lines:** 381

---

<a name="src-routes-azkar-tsx"></a>
### src/routes/Azkar.tsx

**File Purpose:** Page-level route component for the Azkar.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-azkar-web-tsx"></a>
### src/routes/Azkar.web.tsx

**File Purpose:** Page-level route component for the Azkar module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `AzkarRoute` (React Component)
- `AzkarRoute` (Function)

**Function Details:**
- **`AzkarRoute`** — React component rendering UI for AzkarRoute.
- **`AzkarRoute`** — Utility function for azkar route.

**Lines:** 456

---

<a name="src-lib-hijri-ts"></a>
- Hijri calendar: `src/lib/hijri.ts` (`hijriCell`, `hijriDay`, `hijriRange`, built on `toHijri` in `src/lib/bioPlan.ts`) and `src/components/calendar/HijriControls.tsx` (toggle and day adjustment) are used by both `Calendar.web.tsx` and `Calendar.ios.tsx`; settings are `calendarShowHijri` and `calendarHijriOffset` in `useUIStore`.

<a name="src-routes-calendar-ios-tsx"></a>
### src/routes/Calendar.ios.tsx

**File Purpose:** Page-level route component for the Calendar module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `CalendarPage` (React Component)
- `CalendarPage` (Function)

**Function Details:**
- **`CalendarPage`** — React component rendering UI for CalendarPage.
- **`CalendarPage`** — Utility function for calendar page.

**Lines:** 1688

---

<a name="src-routes-calendar-tsx"></a>
### src/routes/Calendar.tsx

**File Purpose:** Page-level route component for the Calendar.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-calendar-web-tsx"></a>
### src/routes/Calendar.web.tsx

**File Purpose:** Page-level route component for the Calendar module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `CalendarPage` (React Component)
- `CalendarPage` (Function)

**Function Details:**
- **`CalendarPage`** — React component rendering UI for CalendarPage.
- **`CalendarPage`** — Utility function for calendar page.

**Lines:** 1711

---

<a name="src-routes-chat-tsx"></a>
### src/routes/Chat.tsx

**File Purpose:** Page-level route component for the Chat.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Chat` (React Component)
- `Chat` (Function)
- `normalizeIsoWithLocalTz` (Function)

**Function Details:**
- **`Chat`** — React component rendering UI for Chat.
- **`Chat`** — Utility function for chat.
- **`normalizeIsoWithLocalTz`** — Utility function for normalize iso with local tz.

**Lines:** 1263

---

<a name="src-routes-dashboard-tsx"></a>
### src/routes/Dashboard.tsx

**File Purpose:** Page-level route component for the Dashboard.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `DashboardEntryDetails` (React Component)
- `ModeBody` (React Component)
- `Dashboard` (React Component)
- `getPrayerNameFromEntry` (Function)
- `pickRandomPrayerHadith` (Function)
- `DashboardEntryDetails` (Function)
- `ModeBody` (Function)
- `parseDueDateTime` (Function)
- `Dashboard` (Function)

**Function Details:**
- **`DashboardEntryDetails`** — React component rendering UI for DashboardEntryDetails.
- **`ModeBody`** — React component rendering UI for ModeBody.
- **`Dashboard`** — React component rendering UI for Dashboard.
- **`getPrayerNameFromEntry`** — Utility function for get prayer name from entry.
- **`pickRandomPrayerHadith`** — Utility function for pick random prayer hadith.
- **`DashboardEntryDetails`** — Utility function for dashboard entry details.
- **`ModeBody`** — Utility function for mode body.
- **`parseDueDateTime`** — Utility function for parse due date time.

**Lines:** 1169

---

<a name="src-routes-finance-ios-tsx"></a>
### src/routes/Finance.ios.tsx

**File Purpose:** Page-level route component for the Finance module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Finance` (React Component)
- `Finance` (Function)

**Function Details:**
- **`Finance`** — React component rendering UI for Finance.
- **`Finance`** — Utility function for finance.

**Lines:** 2285

---

<a name="src-routes-finance-tsx"></a>
### src/routes/Finance.tsx

**File Purpose:** Page-level route component for the Finance.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-finance-web-tsx"></a>
### src/routes/Finance.web.tsx

**File Purpose:** Page-level route component for the Finance module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Finance` (React Component)
- `Finance` (Function)

**Function Details:**
- **`Finance`** — React component rendering UI for Finance.
- **`Finance`** — Utility function for finance.

**Lines:** 2147

---

<a name="src-routes-focus-tsx"></a>
### src/routes/Focus.tsx

**File Purpose:** Page-level route component for the Focus.tsx module. Renders the main view when navigating to this section. Android renders this same file: its rows wrap (never a fixed width or `nowrap`) so large system font sizes cannot make text overlap or leave a card, and the focused task title is shown in full with `dir="auto"`.

**Functions & Classes:**
- `Focus` (React Component)
- `Focus` (Function)

**Function Details:**
- **`Focus`** — React component rendering UI for Focus.
- **`Focus`** — Utility function for focus.

**Lines:** 271

---

<a name="src-routes-habits-ios-tsx"></a>
### src/routes/Habits.ios.tsx

**File Purpose:** Page-level route component for the Habits module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Habits` (React Component)
- `parseLegacyDetoxDescription` (Function)
- `getDetoxConfig` (Function)
- `getHabitType` (Function)
- `getVisibleDescription` (Function)
- `weeksSince` (Function)
- `computeDetoxTarget` (Function)
- `Habits` (Function)

**Function Details:**
- **`Habits`** — React component rendering UI for Habits.
- **`parseLegacyDetoxDescription`** — Utility function for parse legacy detox description.
- **`getDetoxConfig`** — Utility function for get detox config.
- **`getHabitType`** — Utility function for get habit type.
- **`getVisibleDescription`** — Utility function for get visible description.
- **`weeksSince`** — Utility function for weeks since.

**Lines:** 1536

---

<a name="src-routes-habits-tsx"></a>
### src/routes/Habits.tsx

**File Purpose:** Page-level route component for the Habits.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-habits-web-tsx"></a>
### src/routes/Habits.web.tsx

**File Purpose:** Page-level route component for the Habits module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Habits` (React Component)
- `parseLegacyDetoxDescription` (Function)
- `getDetoxConfig` (Function)
- `getHabitType` (Function)
- `getVisibleDescription` (Function)
- `weeksSince` (Function)
- `computeDetoxTarget` (Function)
- `Habits` (Function)

**Function Details:**
- **`Habits`** — React component rendering UI for Habits.
- **`parseLegacyDetoxDescription`** — Utility function for parse legacy detox description.
- **`getDetoxConfig`** — Utility function for get detox config.
- **`getHabitType`** — Utility function for get habit type.
- **`getVisibleDescription`** — Utility function for get visible description.
- **`weeksSince`** — Utility function for weeks since.

**Lines:** 1601

---

<a name="bio-metrics-plan"></a>
### Bio-Metrics plan

**File Purpose:** The `/health` page across web, desktop, Android (`Health.android.tsx`), and iOS (`Health.ios.tsx`, with `tokens.web.css` imported in `src/index.ios.css`). `src/routes/Health.web.tsx` holds the Today, Plan, Grocery, and Scans tabs.

- `src/components/health/TodayView.tsx`: selected day, week strip, meals with totals, per-date override form.
- `src/components/health/PlanView.tsx`: edits the training week, fasting rules, gym times, targets and meals.
- `src/components/health/MealList.tsx`, `FormActions.tsx`: shared list and form row.
- `src/hooks/useBioPlan.ts`: React Query reads and writes (one nested request for the plan; no polling; writes need a connection).
- `src/lib/bioPlan.ts`: pure Hijri and fasting rules, day resolution, macro totals. Tests in `bioPlan.test.ts`.
- `src/types/bioPlan.ts`: plan types.
- `supabase/migrations/20261125000000_biometrics_plan.sql`: owner-only tables for the plan.
- `src/components/health/WorkoutSection.tsx`: the selected day's exercises, muscle-matched dismissable warm-up block (`suggestWarmupBlock`), all-time max weight and last-session values across all history (`useExerciseStats`), swap, percentage-based dismissable warm-up sets in `LogForm` (`suggestWarmupSets`, never saved to `set_logs`), and set logging (tests in `WorkoutSection.test.tsx`).
- `src/components/health/ExercisePlan.tsx`, `ExerciseCatalogModal.tsx`: searchable, muscle-filterable exercise library and workout exercise slots displaying per-exercise all-time max weight and last-session sets (`useExerciseStats`), the full exercise database with demos, equipment filter and variants.
- `src/data/exerciseCatalog.ts` (curated entries and search), `exerciseDb.ts` + `exerciseDb.json` (database loaded as a lazy chunk, `variantsOf`; regenerate with `node scripts/build-exercise-db.mjs`; tests in `exerciseDb.test.ts`), `workoutPrograms.ts` with `ProgramsModal.tsx` (ready-made programs: PPL, Upper/Lower 2-day & 4-day A/B, Full body 2-day & 3-day A/B/C, 5x5 strength, 5-day Bro split, Dumbbells, Bodyweight, Cardio & HIIT, Mobility & recovery).
- `src/lib/mediaCache.ts`, `src/hooks/useMediaDownload.ts`, `useCachedImage.ts`, `DemoImage.tsx`, `OfflineDemos.tsx`: offline copies of exercise demos. Sets logged offline go through the `set_logs` entry in `src/lib/offlineSync.ts` (test in `useWorkouts.test.tsx`).
- `src/hooks/useWorkouts.ts`, `src/lib/workout.ts` (tests in `workout.test.ts`), `src/types/workout.ts`, `src/stores/useWarmupStore.ts`: queries (including low-egress all-time `useExerciseStats` using PostgREST embedded limits `max_set.limit=1` and `recent.limit=20`, with offline cache updates that recompute from cached rows or drop unknown values rather than showing stale numbers), progression rules, max-weight, date, and warm-up helpers (`maxWeightSet`, `describeMax`, `formatSetDate`, `suggestWarmupSets`, `suggestWarmupBlock`), local warm-up dismissal/tick persistence (30-day pruning), and types.
- `supabase/migrations/20261125010000_biometrics_exercises.sql`: owner-only `exercises`, `plan_exercises`, `set_logs`.
- `src/components/health/FoodLibrary.tsx`, `FoodSearchModal.tsx`, `RecipeBuilderModal.tsx`, `MealForm.tsx`: searchable food library, live USDA FoodData Central / Open Food Facts / offline staples lookup (`src/lib/nutritionLookup.ts`, `src/data/foodCatalog.ts`), composed dish builder with cooked-weight yield math (`cookedPer100g`, `perServingMacros`), and meal builder.
- `src/hooks/useFood.ts`, `src/lib/nutrition.ts` (tests in `nutrition.test.ts`): food, meal and meal-tick queries; macro calculation.
- `supabase/migrations/20261125020000_biometrics_food.sql`: owner-only `foods`, `meal_items`, `meal_logs`.
- `supabase/migrations/20261126010000_biometrics_media.sql`: exercise photos and steps, per-set rep targets and notes, meal photos. `.github/workflows/load-private-data.yml` runs one-off owner data from a temporary secret.
- `src/components/health/ExerciseGuide.tsx`, `ChoiceField.tsx`, `choices.ts`: demonstration, muscles and technique; list fields and their options.
- `supabase/migrations/20261126020000_biometrics_details.sql`: muscles, food photos and credits, meal notes. Photos and credits are in `public/food/`.
- `src/components/health/GroceryView.tsx`: Grocery tab; shopping-task form, current periods and item list.
- `src/hooks/useGrocery.ts`, `src/lib/grocery.ts` (tests in `grocery.test.ts`), `src/types/grocery.ts`: queries, period scaling, fill from meals, types.
- `supabase/migrations/20261126000000_biometrics_grocery.sql`: owner-only `grocery_items`, `grocery_runs`; `create_grocery_list` function; `repeat_grocery_list` trigger on `tasks`.
- `src/data/muscles.ts`, `src/data/exerciseDb.ts`, `src/components/health/ExerciseAlternatives.tsx`: offline, non-AI exercise alternative ranking (`alternativesFor`, `resolveTarget`) returning all same-muscle movements (primary-muscle matches first, secondary-muscle matches second, scored by region, force, mechanic, shared secondary muscles, name words and demos) with search, equipment filter, pagination and manual muscle picker when unresolved. Opened from `WorkoutSection.tsx` ("Just this day" when unlogged, or "Replace in plan") and `ExercisePlan.tsx` ("Replace in plan").
- `src/stores/useDaySwapStore.ts`: Zustand store persisted on this device (`lifeos-day-swaps`) holding one-day exercise swaps keyed by `date:slotId`, pruned after 30 days and cleared from today onward (`clearSwapsFrom`) when a planned slot is replaced.
- `src/data/foodDb.ts`, `src/data/foodDb.json`, `scripts/build-food-db.mjs`: offline food pool (`FOOD_POOL`) combining 208 USDA FoodData Central SR Legacy (CC0) foods per 100 g (regenerated deterministically from `scripts/food-list.json`) plus eight staples from `FOOD_STARTER_CATALOG` (Ful Medames, Baladi Bread, Quraish Cheese, whey, garlic, tomato paste, mixed salad, black coffee). `drink` is a role of its own; garnishes and whey have their own portion bounds in `mealGen.ts`.
- `src/data/mealTemplates.ts`, `src/lib/mealGen.ts`, `src/lib/foodMatch.ts`, `src/stores/useMealPrefsStore.ts`: offline, non-AI meal swap engine — `generateMeals` fits 90 dish templates (30 breakfast, 30 main, 30 snack) within 5% of target calories, `swapOptions`/`toPoolPortion` find same-role single-food swaps (within 15% kcal, or gram-matched for vegetables and drinks), `planFoods` matches/reuses or creates library foods on apply, and `useMealPrefsStore` persists per-user allergen exclusions (10 chips) on this device (`lifeos-meal-exclusions`).
- `src/hooks/useDayMeals.ts`, `src/components/health/MealSwapModal.tsx`, `supabase/migrations/20261204000000_biometrics_day_meals.sql`: meal swap modal ("New meal" and "Swap a food") and `day_meals` persistence. Applying a swap ("Just this day" or "Change the plan") needs migration `20261204000000` (owner-only `day_meals` table and `replace_plan_meal` RPC) and an internet connection; `replace_plan_meal` snapshots the prior meal (`source = 'snapshot'`) for ticked dates up to today (a ticked meal today is kept; an unticked one shows the new meal) so past totals are preserved; past days cannot be swapped (`applyDayMeals` in `src/lib/nutrition.ts`).
- `supabase/migrations/20261205020000_biometrics_meal_history.sql`, `src/lib/mealHistory.ts`: `keepHistory` calls `snapshot_meal_history` / `snapshot_food_history` from `useSaveMeal` and `useSaveFood` before an edit that can change totals, so ticked days keep their old figures. Without the migration the edit proceeds unprotected.
- `src/lib/allergens.ts`: name-based allergen guess (English and Arabic) for foods not in the pool, used by the swap modal.
- `src/lib/foodNames.ts`: Arabic names and units for bundled foods; user-typed names are left as typed. Phrases for the meal screens are in `src/lib/i18n/phrases/meal-swap.json`.
- Workout day skip, one-off off day & schedule shift: `useUIStore.skippedWorkoutDays` and `useUIStore.offWorkoutDays` (`skipWorkoutDay`, `unskipWorkoutDay`, `addOffWorkoutDay`, `removeOffWorkoutDay`, `clearSkippedWorkoutDays`, `clearOffWorkoutDays`, `setWorkoutScheduleShifts`, persisted and synced via `src/lib/userAppSettings.ts`) feed `resolveDay` in `src/lib/bioPlan.ts` (returning `skipped`, `offDay`, and deduplicated `shift`, sliding workout/rest weekdays via `subDays(date, shift)` while keeping fasting and meals on the calendar date, with skipped/off taking precedence over per-date workout overrides). `src/components/health/TodayView.tsx` (tests in `TodayView.test.tsx`) renders "Skipped" / "Undo skip", "Off day" / "Undo off day", "Not going today" / "Mark as skipped" / "Take off day" / "Mark as off day" (gated on `useDayLogs` and 7-day window), the "Shift following days forward" toggle in `OverrideForm` when selecting Rest day (staying visible for existing off days so editing other fields never drops an off day), the shift line with confirmed "Reset schedule" and inline "Undo" (also surfaced in `PlanView.tsx`, clearing/restoring only the two lists so normal sync rewrites today and future without altering past plan history), and week-strip "Skipped"/"Off day" labels; `planHabits.ts`, `planSync.ts`, and `PlanHabitSync.tsx` propagate per-date `{ kind: 'skip' }` and `{ kind: 'off' }` edits. Arabic phrases live in `src/lib/i18n/phrases/skip-day.json` and `src/lib/i18n/phrases/workouts-upgrade.json`.
- Plan habits: `src/lib/planHabits.ts` (fixed anchor ids, `habits.plan_schedule` shape, due dates, what may rewrite history), `planSync.ts` (reads the plan fresh and writes through `merge_plan_schedule`), `planEvents.ts`, `planReminders.ts`, `planActions.ts` (queued reminder button presses), `planCalendar.ts`, `planMeals.ts`; `components/PlanHabitSync.tsx` (mounted in `App.ios.tsx` and `App.web.tsx`), `components/health/PlanIntegrationCard.tsx`, `components/PlanDetail.tsx`; `hooks/usePlanHabits.ts`, `usePlanDay.ts`, `usePlanCalendar.ts`. Everything that asks whether a plan habit is due reads `plan_schedule`, never `week_days` (which holds `[-1]` so older builds ignore the row). Strings: `src/lib/i18n/phrases/plan-habits.json` and `src/lib/reminderText.ts`.
- `supabase/migrations/20261206000000_plan_habits.sql`: `habits.plan_schedule`, `merge_plan_schedule` (caller's rows only), `habit_plan_days` (server only), and `analytics_daily_habits` counting plan habits by their saved dates. `supabase/functions/_shared/planDays.ts` is the server reading, used by `habit-notifications-dispatch` and `calendar-feed`.
- `src/lib/settingsDirty.ts`, `applyRemoteUi.ts`: keep an unsaved settings change until `useUserAppSettingsSync` has sent it.
- `src/components/health/RestTimer.tsx` (`useRestTimer`, `RestBar`) and `src/lib/restAlert.ts`: the rest countdown between sets; its notification is marked like a snooze so a reminder re-sync keeps it.

<a name="src-routes-health-tsx"></a>
### src/routes/Health.tsx

**File Purpose:** Page-level route component for the Health.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Health` (React Component)
- `DiffBadge` (React Component)
- `Health` (Function)
- `DiffBadge` (Function)

**Function Details:**
- **`Health`** — React component rendering UI for Health.
- **`DiffBadge`** — React component rendering UI for DiffBadge.
- **`Health`** — Utility function for health.
- **`DiffBadge`** — Utility function for diff badge.

**Lines:** 407

---

<a name="src-routes-landing-tsx"></a>
### src/routes/Landing.tsx

**File Purpose:** Public landing page shown at `/` to signed-out visitors. Sections, top to bottom: sticky header with scrollspy nav and a scroll progress line, hero with the 3D app frame (`HeroFrame`), stats, the pinned scroll-driven prism (`DayPrism`), the interactive XP sandbox, the 12-module explorer, the wiki knowledge graph, and the closing call to action with the extension and desktop downloads. The root element is the page's scroll container and is passed to the scroll-driven sections.

**Functions & Classes:**
- `Landing` (React Component)
- `Sandbox` (React Component)
- `Modules` (React Component)
- `RotatingWord` (React Component)
- `Counter` (React Component)
- `SectionHead` (React Component)
- `Eyebrow` (React Component)
- `GoogleIcon` (React Component)

**Function Details:**
- **`Landing`** — Page component; owns the scroll container, header state and scrollspy.
- **`Sandbox`** — Tick tasks and log habits; the XP score is derived from what is ticked.
- **`Modules`** — 12 module buttons with a detail panel for the selected module.
- **`RotatingWord`** — Cycles the hero's accent word; static under reduced motion.
- **`Counter`** — Counts a stat up when it scrolls into view.

**Lines:** 545

---

<a name="src-routes-login-tsx"></a>
### src/routes/Login.tsx

**File Purpose:** Sign-in page shared by web, desktop and iOS. A single form column (email and password, Google, demo account, offline entry, link to sign up) with a desktop-only brand panel. Uses theme classes only, so it follows dark/light and works on every platform build.

**Functions & Classes:**
- `Login` (React Component)
- `GoogleIcon` (React Component)

**Function Details:**
- **`Login`** — Owns the form state and a single `busy` flag (`password`, `google` or `demo`) that disables every action while one sign-in runs.

---

<a name="src-routes-notes-ios-tsx"></a>
### src/routes/Notes.ios.tsx

**File Purpose:** Page-level route component for the Notes module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `NotesIOS` (React Component)
- `todayInputDate` (Function)
- `noteTitle` (Function)
- `getNoteEffectiveTimestamp` (Function)
- `cleanMarkdownPreview` (Function)
- `formatNoteDate` (Function)
- `NotesIOS` (Function)

**Function Details:**
- **`NotesIOS`** — React component rendering UI for NotesIOS.
- **`todayInputDate`** — Utility function for today input date.
- **`noteTitle`** — Utility function for note title.
- **`getNoteEffectiveTimestamp`** — Utility function for get note effective timestamp.
- **`cleanMarkdownPreview`** — Utility function for clean markdown preview.
- **`formatNoteDate`** — Utility function for format note date.

**Lines:** 802

---

<a name="src-routes-notes-tsx"></a>
### src/routes/Notes.tsx

**File Purpose:** Page-level route component for the Notes.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-notes-web-tsx"></a>
### src/routes/Notes.web.tsx

**File Purpose:** Page-level route component for the Notes module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `NotesWeb` (React Component)
- `todayInputDate` (Function)
- `noteTitle` (Function)
- `getNoteEffectiveTimestamp` (Function)
- `cleanMarkdownPreview` (Function)
- `formatNoteDate` (Function)
- `NotesWeb` (Function)

**Function Details:**
- **`NotesWeb`** — React component rendering UI for NotesWeb.
- **`todayInputDate`** — Utility function for today input date.
- **`noteTitle`** — Utility function for note title.
- **`getNoteEffectiveTimestamp`** — Utility function for get note effective timestamp.
- **`cleanMarkdownPreview`** — Utility function for clean markdown preview.
- **`formatNoteDate`** — Utility function for format note date.

**Lines:** 1012

---

<a name="src-routes-points-tsx"></a>
### src/routes/Points.tsx

**File Purpose:** Page-level route component for the Points.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Points` (React Component)
- `Points` (Function)

**Function Details:**
- **`Points`** — React component rendering UI for Points.
- **`Points`** — Utility function for points.

**Lines:** 332

---

<a name="src-routes-quran-tsx"></a>
### src/routes/Quran.tsx

**File Purpose:** Page-level route component for the Quran.tsx module. Renders `QuranMemorizerMain` across Web, iOS, and Android, including the Khatmah Planner, Mushaf Reader, Revision Scheduler, Mutashabihat Explorer, and the **Live Offline Recitation (`التسميع`)** tab (`lib/quran-memorizer/src/components/TilawaRecitationView.tsx`) powered by `src/lib/tilawaRecitation.ts` (`@tilawa/core/web` + `onnxruntime-web@1.31.1`, lazy-loaded, Cache API offline model storage, iOS-safe synchronous `prepareMicrophone()`, Android `RECORD_AUDIO`, and word-by-word mistake tracking).

**Offline Listening:** `lib/quran-memorizer/src/hooks/useQuranAudio.ts` plays downloaded ayahs when the network one cannot start (keeping the next ones ready), and holds the sleep timer and the end-of-range callback used to continue into the next surah. `lib/quran-memorizer/src/services/quranAudioIndex.ts` builds a single-pass, incrementally updated offline index over Cache API `quran-audio` (via `subscribeMediaCache` in `src/lib/mediaCache.ts`, honoring mid-scan removals and re-verifying the current surah via `cache.match()` when the player sheet or download list opens) to power Arabic `السورة محفوظة` / `المصحف محفوظ` indicators in `QuranPlayerSheet.tsx` and `AudioPlayerBar.tsx`. `lib/quran-memorizer/src/services/quranAudioDownloader.ts` coordinates manual (`ReciterDownloads.tsx`, which always shows any active download with target, progress, and stop control and never silently replaces a running manual download) and per-device opt-in background single-surah auto-downloads (`useUIStore.quranAutoDownloadAudio`, localStorage-only and never synced to `user_app_settings`, toggled in `Settings.{web,ios,android}.tsx`) with single-flight concurrency, `@capacitor/network` Wi-Fi-only guards on native iOS/Android, iOS web/PWA opt-out with explanation, desktop browser/app support, session suppression after stop/delete, mushaf-job cancellation on surah delete, one-time quota-exceeded pause notice, zero polling, and `https://everyayah.com/data/` plus Cloudflare R2 reciter thumbnails (`RECITER_THUMBNAIL_BASE_URL`) allowlisted in `src/lib/api-limiter.ts`. `src/lib/quranArtwork.ts` loads only the current reciter's square 1024×1024 thumbnail from Cloudflare R2 (mapping recitation/bitrate variants to the 22 base sheikh keys, `crossOrigin="anonymous"`, short timeout, cached offline via `QURAN_RECITER_IMAGE_CACHE` in `src/lib/mediaCache.ts`) to draw the reciter background with a bottom readability gradient, Arabic surah name, reciter name, and the lifeOS mark (`public/brand/lifeos-mark-outline.svg`) in the bottom third—falling back cleanly to generated geometric calligraphic artwork on error/CORS/offline/timeout without blocking playback or permanently caching fallback renders, while awaiting `document.fonts.load` with a timeout—for `QuranPlayerSheet.tsx`, Web/iOS Media Session metadata (`src/lib/quranMediaSession.ts`), and Android `MediaPlaybackService.java`.

**Android Navigation & Compact Sync Strips:**
- `src/components/m3/NavigationBar.tsx` + `src/components/AppShell.android.tsx`: Centered `64dp` floating pill navigation dock with an optional `64dp` circular lavender `+` sibling button (`10px` gap) rendered beside the pill on `/finance` and `/habits` (dispatching `lifeos:finance:add` / `lifeos:habits:add` while hiding redundant header `+` controls via `data-android-hide-add`).
- `src/components/screentime/AndroidUsageAccessCard.tsx` (4-hour `ScreenTimeWorker`) and `src/components/health/HealthConnectCard.tsx` (3-hour `HealthSyncWorker`): Compact single-row status strips with inline `data-compact-pill` action buttons.

**Functions & Classes:**
- `QuranRoute` (React Component)
- `QuranRoute` (Function)

**Function Details:**
- **`QuranRoute`** — React component rendering UI for QuranRoute.
- **`QuranRoute`** — Utility function for quran route.

**Lines:** 226

---

<a name="src-routes-screentime-ios-tsx"></a>
### src/routes/Screentime.ios.tsx

**File Purpose:** Page-level route component for the Screentime module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Screentime` (React Component)
- `formatDurationMinutes` (Function)
- `isBrowserApp` (Function)
- `Screentime` (Function)
- `hexLighten` (Function)
- `hslToHex` (Function)

**Function Details:**
- **`Screentime`** — React component rendering UI for Screentime.
- **`formatDurationMinutes`** — Utility function for format duration minutes.
- **`isBrowserApp`** — Utility function for is browser app.
- **`Screentime`** — Utility function for screentime.
- **`hexLighten`** — Utility function for hex lighten.
- **`hslToHex`** — Utility function for hsl to hex.

**Lines:** 1422

---

<a name="src-routes-screentime-tsx"></a>
### src/routes/Screentime.tsx

**File Purpose:** Page-level route component for the Screentime.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-screentime-web-tsx"></a>
### src/routes/Screentime.web.tsx

**File Purpose:** Page-level route component for the Screentime module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Screentime` (React Component)
- `formatDurationMinutes` (Function)
- `isBrowserApp` (Function)
- `Screentime` (Function)
- `hexLighten` (Function)
- `hslToHex` (Function)

**Function Details:**
- **`Screentime`** — React component rendering UI for Screentime.
- **`formatDurationMinutes`** — Utility function for format duration minutes.
- **`isBrowserApp`** — Utility function for is browser app.
- **`Screentime`** — Utility function for screentime.
- **`hexLighten`** — Utility function for hex lighten.
- **`hslToHex`** — Utility function for hsl to hex.

**Lines:** 1344

---

<a name="src-routes-settings-ios-tsx"></a>
### src/routes/Settings.ios.tsx

**File Purpose:** Page-level route component for the Settings module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `ToggleSwitch` (React Component)
- `SettingsRow` (React Component)
- `SettingsPage` (React Component)
- `ToggleSwitch` (Function)
- `SettingsRow` (Function)
- `SettingsPage` (Function)

**Function Details:**
- **`ToggleSwitch`** — React component rendering UI for ToggleSwitch.
- **`SettingsRow`** — React component rendering UI for SettingsRow.
- **`SettingsPage`** — React component rendering UI for SettingsPage.
- **`ToggleSwitch`** — Utility function for toggle switch.
- **`SettingsRow`** — Utility function for settings row.
- **`SettingsPage`** — Utility function for settings page.

**Lines:** 1709

---

<a name="src-routes-settings-tsx"></a>
### src/routes/Settings.tsx

**File Purpose:** Page-level route component for the Settings.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-settings-web-tsx"></a>
### src/routes/Settings.web.tsx

**File Purpose:** Page-level route component for the Settings module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `ToggleSwitch` (React Component)
- `SettingsRow` (React Component)
- `SettingsPage` (React Component)
- `ToggleSwitch` (Function)
- `SettingsRow` (Function)
- `SettingsPage` (Function)

**Function Details:**
- **`ToggleSwitch`** — React component rendering UI for ToggleSwitch.
- **`SettingsRow`** — React component rendering UI for SettingsRow.
- **`SettingsPage`** — React component rendering UI for SettingsPage.
- **`ToggleSwitch`** — Utility function for toggle switch.
- **`SettingsRow`** — Utility function for settings row.
- **`SettingsPage`** — Utility function for settings page.

**Lines:** 1600

---

<a name="src-routes-signup-tsx"></a>
### src/routes/Signup.tsx

**File Purpose:** Page-level route component for the Signup.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `GoogleIcon` (React Component)
- `PasswordRequirement` (React Component)
- `Signup` (React Component)
- `GoogleIcon` (Function)
- `PasswordRequirement` (Function)
- `Signup` (Function)

**Function Details:**
- **`GoogleIcon`** — React component rendering UI for GoogleIcon.
- **`PasswordRequirement`** — React component rendering UI for PasswordRequirement.
- **`Signup`** — React component rendering UI for Signup.
- **`GoogleIcon`** — Utility function for google icon.
- **`PasswordRequirement`** — Utility function for password requirement.
- **`Signup`** — Utility function for signup.

**Lines:** 235

---

<a name="src-routes-sleep-ios-tsx"></a>
### src/routes/Sleep.ios.tsx

**File Purpose:** Page-level route component for the Sleep module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Sleep` (React Component)
- `buildSessions` (Function)
- `Sleep` (Function)

**Function Details:**
- **`Sleep`** — React component rendering UI for Sleep.
- **`buildSessions`** — Utility function for build sessions.
- **`Sleep`** — Utility function for sleep.

**Lines:** 639

---

<a name="src-routes-sleep-tsx"></a>
### src/routes/Sleep.tsx

**File Purpose:** Page-level route component for the Sleep.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-sleep-web-tsx"></a>
### src/routes/Sleep.web.tsx

**File Purpose:** Page-level route component for the Sleep module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Sleep` (React Component)
- `buildSessions` (Function)
- `Sleep` (Function)

**Function Details:**
- **`Sleep`** — React component rendering UI for Sleep.
- **`buildSessions`** — Utility function for build sessions.
- **`Sleep`** — Utility function for sleep.

**Lines:** 715

---

<a name="src-routes-tasks-ios-tsx"></a>
### src/routes/Tasks.ios.tsx

**File Purpose:** Page-level route component for the Tasks module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Tasks` (React Component)
- `TaskItem` (React Component)
- `parseDueDateTime` (Function)
- `scheduleRespectingTitleDates` (Function)
- `Tasks` (Function)
- `TaskItem` (Function)

**Function Details:**
- **`Tasks`** — React component rendering UI for Tasks.
- **`TaskItem`** — React component rendering UI for TaskItem.
- **`parseDueDateTime`** — Utility function for parse due date time.
- **`scheduleRespectingTitleDates`** — Utility function for schedule respecting title dates.
- **`Tasks`** — Utility function for tasks.
- **`TaskItem`** — Utility function for task item.

**Lines:** 4789

---

<a name="src-routes-tasks-tsx"></a>
### src/routes/Tasks.tsx

**File Purpose:** Page-level route component for the Tasks.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 3

---

<a name="src-routes-tasks-web-tsx"></a>
### src/routes/Tasks.web.tsx

**File Purpose:** Page-level route component for the Tasks module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Tasks` (React Component)
- `TaskItem` (React Component)
- `TaskKanbanBoard` (React Component)
- `TaskGanttChart` (React Component)
- `parseDueDateTime` (Function)
- `scheduleRespectingTitleDates` (Function)
- `Tasks` (Function)
- `TaskItem` (Function)
- `TaskKanbanBoard` (Function)
- `TaskGanttChart` (Function)

**Function Details:**
- **`Tasks`** — React component rendering UI for Tasks.
- **`TaskItem`** — React component rendering UI for TaskItem.
- **`TaskKanbanBoard`** — React component rendering UI for TaskKanbanBoard.
- **`TaskGanttChart`** — React component rendering UI for TaskGanttChart.
- **`parseDueDateTime`** — Utility function for parse due date time.
- **`scheduleRespectingTitleDates`** — Utility function for schedule respecting title dates.
- **`Tasks`** — Utility function for tasks.
- **`TaskItem`** — Utility function for task item.
- **`TaskKanbanBoard`** — Utility function for task kanban board.

**Lines:** 4627

---

<a name="src-routes-weeklyplanner-tsx"></a>
### src/routes/WeeklyPlanner.tsx

**File Purpose:** Page-level route component for the WeeklyPlanner.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `WeeklyPlanner` (React Component)
- `MustDoList` (React Component)
- `AppointmentsList` (React Component)
- `DailyHabitsList` (React Component)
- `DailyNoteArea` (React Component)
- `SelfCareCard` (React Component)
- `formatTimeAmPm` (Function)
- `WeeklyPlanner` (Function)
- `MustDoList` (Function)
- `AppointmentsList` (Function)
- `DailyHabitsList` (Function)
- `DailyNoteArea` (Function)
- `SelfCareCard` (Function)

**Function Details:**
- **`WeeklyPlanner`** — React component rendering UI for WeeklyPlanner.
- **`MustDoList`** — React component rendering UI for MustDoList.
- **`AppointmentsList`** — React component rendering UI for AppointmentsList.
- **`DailyHabitsList`** — React component rendering UI for DailyHabitsList.
- **`DailyNoteArea`** — React component rendering UI for DailyNoteArea.
- **`formatTimeAmPm`** — Utility function for format time am pm.
- **`WeeklyPlanner`** — Utility function for weekly planner.
- **`MustDoList`** — Utility function for must do list.
- **`AppointmentsList`** — Utility function for appointments list.
- **`DailyHabitsList`** — Utility function for daily habits list.

**Lines:** 1568

---

<a name="src-routes-wiki-tsx"></a>
### src/routes/Wiki.tsx

**File Purpose:** Page-level route component for the Wiki.tsx module. Renders the main view when navigating to this section.

**Functions & Classes:**
- `Wiki` (React Component)
- `Wiki` (Function)

**Function Details:**
- **`Wiki`** — React component rendering UI for Wiki.
- **`Wiki`** — Utility function for wiki.

**Lines:** 596

---

<a name="src-setuptests-ts"></a>
### src/setupTests.ts

**File Purpose:** Test environment setup. Imports Jest DOM matchers for Vitest compatibility.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 2

---

<a name="src-stores-useazkarstore-ts"></a>
### src/stores/useAzkarStore.ts

**File Purpose:** Zustand state store. Manages global or domain-specific client-side state.

**Functions & Classes:**
- `useAzkarStore` (React Hook)

**Function Details:**
- **`useAzkarStore`** — Custom React hook managing azkarstore state and side effects.

**Lines:** 75

---

<a name="src-stores-usefocussessionstore-ts"></a>
### src/stores/useFocusSessionStore.ts

**File Purpose:** Zustand state store. Manages global or domain-specific client-side state.

**Functions & Classes:**
- `useFocusSessionStore` (React Hook)
- `SelectedTaskInfo` (Interface)
- `FocusPhase` (Type)

**Function Details:**
- **`useFocusSessionStore`** — Custom React hook managing focussessionstore state and side effects.

**Lines:** 97

---

<a name="src-stores-useuistore-ts"></a>
### src/stores/useUIStore.ts

**File Purpose:** Zustand state store. Manages global or domain-specific client-side state.

**Functions & Classes:**
- `DEFAULT_MOBILE_NAV` (React Component)
- `DEFAULT_PINNED_NAV` (React Component)
- `DEFAULT_DESKTOP_NAV` (React Component)
- `DASHBOARD_WIDGET_IDS` (React Component)
- `SLEEP_WIDGET_IDS` (React Component)
- `HABITS_WIDGET_IDS` (React Component)
- `ACCENT_THEMES` (React Component)
- `DASHBOARD_MODES` (React Component)
- `useUIStore` (React Hook)
- `isDashboardMode` (Function)
- `getPersistedUiSlice` (Function)
- `DashboardWidgetId` (Type)
- `SleepWidgetId` (Type)
- `HabitsWidgetId` (Type)
- `AccentTheme` (Type)
- `PrayerLocationMode` (Type)
- `DashboardMode` (Type)
- `StrategicHorizonDays` (Type)
- `PersistedUiSlice` (Type)

**Function Details:**
- **`DEFAULT_MOBILE_NAV`** — React component rendering UI for DEFAULT_MOBILE_NAV.
- **`DEFAULT_PINNED_NAV`** — React component rendering UI for DEFAULT_PINNED_NAV.
- **`DEFAULT_DESKTOP_NAV`** — React component rendering UI for DEFAULT_DESKTOP_NAV.
- **`DASHBOARD_WIDGET_IDS`** — React component rendering UI for DASHBOARD_WIDGET_IDS.
- **`SLEEP_WIDGET_IDS`** — React component rendering UI for SLEEP_WIDGET_IDS.
- **`useUIStore`** — Custom React hook managing uistore state and side effects.
- **`isDashboardMode`** — Utility function for is dashboard mode.
- **`getPersistedUiSlice`** — Utility function for get persisted ui slice.

**Lines:** 673

---

<a name="src-stores-usewikistore-ts"></a>
### src/stores/useWikiStore.ts

**File Purpose:** Zustand state store. Manages global or domain-specific client-side state.

**Functions & Classes:**
- `useWikiStore` (React Hook)

**Function Details:**
- **`useWikiStore`** — Custom React hook managing wikistore state and side effects.

**Lines:** 109

---

<a name="src-sw-ts"></a>
### src/sw.ts

**File Purpose:** Service Worker for PWA functionality. Handles precaching, offline navigation fallback, background sync, and push notifications.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 175

---

<a name="src-types-azkar-ts"></a>
### src/types/azkar.ts

**File Purpose:** TypeScript type definitions. Centralized type declarations for the application.

**Functions & Classes:**
- `AzkarItem` (Interface)
- `AzkarCategoryMeta` (Interface)
- `AzkarDailyProgress` (Interface)
- `AzkarPreferences` (Interface)
- `AzkarTimeWindow` (Type)

**Lines:** 34

---

<a name="src-types-schema-ts"></a>
### src/types/schema.ts

**File Purpose:** TypeScript type definitions. Centralized type declarations for the application.

**Functions & Classes:**
- `InBodyScan` (Interface)
- `ScreentimeAppStat` (Interface)
- `ScreentimeWebsiteStat` (Interface)
- `ScreentimeDailySummary` (Interface)
- `SleepStage` (Interface)
- `PrayerHabit` (Interface)
- `PrayerLog` (Interface)
- `PrayerNotificationSetting` (Interface)
- `CalendarEvent` (Interface)
- `BrainDumpSuggestionTask` (Interface)
- `BrainDumpSuggestionHabit` (Interface)
- `BrainDumpSuggestionEvent` (Interface)
- `BrainDumpAnalysis` (Interface)
- `MediaAttachment` (Interface)
- `Note` (Interface)
- `NoteFolder` (Interface)
- `TaskList` (Interface)
- `Tag` (Interface)
- `Task` (Interface)
- `TaskWithSubtasks` (Interface)
- `Habit` (Interface)
- `HabitLog` (Interface)
- `Transaction` (Interface)
- `UserBank` (Interface)
- `InvestmentAccount` (Interface)
- `InvestmentTransaction` (Interface)
- `AppSettings` (Interface)
- `PointTransaction` (Interface)
- `CustomReward` (Interface)
- `SleepStageType` (Type)
- `PrayerName` (Type)
- `PrayerStatus` (Type)
- `EventType` (Type)
- `RecurrencePattern` (Type)
- `TaskPriority` (Type)
- `TaskRecurrence` (Type)
- `TaskRecurrenceEndType` (Type)
- `HabitFrequency` (Type)
- `HabitType` (Type)
- `DetoxMode` (Type)
- `TransactionType` (Type)
- `TransactionCategory` (Type)
- `CreateInput` (Type)
- `UpdateInput` (Type)

**Lines:** 474

---

<a name="src-types-wiki-ts"></a>
### src/types/wiki.ts

**File Purpose:** TypeScript type definitions. Centralized type declarations for the application.

**Functions & Classes:**
- `WikiPage` (Interface)
- `WikiLink` (Interface)
- `WikiGraphNode` (Interface)
- `WikiGraphEdge` (Interface)

**Lines:** 35

---

<a name="supabase--temp-linked-project-json"></a>
### supabase/.temp/linked-project.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 1

---

<a name="supabase-config-toml"></a>
### supabase/config.toml

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:** None (configuration file)

**Lines:** 34

---

<a name="supabase-functions-append-braindump-index-ts"></a>
### supabase/functions/append-braindump/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getLocalTimeInfo` (Function)

**Function Details:**
- **`getLocalTimeInfo`** — Utility function for get local time info.

**Lines:** 257

---

<a name="supabase-functions-braindump-organizer-index-ts"></a>
### supabase/functions/braindump-organizer/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `cleanAiResponse` (Function)
- `extractJSON` (Function)
- `extractExplicitDayMonth` (Function)
- `extractRawMaterial` (Function)
- `computeRawContentHash` (Function)
- `expandCandidates` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`cleanAiResponse`** — Utility function for clean ai response.
- **`extractJSON`** — Utility function for extract j s o n.
- **`extractExplicitDayMonth`** — Utility function for extract explicit day month.

**Lines:** 654

---

<a name="supabase-functions-calendar-feed-index-ts"></a>
### supabase/functions/calendar-feed/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `escapeText` (Function)
- `sanitizeUrl` (Function)
- `formatUtcStamp` (Function)
- `parseDateParts` (Function)
- `parseTimeParts` (Function)
- `formatDateValue` (Function)
- `formatUtcDateTime` (Function)
- `formatLocalDateOnly` (Function)
- `getTimeZoneOffsetMs` (Function)
- `zonedDateTimeToUtc` (Function)
- `getUsualTimeForHabit` (Function)
- `foldLine` (Function)
- `isValidToken` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`escapeText`** — Utility function for escape text.
- **`sanitizeUrl`** — Utility function for sanitize url.
- **`formatUtcStamp`** — Utility function for format utc stamp.

**Lines:** 514

---

<a name="supabase-functions-calendar-notifications-dispatch-index-ts"></a>
### supabase/functions/calendar-notifications-dispatch/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `isEventAtTime` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`isEventAtTime`** — Utility function for is event at time.

**Lines:** 239

---

<a name="supabase-functions-create-task-index-ts"></a>
### supabase/functions/create-task/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `isValidUuid` (Function)
- `parsePriority` (Function)
- `getLocalTodayAndTomorrow` (Function)
- `parseDateAndTime` (Function)
- `extractSubtasksAndCleanDescription` (Function)

**Function Details:**
- **`isValidUuid`** — Utility function for is valid uuid.
- **`parsePriority`** — Utility function for parse priority.
- **`getLocalTodayAndTomorrow`** — Utility function for get local today and tomorrow.
- **`parseDateAndTime`** — Utility function for parse date and time.
- **`extractSubtasksAndCleanDescription`** — Utility function for extract subtasks and clean description.

**Lines:** 590

---

<a name="supabase-functions-deno-d-ts"></a>
### supabase/functions/deno.d.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `serve` (Function)
- `createClient` (Function)
- `get` (Function)
- `createClient` (Function)

**Function Details:**
- **`serve`** — Utility function for serve.
- **`createClient`** — Utility function for create client.
- **`get`** — Utility function for get.
- **`createClient`** — Utility function for create client.

**Lines:** 83

---

<a name="supabase-functions-habit-notifications-dispatch-index-ts"></a>
### supabase/functions/habit-notifications-dispatch/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `toLocalDateTime` (Function)
- `normalizeMinuteOfDay` (Function)
- `parseTimeToMinutes` (Function)
- `isHabitScheduledForDay` (Function)
- `isDueNow` (Function)
- `bucketMinuteOfDay` (Function)
- `getLocalMinuteOfDay` (Function)
- `inferHabitNotifyMinute` (Function)
- `isPrayerTitle` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`toLocalDateTime`** — Utility function for to local date time.
- **`normalizeMinuteOfDay`** — Utility function for normalize minute of day.
- **`parseTimeToMinutes`** — Utility function for parse time to minutes.

**Lines:** 523

---

<a name="supabase-functions-prayer-notifications-dispatch-index-ts"></a>
### supabase/functions/prayer-notifications-dispatch/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `toLocalDateTime` (Function)
- `parseTimeToMinutes` (Function)
- `isInQuietHours` (Function)
- `isDueNow` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`toLocalDateTime`** — Utility function for to local date time.
- **`parseTimeToMinutes`** — Utility function for parse time to minutes.
- **`isInQuietHours`** — Utility function for is in quiet hours.

**Lines:** 247

---

<a name="supabase-functions-process-sms-index-ts"></a>
### supabase/functions/process-sms/index.ts

**File Purpose:** Supabase Edge Function. Parses incoming bank SMS (passing `sender` to `TransactionParser`), applies the user's categorization rules (the promotion check and the pound-amount check run on the receipt part, before any trailing advert), inserts the transaction, registers the detected bank in `user_banks`, and records every incoming SMS (including skipped promotions, OTPs, declines, foreign currency, and duplicates) in `sms_ai_corpus` (`source = 'ios_shortcut'`). No AI service is called.

**Functions & Classes:**
- `getMessageFromBody` (Function)
- `getSenderFromBody` (Function)
- `getUserIdFromBody` (Function)
- `parseFormUrlEncoded` (Function)
- `recordSmsCorpus` (Function)

**Function Details:**
- **`getMessageFromBody`** — Utility function for get message from body.
- **`getUserIdFromBody`** — Utility function for get user id from body.
- **`parseFormUrlEncoded`** — Utility function for parse form url encoded.

Parsing and categorization rules come from `supabase/functions/_shared/smsParsing.ts`.

**Lines:** 346

---

<a name="supabase-functions--shared-smsparsing-ts"></a>
### supabase/functions/_shared/smsParsing.ts

**File Purpose:** Pure, dependency-free multi-bank SMS parsing and categorization rules (`TransactionParser`), shared by the `process-sms` edge function (Deno) and the Android app's on-device import.

**Functions & Classes:**
- `TransactionParser` (Class)
- `ParsedTransaction` (Interface)
- `isPromotionQuickFilter`, `categorizeParsedTransaction`, `resolveCashFlow`, `toSchemaCategory`, `getDefaultCategory` (Functions)

**Lines:** 625

---

<a name="supabase-functions-ingest-note-index-ts"></a>
### supabase/functions/ingest-note/index.ts

**File Purpose:** Supabase Edge Function. Ingests parsed social saves and phone shares (`facebook_saved`, `instagram_saved`, `phone_share`) via `POST` with `Bearer INGEST_TOKEN` (`verify_jwt = false`) into the owner's (`INGEST_USER_ID`) Notes `Inbox` folder with `src:<source>:<external_id>` deduplication and CORS support.

**Functions & Classes:**
- `json` (Function)
- `safeEqual` (Function)
- `Deno.serve` (Handler)

---

<a name="supabase-functions-quick-expense-index-ts"></a>
### supabase/functions/quick-expense/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `isValidUuid` (Function)
- `cleanAiResponse` (Function)
- `extractCategoryFromAi` (Function)
- `baseUrlMatchesDomain` (Function)
- `parseAmount` (Function)
- `getLocalToday` (Function)

**Function Details:**
- **`isValidUuid`** — Utility function for is valid uuid.
- **`cleanAiResponse`** — Utility function for clean ai response.
- **`extractCategoryFromAi`** — Utility function for extract category from ai.
- **`baseUrlMatchesDomain`** — Utility function for base url matches domain.
- **`parseAmount`** — Utility function for parse amount.

**Lines:** 565

---

<a name="supabase-functions-r2-presign-index-ts"></a>
### supabase/functions/r2-presign/index.ts

**File Purpose:** Gives a signed-in user a five-minute R2 upload link for one image of up to 15 MB, under a key that carries the user's id. `upload.ts` holds the rules, `sign.ts` the signing (tests in `src/lib/r2Upload.test.ts`). R2 credentials come from Edge Function secrets. Deploy with the "Deploy Supabase function" workflow.

**Functions & Classes:** None (request handler)

---

<a name="supabase-functions-reconcile-statement-index-ts"></a>
### supabase/functions/reconcile-statement/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `parseDaysDifference` (Function)
- `normalizeAmount` (Function)
- `inferDirection` (Function)

**Function Details:**
- **`parseDaysDifference`** — Utility function for parse days difference.
- **`normalizeAmount`** — Utility function for normalize amount.
- **`inferDirection`** — Utility function for infer direction.

**Lines:** 271

---

<a name="supabase-functions-report-notification-dispatch-index-ts"></a>
### supabase/functions/report-notification-dispatch/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `getLocalComponents` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`getLocalComponents`** — Utility function for get local components.

**Lines:** 217

---

<a name="supabase-functions-send-task-reminders-index-ts"></a>
### supabase/functions/send-task-reminders/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)
- `formatInTz` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.
- **`formatInTz`** — Utility function for format in tz.

**Lines:** 250

---

<a name="supabase-functions-send-welcome-email-index-ts"></a>
### supabase/functions/send-welcome-email/index.ts

**File Purpose:** Edge function that sends the Arabic welcome email through Resend. Called by the `welcome_email_on_insert` / `welcome_email_on_confirm` triggers on `auth.users` with the Vault secret `welcome_email_secret`. Needs the `RESEND_API_KEY` secret; `APP_URL` optionally adds the open-app button.

<a name="supabase-functions-send-test-notification-index-ts"></a>
### supabase/functions/send-test-notification/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `getAllowedOrigins` (Function)
- `corsHeadersFor` (Function)

**Function Details:**
- **`getAllowedOrigins`** — Utility function for get allowed origins.
- **`corsHeadersFor`** — Utility function for cors headers for.

**Lines:** 142

---

<a name="supabase-functions-sync-inbody-config-toml"></a>
### supabase/functions/sync-inbody/config.toml

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:** None (configuration file)

**Lines:** 2

---

<a name="supabase-functions-sync-inbody-index-ts"></a>
### supabase/functions/sync-inbody/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:** None (configuration or re-export module)

**Lines:** 70

---

<a name="supabase-functions-sync-reminders-index-ts"></a>
### supabase/functions/sync-reminders/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `normalizeReminderId` (Function)
- `normalizeName` (Function)
- `parseRemindersInput` (Function)
- `dedupeRemindersById` (Function)
- `jsonResponse` (Function)
- `isValidUuid` (Function)
- `parseIso` (Function)
- `normalizeDate` (Function)
- `normalizeTime` (Function)
- `mapPriority` (Function)
- `normalizeCompleted` (Function)
- `normalizePriority` (Function)
- `getBearerToken` (Function)
- `normalizeToken` (Function)

**Function Details:**
- **`normalizeReminderId`** — Utility function for normalize reminder id.
- **`normalizeName`** — Utility function for normalize name.
- **`parseRemindersInput`** — Utility function for parse reminders input.
- **`dedupeRemindersById`** — Utility function for dedupe reminders by id.
- **`jsonResponse`** — Utility function for json response.

**Lines:** 573

---

<a name="supabase-functions-tsconfig-json"></a>
### supabase/functions/tsconfig.json

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:** None (JSON data/config)

**Lines:** 17

---

<a name="supabase-functions-upload-screentime-chronos-index-ts"></a>
### supabase/functions/upload-screentime-chronos/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `parseTimeToSeconds` (Function)
- `parseDurationToSeconds` (Function)
- `parseDateToDateString` (Function)
- `parseTimestamp` (Function)
- `buildUploadedAt` (Function)
- `toRecord` (Function)
- `firstString` (Function)
- `firstNumber` (Function)
- `getItemDurationSeconds` (Function)
- `getItemSessionCount` (Function)
- `minIso` (Function)
- `maxIso` (Function)
- `extractDomain` (Function)
- `isWebsiteItem` (Function)
- `categorizeApp` (Function)

**Function Details:**
- **`parseTimeToSeconds`** — Utility function for parse time to seconds.
- **`parseDurationToSeconds`** — Utility function for parse duration to seconds.
- **`parseDateToDateString`** — Utility function for parse date to date string.
- **`parseTimestamp`** — Utility function for parse timestamp.
- **`buildUploadedAt`** — Utility function for build uploaded at.

**Lines:** 1423

---

<a name="supabase-functions-upload-screentime-index-ts"></a>
### supabase/functions/upload-screentime/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `parseTimeToSeconds` (Function)
- `parseDurationToSeconds` (Function)
- `parseDateToDateString` (Function)
- `parseTimestamp` (Function)
- `buildUploadedAt` (Function)
- `toRecord` (Function)
- `firstString` (Function)
- `firstNumber` (Function)
- `getItemDurationSeconds` (Function)
- `getItemSessionCount` (Function)
- `minIso` (Function)
- `maxIso` (Function)
- `extractDomain` (Function)
- `isWebsiteItem` (Function)
- `uploadCategory` (from `_shared/appCategories.ts`)

**Function Details:**
- **`parseTimeToSeconds`** — Utility function for parse time to seconds.
- **`parseDurationToSeconds`** — Utility function for parse duration to seconds.
- **`parseDateToDateString`** — Utility function for parse date to date string.
- **`parseTimestamp`** — Utility function for parse timestamp.
- **`buildUploadedAt`** — Utility function for build uploaded at.

**Lines:** 1562

---

<a name="supabase-functions-upload-sleep-index-ts"></a>
### supabase/functions/upload-sleep/index.ts

**File Purpose:** Supabase Edge Function. Serverless function running on Deno for backend operations, notifications, and integrations.

**Functions & Classes:**
- `normalizeStage` (Function)
- `parseIso` (Function)
- `parseDuration` (Function)
- `fixUnquotedStrings` (Function)
- `parseFileContent` (Function)

**Function Details:**
- **`normalizeStage`** — Utility function for normalize stage.
- **`parseIso`** — Utility function for parse iso.
- **`parseDuration`** — Utility function for parse duration.
- **`fixUnquotedStrings`** — Utility function for fix unquoted strings.
- **`parseFileContent`** — Utility function for parse file content.

**Lines:** 264

---

<a name="supabase-supabase-logs--1--json"></a>
### supabase/supabase_logs (1).json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 8502

---

<a name="testing-output-json"></a>
### testing/output.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 844

---

<a name="tsconfig-app-json"></a>
### tsconfig.app.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 68

---

<a name="tsconfig-base-json"></a>
### tsconfig.base.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 26

---

<a name="tsconfig-json"></a>
### tsconfig.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 8

---

<a name="tsconfig-node-json"></a>
### tsconfig.node.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 27

---

<a name="vercel-json"></a>
### vercel.json

**File Purpose:** JSON configuration or data file. Used for settings, manifests, or structured data.

**Functions & Classes:** None (JSON data/config)

**Lines:** 11

---

<a name="vite-config-ts"></a>
### vite.config.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `platformResolvePlugin` (Function)

**Function Details:**
- **`platformResolvePlugin`** — Utility function for platform resolve plugin.

**Lines:** 339

---

<a name="vitest-config-ts"></a>
### vitest.config.ts

**File Purpose:** Source file. Part of the lifeOS application codebase.

**Functions & Classes:**
- `platformResolvePlugin` (Function)

**Function Details:**
- **`platformResolvePlugin`** — Utility function for platform resolve plugin.

**Lines:** 54

---

### iOS UI conventions (Capacitor build)

The iOS build (`pnpm build:ios`) is styled to feel native and is driven mostly from `src/index.ios.css`, which only applies in `mode=ios`, so shared screens are restyled without touching the web or desktop builds.

- **Colors:** Apple system color tokens (`systemBackground`, `secondarySystemBackground`, `separator`, `systemBlue`, `systemRed`). Accent themes tint only controls (`primary`, `accent`, `ring`), not surfaces. `dark:` utilities follow the in-app theme (`html.dark`).
- **Shape:** one radius scale (8 chips, 12 controls, 20 cards, 28 sheets). `.liquid-glass-card` is a solid grouped surface; glass is reserved for the tab bar, headers and sheets. Bordered boxes nested in cards render as plain inset fills.
- **Touch:** controls under 44pt get an invisible tap-area extension on coarse pointers (not between tightly packed controls); every button has a pressed state; hover-only controls stay visible; inputs are 16px; checkboxes render as iOS switches.
- **Text:** `font-black/extrabold` render as 700, sub-11px text renders as 11px, uppercase and wide tracking render as normal case, light-mode pastel text colors are darkened.
- **System UI:** `window.alert` is replaced by a bottom toast (`src/lib/iosToast.ts`); `LiquidTabBar` shows labels; on `/quran` the tab bar stays and `QuranDockButton` sits beside it.
- **Accessibility:** reduced motion and reduced transparency are honored globally.

### Web design system (`src/styles/tokens.web.css`, `src/components/ui/`)
Web-only foundations added during the web refurbish. `src/index.web.css` imports `tokens.web.css` and defines the class-based `dark` variant. Tokens: `bg-surface|raised|sunken`, `border-separator`, `text-ink|ink-2|ink-3`, `text-success|warning|danger`, type scale `text-caption|label|body|title|heading|display`, radii `rounded-control|card|pill`, shadows `shadow-ds|overlay`, helper classes `ds-t` (state transition), `ds-enter`, `ds-skeleton`, and `data-ds` (focus ring).

Primitives: `Button.web.tsx` (same API, token-based), `IconButton` (required `label`), `Switch`, `Segmented`, `Card` (`Card`, `SectionTitle`, `ListRow`), `EmptyState`, `Skeleton`, `Toast` (`toast.show`, `toast.error`, `toast.undoable`; mount `<Toaster />` once). `ui/cn.ts` extends tailwind-merge with the custom scale: web files that use the custom classes must import `cn` from there (the `lib/utils` `cn` treats `text-label` as a color and drops other text colors). `Toaster` is not yet mounted in `AppShell.web.tsx`.

Web-only files restyled: `AppShell.web.tsx` (desktop sidebar), `DashboardQuickView.web.tsx`, and the Habits, Tasks, Sleep, Settings, Calendar, Notes, Finance, Screentime and Azkar `.web` routes plus `CompactPrayerHabit`, `FinanceHeroCard`, `PrayerBacklog`, `DataCard`, `TaskDetailsContent` and `AppFooter` web variants. Pake falls back to these files when it has no `.pake` variant.

## Desktop Application (Tauri)

Build with `pnpm desktop:build` (needs Rust; on Linux also the WebKitGTK 4.1 development libraries). `pnpm desktop` runs it in development.

<a name="src-tauri-src-lib-rs"></a>
### src-tauri/src/lib.rs

**File Purpose:** Desktop shell (Tauri). Creates the main window (profile folder `lifeOS`, external links to the system browser, downloads to Downloads), registers plugins and the `send_notification` and `get_gnome_button_layout` commands, and hides to the tray on close.

<a name="src-tauri-src-tray-rs"></a>
### src-tauri/src/tray.rs

**File Purpose:** System tray icon and the `set_tray_visible` command.

<a name="src-tauri-src-updates-rs"></a>
### src-tauri/src/updates.rs

**File Purpose:** Startup check for a newer signed release, with an install prompt.

<a name="src-tauri-src-linux-rs"></a>
### src-tauri/src/linux.rs

**File Purpose:** GNOME button layout (read and watched) and WebKitGTK microphone and location permissions.

<a name="src-tauri-tauri-conf-json"></a>
### src-tauri/tauri.conf.json

**File Purpose:** Desktop packaging: identifier, window, installers, `lifeos://` scheme, update endpoint and public key. `tauri.release.conf.json` adds signed update artifacts.

<a name="src-lib-platform-ts"></a>
### src/lib/platform.ts

**File Purpose:** `isDesktopApp`, `appOrigin` and the hosted web origin.

<a name="src-lib-desktop-ts"></a>
### src/lib/desktop.ts

**File Purpose:** Page-side bridge to the desktop shell: open links, notifications, CORS-free fetch and `lifeos://` links.

<a name="src-lib-desktopreminders-ts"></a>
### src/lib/desktopReminders.ts

**File Purpose:** Stores whether desktop reminders are enabled.

<a name="src-components-desktop-desktopframe-tsx"></a>
### src/components/desktop/DesktopFrame.tsx

**File Purpose:** Linux title bar and resize handles around every screen (`LinuxTitleBar.tsx`, `LinuxWindowResizer.tsx`).

<a name="src-hooks-usedesktoplocalnotifications-ts"></a>
### src/hooks/useDesktopLocalNotifications.ts

**File Purpose:** Raises task, habit and event reminders while the desktop app runs.

<a name="src-hooks-usepushnotifications-desktop-ts"></a>
### src/hooks/usePushNotifications.desktop.ts

**File Purpose:** Notification settings for the desktop app (no web push).

<a name="scripts-desktop-update-manifest-mjs"></a>
### scripts/desktop-update-manifest.mjs

**File Purpose:** Writes `latest.json` for the release workflow `.github/workflows/build-desktop.yml`.

---

## Bank SMS Guardrails

<a name="supabase-functions-shared-smsguard-ts"></a>
### supabase/functions/_shared/smsGuard.ts

**File Purpose:** Pure, dependency-free SMS guardrail module shared by the `process-sms` Deno edge function, `smsParsing.ts`, `src/lib/androidSms/bankSms.ts`, `src/lib/smsModel/history.ts`, `src/lib/finance/ledger.ts`, and the Finance paste parsers (`Finance.web.tsx`, `Finance.ios.tsx`). Exports `SmsVerdict`, `normalizeSms`, `normalizeDigits`, `unreverseWords`, and `classifySms` to detect `declined`, `reversal`, `refund`, and `unreadable` (reversed Arabic) bank SMS. Covered by `src/lib/finance/smsGuard.test.ts`.

---

## Screen Time Categories, Charts & Contrast

**Smarter categorisation modules:**
- `supabase/functions/_shared/appCategories.ts`: app classifier (`classifyApp`, `uploadCategory`, `appKeys`, `categoryForDomain`, `isBrowserApp`), shared by the app and `upload-screentime`.
- `src/lib/screentimeClassify.ts` (read-time classification and the fallback from the user's own choices), `src/hooks/useAndroidAppCategories.ts` (on-device Android categories), `src/components/screentime/CategoryPickerModal.tsx`.
- `supabase/functions/_shared/merchants.ts`: merchant list, keywords and learned-rule patterns; `_shared/quickCategory.ts`: rule and brand choice for `quick-expense`.
- `src/lib/finance/learnRule.ts` (rules from corrections), `src/lib/finance/recategorize.ts` (history fetch, suggestions, guarded and reversible bulk updates), `src/components/finance/CategorySuggestions.tsx`, `useRecategorize` in `src/hooks/useFinance.ts`.
- `src/lib/suggestFromHistory.ts`: on-device guesses from the user's own labels.
- Release order: deploy the edge functions `process-sms` and `quick-expense` before shipping a client that saves learned rules; then `upload-screentime`.

<a name="src-lib-screentimecategory-ts"></a>
### src/lib/screentimeCategory.ts

**File Purpose:** `effectiveCategory` (a thin wrapper over `classifyApp` in `_shared/appCategories.ts`) and Arabic/English display labels (`categoryLabel`) for `Screentime.web.tsx` and `Screentime.ios.tsx`, unit-tested in `src/lib/screentimeCategory.test.ts`. Paired with cross-platform Recharts RTL/theme CSS rules (`src/index.web.css`, `src/index.ios.css`, `src/index.android.css`), fixed Screen Time series colors, readable Health/Sleep/Analytics charts, light-mode card/pill text contrast updates, and Focus route typography/wrapping (`src/routes/Focus.tsx`).


---

## Lockscreen Actions, Yearly Wrap, Swap Upgrades & UI Fixes (Dec 2026)

### Lockscreen Done/Skip Infrastructure
- **Database (`supabase/migrations/20261209000001_lockscreen_actions_and_habit_skip.sql`)**: Adds `habit_logs.skipped` (`NOT (completed AND skipped)`) and `perform_notification_action(p_entity, p_action, p_id, p_date, p_habit_id)` RPC.
- **Frontend (`src/lib/offlineSync.ts`, `src/lib/nativeBridge.ts`, `src/lib/iosNativeSession.ts`, `src/lib/androidNativeSession.ts`, `src/components/AndroidNotifications.tsx`, `src/hooks/useNotificationUrlAction.ts`, `src/sw.ts`, `src/hooks/useDesktopLocalNotifications.ts`)**: Registers Done/Skip/Snooze actions, skips settled (`completed`/`skipped`/`Prayed`/`Late`/`Skipped`) items, delegates Android task/habit/prayer reminders to native `AlarmManager`, mirrors iOS sessions to Keychain, and drains native action logs on resume.
- **Android (`android/app/src/main/java/com/ghassanelgendy/lifeos/`)**: `LockscreenReminderStore.java`, `LockscreenReminderScheduler.java`, `LockscreenReminderReceiver.java`, `LockscreenActionReceiver.java`, `LockscreenActionWorker.java`, `LockscreenBootReceiver.java`, `Http.java` (`getJson`/`patchJson`), and `LifeOSAndroidBridgePlugin.java`.
- **iOS (`ios/App/App/`)**: `LifeOSKeychainStore.swift`, `LifeOSNativeSession.swift`, `LifeOSLockscreenNotificationHandler.swift`, `LifeOSIosBridgePlugin.swift`, wired in `AppDelegate.swift`, `SceneDelegate.swift`, and `App.xcodeproj/project.pbxproj`.

### Yearly Wrap
- **Database (`supabase/migrations/20261209000000_analytics_yearly_wrap.sql`)**: `analytics_yearly_wrap(target_year)` RPC aggregating Tasks, Habits, Prayers (plus Qadaa & Azkar), Workouts (`set_logs` + `exercises`), and Quran (wird days, `quran_hifdh_records`, `quran_khatmah_plans`).
- **Frontend**: `src/hooks/useYearlyWrap.ts`, `src/lib/wrapHelpers.ts`, `src/lib/yearlyWrapCard.ts` (1080×1920 Canvas PNG export/share), `src/components/analytics/YearlyWrap.tsx`, `src/routes/YearlyWrap.tsx`, `src/lib/i18n/phrases/yearly-wrap.json`.

### Meal Swap & Specific Exercise Substitution + UI Fixes
- **Meals**: `src/data/mealTemplates.ts` (175 templates), `src/lib/mealGen.ts` (`generateAllMeals`, `categorizeMeal`, `toSwapPortion`), `src/components/health/MealSwapModal.tsx` (search, category chips, pagination, shuffle).
- **Workouts**: `src/data/muscles.ts` (`Region`, `areaLabel`, `SPECIFIC_MUSCLE_OPTIONS`), `src/data/exerciseDb.ts` (`groupedAlternativesFor`, `targetRegionFor`, `EXTRA` upper/lower chest staples), `src/components/health/ExerciseAlternatives.tsx`, `src/components/health/WorkoutSection.tsx`, `src/components/health/ExercisePlan.tsx`.
- **UI Fixes**: `src/components/health/TodayView.tsx` (single `Take off day` + `Change this day` symmetric row) and `src/components/BrainDumpModal.tsx` + `src/index.ios.css` (`[data-nowrap-tabs]`).

## Body measurements

- `src/components/health/Measurements.tsx`: the Measurements card on the Scans tab.
- `src/hooks/useMeasurements.ts`: reads, upserts (by user and date) and deletes `body_measurements`.
- `src/lib/measurements.ts`: the list of measures and `latestChange`.
- `supabase/migrations/20261211000000_body_measurements.sql`: table and row-level security.
