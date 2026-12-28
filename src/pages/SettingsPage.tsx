import { useEffect, useState } from 'react';
import { RefreshIcon, SearchIcon } from '../components/Icons';
import { PathConfigFields } from '../components/PathConfigFields';
import type { AppPaths, PathValidation } from '../domain/types';
import { isTauriRuntime, storageAdapter } from '../services/storageAdapter';

interface SettingsPageProps {
  paths: AppPaths;
  validation: PathValidation | null;
  isReloading: boolean;
  onSavePaths: (nextPaths: AppPaths) => Promise<void>;
  onReopenOnboarding: () => void;
}

export function SettingsPage({
  paths,
  validation,
  isReloading,
  onSavePaths,
  onReopenOnboarding,
}: SettingsPageProps) {
  const [draft, setDraft] = useState<AppPaths>(paths);
  const [liveValidation, setLiveValidation] = useState<PathValidation | null>(validation);
  const [isDetecting, setIsDetecting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    setDraft(paths);
  }, [paths]);

  useEffect(() => {
    setLiveValidation(validation);
  }, [validation]);

  useEffect(() => {
    if (!isTauriRuntime()) return;
    let cancelled = false;
    const timer = window.setTimeout(() => {
      storageAdapter
        .validatePaths(draft)
        .then((res) => {
          if (!cancelled) setLiveValidation(res);
        })
        .catch(() => {
          // mantém última validação
        });
    }, 150);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [draft]);

  const handlePickDirectory = async (field: keyof AppPaths, title: string) => {
    setNotice(null);
    const picked = await storageAdapter.pickDirectory(title, draft[field]);
    if (picked) {
      setDraft((prev) => ({ ...prev, [field]: picked }));
    }
  };

  const handleAutoDetect = async () => {
    setIsDetecting(true);
    setNotice(null);
    try {
      const detected = await storageAdapter.detectDefaultPaths();
      setDraft((prev) => ({
        gamePath: detected.gamePath ?? prev.gamePath,
        setupsPath: detected.setupsPath ?? prev.setupsPath,
        telemetryPath: detected.telemetryPath ?? prev.telemetryPath,
      }));
      const foundAny = Boolean(detected.gamePath || detected.setupsPath || detected.telemetryPath);
      setNotice(
        foundAny
          ? 'Pastas detectadas neste PC preenchidas acima. Clique em "Salvar e recarregar catálogo" para aplicar.'
          : 'Nenhuma pasta encontrada automaticamente neste PC. Use "Procurar pasta..." para selecionar manualmente.',
      );
    } finally {
      setIsDetecting(false);
    }
  };

  const canSave = Boolean(
    liveValidation?.gameExists &&
      liveValidation?.carsDirExists &&
      liveValidation?.setupsExists,
  );

  const handleApply = async () => {
    setNotice(null);
    await onSavePaths(draft);
    setNotice('Caminhos salvos e catálogo recarregado.');
  };

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <section className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <span className="text-label-md text-on-surface-muted">
            Fontes de dados locais neste computador (somente leitura no jogo; escrita apenas na pasta de setups)
          </span>
          <h1 className="font-display text-display-xl text-on-surface">Configurações</h1>
        </div>

        <button
          type="button"
          onClick={onReopenOnboarding}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full liquid-glass-pill font-label text-label-md text-on-surface hover:bg-surface-subtle/75 transition-colors"
        >
          <RefreshIcon className="w-4 h-4" />
          <span>Abrir assistente inicial</span>
        </button>
      </section>

      <article className="liquid-glass rounded-card-lg p-7 flex flex-col gap-6">
        <PathConfigFields
          paths={draft}
          validation={liveValidation}
          onChange={setDraft}
          onPickDirectory={handlePickDirectory}
        />

        {notice && (
          <div className="p-3.5 rounded-tile bg-success-soft text-on-success-soft text-body-sm font-medium">
            {notice}
          </div>
        )}

        <footer className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-outline">
          <button
            type="button"
            onClick={() => void handleAutoDetect()}
            disabled={isReloading || isDetecting || !isTauriRuntime()}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-ink text-on-ink font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-45"
          >
            <SearchIcon className="w-4 h-4" />
            <span>{isDetecting ? 'Detectando...' : 'Detectar neste PC'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleApply()}
            disabled={isReloading || (isTauriRuntime() && !canSave)}
            className="inline-flex items-center gap-2 px-8 py-3.5 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity disabled:opacity-45"
          >
            <span>
              {isReloading ? 'Validando e recarregando...' : 'Salvar e recarregar catálogo'}
            </span>
          </button>
        </footer>
      </article>
    </div>
  );
}
