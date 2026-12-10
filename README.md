# VΛRDEN Android Test Lab

Independent test-only branch for The City Is Silent 0.4.30. No files in main or Dune 2000 are modified. A push to this branch starts a three-device Android Emulator matrix (Android 11, 13, 15). The lab checks out main read-only and packages the game into a debug-only WebView APK, with no INTERNET permission and no production data. External networking is deliberately blocked. The 1440×3088 profile approximates S22 Ultra dimensions, not its GPU or Samsung firmware.

Reports: source commit, device details, individual screenshots, screen recording when supported, WebView exceptions, native logs, memory and frame callback samples. Input tests use Chromium touch events. A dispatched gesture is not proof of a correct game outcome. FPS is not hardware benchmarking. Network login, payments, real ads and cloud saves are intentionally not exercised. No secrets are required. Artifacts are public because the repository is public; they contain synthetic data only. No release APK is produced.

The lab runs on pushes to this branch only. GitHub's workflow_dispatch requires the workflow to exist on the default branch; we intentionally do not change main. To retest the newest main, trigger a new lab-branch push. Standard hosted Linux runners are used, not paid larger runners.
