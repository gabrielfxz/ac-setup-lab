import type { ReactNode } from 'react';
import type { ThemeMode } from '../services/themeStore';
import { MoonIcon, SettingsIcon, SteeringWheelIcon, SunIcon } from './Icons';

export type AppRoute = 'home' | 'editor' | 'comparator' | 'settings';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
  unsavedCount: number;
  children: ReactNode;
}

const NAV_ITEMS: Array<{ id: AppRoute; label: string }> = [
  { id: 'home', label: 'Início' },
  { id: 'editor', label: 'Editor' },
  { id: 'comparator', label: 'Comparador' },
];

export function AppShell({
  activeRoute,
  onNavigate,
  theme,
  onToggleTheme,
  unsavedCount,
  children,
}: AppShellProps) {
  const isDark = theme === 'dark';

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-surface">
      {/* Halos sutis sob o vidro líquido (atenuados no dark mode para preservar #121212) */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-32 -left-24 w-[640px] h-[640px] rounded-full blur-3xl ${isDark ? 'opacity-15' : 'opacity-45'
            }`}
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.55) 0%, rgba(216,238,247,0.18) 55%, transparent 75%)',
          }}
        />
        <div
          className={`absolute top-16 right-[-100px] w-[560px] h-[560px] rounded-full blur-3xl ${isDark ? 'opacity-20' : 'opacity-35'
            }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,60,0.16) 0%, rgba(255,90,60,0.04) 55%, transparent 75%)',
          }}
        />
        <div
          className={`absolute bottom-[-120px] left-1/3 w-[680px] h-[520px] rounded-full blur-3xl ${isDark ? 'opacity-10' : 'opacity-45'
            }`}
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.45) 0%, rgba(216,238,247,0.12) 60%, transparent 78%)',
          }}
        />
        <div
          className={`absolute bottom-12 right-12 w-[420px] h-[420px] rounded-full blur-3xl ${isDark ? 'opacity-15' : 'opacity-30'
            }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,60,0.12) 0%, transparent 70%)',
          }}
        />
      </div>

      <div className="relative z-10 w-full px-6 py-5 flex flex-col gap-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => onNavigate('home')}
            className="flex items-center gap-3.5 text-left group focus:outline-none"
          >
            <div className="w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center shrink-0 transition-transform duration-state-change group-hover:scale-105">
              <SteeringWheelIcon className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-headline-md text-on-surface leading-tight">
                AC Setup Lab
              </span>
              <span className="text-label-md text-on-surface-muted">Drift Studio</span>
            </div>
          </button>

          <nav
            aria-label="Navegação principal"
            className="flex items-center gap-1.5 liquid-glass-pill p-1.5 rounded-full"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeRoute === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onNavigate(item.id)}
                  className={
                    isActive
                      ? 'px-5 py-2 rounded-full bg-ink text-on-ink font-label text-label-lg transition-colors duration-state-change flex items-center gap-2'
                      : 'px-5 py-2 rounded-full text-on-surface-muted hover:text-on-surface hover:bg-surface-subtle/60 font-label text-label-lg transition-colors duration-state-change flex items-center gap-2'
                  }
                >
                  <span>{item.label}</span>
                  {item.id === 'editor' && unsavedCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-coral text-white font-mono text-[11px] leading-none">
                      {unsavedCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
              title={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-full liquid-glass-pill text-on-surface hover:bg-surface-subtle/75 transition-colors duration-state-change"
            >
              {isDark ? (
                <SunIcon className="w-4 h-4 text-coral" />
              ) : (
                <MoonIcon className="w-4 h-4 text-on-surface" />
              )}
              <span className="font-label text-label-md">
                {isDark ? 'Modo claro' : 'Modo escuro'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Abrir configurações"
              aria-current={activeRoute === 'settings' ? 'page' : undefined}
              className={
                activeRoute === 'settings'
                  ? 'w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center transition-colors duration-state-change'
                  : 'w-11 h-11 rounded-full liquid-glass-pill text-on-surface flex items-center justify-center hover:bg-surface-subtle/75 transition-colors duration-state-change'
              }
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </header>

        <main className="flex flex-col gap-6 pb-8">{children}</main>
      </div>
    </div>
  );
}
