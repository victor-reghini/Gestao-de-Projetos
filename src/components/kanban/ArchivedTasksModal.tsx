import React from 'react';
import { Archive, ArchiveRestore, Trash2, X } from 'lucide-react';
import { ProjectColumn, Task } from '@/types';
import { markdownToPlainText } from '@/utils/markdown';
import { ARCHIVE_AFTER_DAYS } from '@/utils/taskUtils';

interface ArchivedTasksModalProps {
  tasks: Task[];
  columns: ProjectColumn[];
  isReadOnly: boolean;
  onClose: () => void;
  onRestore: (task: Task) => void;
  onDelete: (task: Task) => void;
}

const formatDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');

export const ArchivedTasksModal: React.FC<ArchivedTasksModalProps> = ({ tasks, columns, isReadOnly, onClose, onRestore, onDelete }) => {
  const sorted = [...tasks].sort((a, b) => (b.archivedAt || '').localeCompare(a.archivedAt || ''));
  const columnName = (id: string) => columns.find(c => c.id === id)?.name || '—';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in" role="dialog" aria-label="Atividades arquivadas">
      <div className="relative w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-6 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Archive className="w-5 h-5 text-indigo-400" /> Atividades arquivadas ({tasks.length})
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Ficam fora do quadro e das métricas. Concluídas há mais de {ARCHIVE_AFTER_DAYS} dias são arquivadas automaticamente.
            </p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800">
            <X className="w-5 h-5" />
          </button>
        </div>

        {sorted.length === 0 ? (
          <p className="text-sm text-slate-400 py-8 text-center">Nenhuma atividade arquivada.</p>
        ) : (
          <ul className="mt-4 space-y-2 list-none p-0">
            {sorted.map(task => (
              <li key={task.id} className="p-3 rounded-xl bg-slate-800/50 border border-slate-700/50">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">{task.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Arquivada em {formatDate(task.archivedAt)} · {columnName(task.columnId)}
                      {task.assigneeName ? ` · @${task.assigneeName.split(' ')[0]}` : ''}
                    </p>
                    {task.resolutionNote && (
                      <p className="text-xs text-slate-300 mt-1.5 line-clamp-2">
                        <span className="text-emerald-400 font-medium">Resolução: </span>{markdownToPlainText(task.resolutionNote)}
                      </p>
                    )}
                  </div>
                  {!isReadOnly && (
                    <div className="flex items-center gap-1 shrink-0">
                      <button onClick={() => onRestore(task)} className="btn btn-secondary btn-sm text-xs flex items-center gap-1" title="Voltar para o quadro">
                        <ArchiveRestore className="w-3.5 h-3.5" /> Restaurar
                      </button>
                      <button onClick={() => onDelete(task)} className="btn btn-danger btn-sm" aria-label={`Excluir ${task.title}`} title="Excluir definitivamente">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
};
