# AMA_G AI — Production Release, Multi-Device Install & Native Packaging

## Live Application URL
- **Shared Production URL**: https://ais-pre-bm5mbxcrdgiygzqyt6bgno-450294612609.europe-west3.run.app

## 1. Progressive Web App Installation
- **Windows PC (Chrome / Edge)**: Open the live URL, click **Install AMA_G AI** in the top navigation bar (or the address bar install icon), confirm **Install**, and pin AMA_G AI to the taskbar or desktop.
- **Android (Chrome)**: Open the live URL in Google Chrome, tap **Install AMA_G AI** (or Chrome Menu -> **Install app**). Launches in standalone full-screen mode with camera scanning and `.xlsx`/`.pdf` download support.
- **iPhone & iPad (Safari)**: Open the live URL in Safari, tap **Share** -> **Add to Home Screen** -> **Add**. Uses `apple-touch-icon.png` (180x180) and black-translucent standalone launch.

## 2. Production Web Deployment
1. Set `GEMINI_API_KEY` in the server environment (via AI Studio **Settings > Secrets** or Cloud Run environment variables).
2. Build static assets and bundle:
   ```bash
   npm install
   npm run build
   ```
3. Start the production Express server on port `3000` (or `PORT`):
   ```bash
   NODE_ENV=production npm start
   ```

## 3. Free Android APK Packaging (Zero Card Required)
Google Sign-In inside standard WebViews is blocked by Google OAuth security rules, so the recommended Android `.apk` packaging method is **Trusted Web Activity (TWA)**, which runs Chrome natively and keeps Google Sign-In, camera scanning, microphone capture, and all `/api/*` AI tools working.

### Option A: PWABuilder (60 Seconds, No Code Needed)
1. Publish your app so the live HTTPS URL serves `/manifest.webmanifest`.
2. Open `https://www.pwabuilder.com/` and paste your live URL.
3. Click **Package for stores** -> **Android** -> download the ZIP containing your installable `.apk`.

### Option B: Automated GitHub Actions APK Build
This repository includes `twa-manifest.json` and `.github/workflows/build-android-apk.yml`. Pushing to GitHub automatically compiles `app-release-signed.apk` on free GitHub Actions runners (no Android Studio or Visa card needed).

## 4. Native Windows Desktop Installer (.exe) (Electron)
The repository includes `electron/main.cjs` and `electron-builder.json` preconfigured for a Windows NSIS installer:
```bash
npm run build
npm install -D electron electron-builder
npx electron-builder --win --config electron-builder.json
```
