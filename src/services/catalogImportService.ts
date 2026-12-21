import { ColumnService, ProjectService, TaskService } from '@/services/dbService';
import { CATALOG_SNAPSHOT_DATE } from '@/data/projectCatalog';
import { ImportPlanItem, describeImportedTask } from '@/utils/catalogPlanner';
import { isDoneColumn } from '@/utils/columnUtils';
import { Project, ProjectColumn } from '@/types';

export interface ImportOwner {
  id: string;
  name: string;
}

export interface ImportItemResult {
  repo: string;
  action: ImportPlanItem['action'];
  ok: boolean;
  projectId?: string;
  tasksCreated: number;
  error?: string;
}

/** Coluna de entrada das atividades importadas: "Backlog" se existir, senão a primeira que não seja de conclusão. */
export function pickBacklogColumn(columns: ProjectColumn[]): ProjectColumn | undefined {
  const sorted = [...columns].sort((a, b) => a.position - b.position);
  return sorted.find(c => c.key === 'backlog' || /backlog/i.test(c.name)) ?? sorted.find(c => !isDoneColumn(c)) ?? sorted[0];
}

async function createTasks(item: ImportPlanItem, project: Project, owner: ImportOwner): Promise<number> {
  if (item.newTasks.length === 0) return 0;
  const column = pickBacklogColumn(await ColumnService.getByProject(project.id));
  if (!column) throw new Error('Não foi possível obter as colunas do Kanban (banco de dados indisponível?). O projeto foi gravado; rode a importação de novo para criar as atividades.');

  let created = 0;
  for (const task of item.newTasks) {
    await TaskService.create({
      projectId: project.id,
      columnId: column.id,
      title: task.title,
      description: describeImportedTask(task, CATALOG_SNAPSHOT_DATE),
      priority: task.priority,
      concluded: false,
      dueDate: null,
      createdById: owner.id,
      createdByName: owner.name
    }, owner.id);
    created += 1;
  }
  return created;
}

/**
 * Aplica o plano item a item. Uma falha num projeto não interrompe os demais:
 * o resultado diz exatamente o que foi gravado e o que falhou.
 */
export async function applyCatalogImport(
  items: ImportPlanItem[],
  owner: ImportOwner,
  onProgress?: (done: number, total: number) => void
): Promise<ImportItemResult[]> {
  const results: ImportItemResult[] = [];
  const work = items.filter(i => i.action !== 'EM_DIA');

  for (const item of work) {
    const { entry } = item;
    try {
      let project: Project;
      if (item.action === 'CRIAR') {
        project = await ProjectService.create({
          ownerId: owner.id,
          ownerName: owner.name,
          name: entry.name,
          slug: entry.slug,
          shortDescription: entry.shortDescription,
          description: entry.description,
          // Projetos importados nascem privados: publicar páginas públicas é decisão do dono.
          visibility: 'PRIVATE',
          status: entry.status,
          technologies: entry.technologies,
          links: entry.links,
          repository: entry.repository,
          techProfile: entry.techProfile
        });
      } else {
        project = item.existing!;
        if (Object.keys(item.patch).length > 0) {
          project = await ProjectService.update(project.id, item.patch, owner.id);
        }
      }
      const tasksCreated = await createTasks(item, project, owner);
      results.push({ repo: entry.repo, action: item.action, ok: true, projectId: project.id, tasksCreated });
    } catch (err) {
      results.push({
        repo: entry.repo,
        action: item.action,
        ok: false,
        tasksCreated: 0,
        error: err instanceof Error ? err.message : String(err)
      });
    }
    onProgress?.(results.length, work.length);
  }
  return results;
}
