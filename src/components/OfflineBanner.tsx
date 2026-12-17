import React from 'react';
import {CloudOff, RefreshCw} from 'lucide-react';

interface OfflineBannerProps {
  isOnline: boolean;
  pendingCount: number;
  isSyncing: boolean;
  onSyncNow: () => void;
}

export const OfflineBanner: React.FC<OfflineBannerProps> = ({
  isOnline,
  pendingCount,
  isSyncing,
  onSyncNow,
}) => {
  if (isOnline && pendingCount === 0) return null;

  return (
    <div
      role="status"
      className={`border-b px-4 sm:px-6 py-2.5 text-xs flex flex-wrap items-center justify-between gap-3 ${
        !isOnline
          ? 'bg-amber-950/50 border-amber-500/30 text-amber-100'
          : 'bg-zinc-900/90 border-zinc-700/70 text-zinc-200'
      }`}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        {!isOnline ? (
          <CloudOff className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <RefreshCw className={`w-4 h-4 text-zinc-300 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} />
        )}
        <span className="leading-snug">
          {!isOnline ? (
            <>
              <strong className="font-semibold text-amber-200">Offline Mode:</strong> Saved classes, marks, and Excel/PDF exports continue working. Changes save locally and sync when reconnected. AI tools require internet.
            </>
          ) : (
            <>
              <strong className="font-semibold text-white">{pendingCount} offline change(s)</strong> ready to synchronise with your encrypted teacher workspace.
            </>
          )}
        </span>
      </div>

      {isOnline && pendingCount > 0 && (
        <button
          onClick={onSyncNow}
          disabled={isSyncing}
          className="silver-cta rounded-lg px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {isSyncing ? 'Synchronising...' : 'Sync Now'}
        </button>
      )}
    </div>
  );
};
