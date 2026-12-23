import { TaskPriority, ProjectColumn, Project, Task } from '@/types';
import { isDoneColumn } from './columnUtils';

/**
 * Utilitários e regras de negócio para Atividades (Tasks).
 * Centraliza configurações de prioridade, estilo e regras de conclusão automática.
 */

export const DEFAULT_TASK_PRIORITY: TaskPriority = 'MEDIA';

export interface PriorityMeta {
  label: string;
  badgeClass: string;
  colorHex: string;
}

export const PRIORITY_CONFIG: Record<TaskPriority, PriorityMeta> = {
  URGENTE: {
    label: 'Urgente',
    badgeClass: 'badge-priority-urgent text-rose-300',
    colorHex: '#f43f5e',
  },
  ALTA: {
    label: 'Alta',
    badgeClass: 'badge-priority-high text-amber-300',
    colorHex: '#f59e0b',
  },
  MEDIA: {
    label: 'Média',
    badgeClass: 'badge-priority-medium text-blue-300',
    colorHex: '#3b82f6',
  },
  BAIXA: {
    label: 'Baixa',
    badgeClass: 'badge-priority-low text-slate-300',
    colorHex: '#64748b',
  },
};

/**
 * Retorna a classe CSS correspondente para a tag de prioridade.
 */
export function getPriorityBadgeClass(priority: TaskPriority): string {
  return PRIORITY_CONFIG[priority]?.badgeClass || PRIORITY_CONFIG.BAIXA.badgeClass;
}

/**
 * Retorna o rótulo legível em português da prioridade.
 */
export function getPriorityLabel(priority: TaskPriority): string {
  return PRIORITY_CONFIG[priority]?.label || priority;
}

/**
 * Avalia se uma atividade deve ser marcada como concluída com base na coluna de destino.
 */
export function shouldAutoCompleteTask(column?: ProjectColumn | null): boolean {
  return isDoneColumn(column);
}


export interface AssignableUser {
  id: string;
  name: string;
}

/** Quem pode receber uma atividade: dono do projeto + membros (sem duplicados; visualizadores ficam de fora). */
export function getAssignableUsers(project: Pick<Project, 'ownerId' | 'ownerName' | 'members'> | null | undefined): AssignableUser[] {
  if (!project) return [];
  const users = new Map<string, AssignableUser>();
  if (project.ownerId) users.set(project.ownerId, { id: project.ownerId, name: project.ownerName || 'Dono do projeto' });
  for (const m of project.members ?? []) {
    if (m.role === 'viewer' || users.has(m.userId)) continue;
    users.set(m.userId, { id: m.userId, name: m.userName || m.userEmail || 'Membro' });
  }
  return [...users.values()];
}

export type AssigneeFilter = 'TODOS' | 'MINHAS' | 'SEM_RESPONSAVEL';

export function matchesAssignee(task: Pick<Task, 'assigneeId'>, filter: AssigneeFilter, userId?: string | null): boolean {
  if (filter === 'MINHAS') return Boolean(userId) && task.assigneeId === userId;
  if (filter === 'SEM_RESPONSAVEL') return !task.assigneeId;
  return true;
}

/** Primeiro nome para exibir em cards compactos. */
export const firstName = (name?: string | null): string => (name ? name.trim().split(/\s+/)[0] : '');


/** Atividades concluídas há mais que isso são arquivadas automaticamente. */
export const ARCHIVE_AFTER_DAYS = 30;

export const isArchived = (task: Pick<Task, 'archivedAt'>): boolean => Boolean(task.archivedAt);

/** Concluída, ainda não arquivada e sem alteração há mais de ARCHIVE_AFTER_DAYS dias. */
export function shouldAutoArchive(
  task: Pick<Task, 'archivedAt' | 'concluded' | 'columnId' | 'updatedAt' | 'createdAt'>,
  doneColumnIds: Set<string>,
  now: Date = new Date()
): boolean {
  if (task.archivedAt) return false;
  const done = task.concluded ?? doneColumnIds.has(task.columnId);
  if (!done) return false;
  const last = new Date(task.updatedAt || task.createdAt).getTime();
  if (Number.isNaN(last)) return false;
  return now.getTime() - last > ARCHIVE_AFTER_DAYS * 86_400_000;
}

/**
 * Mantém `concludedAt` coerente com `concluded`: nasce ao concluir, é preservada enquanto a atividade
 * continua concluída e some ao reabrir. No Neon quem manda é o servidor; isto vale para o modo local.
 */
export function withConcludedAt<T extends Pick<Task, 'concluded' | 'concludedAt'>>(
  previous: Pick<Task, 'concluded' | 'concludedAt'> | undefined,
  next: T,
  now: Date = new Date()
): T {
  if (!next.concluded) return { ...next, concludedAt: null };
  const kept = previous?.concluded ? previous.concludedAt : next.concludedAt;
  return { ...next, concludedAt: kept || now.toISOString() };
}
