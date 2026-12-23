import type { TaskAttachment } from '@/types';

export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // igual ao limite de storage.rules
export const MAX_ATTACHMENTS_PER_TASK = 20;

const ALLOWED_HOSTS = ['firebasestorage.googleapis.com', 'storage.googleapis.com'];

/** Só links https do Firebase Storage (evita javascript:, data: e hosts arbitrários em <a>/<img>/<video>). */
export function isSafeAttachmentUrl(url: unknown): url is string {
  if (typeof url !== 'string' || url.length > 2048) return false;
  try {
    const u = new URL(url);
    return u.protocol === 'https:' && ALLOWED_HOSTS.includes(u.hostname);
  } catch {
    return false;
  }
}

/** Normaliza o que vem do cliente/API: descarta itens inválidos e campos extras. */
export function sanitizeAttachments(input: unknown): TaskAttachment[] {
  if (!Array.isArray(input)) return [];
  const out: TaskAttachment[] = [];
  for (const raw of input) {
    if (out.length >= MAX_ATTACHMENTS_PER_TASK) break;
    if (!raw || typeof raw !== 'object') continue;
    const a = raw as Record<string, unknown>;
    if (typeof a.id !== 'string' || !a.id || typeof a.name !== 'string' || !isSafeAttachmentUrl(a.url)) continue;
    out.push({
      id: a.id.slice(0, 80),
      name: a.name.slice(0, 200),
      url: a.url,
      path: typeof a.path === 'string' ? a.path.slice(0, 400) : '',
      contentType: typeof a.contentType === 'string' ? a.contentType.slice(0, 100) : 'application/octet-stream',
      size: typeof a.size === 'number' && a.size >= 0 ? a.size : 0,
      uploadedAt: typeof a.uploadedAt === 'string' ? a.uploadedAt : new Date().toISOString(),
      uploadedById: typeof a.uploadedById === 'string' ? a.uploadedById.slice(0, 128) : undefined
    });
  }
  return out;
}

export type AttachmentKind = 'image' | 'video' | 'audio' | 'pdf' | 'text' | 'other';

const TEXT_EXT = /\.(txt|md|markdown|json|csv|log|ya?ml|xml|ts|tsx|js|jsx|py|sql|sh|css|html?)$/i;

export function attachmentKind(contentType: string | undefined, name = ''): AttachmentKind {
  const type = (contentType || '').toLowerCase();
  if (type.startsWith('image/') && !type.includes('svg')) return 'image'; // SVG pode ter script: tratado como "outro"
  if (type.startsWith('video/')) return 'video';
  if (type.startsWith('audio/')) return 'audio';
  if (type === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (type.startsWith('text/') || type === 'application/json' || TEXT_EXT.test(name)) return 'text';
  return 'other';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function validateAttachmentFile(file: { size: number; name: string }, currentCount: number): string | null {
  if (currentCount >= MAX_ATTACHMENTS_PER_TASK) return `Limite de ${MAX_ATTACHMENTS_PER_TASK} anexos por atividade.`;
  if (file.size === 0) return `"${file.name}" está vazio.`;
  if (file.size >= MAX_ATTACHMENT_BYTES) return `"${file.name}" passa de ${formatBytes(MAX_ATTACHMENT_BYTES)}.`;
  return null;
}
