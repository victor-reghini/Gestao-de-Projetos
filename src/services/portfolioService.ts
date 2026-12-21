import { BugReport, Project, ProjectColumn, Suggestion, Task } from '@/types';
import { BugReportService, ColumnService, ProjectService, SuggestionService, TaskService } from '@/services/dbService';
import { CloudSqlService } from '@/services/cloudSqlService';

export interface PortfolioData {
  projects: Project[];
  tasks: Task[];
  columns: ProjectColumn[];
  bugs: BugReport[];
  suggestions: Suggestion[];
}

const onlyFrom = <T extends { projectId: string }>(rows: T[], ids: Set<string>) => rows.filter(r => ids.has(r.projectId));

/**
 * Carrega tudo que as telas de portfólio precisam com 4 consultas em lote (em vez de 4 por projeto).
 * Se o banco estiver indisponível, cai no caminho por projeto, que lê do cache local.
 */
export async function loadPortfolioData(userId?: string): Promise<PortfolioData> {
  const projects = await ProjectService.getAll(userId);
  const ids = new Set(projects.map(p => p.id));
  if (ids.size === 0) return { projects, tasks: [], columns: [], bugs: [], suggestions: [] };

  const [tasks, columns, bugs, suggestions] = await Promise.all([
    CloudSqlService.fetchTasks(),
    CloudSqlService.fetchColumns(),
    CloudSqlService.fetchBugs(),
    CloudSqlService.fetchSuggestions()
  ]);

  if (tasks && columns && bugs && suggestions) {
    return {
      projects,
      tasks: onlyFrom(tasks, ids),
      columns: onlyFrom(columns, ids),
      bugs: onlyFrom(bugs, ids),
      suggestions: onlyFrom(suggestions, ids)
    };
  }

  const list = [...ids];
  const [t, c, b, s] = await Promise.all([
    Promise.all(list.map(id => TaskService.getByProject(id))),
    Promise.all(list.map(id => ColumnService.getByProject(id))),
    Promise.all(list.map(id => BugReportService.getByProject(id))),
    Promise.all(list.map(id => SuggestionService.getByProject(id)))
  ]);
  return { projects, tasks: t.flat(), columns: c.flat(), bugs: b.flat(), suggestions: s.flat() };
}
