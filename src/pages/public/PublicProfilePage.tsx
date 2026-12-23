import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Globe, GitBranch, Lightbulb, Layers, UserRound, AlertCircle } from 'lucide-react';
import { PublicProfileService } from '@/services/publicProfileService';
import type { PublicProfileDto } from '@/utils/publicProfile';
import { STATUS_META } from '@/utils/portfolioUtils';
import { markdownToPlainText } from '@/utils/markdown';

const initials = (name: string) => name.trim().split(/\s+/).slice(0, 2).map(p => p[0]?.toUpperCase()).join('') || '?';

const Chip: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <span className="text-[11px] px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-medium">{children}</span>
);

export const PublicProfilePage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const [profile, setProfile] = useState<PublicProfileDto | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    PublicProfileService.get(userId || '').then(p => { if (!cancelled) { setProfile(p); setLoading(false); } });
    return () => { cancelled = true; };
  }, [userId]);

  useEffect(() => {
    if (profile) document.title = `${profile.user.name} · Projetos e ideias públicos`;
  }, [profile]);

  if (loading) return <div className="max-w-7xl mx-auto px-4 py-24 text-center text-sm text-slate-400">Carregando perfil…</div>;

  if (!profile) {
    return (
      <div className="py-24 text-center max-w-md mx-auto">
        <AlertCircle className="w-10 h-10 text-slate-500 mx-auto mb-3" />
        <h1 className="text-lg font-bold text-white mb-1">Perfil não encontrado</h1>
        <p className="text-sm text-slate-400">Este usuário não existe ou ainda não publicou projetos ou ideias.</p>
      </div>
    );
  }

  const { user, projects, ideas } = profile;
  const since = user.memberSince ? new Date(user.memberSince).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }) : null;

  return (
    <div className="max-w-7xl mx-auto px-4 py-10 space-y-8 animate-fade-in">
      <header className="flex items-center gap-4">
        {user.avatarUrl ? (
          <img src={user.avatarUrl} alt={`Foto de ${user.name}`} className="w-16 h-16 rounded-full object-cover border border-slate-700" />
        ) : (
          <div className="w-16 h-16 rounded-full bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center text-xl font-bold text-indigo-200" aria-hidden="true">{initials(user.name)}</div>
        )}
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">{user.name}</h1>
          <p className="text-sm text-slate-400 flex items-center gap-1.5">
            <UserRound className="w-3.5 h-3.5" /> {projects.length} {projects.length === 1 ? 'projeto público' : 'projetos públicos'} · {ideas.length} {ideas.length === 1 ? 'ideia pública' : 'ideias públicas'}{since ? ` · desde ${since}` : ''}
          </p>
        </div>
      </header>

      <section aria-labelledby="perfil-projetos">
        <h2 id="perfil-projetos" className="text-base font-bold text-white mb-3 flex items-center gap-2"><Layers className="w-4 h-4 text-indigo-400" /> Projetos públicos</h2>
        {projects.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhum projeto público.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {projects.map(p => (
              <article key={p.id} className="glass-panel p-5 flex flex-col gap-3">
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-base font-bold text-white leading-snug">
                    <Link to={`/p/${p.slug}`} className="hover:text-indigo-300">{p.name}</Link>
                  </h3>
                  <span className={`shrink-0 text-[10px] font-bold px-2 py-0.5 rounded-full border ${STATUS_META[p.status]?.chip ?? ''}`}>{STATUS_META[p.status]?.label ?? p.status}</span>
                </div>
                <p className="text-sm text-slate-300 line-clamp-3">{markdownToPlainText(p.shortDescription)}</p>
                {p.technologies.length > 0 && <div className="flex flex-wrap gap-1.5">{p.technologies.slice(0, 8).map(t => <Chip key={t}>{t}</Chip>)}</div>}
                <div className="flex items-center gap-3 mt-auto pt-1 text-xs">
                  <Link to={`/p/${p.slug}`} className="text-indigo-300 hover:text-indigo-200 flex items-center gap-1"><Globe className="w-3.5 h-3.5" /> Ver projeto</Link>
                  {p.repositoryUrl && /^https:\/\//.test(p.repositoryUrl) && (
                    <a href={p.repositoryUrl} target="_blank" rel="noopener noreferrer" className="text-slate-400 hover:text-white flex items-center gap-1"><GitBranch className="w-3.5 h-3.5" /> Repositório</a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section aria-labelledby="perfil-ideias">
        <h2 id="perfil-ideias" className="text-base font-bold text-white mb-3 flex items-center gap-2"><Lightbulb className="w-4 h-4 text-amber-400" /> Ideias públicas</h2>
        {ideas.length === 0 ? (
          <p className="text-sm text-slate-400">Nenhuma ideia pública.</p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {ideas.map(i => (
              <article key={i.id} className="glass-panel p-5 flex flex-col gap-2">
                <h3 className="text-base font-bold text-white leading-snug">{i.title}</h3>
                <p className="text-sm text-slate-300 line-clamp-4">{markdownToPlainText(i.description)}</p>
                {i.technologies.length > 0 && <div className="flex flex-wrap gap-1.5 pt-1">{i.technologies.slice(0, 8).map(t => <Chip key={t}>{t}</Chip>)}</div>}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
