import React, { useMemo } from 'react';
import { checklistProgress, renderMarkdown, toggleChecklistItem } from '@/utils/markdown';

interface MarkdownContentProps {
  text?: string | null;
  className?: string;
  /** Quando informado, os checkboxes ficam clicáveis e devolvem o texto atualizado. */
  onChange?: (nextText: string) => void;
  emptyLabel?: string;
  /** Visão pública: não mostra trechos marcados como sensíveis. */
  hideSensitive?: boolean;
}

export const ChecklistProgress: React.FC<{ text?: string | null; className?: string }> = ({ text, className }) => {
  const { done, total } = checklistProgress(text);
  if (total === 0) return null;
  return (
    <span className={className ?? 'text-[10px] text-slate-400'} title={`${done} de ${total} itens do checklist`}>
      ☑ {done}/{total}
    </span>
  );
};

export const MarkdownContent: React.FC<MarkdownContentProps> = ({ text, className = '', onChange, emptyLabel, hideSensitive }) => {
  const html = useMemo(() => renderMarkdown(text, { hideSensitive }), [text, hideSensitive]);

  if (!html) {
    return emptyLabel ? <p className="text-xs text-slate-500">{emptyLabel}</p> : null;
  }

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    if (target.tagName !== 'INPUT' || !(target as HTMLInputElement).dataset.taskIndex) return;
    e.stopPropagation();
    if (!onChange) {
      e.preventDefault();
      return;
    }
    onChange(toggleChecklistItem(text || '', Number((target as HTMLInputElement).dataset.taskIndex)));
  };

  return (
    <div
      className={`md-content ${onChange ? 'md-interactive' : ''} ${className}`}
      onClick={handleClick}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};
