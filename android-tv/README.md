# Velvet Tabletop — Android TV Companion

Dedicated full-screen Android TV app for Velvet Tabletop powered by **Mozilla GeckoView**.

## Why GeckoView?

Many Android TVs (especially Android 9/10 models) ship with an outdated OEM-signed system WebView (e.g. Chromium 66–83) that cannot be upgraded without root and cannot render Tailwind CSS v4 (`color-mix(in oklab, ...)`). Bundling GeckoView provides a modern browser engine, up-to-date root certificates, and audible autoplay permission on any Android 8.0+ (API 26+) TV.

## Features

- Full-screen immersive TV stage with screen wake lock (`FLAG_KEEP_SCREEN_ON`)
- Scaled to 1280px CSS width so the wide TV layout (`lg:`) activates cleanly on 1080p and 4K TVs
- Automatic audible autoplay permission for BGM, SFX, and voice announcements
- D-pad spatial navigation with gold focus highlight (auto-focuses the TV stage button on the home screen) + optional remote pointer mode
- Press **Menu** (or **Back** at the root page) for quick actions: Home, Reload, Remote Pointer, Server Address, Exit

## Install & Configure via ADB

```bash
adb connect <TV_IP>:5555
adb install -r app-armv7-release.apk   # or app-arm64-release.apk for 64-bit TVs

# Launch and save your Velvet Tabletop URL permanently:
adb shell am start -n io.github.t0saki.velvettabletop.tv/.MainActivity \
  --es url "https://your-velvet-host/?mode=tv" --ez save true
```

## Build Locally

```bash
cd android-tv
gradle assembleArmv7Release assembleArm64Release
```
