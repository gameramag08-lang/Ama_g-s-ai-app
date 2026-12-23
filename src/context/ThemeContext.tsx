import React, {createContext, useContext, useEffect, useState} from 'react';
import {Moon, Sun} from 'lucide-react';

export type AppTheme = 'dark' | 'light';

const THEME_STORAGE_KEY = 'amag_theme_v1';

interface ThemeContextValue {
  theme: AppTheme;
  isLight: boolean;
  setTheme: (theme: AppTheme) => void;
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | undefined>(undefined);

function readInitialTheme(): AppTheme {
  if (typeof window === 'undefined') return 'dark';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // Ignore storage access errors in private/restricted browsers
  }
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

function applyThemeToDocument(theme: AppTheme) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.classList.toggle('dark', theme === 'dark');
  root.classList.toggle('light', theme === 'light');
  root.style.colorScheme = theme;

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  if (themeColorMeta) {
    themeColorMeta.setAttribute('content', theme === 'light' ? '#ffffff' : '#050507');
  }
  const bgMeta = document.querySelector('meta[name="background-color"]');
  if (bgMeta) {
    bgMeta.setAttribute('content', theme === 'light' ? '#ffffff' : '#050507');
  }
}

export const ThemeProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [theme, setThemeState] = useState<AppTheme>(() => readInitialTheme());

  useEffect(() => {
    applyThemeToDocument(theme);
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage write failures
    }
  }, [theme]);

  const setTheme = (next: AppTheme) => setThemeState(next);
  const toggleTheme = () => setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));

  return (
    <ThemeContext.Provider
      value={{
        theme,
        isLight: theme === 'light',
        setTheme,
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
};

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}

export const ThemeToggleButton: React.FC<{className?: string}> = ({className = ''}) => {
  const {isLight, toggleTheme} = useTheme();
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isLight ? 'Switch to Night (black) theme' : 'Switch to Day (white) theme'}
      title={isLight ? 'Night Mode (Black)' : 'Day Mode (White)'}
      className={`theme-toggle-btn inline-flex items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-900/80 px-2.5 sm:px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-800 transition whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer ${className}`}
    >
      {isLight ? (
        <>
          <Moon className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Night</span>
        </>
      ) : (
        <>
          <Sun className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Day</span>
        </>
      )}
    </button>
  );
};
