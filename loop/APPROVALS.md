# Waiting for human approval

The loop never deploys, pushes, applies migrations or touches production data. When a task needs
one of those, the agent implements everything locally and queues the action here.

Format: `- [ ] (T-xxx) what — why — exact command / SQL / dashboard step`

## Queue

- [ ] (setup) Review and merge branch `android-loop` into `main` when you're happy — the loop never pushes.
- [ ] (setup) Back up the debug keystore `~/.android/debug.keystore`. If it's lost, the next APK can't update the installed app; you'd have to uninstall it first.
- [ ] (T-002) Allow the Android OAuth return URL — Google sign-in in the APK redirects to `lifeos://auth/callback`. If that URL isn't on Supabase's allowlist, Supabase falls back to the Site URL and the user ends up on the website instead of back in the app — Supabase dashboard → Authentication → URL Configuration → Redirect URLs → add `lifeos://auth/callback` (skip if it's already there for iOS). Then test on a device: tap "Continue with Google", pick an account, and check the app opens on /dashboard.
