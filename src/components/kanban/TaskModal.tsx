import React, { useState, useEffect } from 'react';
import { Task, ProjectColumn, TaskPriority, TaskAttachment } from '@/types';
import { AttachmentService } from '@/services/attachmentService';
import { TaskAttachments } from './TaskAttachments';
import { TaskService, ProjectService } from '@/services/dbService';
import { AssignableUser, getAssignableUsers } from '@/utils/taskUtils';
import { useAuth } from '@/context/AuthContext';
import { isDoneColumn } from '@/utils/columnUtils';
import { validateTaskData } from '@/utils/validationUtils';
import { X, Calendar, Trash2, CheckCircle2, Archive } from 'lucide-react';
import { MarkdownField } from '@/components/common/MarkdownField';

interface TaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  projectId: string;
  columns: ProjectColumn[];
  defaultColumnId?: string;
  taskToEdit?: Task | null;
  onSaved: (task?: Task, isEdit?: boolean) => void;
  onDelete?: (taskId: string) => void;
}

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  onClose,
  projectId,
  columns,
  defaultColumnId,
  taskToEdit,
  onSaved,
  onDelete
}) => {
  const { user } = useAuth();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [columnId, setColumnId] = useState(defaultColumnId || columns[0]?.id || '');
  const [priority, setPriority] = useState<TaskPriority>('MEDIA');
  const [dueDate, setDueDate] = useState('');
  const [concluded, setConcluded] = useState(false);
  const [attachments, setAttachments] = useState<TaskAttachment[]>([]);
  const sessionUploads = React.useRef<TaskAttachment[]>([]);
  /** Anexos já salvos que o usuário tirou: o arquivo só sai do bucket quando a atividade é salva. */
  const removedSaved = React.useRef<TaskAttachment[]>([]);
  const [assigneeId, setAssigneeId] = useState('');
  const [resolutionNote, setResolutionNote] = useState('');
  const [assignables, setAssignables] = useState<AssignableUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize form when modal opens or taskToEdit changes
  useEffect(() => {
    if (!isOpen) return;

    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description || '');
      setColumnId(taskToEdit.columnId);
      setPriority(taskToEdit.priority);
      setDueDate(taskToEdit.dueDate || '');
      setConcluded(Boolean(taskToEdit.concluded));
      setAttachments(taskToEdit.attachments || []);
      setAssigneeId(taskToEdit.assigneeId || '');
      setResolutionNote(taskToEdit.resolutionNote || '');
    } else {
      const initialColId = defaultColumnId || (columns.length > 0 ? columns[0].id : '');
      const initialCol = columns.find(c => c.id === initialColId);
      setTitle('');
      setDescription('');
      setColumnId(initialColId);
      setPriority('MEDIA');
      setDueDate('');
      setConcluded(isDoneColumn(initialCol));
      setAttachments([]);
      setAssigneeId('');
      setResolutionNote('');
    }
    sessionUploads.current = [];
    removedSaved.current = [];
    setError(null);
  }, [isOpen, taskToEdit]);

  // Responsáveis possíveis: dono + membros do projeto
  useEffect(() => {
    if (!isOpen || !projectId) return;
    let cancelled = false;
    ProjectService.getById(projectId)
      .then(project => { if (!cancelled) setAssignables(getAssignableUsers(project)); })
      .catch(() => { if (!cancelled) setAssignables([]); });
    return () => { cancelled = true; };
  }, [isOpen, projectId]);

  // Ensure columnId is valid if columns load after modal opens
  useEffect(() => {
    if (isOpen && !columnId && columns.length > 0) {
      setColumnId(defaultColumnId || columns[0].id);
    }
  }, [isOpen, columns, defaultColumnId, columnId]);

  /** Fechar sem salvar apaga do Storage os arquivos enviados nesta sessão (não ficam órfãos). */
  const closeWithoutSaving = () => {
    for (const att of sessionUploads.current) {
      if (attachments.some(a => a.id === att.id)) void AttachmentService.remove(att);
    }
    sessionUploads.current = [];
    onClose();
  };

  const handleColumnChange = (newColId: string) => {
    setColumnId(newColId);
    const selectedCol = columns.find(c => c.id === newColId);
    if (isDoneColumn(selectedCol)) {
      setConcluded(true);
    }
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetColumnId = columnId || defaultColumnId || (columns.length > 0 ? columns[0].id : '');
    const validation = validateTaskData({ title, columnId: targetColumnId });

    if (!validation.isValid) {
      setError(validation.errors.title || validation.errors.columnId || 'Dados inválidos.');
      return;
    }

    setError(null);
    setLoading(true);

    const chosen = assignables.find(u => u.id === assigneeId);
    const assigneeFields = { assigneeId: assigneeId || null, assigneeName: chosen?.name ?? (assigneeId ? taskToEdit?.assigneeName ?? null : null) };

    try {
      if (taskToEdit) {
        const updated = await TaskService.update(taskToEdit.id, {
          title: title.trim(),
          description: description.trim(),
          columnId: targetColumnId,
          priority,
          dueDate: dueDate || null,
          concluded,
          ...assigneeFields,
          attachments,
          resolutionNote: resolutionNote.trim()
        });
        sessionUploads.current = [];
        await Promise.all(removedSaved.current.map(a => AttachmentService.remove(a)));
        removedSaved.current = [];
        onSaved(updated, true);
      } else {
        const created = await TaskService.create({
          projectId,
          columnId: targetColumnId,
          title: title.trim(),
          description: description.trim(),
          priority,
          dueDate: dueDate || null,
          concluded,
          ...assigneeFields,
          attachments,
          resolutionNote: resolutionNote.trim(),
          createdById: user?.id || 'demo-user-123',
          createdByName: user?.name || 'Victor Reghini'
        });
        onSaved(created, false);
      }

      onClose();
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar atividade.');
    } finally {
      setLoading(false);
    }
  };

  const handleArchive = async () => {
    if (!taskToEdit) return;
    setLoading(true);
    try {
      const archived = await TaskService.update(taskToEdit.id, { archivedAt: new Date().toISOString(), concluded: true, resolutionNote: resolutionNote.trim(), attachments });
      onSaved(archived, true);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Erro ao arquivar atividade.');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async () => {
    if (!taskToEdit) return;
    if (confirm('Deseja excluir esta atividade permanentemente?')) {
      await TaskService.delete(taskToEdit.id);
      await Promise.all((taskToEdit.attachments || []).map(a => AttachmentService.remove(a)));
      if (onDelete) {
        onDelete(taskToEdit.id);
      } else {
        onSaved();
      }
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
      <div className="relative w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <CheckCircle2 className="w-5 h-5 text-indigo-400" />
            {taskToEdit ? 'Editar Atividade' : 'Nova Atividade no Kanban'}
          </h2>
          <button
            onClick={closeWithoutSaving}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="form-group mb-0">
            <label className="form-label" htmlFor="task-title">Título da Atividade *</label>
            <input
              id="task-title"
              type="text"
              required
              placeholder="Ex: Criar componente de formulário"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="input text-sm"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="form-group mb-0">
              <label className="form-label">Coluna</label>
              <select
                value={columnId}
                onChange={(e) => handleColumnChange(e.target.value)}
                className="select text-sm"
              >
                {columns.map(col => (
                  <option key={col.id} value={col.id}>{col.name}</option>
                ))}
              </select>
            </div>

            <div className="form-group mb-0">
              <label className="form-label">Prioridade</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TaskPriority)}
                className="select text-sm"
              >
                <option value="BAIXA">🟢 Baixa</option>
                <option value="MEDIA">🔵 Média</option>
                <option value="ALTA">🟠 Alta</option>
                <option value="URGENTE">🔴 Urgente</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-700/60 cursor-pointer" onClick={() => setConcluded(!concluded)}>
            <input
              id="task-concluded-check"
              type="checkbox"
              checked={concluded}
              onChange={(e) => setConcluded(e.target.checked)}
              onClick={(e) => e.stopPropagation()}
              className="w-4 h-4 rounded text-blue-600 focus:ring-blue-500 bg-slate-900 border-slate-700 cursor-pointer"
            />
            <label htmlFor="task-concluded-check" className="text-sm font-medium text-slate-200 cursor-pointer flex items-center gap-2 select-none" onClick={(e) => e.stopPropagation()}>
              <CheckCircle2 className={`w-4 h-4 ${concluded ? 'text-emerald-400' : 'text-slate-400'}`} />
              Atividade Concluída
            </label>
          </div>

          <div className="form-group mb-0">
            <label className="form-label" htmlFor="task-duedate">Prazo de Entrega (Opcional)</label>
            <div className="relative">
              <input
                id="task-duedate"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="input text-sm pl-9"
              />
              <Calendar className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            </div>
          </div>

          <div className="form-group mb-0">
            <label className="form-label" htmlFor="task-assignee">Responsável (Opcional)</label>
            <select
              id="task-assignee"
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="select text-sm"
            >
              <option value="">Sem responsável</option>
              {assigneeId && !assignables.some(u => u.id === assigneeId) && (
                <option value={assigneeId}>{taskToEdit?.assigneeName || 'Responsável atual'}</option>
              )}
              {assignables.map(u => (
                <option key={u.id} value={u.id}>{u.name}{u.id === user?.id ? ' (você)' : ''}</option>
              ))}
            </select>
          </div>

          <div className="form-group mb-0">
            <label className="form-label" htmlFor="task-desc">Descrição & Critérios de Aceite</label>
            <MarkdownField
              id="task-desc"
              rows={5}
              placeholder="Descreva detalhes da tarefa. Aceita Markdown e checklist (- [ ] item)..."
              value={description}
              onChange={setDescription}
            />
          </div>

          <TaskAttachments
            projectId={projectId}
            attachments={attachments}
            userId={user?.id}
            onAdded={att => { sessionUploads.current.push(att); setAttachments(prev => [...prev, att]); }}
            onRemoved={att => {
              setAttachments(prev => prev.filter(a => a.id !== att.id));
              // arquivo salvo antes só é apagado do bucket quando a atividade for salva; enviado agora, na hora
              if (sessionUploads.current.some(a => a.id === att.id)) void AttachmentService.remove(att);
              else removedSaved.current.push(att);
            }}
          />

          {(concluded || resolutionNote) && (
            <div className="form-group mb-0">
              <label className="form-label" htmlFor="task-resolution">Nota sobre a resolução</label>
              <MarkdownField
                id="task-resolution"
                rows={3}
                placeholder="Descreva a solução implementada (o que foi feito, decisões, links de PR)..."
                value={resolutionNote}
                onChange={setResolutionNote}
              />
            </div>
          )}

          <div className="flex items-center justify-between pt-4 border-t border-slate-800">
            {taskToEdit ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  className="btn btn-danger btn-sm flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Excluir
                </button>
                {concluded && (
                  <button
                    type="button"
                    onClick={handleArchive}
                    disabled={loading}
                    className="btn btn-secondary btn-sm flex items-center gap-1.5"
                    title="Tira a atividade do quadro e das métricas; dá para restaurar depois"
                  >
                    <Archive className="w-3.5 h-3.5" /> Arquivar
                  </button>
                )}
              </div>
            ) : <div />}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={closeWithoutSaving}
                className="btn btn-ghost"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={loading}
                className="btn btn-primary"
              >
                {loading ? 'Salvando...' : taskToEdit ? 'Atualizar' : 'Criar Atividade'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
