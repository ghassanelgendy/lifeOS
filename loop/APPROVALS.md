# Waiting for human approval

The loop never deploys, pushes, applies migrations or touches production data. When a task needs
one of those, the agent implements everything locally and queues the action here.

Format: `- [ ] (T-xxx) what — why — exact command / SQL / dashboard step`

## Queue

- [ ] (setup) Review and merge branch `android-loop` into `main` when you're happy — the loop never pushes.
- [ ] (setup) Back up the debug keystore `~/.android/debug.keystore`. If it's lost, the next APK can't update the installed app; you'd have to uninstall it first.
