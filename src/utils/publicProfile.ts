import type { Idea, Project } from '@/types';
import { redactSensitive } from './sensitive';

export interface PublicProjectCard {
  id: string;
  slug: string;
  name: string;
  shortDescription: string;
  status: Project['status'];
  technologies: string[];
  repositoryUrl?: string;
  updatedAt: string;
}

export interface PublicIdeaCard {
  id: string;
  title: string;
  description: string;
  status: Idea['status'];
  technologies: string[];
  updatedAt: string;
}

export interface PublicProfileDto {
  user: { id: string; name: string; avatarUrl: string | null; memberSince: string | null };
  projects: PublicProjectCard[];
  ideas: PublicIdeaCard[];
}

/**
 * Reduz o perfil ao que é seguro expor: só campos de exibição (nada de membros, e-mails, tokens ou links internos),
 * apenas itens PÚBLICOS e sem trechos marcados como sensíveis (o perfil público é a visão de visitante para todos).
 */
export function toPublicProfileDto(input: { user: PublicProfileDto['user']; projects: Project[]; ideas: Idea[] }): PublicProfileDto {
  return {
    user: { id: input.user.id, name: input.user.name, avatarUrl: input.user.avatarUrl, memberSince: input.user.memberSince },
    projects: input.projects
      .filter(p => p.visibility === 'PUBLIC' && p.status !== 'ARQUIVADO')
      .map(p => ({
        id: p.id,
        slug: p.slug,
        name: p.name,
        shortDescription: redactSensitive(p.shortDescription || p.description || '').slice(0, 280),
        status: p.status,
        technologies: p.technologies || [],
        repositoryUrl: p.repository?.url,
        updatedAt: p.updatedAt
      })),
    ideas: input.ideas
      .filter(i => i.visibility === 'PUBLIC')
      .map(i => ({
        id: i.id,
        title: i.title,
        description: redactSensitive(i.description).slice(0, 600),
        status: i.status,
        technologies: i.technologies || [],
        updatedAt: i.updatedAt
      }))
  };
}
