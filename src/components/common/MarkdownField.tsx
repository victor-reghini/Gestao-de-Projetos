import React, { useState } from 'react';
import { MarkdownContent } from './MarkdownContent';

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
  const tabClass = (active: boolean) =>
    `px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors ${active ? 'bg-indigo-600 text-white' : 'text-slate-400 hover:text-white hover:bg-slate-800'}`;

  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <div className="flex gap-1" role="tablist" aria-label="Modo do editor">
          <button type="button" role="tab" aria-selected={tab === 'write'} className={tabClass(tab === 'write')} onClick={() => setTab('write')}>Escrever</button>
          <button type="button" role="tab" aria-selected={tab === 'preview'} className={tabClass(tab === 'preview')} onClick={() => setTab('preview')}>Visualizar</button>
        </div>
        <span className="text-[10px] text-slate-500">Markdown · <code>- [ ]</code> cria checklist</span>
      </div>
      {tab === 'write' ? (
        <textarea
          id={id}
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
