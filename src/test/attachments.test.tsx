import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { attachmentKind, formatBytes, isSafeAttachmentUrl, sanitizeAttachments, validateAttachmentFile, MAX_ATTACHMENTS_PER_TASK, MAX_ATTACHMENT_BYTES } from '@/utils/attachments';
import { AttachmentPreview, TaskAttachments } from '@/components/kanban/TaskAttachments';
import { redactJsonForViewer } from '@/services/server/sensitiveAccess';

const GOOD = 'https://firebasestorage.googleapis.com/v0/b/x.app/o/attachments%2Fp1%2Fa.png?alt=media&token=t';
const att = (over = {}) => ({ id: 'a1', name: 'foto.png', url: GOOD, path: 'attachments/p1/a1_foto.png', contentType: 'image/png', size: 2048, uploadedAt: '2026-01-01T00:00:00Z', ...over });

vi.mock('@/services/attachmentService', () => ({
  AttachmentService: { canUpload: vi.fn(() => true), upload: vi.fn(), remove: vi.fn() }
}));

describe('utilitários de anexos', () => {
  it('só aceita links https do Firebase Storage', () => {
    expect(isSafeAttachmentUrl(GOOD)).toBe(true);
    for (const bad of ['javascript:alert(1)', 'data:text/html,<script>', 'http://firebasestorage.googleapis.com/x', 'https://evil.example/x', '', null, 42])
      expect(isSafeAttachmentUrl(bad)).toBe(false);
  });

  it('sanitiza: descarta inválidos, limita quantidade e remove campos extras', () => {
    const many = Array.from({ length: 30 }, (_, i) => att({ id: `a${i}` }));
    expect(sanitizeAttachments(many)).toHaveLength(MAX_ATTACHMENTS_PER_TASK);
    const [clean] = sanitizeAttachments([{ ...att(), extra: 'x', size: -5 }, att({ url: 'javascript:1' }), { id: 1 }, null, 'x']);
    expect(clean).not.toHaveProperty('extra');
    expect(clean.size).toBe(0);
    expect(sanitizeAttachments([att({ url: 'javascript:1' })])).toEqual([]);
    expect(sanitizeAttachments('nada')).toEqual([]);
  });

  it('classifica formatos (SVG não é imagem: pode carregar script)', () => {
    expect(attachmentKind('image/png')).toBe('image');
    expect(attachmentKind('image/svg+xml')).toBe('other');
    expect(attachmentKind('video/mp4')).toBe('video');
    expect(attachmentKind('audio/mpeg')).toBe('audio');
    expect(attachmentKind('application/pdf')).toBe('pdf');
    expect(attachmentKind('application/octet-stream', 'notas.md')).toBe('text');
    expect(attachmentKind('application/zip', 'a.zip')).toBe('other');
  });

  it('valida tamanho e quantidade', () => {
    expect(validateAttachmentFile({ size: 10, name: 'a' }, 0)).toBeNull();
    expect(validateAttachmentFile({ size: 0, name: 'vazio' }, 0)).toMatch(/vazio/);
    expect(validateAttachmentFile({ size: MAX_ATTACHMENT_BYTES, name: 'grande' }, 0)).toMatch(/passa de/);
    expect(validateAttachmentFile({ size: 1, name: 'a' }, MAX_ATTACHMENTS_PER_TASK)).toMatch(/Limite/);
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(2048)).toBe('2 KB');
    expect(formatBytes(5 * 1024 * 1024)).toBe('5.0 MB');
  });
});

describe('componentes de anexo', () => {
  it('lista, abre a prévia certa por formato e remove', () => {
    const onRemoved = vi.fn();
    const items = [att(), att({ id: 'v', name: 'demo.mp4', contentType: 'video/mp4' }), att({ id: 'p', name: 'doc.pdf', contentType: 'application/pdf' }), att({ id: 'z', name: 'a.zip', contentType: 'application/zip' })];
    const { container } = render(<TaskAttachments projectId="p1" attachments={items} onAdded={vi.fn()} onRemoved={onRemoved} />);
    expect(container.querySelectorAll('li')).toHaveLength(4);

    fireEvent.click(screen.getByLabelText('Visualizar foto.png'));
    expect(document.querySelector('[role=dialog] img')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Fechar prévia'));
    fireEvent.click(screen.getByLabelText('Visualizar demo.mp4'));
    expect(document.querySelector('[role=dialog] video')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Fechar prévia'));
    fireEvent.click(screen.getByLabelText('Visualizar doc.pdf'));
    expect(document.querySelector('[role=dialog] iframe')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Fechar prévia'));
    fireEvent.click(screen.getByLabelText('Visualizar a.zip'));
    expect(screen.getByText(/Sem prévia para este formato/)).toBeTruthy();

    fireEvent.click(screen.getByLabelText('Fechar prévia'));
    fireEvent.click(screen.getByLabelText('Remover foto.png'));
    expect(onRemoved).toHaveBeenCalledWith(expect.objectContaining({ id: 'a1' }));
  });

  it('somente leitura não mostra enviar nem remover; link inválido não renderiza mídia', () => {
    render(<TaskAttachments projectId="p1" attachments={[att()]} readOnly onAdded={vi.fn()} onRemoved={vi.fn()} />);
    expect(screen.queryByLabelText('Remover foto.png')).toBeNull();
    expect(screen.queryByLabelText('Selecionar arquivos')).toBeNull();
    render(<AttachmentPreview attachment={att({ url: 'javascript:alert(1)' })} onClose={vi.fn()} />);
    expect(screen.getByText('Link do anexo inválido.')).toBeTruthy();
  });

  it('envia o arquivo escolhido e informa o anexo criado', async () => {
    const { AttachmentService } = await import('@/services/attachmentService');
    (AttachmentService.upload as any).mockResolvedValueOnce(att({ id: 'novo', name: 'relatorio.pdf' }));
    const onAdded = vi.fn();
    render(<TaskAttachments projectId="p1" attachments={[]} userId="u1" onAdded={onAdded} onRemoved={vi.fn()} />);
    const file = new File(['x'], 'relatorio.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Selecionar arquivos'), { target: { files: [file] } });
    await vi.waitFor(() => expect(onAdded).toHaveBeenCalledWith(expect.objectContaining({ id: 'novo' })));
    expect(AttachmentService.upload).toHaveBeenCalledWith('p1', file, 'u1', 0, expect.any(Function));
  });

  it('sem login (demo) mostra aviso em vez do botão', async () => {
    const { AttachmentService } = await import('@/services/attachmentService');
    (AttachmentService.canUpload as any).mockReturnValueOnce(false);
    render(<TaskAttachments projectId="p1" attachments={[]} onAdded={vi.fn()} onRemoved={vi.fn()} />);
    expect(screen.getByText(/indisponível no modo demonstração/)).toBeTruthy();
  });
});

describe('privacidade dos anexos na API', () => {
  const body = { data: [{ id: 't1', projectId: 'p1', description: 'x', attachments: [att()] }, { id: 't2', projectId: 'p2', attachments: [att({ id: 'b' })] }] };
  const deps = { resolveViewable: async () => ({ ids: new Set(['p1']) }) };

  it('visitante e usuário sem vínculo não recebem os links; membro recebe os do seu projeto', async () => {
    const anon: any = await redactJsonForViewer(body as any, null, deps);
    expect(JSON.stringify(anon)).not.toContain('firebasestorage');
    const member: any = await redactJsonForViewer(body as any, 'membro', deps);
    expect(member.data[0].attachments).toHaveLength(1);
    expect(member.data[1].attachments).toBeUndefined();
  });
});
