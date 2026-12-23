import React, { useRef, useState } from 'react';
import { Lock } from 'lucide-react';
import { MarkdownContent } from './MarkdownContent';
import { wrapSensitive } from '@/utils/sensitive';

interface MarkdownFieldProps {
  id: string;
  value: string;
  onChange: (next: string) => void;
  rows?: number;
  placeholder?: string;
  required?: boolean;
}

/** Textarea com abas Escrever/Visualizar. Na visualização os checklists podem ser marcados. */
export const MarkdownField: React.FC<MarkdownFieldProps> = ({ id, value, onChange, rows = 4, placeholder, required }) => {
  const [tab, setTab] = useState<'write' | 'preview'>('write');
  const areaRef = useRef<HTMLTextAreaElement>(null);

  const markSensitive = () => {
    const el = areaRef.current;
    const start = el?.selectionStart ?? value.length;
    const end = el?.selectionEnd ?? value.length;
    const wrapped = wrapSensitive(value.slice(start, end));
    onChange(value.slice(0, start) + wrapped + value.slice(end));
    requestAnimationFrame(() => { el?.focus(); el?.setSelectionRange(start + wrapped.length, start + wrapped.length); });
  };
  const tabClass = (active: boolean) =>
    `px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex gap-1" role="tablist" aria-label="Modo do editor">
          <button type="button" role="tab" aria-selected={tab === 'write'} className={tabClass(tab === 'write')} onClick={() => setTab('write')}>Escrever</button>
          <button type="button" role="tab" aria-selected={tab === 'preview'} className={tabClass(tab === 'preview')} onClick={() => setTab('preview')}>Visualizar</button>
        </div>
        <div className="flex items-center gap-2">
          {tab === 'write' && (
            <button
              type="button"
              onClick={markSensitive}
              className="flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded-md text-amber-300 hover:bg-amber-500/10"
              title="Marca o trecho selecionado como sensível: só você e os membros do projeto veem; visitantes nunca recebem. Notação: :::sensivel … ::: ou [[sensivel: texto]]"
            >
              <Lock className="w-3 h-3" /> Sensível
            </button>
          )}
          <span className="text-[10px] text-slate-500 hidden sm:inline">Markdown · <code>- [ ]</code> checklist</span>
        </div>
      </div>
      {tab === 'write' ? (
        <textarea
          id={id}
          ref={areaRef}
          rows={rows}
          required={required}
          placeholder={placeholder}
          value={value}
          onChange={e => onChange(e.target.value)}
          className="textarea text-sm"
        />
      ) : (
        <div className="textarea text-sm min-h-[6rem]" data-testid={`${id}-preview`}>
          <MarkdownContent text={value} onChange={onChange} emptyLabel="Nada para visualizar." />
        </div>
      )}
    </div>
  );
};
