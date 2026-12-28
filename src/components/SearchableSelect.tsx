import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon, ChevronDownIcon, SearchIcon } from './Icons';

export interface SelectOption {
  id: string;
  label: string;
  subtitle?: string;
  badge?: string;
  searchTokens?: string;
}

interface SearchableSelectProps {
  label: string;
  placeholder: string;
  options: SelectOption[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  icon?: ReactNode;
  emptyText?: string;
  pillClassName?: string;
}

export function SearchableSelect({
  label,
  placeholder,
  options,
  selectedId,
  onSelect,
  icon,
  emptyText = 'Nenhum resultado encontrado',
  pillClassName = '',
}: SearchableSelectProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const containerRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.id === selectedId) ?? null,
    [options, selectedId],
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter((opt) => {
      const hay = `${opt.label} ${opt.subtitle ?? ''} ${opt.id} ${opt.searchTokens ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [options, query]);

  useEffect(() => {
    if (!isOpen) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) {
      window.setTimeout(() => inputRef.current?.focus(), 10);
    } else {
      setQuery('');
    }
  }, [isOpen]);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        className={`flex items-center gap-3 liquid-glass-pill rounded-full pl-4 pr-3.5 py-2.5 text-left hover:bg-surface-subtle/75 transition-colors duration-state-change max-w-[340px] ${pillClassName}`}
      >
        {icon && <span className="shrink-0">{icon}</span>}
        <div className="flex flex-col min-w-0">
          <span className="text-label-sm text-on-surface-muted leading-tight">{label}</span>
          <span className="font-label text-label-lg text-on-surface truncate leading-snug">
            {selectedOption ? selectedOption.label : placeholder}
          </span>
        </div>
        <ChevronDownIcon
          className={`w-4 h-4 text-on-surface-muted ml-1 shrink-0 transition-transform duration-state-change ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label={label}
          className="absolute left-0 mt-2 w-[360px] max-w-[90vw] z-50 rounded-card bg-popover/95 backdrop-blur-2xl border border-outline shadow-[0_24px_56px_-12px_rgba(0,0,0,0.22)] p-3 flex flex-col gap-2"
        >
          <div className="relative flex items-center">
            <SearchIcon className="w-4 h-4 text-on-surface-muted absolute left-3.5 pointer-events-none" />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Buscar ${label.toLowerCase()}...`}
              className="w-full pl-9 pr-3 py-2 rounded-full bg-surface-subtle/80 border border-outline text-body-sm text-on-surface placeholder:text-on-surface-muted focus:outline-none focus:border-coral"
            />
          </div>

          <div className="max-h-72 overflow-y-auto flex flex-col gap-1 pr-1">
            {filteredOptions.length === 0 ? (
              <p className="text-body-sm text-on-surface-muted text-center py-6">{emptyText}</p>
            ) : (
              filteredOptions.slice(0, 120).map((opt) => {
                const isSelected = opt.id === selectedId;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    onClick={() => {
                      onSelect(opt.id);
                      setIsOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-tile text-left transition-colors duration-state-change ${
                      isSelected
                        ? 'bg-coral-soft/85 text-on-coral-soft'
                        : 'hover:bg-surface-subtle/70 text-on-surface'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-label text-label-md truncate">{opt.label}</p>
                      {opt.subtitle && (
                        <p className="text-label-sm text-on-surface-muted truncate font-mono text-[11px]">
                          {opt.subtitle}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {opt.badge && (
                        <span className="px-2 py-0.5 rounded-full bg-surface-subtle text-on-surface-muted text-[11px] font-label">
                          {opt.badge}
                        </span>
                      )}
                      {isSelected && <CheckIcon className="w-4 h-4 text-primary" />}
                    </div>
                  </button>
                );
              })
            )}
            {filteredOptions.length > 120 && (
              <p className="text-label-sm text-on-surface-muted text-center py-2">
                Mostrando 120 de {filteredOptions.length}. Refine a busca para filtrar.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
