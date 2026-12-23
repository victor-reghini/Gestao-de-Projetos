/**
 * Textos sensíveis dentro de campos de texto (descrição de atividade/projeto/ideia, notas…).
 *
 * Notação:
 *   :::sensivel            bloco (várias linhas) — termina em ":::" sozinho na linha
 *   ...
 *   :::
 *
 *   [[sensivel: texto]]    trecho dentro de uma frase
 *
 * Quem não pode ver (visitante público, usuário sem vínculo com o projeto) nunca recebe esses trechos:
 * o servidor os remove da resposta (ver sensitiveAccess.ts). Isto NÃO é criptografia: o texto fica
 * em claro no banco e aparece normalmente para o dono e membros.
 *
 * Falha fechada: bloco sem ":::" de fechamento esconde até o fim do texto; "[[sensivel:" sem "]]"
 * esconde até o fim da linha.
 */

const BLOCK_OPEN = /^[ \t]*:::[ \t]*sens[ií]vel[ \t]*$/i;
const BLOCK_CLOSE = /^[ \t]*:::[ \t]*$/;
const INLINE = /\[\[[ \t]*sens[ií]vel[ \t]*:([^\]\n]*(?:\](?!\])[^\]\n]*)*)(?:\]\]|$)/gim;
const HAS_MARKER = /sens[ií]vel/i;

/** Pré-filtro barato (sem falso negativo, inclusive com \u00ed escapado em JSON). */
export const mayContainSensitive = (text: string | null | undefined): boolean => Boolean(text) && /sens(?:[ií]|\\u00ed)vel/i.test(text!);

export function containsSensitive(text: string | null | undefined): boolean {
  if (!text || !HAS_MARKER.test(text)) return false;
  return text.split('\n').some(l => BLOCK_OPEN.test(l)) || new RegExp(INLINE.source, 'im').test(text);
}

export type SensitiveSegment = { kind: 'text' | 'sensitive'; text: string; inline?: boolean };

/** Divide o texto em trechos normais e sensíveis (blocos de várias linhas; inline tratado por linha). */
function splitBlocks(text: string): Array<{ sensitive: boolean; lines: string[] }> {
  const out: Array<{ sensitive: boolean; lines: string[] }> = [];
  let current: { sensitive: boolean; lines: string[] } = { sensitive: false, lines: [] };
  for (const line of text.split('\n')) {
    if (!current.sensitive && BLOCK_OPEN.test(line)) {
      out.push(current);
      current = { sensitive: true, lines: [] };
    } else if (current.sensitive && BLOCK_CLOSE.test(line)) {
      out.push(current);
      current = { sensitive: false, lines: [] };
    } else {
      current.lines.push(line);
    }
  }
  out.push(current);
  return out.filter(b => b.sensitive || b.lines.length > 0);
}

/** Remove todos os trechos sensíveis (usado no servidor e nas visões públicas). */
export function redactSensitive(text: string | null | undefined): string {
  if (!text) return text ?? '';
  if (!containsSensitive(text)) return text;
  const kept = splitBlocks(text)
    .filter(b => !b.sensitive)
    .map(b => b.lines.join('\n').replace(INLINE, ''))
    .join('\n');
  return kept.replace(/[ \t]+$/gm, '').replace(/\n{3,}/g, '\n\n').trim();
}

/**
 * Converte a notação em HTML marcado (para quem PODE ver), antes do markdown.
 * Blocos viram <div class="md-sensitive">; trechos viram <span class="md-sensitive-inline">.
 */
export function markSensitiveForDisplay(text: string): string {
  if (!containsSensitive(text)) return text;
  return splitBlocks(text)
    .map(b => {
      const body = b.lines.join('\n');
      if (b.sensitive) {
        return `<div class="md-sensitive" data-label="Sensível · oculto para visitantes">\n\n${body}\n\n</div>`;
      }
      return body.replace(INLINE, (_m, inner: string) => `<span class="md-sensitive-inline" title="Sensível · oculto para visitantes">${inner.trim()}</span>`);
    })
    .join('\n');
}

/** Envolve o trecho selecionado com a notação (botão do editor). */
export function wrapSensitive(selected: string): string {
  const text = selected.trim();
  if (!text) return '[[sensivel: ]]';
  return text.includes('\n') ? `:::sensivel\n${text}\n:::` : `[[sensivel: ${text}]]`;
}
