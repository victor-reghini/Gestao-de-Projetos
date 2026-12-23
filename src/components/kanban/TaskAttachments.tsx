import React, { useRef, useState } from 'react';
import { Paperclip, Trash2, X, FileText, FileVideo, FileAudio, File as FileIcon, Download, Upload } from 'lucide-react';
import type { TaskAttachment } from '@/types';
import { AttachmentService } from '@/services/attachmentService';
import { attachmentKind, formatBytes, isSafeAttachmentUrl, MAX_ATTACHMENT_BYTES } from '@/utils/attachments';

interface TaskAttachmentsProps {
  projectId: string;
  attachments: TaskAttachment[];
  userId?: string;
  readOnly?: boolean;
  onAdded: (attachment: TaskAttachment) => void;
  onRemoved: (attachment: TaskAttachment) => void;
}

const KindIcon: React.FC<{ kind: ReturnType<typeof attachmentKind>; className?: string }> = ({ kind, className = 'w-5 h-5' }) => {
  if (kind === 'video') return <FileVideo className={className} />;
  if (kind === 'audio') return <FileAudio className={className} />;
  if (kind === 'pdf' || kind === 'text') return <FileText className={className} />;
  return <FileIcon className={className} />;
};

export const AttachmentPreview: React.FC<{ attachment: TaskAttachment; onClose: () => void }> = ({ attachment, onClose }) => {
  const kind = attachmentKind(attachment.contentType, attachment.name);
  const safe = isSafeAttachmentUrl(attachment.url);
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/90" role="dialog" aria-label={`Prévia de ${attachment.name}`} onClick={onClose}>
      <div className="relative w-full max-w-4xl max-h-[92vh] flex flex-col bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-slate-800">
          <div className="min-w-0">
            <p className="text-sm font-semibold text-white truncate">{attachment.name}</p>
            <p className="text-[11px] text-slate-400">{formatBytes(attachment.size)} · {attachment.contentType}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {safe && (
              <a href={attachment.url} target="_blank" rel="noopener noreferrer" className="btn btn-secondary btn-sm text-xs flex items-center gap-1">
                <Download className="w-3.5 h-3.5" /> Abrir / baixar
              </a>
            )}
            <button onClick={onClose} aria-label="Fechar prévia" className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"><X className="w-5 h-5" /></button>
          </div>
        </div>
        <div className="flex-1 overflow-auto flex items-center justify-center bg-slate-950/60 min-h-[12rem]">
          {!safe ? (
            <p className="text-sm text-slate-400 p-8">Link do anexo inválido.</p>
          ) : kind === 'image' ? (
            <img src={attachment.url} alt={attachment.name} className="max-w-full max-h-[75vh] object-contain" />
          ) : kind === 'video' ? (
            <video src={attachment.url} controls className="max-w-full max-h-[75vh]" />
          ) : kind === 'audio' ? (
            <audio src={attachment.url} controls className="m-8 w-full max-w-md" />
          ) : kind === 'pdf' ? (
            <iframe src={attachment.url} title={attachment.name} className="w-full h-[75vh] bg-white" />
          ) : (
            <div className="p-10 text-center text-slate-400">
              <KindIcon kind={kind} className="w-10 h-10 mx-auto mb-3" />
              <p className="text-sm">Sem prévia para este formato. Use "Abrir / baixar".</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const TaskAttachments: React.FC<TaskAttachmentsProps> = ({ projectId, attachments, userId, readOnly, onAdded, onRemoved }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState<Record<string, number>>({});
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<TaskAttachment | null>(null);
  const [dragging, setDragging] = useState(false);
  const canUpload = AttachmentService.canUpload();
  const busy = Object.keys(uploading).length > 0;

  const handleFiles = async (files: FileList | File[]) => {
    setError(null);
    let count = attachments.length;
    for (const file of Array.from(files)) {
      const key = `${file.name}_${file.size}_${Math.random()}`;
      setUploading(u => ({ ...u, [key]: 0 }));
      try {
        const att = await AttachmentService.upload(projectId, file, userId, count, f => setUploading(u => ({ ...u, [key]: f })));
        count++;
        onAdded(att);
      } catch (err) {
        setError(err instanceof Error ? err.message : `Falha ao enviar "${file.name}".`);
      } finally {
        setUploading(u => { const { [key]: _drop, ...rest } = u; return rest; });
      }
    }
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div className="form-group mb-0">
      <label className="form-label flex items-center gap-1.5">
        <Paperclip className="w-3.5 h-3.5" /> Anexos {attachments.length > 0 && <span className="text-slate-500">({attachments.length})</span>}
      </label>

      {attachments.length > 0 && (
        <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-2 list-none p-0">
          {attachments.map(att => {
            const kind = attachmentKind(att.contentType, att.name);
            const safe = isSafeAttachmentUrl(att.url);
            return (
              <li key={att.id} className="flex items-center gap-2 p-2 rounded-xl bg-slate-800/50 border border-slate-700/50">
                <button type="button" onClick={() => setPreview(att)} className="flex items-center gap-2 min-w-0 flex-1 text-left" aria-label={`Visualizar ${att.name}`}>
                  <span className="w-10 h-10 shrink-0 rounded-lg bg-slate-900 flex items-center justify-center overflow-hidden text-slate-400">
                    {kind === 'image' && safe ? <img src={att.url} alt="" className="w-full h-full object-cover" loading="lazy" /> : <KindIcon kind={kind} />}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-xs font-medium text-white truncate">{att.name}</span>
                    <span className="block text-[10px] text-slate-400">{formatBytes(att.size)}</span>
                  </span>
                </button>
                {!readOnly && (
                  <button type="button" onClick={() => onRemoved(att)} className="p-1.5 text-slate-400 hover:text-rose-400 rounded-lg hover:bg-slate-800" aria-label={`Remover ${att.name}`}>
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {!readOnly && (
        canUpload ? (
          <div
            onDragOver={e => { e.preventDefault(); setDragging(true); }}
            onDragLeave={() => setDragging(false)}
            onDrop={e => { e.preventDefault(); setDragging(false); if (e.dataTransfer.files.length) void handleFiles(e.dataTransfer.files); }}
            className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl border border-dashed text-xs transition-colors ${dragging ? 'border-indigo-400 bg-indigo-500/10' : 'border-slate-700 bg-slate-800/30'}`}
          >
            <span className="text-slate-400">
              {busy ? `Enviando ${Object.keys(uploading).length} arquivo(s)… ${Math.round(Math.min(...Object.values(uploading)) * 100)}%` : `Arraste arquivos aqui (até ${formatBytes(MAX_ATTACHMENT_BYTES - 1)} cada)`}
            </span>
            <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className="btn btn-secondary btn-sm text-xs flex items-center gap-1 shrink-0">
              <Upload className="w-3.5 h-3.5" /> Anexar
            </button>
            <input ref={inputRef} type="file" multiple className="hidden" aria-label="Selecionar arquivos" onChange={e => e.target.files && void handleFiles(e.target.files)} />
          </div>
        ) : (
          <p className="text-[11px] text-slate-500">Entre com sua conta para anexar arquivos (indisponível no modo demonstração).</p>
        )
      )}

      {error && <p role="alert" className="mt-1.5 text-xs text-rose-300">{error}</p>}
      {preview && <AttachmentPreview attachment={preview} onClose={() => setPreview(null)} />}
    </div>
  );
};
