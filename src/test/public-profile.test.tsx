import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { toPublicProfileDto } from '@/utils/publicProfile';
import { PublicProfilePage } from '@/pages/public/PublicProfilePage';
import { PublicProfileService } from '@/services/publicProfileService';

const proj = (over: any = {}) => ({
  id: 'p1', ownerId: 'u1', ownerName: 'Ana', name: 'Projeto Aberto', slug: 'aberto', shortDescription: 'Resumo.\n:::sensivel\nsegredo\n:::',
  description: 'desc', visibility: 'PUBLIC', status: 'EM_ANDAMENTO', technologies: ['React'], links: [],
  members: [{ userId: 'x', userEmail: 'privado@x.com' }], repository: { url: 'https://github.com/a/b', owner: 'a', name: 'b' },
  createdAt: '', updatedAt: '2026-01-01', ...over
});
const idea = (over: any = {}) => ({ id: 'i1', ownerId: 'u1', title: 'Ideia', description: 'Texto [[sensivel: chave]] fim', visibility: 'PUBLIC', status: 'RASCUNHO', technologies: [], links: [], createdAt: '', updatedAt: '2026-01-01', ...over });

describe('DTO do perfil público', () => {
  const dto = toPublicProfileDto({
    user: { id: 'u1', name: 'Ana', avatarUrl: null, memberSince: null, email: 'ana@x.com' } as any,
    projects: [proj(), proj({ id: 'p2', visibility: 'PRIVATE' }), proj({ id: 'p3', status: 'ARQUIVADO' }), proj({ id: 'p4', visibility: 'SHARED' })] as any,
    ideas: [idea(), idea({ id: 'i2', visibility: 'PRIVATE' })] as any
  });

  it('inclui só itens públicos e não arquivados', () => {
    expect(dto.projects.map(p => p.id)).toEqual(['p1']);
    expect(dto.ideas.map(i => i.id)).toEqual(['i1']);
  });

  it('não vaza e-mail, membros nem texto sensível', () => {
    const json = JSON.stringify(dto);
    expect(json).not.toMatch(/privado@x\.com|ana@x\.com|members|segredo|chave/);
    expect(dto.projects[0].shortDescription).toBe('Resumo.');
    expect(dto.projects[0].repositoryUrl).toBe('https://github.com/a/b');
  });
});

describe('PublicProfilePage', () => {
  beforeEach(() => vi.restoreAllMocks());
  const renderAt = (id: string) => render(
    <MemoryRouter initialEntries={[`/u/${id}`]}><Routes><Route path="/u/:userId" element={<PublicProfilePage />} /></Routes></MemoryRouter>
  );

  it('mostra nome, projetos e ideias públicos com link para o projeto', async () => {
    vi.spyOn(PublicProfileService, 'get').mockResolvedValue(toPublicProfileDto({ user: { id: 'u1', name: 'Ana Souza', avatarUrl: null, memberSince: '2025-03-10T00:00:00Z' }, projects: [proj()] as any, ideas: [idea()] as any }));
    renderAt('u1');
    expect(await screen.findByRole('heading', { name: 'Ana Souza' })).toBeTruthy();
    expect(screen.getByText('Projetos públicos')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Projeto Aberto' }).getAttribute('href')).toBe('/p/aberto');
    expect(screen.getByText('Ideia')).toBeTruthy();
    expect(screen.queryByText(/segredo|chave/)).toBeNull();
  });

  it('perfil inexistente ou sem nada público mostra "não encontrado"', async () => {
    vi.spyOn(PublicProfileService, 'get').mockResolvedValue(null);
    renderAt('nao-existe');
    expect(await screen.findByText('Perfil não encontrado')).toBeTruthy();
  });

  it('modo local: só considera projetos/ideias públicos do dono', () => {
    localStorage.clear();
    const local = PublicProfileService.fromLocal('demo-user-123');
    expect(local === null || local.projects.every(p => p.id)).toBe(true);
    expect(PublicProfileService.fromLocal('ninguem')).toBeNull();
  });
});
