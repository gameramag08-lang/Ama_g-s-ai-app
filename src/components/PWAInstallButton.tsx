import React, {useState} from 'react';
import {Download, Laptop, Monitor, Share, Smartphone, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  onOpenInstallCenter?: () => void;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({onOpenInstallCenter}) => {
  const {isInstallable, isInstalled, isIOS, platform, install, updateAvailable, applyUpdate} =
    usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  return (
    <>
      {updateAvailable && (
        <button
          onClick={applyUpdate}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-400/30 bg-zinc-900/90 px-3.5 py-2 text-xs font-semibold text-zinc-100 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        >
          Update Ready · Reload
        </button>
      )}

      {!isInstalled && isInstallable && (
        <button
          onClick={install}
          className="silver-cta inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        >
          <Download className="w-4 h-4 shrink-0" />
          Install AMA_G AI
        </button>
      )}

      {!isInstalled && !isInstallable && isIOS && (
        <button
          onClick={() => setShowIOSGuide(true)}
          className="silver-cta inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-xs sm:text-sm font-semibold transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        >
          <Share className="w-4 h-4 shrink-0" />
          Install AMA_G AI
        </button>
      )}

      {!isInstalled && !isInstallable && !isIOS && onOpenInstallCenter && (
        <button
          onClick={onOpenInstallCenter}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-700/80 bg-zinc-900/80 px-3.5 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 hover:border-zinc-500 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
        >
          {platform === 'windows' ? (
            <Monitor className="w-4 h-4 shrink-0 text-zinc-300" />
          ) : platform === 'android' ? (
            <Smartphone className="w-4 h-4 shrink-0 text-zinc-300" />
          ) : (
            <Laptop className="w-4 h-4 shrink-0 text-zinc-300" />
          )}
          Install App
        </button>
      )}

      {showIOSGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4">
          <div className="glass-obsidian animate-modal-enter w-full max-w-md rounded-2xl p-6 space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="AMA_G AI Icon"
                  className="w-12 h-12 rounded-xl border border-zinc-700"
                />
                <div>
                  <h3 className="text-lg font-bold text-white">Install AMA_G AI on iPhone / iPad</h3>
                  <p className="text-xs text-zinc-400">Safari Standalone Home Screen App</p>
                </div>
              </div>
              <button
                onClick={() => setShowIOSGuide(false)}
                aria-label="Close installation guide"
                className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <ol className="space-y-3 text-sm text-zinc-300">
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">
                  01
                </span>
                <span>
                  Open AMA_G AI in <strong>Safari</strong> (not an in-app browser) and tap the{' '}
                  <strong className="text-white">Share</strong> icon in the bottom or top toolbar.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">
                  02
                </span>
                <span>
                  Scroll the share sheet and tap <strong className="text-white">Add to Home Screen</strong>.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="font-mono-tabular text-xs font-bold text-zinc-950 bg-zinc-200 rounded-md px-2 py-0.5 mt-0.5">
                  03
                </span>
                <span>
                  Confirm the name <strong className="text-white">AMA_G</strong> and tap{' '}
                  <strong className="text-white">Add</strong>. Launch from your Home Screen for full-screen standalone mode.
                </span>
              </li>
            </ol>

            <button
              onClick={() => setShowIOSGuide(false)}
              className="silver-cta w-full rounded-xl py-2.5 text-sm font-semibold transition cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      )}
    </>
  );
};
