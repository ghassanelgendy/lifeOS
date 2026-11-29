# R8 rules for the release build. Capacitor, AndroidX and WorkManager ship their own consumer rules;
# these cover what is found by name or reflection in this app.

# Readable stack traces from release crashes.
-keepattributes SourceFile,LineNumberTable,*Annotation*

# Capacitor plugins are loaded by class name (assets/capacitor.plugins.json) and their methods are
# called by reflection.
-keep @com.getcapacitor.annotation.CapacitorPlugin class * { *; }
-keep class * extends com.getcapacitor.Plugin { *; }

# The app's own code is small. WorkManager stores worker class names on the device, so they must not
# change between releases.
-keep class com.ghassanelgendy.lifeos.** { *; }

# Plugins whose helper classes may be created reflectively: the OTA updater, and the launcher badge
# library behind @capawesome/capacitor-badge (instantiates one class per launcher).
-keep class ee.forgr.capacitor_updater.** { *; }
-keep class me.leolin.shortcutbadger.** { *; }
