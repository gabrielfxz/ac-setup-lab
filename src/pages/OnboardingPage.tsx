import { useEffect, useState } from 'react';
import {
  AlertIcon,
  ArrowRightIcon,
  MoonIcon,
  SearchIcon,
  SteeringWheelIcon,
  SunIcon,
} from '../components/Icons';
import { PathConfigFields } from '../components/PathConfigFields';
import type { AppPaths, PathValidation } from '../domain/types';
import { isTauriRuntime, storageAdapter } from '../services/storageAdapter';
import type { ThemeMode } from '../services/themeStore';

interface OnboardingPageProps {
  initialPaths: AppPaths;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onCompleteSetup: (paths: AppPaths) => Promise<void>;
}

export function OnboardingPage({
  initialPaths,
  theme,
  onToggleTheme,
  onCompleteSetup,
}: OnboardingPageProps) {
  const isDark = theme === 'dark';
  const [draft, setDraft] = useState<AppPaths>(initialPaths);
  const [validation, setValidation] = useState<PathValidation | null>(null);
  const [isDetecting, setIsDetecting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [detectMessage, setDetectMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Validação ao vivo sempre que os caminhos mudam
  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      storageAdapter
        .validatePaths(draft)
        .then((res) => {
          if (!cancelled) setValidation(res);
        })
        .catch(() => {
          if (!cancelled) setValidation(null);
        });
    }, 120);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft]);

  const handlePickDirectory = async (field: keyof AppPaths, title: string) => {
    setErrorMsg(null);
    try {
      const picked = await storageAdapter.pickDirectory(title, draft[field]);
      if (picked) {
        setDraft((prev) => ({ ...prev, [field]: picked }));
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível abrir o seletor de pastas.');
    }
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    setDetectMessage(null);
    setErrorMsg(null);
    try {
      const detected = await storageAdapter.detectDefaultPaths();
      const foundLabels: string[] = [];

      setDraft((prev) => ({
        gamePath: detected.gamePath ?? prev.gamePath,
        setupsPath: detected.setupsPath ?? prev.setupsPath,
        telemetryPath: detected.telemetryPath ?? prev.telemetryPath,
      }));

      if (detected.gamePath) foundLabels.push('jogo');
      if (detected.setupsPath) foundLabels.push('setups');
      if (detected.telemetryPath) foundLabels.push('telemetria');

      if (foundLabels.length > 0) {
        setDetectMessage(
          `Detectamos automaticamente: ${foundLabels.join(', ')}. Revise os caminhos abaixo antes de continuar.`,
        );
      } else {
        setDetectMessage(
          'Nenhuma pasta padrão encontrada automaticamente neste PC. Selecione cada pasta usando o botão "Procurar pasta...".',
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha na detecção automática.');
    } finally {
      setIsDetecting(false);
    }
  };

  const canProceed = Boolean(
    validation?.gameExists &&
      validation?.carsDirExists &&
      validation?.setupsExists,
  );

  const handleConfirm = async () => {
    if (!canProceed) return;
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      await onCompleteSetup(draft);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Não foi possível concluir a configuração.');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen w-full relative overflow-x-hidden bg-surface flex items-center justify-center px-6 py-5">
      {/* Halos sutis do design v2 Liquid Glass */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden="true">
        <div
          className={`absolute -top-32 -left-24 w-[640px] h-[640px] rounded-full blur-3xl ${
            isDark ? 'opacity-15' : 'opacity-45'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.55) 0%, rgba(216,238,247,0.18) 55%, transparent 75%)',
          }}
        />
        <div
          className={`absolute top-16 right-[-100px] w-[560px] h-[560px] rounded-full blur-3xl ${
            isDark ? 'opacity-20' : 'opacity-35'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(255,90,60,0.16) 0%, rgba(255,90,60,0.04) 55%, transparent 75%)',
          }}
        />
        <div
          className={`absolute bottom-[-120px] left-1/3 w-[680px] h-[520px] rounded-full blur-3xl ${
            isDark ? 'opacity-10' : 'opacity-45'
          }`}
          style={{
            background:
              'radial-gradient(circle, rgba(191,227,242,0.45) 0%, rgba(216,238,247,0.12) 60%, transparent 78%)',
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-4xl flex flex-col gap-4">
        {/* Marca */}
        <header className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-full bg-ink text-on-ink flex items-center justify-center shrink-0">
              <SteeringWheelIcon className="w-5 h-5" />
            </div>
            <div className="flex flex-col">
              <span className="font-headline text-headline-md text-on-surface leading-tight">
                AC Setup Lab
              </span>
              <span className="text-label-md text-on-surface-muted">Configuração inicial</span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="px-4 py-1.5 rounded-full liquid-glass-pill font-label text-label-md text-on-surface-muted">
              Passo único · Pastas deste PC
            </span>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Alternar para modo claro' : 'Alternar para modo escuro'}
              className="flex items-center gap-2 px-4 py-2 rounded-full liquid-glass-pill text-on-surface hover:bg-surface-subtle/75 transition-colors"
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
          </div>
        </header>

        {/* Título */}
        <section className="flex flex-col gap-1">
          <h1 className="font-display text-display-lg text-on-surface text-balance">
            Onde estão as pastas do seu Assetto Corsa?
          </h1>
          <p className="text-body-md text-on-surface-muted text-pretty">
            Cada computador instala o jogo e os documentos em um lugar diferente. Indique abaixo
            onde estão as pastas necessárias — você poderá alterar tudo depois na aba Configurações.
          </p>
        </section>

        {!isTauriRuntime() && (
          <div className="p-4 rounded-card bg-coral-soft border border-coral-mid text-on-coral-soft flex items-center gap-3 text-body-sm">
            <AlertIcon className="w-5 h-5 shrink-0" />
            <span>
              Esta janela está aberta no navegador comum. Execute o app desktop via{' '}
              <code className="font-mono">npm run tauri:dev</code> ou{' '}
              <code className="font-mono">ac-setup-lab.exe</code> para selecionar pastas reais.
            </span>
          </div>
        )}

        {/* Card principal Liquid Glass */}
        <article className="liquid-glass rounded-card-lg p-6 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-outline">
            <div>
              <h2 className="font-headline text-headline-md text-on-surface">
                Pastas do simulador
              </h2>
              <p className="text-body-sm text-on-surface-muted">
                Escolha manualmente ou tente detectar as pastas comuns do Steam e Documentos.
              </p>
            </div>

            <button
              type="button"
              onClick={() => void handleAutoDetect()}
              disabled={isDetecting || !isTauriRuntime()}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-ink text-on-ink font-label text-label-md hover:opacity-90 transition-opacity disabled:opacity-45"
            >
              <SearchIcon className="w-4 h-4" />
              <span>{isDetecting ? 'Procurando...' : 'Detectar neste PC'}</span>
            </button>
          </div>

          {detectMessage && (
            <div className="p-3.5 rounded-tile liquid-glass-nested text-body-sm text-on-surface">
              {detectMessage}
            </div>
          )}

          <PathConfigFields
            paths={draft}
            validation={validation}
            onChange={setDraft}
            onPickDirectory={handlePickDirectory}
          />

          {errorMsg && (
            <div className="p-3.5 rounded-tile bg-coral-soft text-on-coral-soft text-body-sm">
              {errorMsg}
            </div>
          )}

          <footer className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-outline">
            <p className="text-body-sm text-on-surface-muted">
              {canProceed
                ? 'Pastas obrigatórias validadas. Tudo pronto para carregar seu catálogo.'
                : 'Informe uma pasta válida do Assetto Corsa (com content\\cars) e a pasta de setups.'}
            </p>

            <button
              type="button"
              onClick={() => void handleConfirm()}
              disabled={!canProceed || isSubmitting}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity disabled:opacity-45"
            >
              <span>{isSubmitting ? 'Carregando catálogo...' : 'Salvar e iniciar'}</span>
              <ArrowRightIcon className="w-4 h-4" />
            </button>
          </footer>
        </article>
      </div>
    </div>
  );
}
