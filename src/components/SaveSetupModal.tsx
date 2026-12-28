import { useEffect, useState } from 'react';
import { AlertIcon, CloseIcon, FolderIcon } from './Icons';

export type SaveSetupMode = 'new' | 'current';

interface SaveSetupModalProps {
  isOpen: boolean;
  mode: SaveSetupMode;
  carName: string;
  carId: string;
  currentFolder?: string;
  currentFileName?: string;
  selectedTrackId: string | null;
  selectedTrackName: string | null;
  defaultFileName: string;
  defaultDescription: string;
  changedSummary: string[];
  onClose: () => void;
  onConfirmSave: (params: {
    targetFolder: string;
    fileName: string;
    description: string;
    overwrite: boolean;
  }) => Promise<{ status: 'saved' | 'already_exists'; fullPath: string; backupPath?: string }>;
}

export function SaveSetupModal({
  isOpen,
  mode,
  carName,
  carId,
  currentFolder,
  currentFileName,
  selectedTrackId,
  selectedTrackName,
  defaultFileName,
  defaultDescription,
  changedSummary,
  onClose,
  onConfirmSave,
}: SaveSetupModalProps) {
  const isCurrentMode = mode === 'current' && Boolean(currentFolder && currentFileName);

  const [targetFolder, setTargetFolder] = useState<string>(
    isCurrentMode ? (currentFolder ?? 'generic') : (selectedTrackId || 'generic'),
  );
  const [fileName, setFileName] = useState(
    isCurrentMode ? (currentFileName ?? defaultFileName) : defaultFileName,
  );
  const [description, setDescription] = useState(defaultDescription);
  const [isSaving, setIsSaving] = useState(false);
  const [conflictPath, setConflictPath] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === 'current' && currentFolder && currentFileName) {
      setTargetFolder(currentFolder);
      setFileName(currentFileName);
    } else {
      setTargetFolder(selectedTrackId || 'generic');
      setFileName(defaultFileName);
    }
    setDescription(defaultDescription);
    setConflictPath(null);
    setErrorMsg(null);
    setIsSaving(false);
  }, [
    isOpen,
    mode,
    currentFolder,
    currentFileName,
    selectedTrackId,
    defaultFileName,
    defaultDescription,
  ]);

  if (!isOpen) return null;

  const cleanFileName = fileName.trim();
  const normalizedPreview = cleanFileName
    ? cleanFileName.toLowerCase().endsWith('.ini')
      ? cleanFileName
      : `${cleanFileName}.ini`
    : 'novo_setup.ini';

  const handleSubmit = async (overwrite: boolean) => {
    if (!cleanFileName) {
      setErrorMsg('Informe um nome para o arquivo de setup.');
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      const response = await onConfirmSave({
        targetFolder,
        fileName: cleanFileName,
        description: description.trim(),
        overwrite,
      });
      if (response.status === 'already_exists') {
        setConflictPath(response.fullPath);
      } else {
        onClose();
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Erro ao salvar arquivo de setup.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-setup-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-6"
    >
      <div className="w-full max-w-xl liquid-glass rounded-card-lg p-7 bg-popover/95 flex flex-col gap-5">
        <header className="flex items-start justify-between gap-4">
          <div>
            <span className="text-label-md text-on-surface-muted">{carName}</span>
            <h2 id="save-setup-title" className="font-headline text-headline-lg text-on-surface">
              {isCurrentMode ? 'Salvar setup atual' : 'Salvar como novo setup'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="w-9 h-9 rounded-full liquid-glass-nested flex items-center justify-center text-on-surface-muted hover:text-on-surface"
          >
            <CloseIcon className="w-4 h-4" />
          </button>
        </header>

        {isCurrentMode ? (
          <div className="p-4 rounded-tile bg-coral-soft/75 border border-coral-mid/70 text-on-coral-soft flex items-start gap-3">
            <AlertIcon className="w-5 h-5 shrink-0 mt-0.5" />
            <div className="text-body-sm">
              <p className="font-semibold">
                Atualizar arquivo atual: <code className="font-mono">{targetFolder}\{normalizedPreview}</code>
              </p>
              <p className="mt-1">
                Antes de gravar, uma cópia de segurança da versão anterior será salva automaticamente em{' '}
                <code className="font-mono">_backups\{targetFolder}\</code>.
              </p>
            </div>
          </div>
        ) : (
          <>
            {/* Pasta de destino */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-on-surface">Pasta de destino</span>
              <div className="grid grid-cols-2 gap-3">
                {selectedTrackId && (
                  <button
                    type="button"
                    onClick={() => {
                      setTargetFolder(selectedTrackId);
                      setConflictPath(null);
                    }}
                    className={`p-3.5 rounded-tile text-left flex items-center gap-3 transition-colors duration-state-change ${
                      targetFolder === selectedTrackId
                        ? 'bg-coral-soft/90 border border-coral-mid text-on-coral-soft'
                        : 'liquid-glass-nested text-on-surface hover:bg-surface-subtle/75'
                    }`}
                  >
                    <FolderIcon className="w-4 h-4 shrink-0" />
                    <div className="min-w-0">
                      <p className="font-label text-label-md truncate">
                        Pista: {selectedTrackName ?? selectedTrackId}
                      </p>
                      <p className="font-mono text-[11px] opacity-75 truncate">{selectedTrackId}</p>
                    </div>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setTargetFolder('generic');
                    setConflictPath(null);
                  }}
                  className={`p-3.5 rounded-tile text-left flex items-center gap-3 transition-colors duration-state-change ${
                    targetFolder === 'generic'
                      ? 'bg-coral-soft/90 border border-coral-mid text-on-coral-soft'
                      : 'liquid-glass-nested text-on-surface hover:bg-white/80'
                  }`}
                >
                  <FolderIcon className="w-4 h-4 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-label text-label-md">Pasta generic</p>
                    <p className="font-mono text-[11px] opacity-75">Disponível em qualquer pista</p>
                  </div>
                </button>
              </div>
            </div>

            {/* Nome do arquivo */}
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-on-surface">Nome do arquivo</span>
              <input
                type="text"
                value={fileName}
                onChange={(e) => {
                  setFileName(e.target.value);
                  setConflictPath(null);
                }}
                placeholder="ex.: drift_pressao_22.ini"
                className="w-full px-4 py-2.5 rounded-full bg-control/90 border border-outline font-mono text-mono-md text-on-surface focus:outline-none focus:border-coral"
              />
              <span className="text-label-sm text-on-surface-muted font-mono truncate">
                Destino: setups\{carId}\{targetFolder}\{normalizedPreview}
              </span>
            </label>
          </>
        )}

        {/* Descrição opcional */}
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-on-surface">
            Nota do teste (gravada em [ABOUT])
          </span>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Ex.: Pressão traseira 22 psi para soltar a entrada"
            className="w-full px-4 py-2.5 rounded-full bg-control/90 border border-outline text-body-sm text-on-surface focus:outline-none focus:border-coral"
          />
        </label>

        {/* Resumo das alterações */}
        {changedSummary.length > 0 && (
          <div className="p-3.5 rounded-tile liquid-glass-nested flex flex-col gap-1.5">
            <span className="font-label text-label-sm text-on-surface-muted">
              Resumo das alterações ({changedSummary.length})
            </span>
            <ul className="text-body-sm text-on-surface flex flex-col gap-1 max-h-24 overflow-y-auto">
              {changedSummary.map((line) => (
                <li key={line} className="font-mono text-[12px]">
                  {line}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Aviso de conflito no modo novo arquivo */}
        {!isCurrentMode && conflictPath && (
          <div className="p-4 rounded-tile bg-coral-soft border border-coral-mid text-on-coral-soft flex flex-col gap-2">
            <div className="flex items-start gap-2.5">
              <AlertIcon className="w-5 h-5 shrink-0 mt-0.5" />
              <div className="text-body-sm">
                <p className="font-semibold">Já existe um setup com este nome.</p>
                <p className="mt-0.5 break-all font-mono text-[11px]">{conflictPath}</p>
                <p className="mt-1">
                  Escolha outro nome acima para criar um arquivo novo, ou confirme abaixo para
                  sobrescrever (um backup automático será guardado em <code className="font-mono">_backups/</code>).
                </p>
              </div>
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 rounded-tile bg-coral-soft text-on-coral-soft text-body-sm">
            {errorMsg}
          </div>
        )}

        <footer className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            disabled={isSaving}
            className="px-6 py-3 rounded-full liquid-glass-pill font-label text-label-lg text-on-surface hover:bg-surface-subtle/75 transition-colors"
          >
            Cancelar
          </button>

          {isCurrentMode ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSubmit(true)}
              className="px-7 py-3 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar setup atual'}
            </button>
          ) : conflictPath ? (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSubmit(true)}
              className="px-7 py-3 rounded-full bg-ink text-on-ink font-label text-label-lg hover:opacity-90 transition-opacity disabled:opacity-50"
            >
              {isSaving ? 'Sobrescrevendo...' : 'Confirmar sobrescrita (com backup)'}
            </button>
          ) : (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => void handleSubmit(false)}
              className="px-7 py-3 rounded-full bg-primary text-on-primary font-label text-label-lg shadow-[0_10px_24px_-6px_rgba(212,60,32,0.35)] hover:opacity-95 transition-opacity disabled:opacity-50"
            >
              {isSaving ? 'Salvando...' : 'Salvar novo setup'}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
