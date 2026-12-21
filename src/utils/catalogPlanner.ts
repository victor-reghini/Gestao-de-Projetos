import { CatalogEntry, CatalogTask, InfraItem, Project, ProjectLink, Task, TechProfile } from '@/types';
import { slugify } from './validationUtils';

/**
 * Planejamento puro da importação do catálogo: decide o que criar, o que completar e quais
 * atividades novas entram. Nunca sobrescreve um campo que já tenha conteúdo no projeto.
 */

export type MatchKind = 'REPOSITORIO' | 'LINK' | 'SLUG' | 'NOME';

const MATCH_RANK: Record<MatchKind, number> = { REPOSITORIO: 4, LINK: 3, SLUG: 2, NOME: 1 };

export interface ImportPlanItem {
  entry: CatalogEntry;
  /** Projeto existente que será completado; ausente = projeto novo. */
  existing?: Project;
  matchedBy?: MatchKind;
  action: 'CRIAR' | 'COMPLETAR' | 'EM_DIA';
  /** Campos a gravar no projeto existente (vazio quando nada falta). */
  patch: Partial<Project>;
  /** Descrição legível do que muda, para a prévia. */
  changes: string[];
  newTasks: CatalogTask[];
}

export function normalizeUrl(url?: string | null): string {
  return (url ?? '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\/(www\.)?/, '')
    .replace(/\.git$/, '')
    .replace(/\/+$/, '');
}

export function normalizeText(text?: string | null): string {
  return (text ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '');
}

export function matchKind(project: Project, entry: CatalogEntry): MatchKind | null {
  const repoUrl = normalizeUrl(entry.repository.url);
  if (normalizeUrl(project.repository?.url) === repoUrl) return 'REPOSITORIO';
  if ((project.links ?? []).some(l => normalizeUrl(l.url) === repoUrl)) return 'LINK';
  if (project.slug === entry.slug || project.slug === slugify(entry.name)) return 'SLUG';
  const name = normalizeText(project.name);
  if (name && (name === normalizeText(entry.name) || name === normalizeText(entry.repo))) return 'NOME';
  return null;
}

/** Casa projetos e entradas do catálogo sem repetir nenhum dos dois lados (melhor evidência primeiro). */
export function matchProjects(projects: Project[], catalog: CatalogEntry[]): Map<string, { project: Project; kind: MatchKind }> {
  const pairs: Array<{ entry: CatalogEntry; project: Project; kind: MatchKind }> = [];
  for (const entry of catalog) {
    for (const project of projects) {
      const kind = matchKind(project, entry);
      if (kind) pairs.push({ entry, project, kind });
    }
  }
  pairs.sort((a, b) => MATCH_RANK[b.kind] - MATCH_RANK[a.kind]);

  const usedProjects = new Set<string>();
  const result = new Map<string, { project: Project; kind: MatchKind }>();
  for (const pair of pairs) {
    if (result.has(pair.entry.repo) || usedProjects.has(pair.project.id)) continue;
    result.set(pair.entry.repo, { project: pair.project, kind: pair.kind });
    usedProjects.add(pair.project.id);
  }
  return result;
}

export function findCatalogEntry(project: Project, catalog: CatalogEntry[]): CatalogEntry | undefined {
  let best: { entry: CatalogEntry; rank: number } | undefined;
  for (const entry of catalog) {
    const kind = matchKind(project, entry);
    if (kind && (!best || MATCH_RANK[kind] > best.rank)) best = { entry, rank: MATCH_RANK[kind] };
  }
  return best?.entry;
}

const isBlank = (value?: string | null) => !value || value.trim().length === 0;

function mergeTechProfile(current: TechProfile | undefined, incoming: TechProfile): { value?: TechProfile; changes: string[] } {
  if (!current) return { value: incoming, changes: ['ficha técnica (hospedagem, custos e ferramentas)'] };

  const changes: string[] = [];
  const next: TechProfile = { ...current, infra: [...(current.infra ?? [])], tools: [...(current.tools ?? [])] };

  if (isBlank(next.productionUrl) && incoming.productionUrl) { next.productionUrl = incoming.productionUrl; changes.push('URL de produção'); }
  if (isBlank(next.hostingSummary) && incoming.hostingSummary) { next.hostingSummary = incoming.hostingSummary; changes.push('resumo de hospedagem'); }

  const knownInfra = new Set(next.infra.map((i: InfraItem) => normalizeText(i.name)));
  const missingInfra = incoming.infra.filter(i => !knownInfra.has(normalizeText(i.name)));
  if (missingInfra.length > 0) { next.infra.push(...missingInfra); changes.push(`${missingInfra.length} item(ns) de infraestrutura`); }

  const knownTools = new Set(next.tools.map(normalizeText));
  const missingTools = incoming.tools.filter(t => !knownTools.has(normalizeText(t)));
  if (missingTools.length > 0) { next.tools.push(...missingTools); changes.push(`${missingTools.length} ferramenta(s)`); }

  if ((!next.envVars || next.envVars.length === 0) && incoming.envVars?.length) { next.envVars = incoming.envVars; changes.push('variáveis de ambiente (nomes)'); }

  return changes.length > 0 ? { value: next, changes } : { changes };
}

/** Calcula só o que falta num projeto existente. Nada que já tenha conteúdo é substituído. */
export function buildCompletionPatch(project: Project, entry: CatalogEntry): { patch: Partial<Project>; changes: string[] } {
  const patch: Partial<Project> = {};
  const changes: string[] = [];

  if (isBlank(project.description) || project.description.trim().length < 20) {
    patch.description = entry.description;
    changes.push('descrição');
  }
  if (isBlank(project.shortDescription)) {
    patch.shortDescription = entry.shortDescription;
    changes.push('descrição curta');
  }

  const knownTech = new Set((project.technologies ?? []).map(normalizeText));
  const missingTech = entry.technologies.filter(t => !knownTech.has(normalizeText(t)));
  if (missingTech.length > 0) {
    patch.technologies = [...(project.technologies ?? []), ...missingTech];
    changes.push(`${missingTech.length} tecnologia(s)`);
  }

  const knownLinks = new Set((project.links ?? []).map(l => normalizeUrl(l.url)));
  const missingLinks: ProjectLink[] = entry.links.filter(l => !knownLinks.has(normalizeUrl(l.url)));
  if (missingLinks.length > 0) {
    patch.links = [...(project.links ?? []), ...missingLinks];
    changes.push(`${missingLinks.length} link(s)`);
  }

  if (!project.repository) {
    patch.repository = entry.repository;
    changes.push('repositório');
  }

  const profile = mergeTechProfile(project.techProfile, entry.techProfile);
  if (profile.value) patch.techProfile = profile.value;
  changes.push(...profile.changes);

  return { patch, changes };
}

/** Atividades do catálogo que ainda não existem no projeto (comparação por título normalizado). */
export function selectNewTasks(entry: CatalogEntry, existingTasks: Task[]): CatalogTask[] {
  const known = new Set(existingTasks.map(t => normalizeText(t.title)));
  return entry.tasks.filter(t => !known.has(normalizeText(t.title)));
}

export function planItem(entry: CatalogEntry, existing: Project | undefined, existingTasks: Task[], matchedBy?: MatchKind): ImportPlanItem {
  if (!existing) {
    return { entry, action: 'CRIAR', patch: {}, changes: ['projeto novo com ficha técnica completa'], newTasks: entry.tasks };
  }
  const { patch, changes } = buildCompletionPatch(existing, entry);
  const newTasks = selectNewTasks(entry, existingTasks.filter(t => t.projectId === existing.id));
  if (newTasks.length > 0) changes.push(`${newTasks.length} atividade(s) nova(s)`);
  const action = Object.keys(patch).length > 0 || newTasks.length > 0 ? 'COMPLETAR' : 'EM_DIA';
  return { entry, existing, matchedBy, action, patch, changes, newTasks };
}

export function planCatalogImport(projects: Project[], tasks: Task[], catalog: CatalogEntry[]): ImportPlanItem[] {
  const matches = matchProjects(projects, catalog);
  return catalog.map(entry => {
    const match = matches.get(entry.repo);
    return planItem(entry, match?.project, tasks, match?.kind);
  });
}

/** Texto gravado na atividade importada: descrição + evidência encontrada na validação. */
export function describeImportedTask(task: CatalogTask, snapshotDate: string): string {
  const [y, m, d] = snapshotDate.split('-');
  return `${task.description}\n\nValidação de ${d}/${m}/${y}: ${task.evidence}`;
}
