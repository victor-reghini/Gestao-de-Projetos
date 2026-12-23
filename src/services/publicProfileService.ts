import { getLocalData, initialIdeas, initialProjects } from '@/services/dbService';
import type { Idea, Project } from '@/types';
import { PublicProfileDto, toPublicProfileDto } from '@/utils/publicProfile';

export const PublicProfileService = {
  /**
   * Perfil público de um usuário. null = não existe ou não publicou nada.
   * Sem servidor/banco (desenvolvimento local ou modo demonstração) usa os dados locais do navegador.
   */
  async get(userId: string): Promise<PublicProfileDto | null> {
    try {
      const res = await fetch(`/api/v1/users/${encodeURIComponent(userId)}/public`, { headers: { Accept: 'application/json' } });
      if (res.status === 404) return null;
      if (res.ok) {
        const json = await res.json();
        if (json?.success && json.data) return json.data as PublicProfileDto;
      }
    } catch {
      // cai no modo local abaixo
    }
    return PublicProfileService.fromLocal(userId);
  },

  fromLocal(userId: string): PublicProfileDto | null {
    const projects = getLocalData<Project>('projects', initialProjects).filter(p => p.ownerId === userId);
    const ideas = getLocalData<Idea>('ideas', initialIdeas).filter(i => i.ownerId === userId);
    const dto = toPublicProfileDto({
      user: { id: userId, name: projects[0]?.ownerName || ideas[0]?.ownerName || 'Usuário', avatarUrl: null, memberSince: null },
      projects,
      ideas
    });
    return dto.projects.length === 0 && dto.ideas.length === 0 ? null : dto;
  }
};
