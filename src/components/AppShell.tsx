import type { ReactNode } from 'react';
import type { PathValidation } from '../domain/types';
import { SettingsIcon, SteeringWheelIcon } from './Icons';

export type AppRoute = 'home' | 'editor' | 'comparator' | 'settings';

interface AppShellProps {
  activeRoute: AppRoute;
  onNavigate: (route: AppRoute) => void;
  pathValidation: PathValidation | null;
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
  pathValidation,
  unsavedCount,
  children,
}: AppShellProps) {
  const pathsOk = Boolean(
    pathValidation?.gameExists &&
    pathValidation?.carsDirExists &&
    pathValidation?.setupsExists,
  );

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-surface">
      {/* Halos sutis de azul gelo e coral sob o vidro líquido */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className="absolute -top-32 -left-24 w-[640px] h-[640px] rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.55) 0%, rgba(216,238,247,0.18) 55%, transparent 75%)',
          }}
        />
        <div
          className="absolute top-16 right-[-100px] w-[560px] h-[560px] rounded-full opacity-35 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,60,0.16) 0%, rgba(255,90,60,0.04) 55%, transparent 75%)',
          }}
        />
        <div
          className="absolute bottom-[-120px] left-1/3 w-[680px] h-[520px] rounded-full opacity-45 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.45) 0%, rgba(216,238,247,0.12) 60%, transparent 78%)',
          }}
        />
        <div
          className="absolute bottom-12 right-12 w-[420px] h-[420px] rounded-full opacity-30 blur-3xl"
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,60,0.12) 0%, transparent 70%)',
          }}
        />
      </div>

      <div className="relative z-10 max-w-[1440px] mx-auto px-7 py-6 flex flex-col gap-6">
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
                      : 'px-5 py-2 rounded-full text-on-surface-muted hover:text-on-surface hover:bg-white/60 font-label text-label-lg transition-colors duration-state-change flex items-center gap-2'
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
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-2.5 px-4 py-2 rounded-full liquid-glass-pill hover:bg-white/80 transition-colors duration-state-change"
              title="Verificar caminhos do Assetto Corsa"
            >
              <span
                className={`w-2.5 h-2.5 rounded-full ${pathsOk ? 'bg-success' : 'bg-coral'
                  }`}
              />
              <span className="font-label text-label-md text-on-surface">
                {pathsOk ? 'Pastas AC conectadas' : 'Verificar caminhos'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('settings')}
              aria-label="Abrir configurações"
              className="w-11 h-11 rounded-full liquid-glass-pill text-on-surface flex items-center justify-center hover:bg-white/85 transition-colors duration-state-change"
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
