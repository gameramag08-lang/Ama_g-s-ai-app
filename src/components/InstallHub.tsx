import React, {useState} from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Monitor,
  Share,
  ShieldCheck,
  Smartphone,
  Tablet,
  X,
} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

type GuideTarget = 'windows' | 'android' | 'android_apk' | 'iphone' | 'ipad' | null;

export const InstallHub: React.FC = () => {
  const {isInstallable, isInstalled, platform, install} = usePWAInstall();
  const [activeGuide, setActiveGuide] = useState<GuideTarget>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);

  const liveUrl =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://ais-pre-bm5mbxcrdgiygzqyt6bgno-450294612609.europe-west3.run.app';

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(liveUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2500);
    } catch {
      // Clipboard unavailable
    }
  };

  return (
    <div className="space-y-8">
      {/* Hero Banner: DOWNLOAD AMA_G AI */}
      <section className="glass-obsidian rounded-3xl p-6 sm:p-8 lg:p-10 relative overflow-hidden">
        <div className="grid lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <p className="text-xs font-medium text-zinc-400">
              Official Multi-Device Release · Windows · Android · iPhone · iPad
            </p>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight silver-text-gradient [text-wrap:balance]">
              DOWNLOAD AMA_G AI
            </h1>
            <p className="text-sm sm:text-base text-zinc-300 leading-relaxed max-w-2xl">
              Run AMA_G AI as a dedicated standalone application with its own window, official black-and-silver launcher icon, splash screen, hardware camera scanning, Excel &amp; PDF exports, and offline gradebook caching.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              {isInstalled ? (
                <div className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-4 py-2.5 text-sm font-medium text-emerald-200 min-h-[44px]">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  Installed in Standalone Mode
                </div>
              ) : isInstallable ? (
                <button
                  onClick={install}
                  className="silver-cta inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  Install AMA_G AI Now
                </button>
              ) : null}

              <button
                onClick={handleCopyUrl}
                className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs sm:text-sm font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <Copy className="w-4 h-4 shrink-0 text-zinc-400" />
                {copiedUrl ? 'App Link Copied' : 'Copy App Link for Another Device'}
              </button>
            </div>
          </div>

          <div className="lg:col-span-4 flex items-center justify-start lg:justify-end gap-5">
            <div className="rounded-2xl overflow-hidden border border-zinc-700/70 bg-black w-32 h-32 sm:w-36 sm:h-36 shrink-0 shadow-2xl">
              <img
                src="/src/assets/images/amag_brand_emblem_1797459952155.jpg"
                alt="AMA_G AI Official Emblem"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <img
                src="/pwa-192x192.png"
                alt="AMA_G AI App Icon"
                className="w-14 h-14 rounded-2xl border border-zinc-700"
              />
              <div>
                <p className="text-sm font-bold text-white">AMA_G AI</p>
                <p className="text-xs text-zinc-400 font-mono-tabular">Standalone PWA</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Four Glossy Download Cards */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* 1. Windows PC (.exe) */}
        <article
          style={{'--stagger': 0} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-zinc-700/60 to-zinc-950 border border-zinc-600/50 flex items-center justify-center shrink-0">
                  <Monitor className="w-6 h-6 text-zinc-100" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Download for Windows PC (.exe)</h2>
                  <p className="text-xs text-zinc-400">Windows 10 / 11 · Chrome &amp; Microsoft Edge</p>
                </div>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              Install AMA_G AI directly on Windows to launch in its own app window, create a Desktop shortcut, pin it to your Taskbar, and work offline with Excel and PDF exports.
            </p>

            <p className="text-xs text-zinc-400">
              Desktop Installer (.exe): Coming Soon · Instant Windows App (PWA): Available Now
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
            {isInstallable && !isInstalled ? (
              <button
                onClick={install}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                Install AMA_G AI
              </button>
            ) : (
              <button
                onClick={() => setActiveGuide('windows')}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <Monitor className="w-4 h-4 shrink-0" />
                {isInstalled && platform === 'windows' ? 'Installed on Windows' : 'Install AMA_G AI'}
              </button>
            )}

            <button
              type="button"
              disabled
              aria-disabled="true"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-zinc-950/70 px-4 py-2.5 text-xs font-medium text-zinc-400 whitespace-nowrap shrink-0 min-h-[44px] cursor-not-allowed"
            >
              <Clock className="w-3.5 h-3.5 shrink-0" />
              .exe Installer · Coming Soon
            </button>
          </div>
        </article>

        {/* 2. Android (.apk) */}
        <article
          style={{'--stagger': 1} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-zinc-700/60 to-zinc-950 border border-zinc-600/50 flex items-center justify-center shrink-0">
                  <Smartphone className="w-6 h-6 text-zinc-100" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Download for Android (.apk)</h2>
                  <p className="text-xs text-zinc-400">Android Phones &amp; Tablets · Free APK &amp; Chrome App</p>
                </div>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              Install AMA_G AI right away from Chrome or package this app into a free Android .apk file with no Visa card or Play Store developer fee required.
            </p>

            <p className="text-xs text-sky-300/90">
              Instant Chrome App: Ready Now · Free .apk Builder: Ready via PWABuilder &amp; GitHub Actions
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
            {isInstallable && !isInstalled ? (
              <button
                onClick={install}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <Download className="w-4 h-4 shrink-0" />
                Install AMA_G AI
              </button>
            ) : (
              <button
                onClick={() => setActiveGuide('android')}
                className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                {isInstalled && platform === 'android' ? 'Installed on Android' : 'Install AMA_G AI'}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveGuide('android_apk')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 px-4 py-2.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 shrink-0" />
              Build Free .apk File
            </button>
          </div>
        </article>

        {/* 3. Install on iPhone */}
        <article
          style={{'--stagger': 2} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-zinc-700/60 to-zinc-950 border border-zinc-600/50 flex items-center justify-center shrink-0">
                  <Share className="w-6 h-6 text-zinc-100" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Install on iPhone</h2>
                  <p className="text-xs text-zinc-400">iOS Safari · Standalone Home Screen App</p>
                </div>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              Install AMA_G AI on your iPhone Home Screen using Safari for an app-style experience with the official 180×180 icon, obsidian splash screen, and mobile camera marks scanning.
            </p>

            <p className="text-xs text-zinc-400">
              Requires Safari on iOS · Tap Share then Add to Home Screen
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
            <button
              onClick={() => setActiveGuide('iphone')}
              className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
            >
              <Share className="w-4 h-4 shrink-0" />
              {isInstalled && platform === 'ios' ? 'Installed on iPhone' : 'Install AMA_G AI'}
            </button>

            <button
              onClick={handleCopyUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              {copiedUrl ? 'Copied Link' : 'Send to iPhone'}
            </button>
          </div>
        </article>

        {/* 4. Install on iPad */}
        <article
          style={{'--stagger': 3} as React.CSSProperties}
          className="glass-obsidian glass-interactive animate-card-enter rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-6"
        >
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-zinc-700/60 to-zinc-950 border border-zinc-600/50 flex items-center justify-center shrink-0">
                  <Tablet className="w-6 h-6 text-zinc-100" />
                </div>
                <div>
                  <h2 className="text-lg font-bold text-white">Install on iPad</h2>
                  <p className="text-xs text-zinc-400">iPadOS Safari · Full-Width Classroom Workspace</p>
                </div>
              </div>
            </div>

            <p className="text-sm text-zinc-300 leading-relaxed">
              Launch AMA_G AI from your iPad Home Screen or Dock in standalone full-screen mode with responsive split-pane tables for Excel grading and test creation.
            </p>

            <p className="text-xs text-zinc-400">
              Requires Safari on iPadOS · Tap Share in top-right toolbar
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-zinc-800/80">
            <button
              onClick={() => setActiveGuide('ipad')}
              className="silver-cta inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
            >
              <Tablet className="w-4 h-4 shrink-0" />
              Install AMA_G AI
            </button>

            <button
              onClick={handleCopyUrl}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-zinc-700 bg-zinc-900/80 px-4 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[44px] cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5 shrink-0" />
              {copiedUrl ? 'Copied Link' : 'Send to iPad'}
            </button>
          </div>
        </article>
      </section>

      {/* Security & Native Readiness Footer Strip */}
      <section className="glass-obsidian rounded-2xl p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3 max-w-3xl">
          <ShieldCheck className="w-5 h-5 text-zinc-300 shrink-0 mt-0.5" />
          <p className="text-xs text-zinc-400 leading-relaxed">
            Every installed AMA_G AI client connects securely over HTTPS, keeps Gemini API keys on the server, isolates learner data per verified teacher account, and caches only static app resources for offline reliability.
          </p>
        </div>
        <span className="text-xs font-mono-tabular text-zinc-400">
          Short Name: AMA_G · Display: Standalone
        </span>
      </section>

      {/* Interactive Device Installation Modal */}
      {activeGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="glass-obsidian animate-modal-enter w-full max-w-md rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="AMA_G AI"
                  className="w-12 h-12 rounded-xl border border-zinc-700"
                />
                <div>
                  <h3 className="text-lg font-bold text-white">
                    {activeGuide === 'windows' && 'Install AMA_G AI on Windows PC'}
                    {activeGuide === 'android' && 'Install AMA_G AI on Android'}
                    {activeGuide === 'android_apk' && 'Generate Free Android .apk'}
                    {activeGuide === 'iphone' && 'Install AMA_G AI on iPhone'}
                    {activeGuide === 'ipad' && 'Install AMA_G AI on iPad'}
                  </h3>
                  <p className="text-xs text-zinc-400">
                    {activeGuide === 'android_apk'
                      ? 'Free APK Packaging · No Visa Card Needed'
                      : 'Standalone App Installation Steps'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveGuide(null)}
                aria-label="Close guide"
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {activeGuide === 'windows' && (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">01</span>
                  <span>Open this URL in <strong className="text-white">Google Chrome</strong> or <strong className="text-white">Microsoft Edge</strong> on Windows.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">02</span>
                  <span>Click the <strong className="text-white">Install AMA_G AI</strong> icon on the right side of the browser address bar (or Menu &rarr; Apps &rarr; Install this site as an app).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">03</span>
                  <span>Right-click the AMA_G AI window icon on your Windows Taskbar and choose <strong className="text-white">Pin to taskbar</strong>.</span>
                </li>
              </ol>
            )}

            {activeGuide === 'android' && (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">01</span>
                  <span>Open this page in <strong className="text-white">Google Chrome</strong> on your Android phone or tablet.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">02</span>
                  <span>Tap the Chrome menu (<strong className="text-white">⋮</strong>) in the top-right corner and select <strong className="text-white">Install app</strong> (or <strong className="text-white">Add to Home screen</strong>).</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">03</span>
                  <span>Confirm <strong className="text-white">Install</strong> to add the AMA_G icon to your Home Screen and app drawer.</span>
                </li>
              </ol>
            )}

            {activeGuide === 'android_apk' && (
              <div className="space-y-4">
                <ol className="space-y-3 text-xs sm:text-sm text-zinc-300">
                  <li className="flex items-start gap-3">
                    <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">01</span>
                    <span>Ensure your app is published, then tap <strong className="text-white">Copy App URL</strong> below.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">02</span>
                    <span>Open <strong className="text-white">PWABuilder</strong> (free, no card required), paste your URL, and click <strong className="text-white">Package for stores &rarr; Android</strong> to download your <strong className="text-white">.apk</strong> ZIP.</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">03</span>
                    <span>Or push this project to a free GitHub repository—the included <strong className="text-white">GitHub Actions APK Builder</strong> compiles a signed <strong className="text-white">.apk</strong> automatically.</span>
                  </li>
                </ol>
                <a
                  href="https://www.pwabuilder.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 rounded-xl border border-sky-400/40 bg-sky-500/15 py-2.5 text-xs font-semibold text-sky-100 hover:bg-sky-500/25 transition"
                >
                  Open PWABuilder (Free .apk Packager)
                </a>
              </div>
            )}

            {activeGuide === 'iphone' && (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">01</span>
                  <span>Open this URL in <strong className="text-white">Safari</strong> on your iPhone.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">02</span>
                  <span>Tap the <strong className="text-white">Share</strong> button at the bottom of Safari.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">03</span>
                  <span>Scroll down, tap <strong className="text-white">Add to Home Screen</strong>, and tap <strong className="text-white">Add</strong> to install <strong className="text-white">AMA_G</strong>.</span>
                </li>
              </ol>
            )}

            {activeGuide === 'ipad' && (
              <ol className="space-y-3 text-sm text-zinc-300">
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">01</span>
                  <span>Open this URL in <strong className="text-white">Safari</strong> on your iPad.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">02</span>
                  <span>Tap the <strong className="text-white">Share</strong> icon in Safari&rsquo;s top-right toolbar.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">03</span>
                  <span>Tap <strong className="text-white">Add to Home Screen</strong> and confirm <strong className="text-white">AMA_G</strong> to pin it to your Home Screen and Dock.</span>
                </li>
              </ol>
            )}

            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={handleCopyUrl}
                className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 py-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 cursor-pointer"
              >
                {copiedUrl ? 'Link Copied' : 'Copy App URL'}
              </button>
              <button
                onClick={() => setActiveGuide(null)}
                className="silver-cta flex-1 rounded-xl py-2.5 text-xs font-semibold cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
