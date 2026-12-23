import { marked } from 'marked';
import DOMPurify from 'dompurify';
import { markSensitiveForDisplay, redactSensitive } from './sensitive';

/**
 * Markdown compartilhado (atividades, ideias, projetos).
 * - GFM: títulos, listas, tabelas, código, links e checklists (`- [ ]` / `- [x]`).
 * - A saída SEMPRE passa pelo DOMPurify; HTML cru digitado pelo usuário não é executado.
 * - Cada checkbox recebe `data-task-index` (ordem no texto) para permitir marcar no próprio texto.
 */

marked.setOptions({ gfm: true, breaks: true });

const CHECKLIST_LINE = /^(\s*(?:[-*+]|\d+[.)])\s+)\[([ xX])\](\s)/;

/** Linhas de checklist fora de blocos de código cercados. */
function mapChecklistLines(text: string, fn: (match: RegExpMatchArray, index: number) => string | null): string {
  let inFence = false;
  let counter = 0;
  return text
    .split('\n')
    .map(line => {
      if (/^\s*(```|~~~)/.test(line)) inFence = !inFence;
      if (inFence) return line;
      const m = line.match(CHECKLIST_LINE);
      if (!m) return line;
      const replaced = fn(m, counter++);
      return replaced === null ? line : replaced + line.slice(m[0].length);
    })
    .join('\n');
}

export function checklistProgress(text: string | undefined | null): { done: number; total: number } {
  let done = 0;
  let total = 0;
  mapChecklistLines(text || '', m => {
    total++;
    if (m[2].toLowerCase() === 'x') done++;
    return null;
  });
  return { done, total };
}

/** Marca/desmarca o N-ésimo item de checklist do texto (retorna o novo texto). */
export function toggleChecklistItem(text: string, index: number): string {
  return mapChecklistLines(text || '', (m, i) => {
    if (i !== index) return null;
    const next = m[2].toLowerCase() === 'x' ? ' ' : 'x';
    return `${m[1]}[${next}]${m[3]}`;
  });
}

let hooked = false;
function ensureSanitizerHooks() {
  if (hooked) return;
  hooked = true;
  DOMPurify.addHook('afterSanitizeAttributes', node => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank');
      node.setAttribute('rel', 'noopener noreferrer nofollow');
    }
  });
}

export interface RenderOptions {
  /** Esconde trechos sensíveis (visão pública / sem login). O servidor já os omite; isto é a segunda barreira. */
  hideSensitive?: boolean;
}

export function renderMarkdown(text: string | undefined | null, options: RenderOptions = {}): string {
  const prepared = options.hideSensitive ? redactSensitive(text) : markSensitiveForDisplay(text || '');
  const source = prepared.trim();
  if (!source) return '';
  ensureSanitizerHooks();

  let index = 0;
  const raw = marked.parse(source, { async: false }) as string;
  // marked emite <input disabled type="checkbox"> para itens de tarefa; numeramos e liberamos o clique.
  const numbered = raw.replace(/<input\s+(checked=""\s+)?disabled=""\s+type="checkbox"\s*>/g, (_m, checked) =>
    `<input type="checkbox" class="md-check" data-task-index="${index++}" ${checked ? 'checked ' : ''}>`
  );

  return DOMPurify.sanitize(numbered, {
    ADD_ATTR: ['data-task-index', 'target', 'data-label'],
    FORBID_TAGS: ['style', 'form', 'textarea', 'select', 'button'],
    FORBID_ATTR: ['style']
  });
}

/** Texto puro (sem marcação) para prévias de uma linha. */
export function markdownToPlainText(text: string | undefined | null): string {
  return redactSensitive(text)
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*(?:[-*+]|\d+[.)])\s+\[[ xX]\]\s+/gm, '')
    .replace(/^\s{0,3}#{1,6}\s+/gm, '')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~>]+/g, '')
    .replace(/^\s*[-+]\s+/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
