import { ref, uploadBytesResumable, getDownloadURL, deleteObject } from 'firebase/storage';
import { auth, storage, isFirebaseConfigured } from '@/services/firebase';
import type { TaskAttachment } from '@/types';
import { validateAttachmentFile } from '@/utils/attachments';

const safeName = (name: string) => name.normalize('NFKD').replace(/[^\w.\-]+/g, '_').slice(-120) || 'arquivo';

export const AttachmentService = {
  /** Upload exige Firebase configurado e usuário logado (storage.rules: anexos só para logados). O modo demo não tem login real. */
  canUpload(): boolean {
    return isFirebaseConfigured && Boolean(auth.currentUser);
  },

  async upload(
    projectId: string,
    file: File,
    uploadedById: string | undefined,
    currentCount: number,
    onProgress?: (fraction: number) => void
  ): Promise<TaskAttachment> {
    const problem = validateAttachmentFile(file, currentCount);
    if (problem) throw new Error(problem);
    if (!AttachmentService.canUpload()) throw new Error('Entre com sua conta para enviar anexos.');

    const id = `att_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const path = `attachments/${projectId}/${id}_${safeName(file.name)}`;
    const task = uploadBytesResumable(ref(storage, path), file, { contentType: file.type || 'application/octet-stream' });
    await new Promise<void>((resolve, reject) => {
      task.on('state_changed', snap => onProgress?.(snap.bytesTransferred / Math.max(snap.totalBytes, 1)), reject, () => resolve());
    });
    return {
      id,
      name: file.name,
      url: await getDownloadURL(task.snapshot.ref),
      path,
      contentType: file.type || 'application/octet-stream',
      size: file.size,
      uploadedAt: new Date().toISOString(),
      uploadedById
    };
  },

  /** Exclui o arquivo do bucket; falhas (já removido, sem permissão) não impedem tirar o anexo da atividade. */
  async remove(attachment: Pick<TaskAttachment, 'path'>): Promise<void> {
    if (!attachment.path || !AttachmentService.canUpload()) return;
    try {
      await deleteObject(ref(storage, attachment.path));
    } catch (err) {
      console.warn('Não foi possível excluir o arquivo do Storage:', err);
    }
  }
};
