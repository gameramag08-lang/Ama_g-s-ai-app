# AMA_G AI — Production Release, Multi-Device Install & Native Packaging

## Live Application URL
- **Shared Production URL**: https://ais-pre-bm5mbxcrdgiygzqyt6bgno-450294612609.europe-west3.run.app

## 1. Progressive Web App Installation
- **Windows PC (Chrome / Edge)**: Open the live URL, click **Install AMA_G AI** in the top navigation bar (or the address bar install icon), confirm **Install**, and pin AMA_G AI to the taskbar or desktop.
- **Android (Chrome)**: Open the live URL in Google Chrome, tap **Install AMA_G AI** (or Chrome Menu -> **Install app**). Launches in standalone full-screen mode with camera scanning and `.xlsx`/`.pdf` download support.
- **iPhone & iPad (Safari)**: Open the live URL in Safari, tap **Share** -> **Add to Home Screen** -> **Add**. Uses `apple-touch-icon.png` (180x180) and black-translucent standalone launch.

## 2. Free Production Hosting Without a Visa / Credit Card (Render + GitHub)
If Google Cloud Publish asks for a billing card, you can host AMA_G AI completely free with no card required:
1. Export/push this project to a free **GitHub** account using the **GitHub** button in AI Studio.
2. Create a free account at **Render.com** (no credit card required for Free Web Services), choose **New → Blueprint** (or **Web Service**) and connect your GitHub repository (`render.yaml` is preconfigured).
3. In Render's **Environment** settings, add your `GEMINI_API_KEY`.
4. Open **Firebase Console → Authentication → Settings → Authorized domains** and add your Render domain (e.g. `ama-g-ai.onrender.com`) so Google Sign-In works seamlessly.

## 3. Free Android APK Packaging (Zero Card Required)
Once your live Render (or any HTTPS) URL is up:
### Option A: Automated GitHub Actions APK Build
1. In your GitHub repo, open **Actions → Build AMA_G AI Android APK → Run workflow**.
2. Enter your Render domain (e.g. `ama-g-ai.onrender.com`) in **app_host** and run.
3. Download **`AMA_G-AI-Android-APK`** containing `app-release-signed.apk` and install it on Android.

### Option B: PWABuilder (No Code Needed)
Open `https://www.pwabuilder.com/`, paste your live HTTPS URL, and click **Package for stores → Android** to download your installable `.apk` ZIP.

## 4. Native Windows Desktop Installer (.exe) (Electron NSIS)
### Option A: Automated GitHub Actions Build (Free, Zero Card)
1. Push your project to **GitHub** and open **Actions → Build AMA_G AI Windows EXE → Run workflow**.
2. Optionally enter your live Render HTTPS URL (e.g. `https://ama-g-ai.onrender.com`) in **app_url** and run.
3. Download the **`AMA_G-AI-Windows-EXE`** artifact containing **`AMA_G-AI-Setup-1.0.0.exe`** and double-click to install on Windows 10/11 (creates Desktop and Start Menu shortcuts).

### Option B: Build Locally on Windows
The repository includes `electron/main.cjs` and `electron-builder.json` preconfigured for a Windows NSIS installer:
```bash
npm run build
npm install --no-save electron electron-builder
npx electron-builder --win --config electron-builder.json --publish never
```
