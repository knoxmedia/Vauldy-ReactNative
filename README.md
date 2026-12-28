# Vauldy React Native

Mobile client for [Vauldy](https://github.com/knoxmedia/Vauldy) media server. Cross-platform (Android / iOS) app built with Expo and React Native.

## Features

- Server setup and JWT login
- Home with separate playback and details actions, library shortcuts and recent additions
- Three-column movie posters, music queues and a two-row mini player
- Media detail, favorites
- Video/audio playback (HLS / direct stream)
- Monthly photo galleries with swipe navigation and zoom
- PDF and Office previews, EPUB chapters, text and HTML reading with position sync
- Five interface languages with local switching and optional account sync

## Prerequisites

- Node.js 20+
- Expo CLI (`npx expo`)
- Android Studio or Xcode for device builds

## Development

```bash
cd Vauldy-ReactNative
npm install
npx expo start
```

Configure the Vauldy server URL on first launch and sign in with your server account. The default URL is `http://127.0.0.1:8200`.

The install script embeds PDF.js, JSZip and epub.js locally for the reader. If your package manager disables lifecycle scripts, run `node scripts/embed-pdfjs.mjs` before starting Expo. Rebuild an existing custom development client to include the native file sharing module.

### Language preferences

The globe on the setup and sign-in screens remembers the device language choice. A manual selection wins for that sign-in, including password retries. Later sign-ins use the account preference when available. Signing out restores the pre-login language.

Under **Profile → App language**, changes take effect immediately. **Save to account** also updates the preferred audio and subtitle languages on the current Vauldy server.

### Checks

Run `npm run typecheck` and `npm run test:ui` for static checks and regression tests. Use a device and a test server to verify native media playback, gesture handling, document conversion and system file sharing.

### Run on a physical device (recommended, no Android SDK)

1. Install **Expo Go** on your phone ([Android](https://play.google.com/store/apps/details?id=host.exp.exponent) / [iOS](https://apps.apple.com/app/expo-go/id982107779))
2. Run `npx expo start` and scan the QR code in the terminal
3. Phone and PC must be on the same LAN; use the server LAN IP (not `127.0.0.1`) in the app setup screen

### Run on Android emulator (requires Android Studio)

1. Install [Android Studio](https://developer.android.com/studio) with Android SDK
2. Set environment variable (PowerShell, adjust path if needed):

```powershell
[System.Environment]::SetEnvironmentVariable("ANDROID_HOME", "$env:LOCALAPPDATA\Android\Sdk", "User")
```

3. Restart the terminal, then press `a` in the Expo CLI or run `npx expo run:android`

> **Note:** Pressing `a` without Android SDK installed will fail. Use Expo Go (QR code) instead.

## Project layout

```
app/           Expo Router screens
src/api/       Vauldy REST client
src/components/ Shared UI
src/constants/ Theme (aligned with Vauldy Web)
src/i18n/      zh-CN / zh-TW / en / ja / ko
src/lib/       Media helpers and document viewers
src/store/     Auth & server config (Zustand)
doc/           Requirements specification
```

## Related

- Main server: [knoxmedia/Vauldy](https://github.com/knoxmedia/Vauldy)
- Requirements: `doc/移动终端需求规格书.md`
