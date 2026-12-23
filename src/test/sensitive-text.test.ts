import { describe, it, expect, vi } from 'vitest';
import { generateKeyPairSync, createSign } from 'node:crypto';
import { containsSensitive, redactSensitive, markSensitiveForDisplay, wrapSensitive } from '@/utils/sensitive';
import { renderMarkdown, markdownToPlainText } from '@/utils/markdown';
import { redactJsonForViewer, redactResponseBody, verifyFirebaseIdToken } from '@/services/server/sensitiveAccess';

const text = 'Público antes.\n\n:::sensivel\nsenha: 1234\n- [ ] trocar\n:::\n\nPúblico depois com [[sensivel: chave abc]] no meio.';

describe('notação de texto sensível', () => {
  it('detecta e remove blocos e trechos', () => {
    expect(containsSensitive(text)).toBe(true);
    expect(containsSensitive('Textos Sensíveis é só um título')).toBe(false);
    const out = redactSensitive(text);
    expect(out).toContain('Público antes.');
    expect(out).toContain('Público depois com  no meio.');
    expect(out).not.toMatch(/1234|abc|trocar|sensivel/i);
  });

  it('falha fechada: bloco ou trecho sem fechamento esconde o restante', () => {
    expect(redactSensitive('ok\n:::sensivel\nsegredo\nmais segredo')).toBe('ok');
    expect(redactSensitive('ok [[sensivel: segredo sem fechar\nlinha seguinte')).toBe('ok\nlinha seguinte');
  });

  it('aceita variações (maiúsculas, acento, espaços)', () => {
    expect(redactSensitive('a\n  :::  Sensível  \nX\n  :::\nb')).toBe('a\nb');
    expect(redactSensitive('a [[ SENSÍVEL : X ]] b')).toBe('a  b');
  });

  it('não confunde o fechamento ":::" com outro conteúdo', () => {
    expect(redactSensitive('a\n:::sensivel\nX\n:::\n:::sensivel\nY\n:::\nb')).toBe('a\nb');
  });

  it('wrapSensitive escolhe bloco ou trecho', () => {
    expect(wrapSensitive('uma linha')).toBe('[[sensivel: uma linha]]');
    expect(wrapSensitive('a\nb')).toBe(':::sensivel\na\nb\n:::');
  });

  it('dono vê o texto destacado; visão pública não tem nada', () => {
    const own = renderMarkdown(text);
    expect(own).toContain('md-sensitive');
    expect(own).toContain('senha: 1234');
    expect(markSensitiveForDisplay('sem marcação')).toBe('sem marcação');
    const pub = renderMarkdown(text, { hideSensitive: true });
    expect(pub).not.toMatch(/1234|abc|md-sensitive/);
    expect(markdownToPlainText(text)).not.toMatch(/1234|abc/);
  });
});

const viewable = (ids: string[], all = false) => ({ resolveViewable: vi.fn(async () => ({ all, ids: new Set(ids) })) });
const payload = {
  success: true,
  data: {
    projects: [{ id: 'p1', slug: 'p1', ownerId: 'dono', description: text, members: [{ userId: 'membro' }] }],
    tasks: [
      { id: 't1', projectId: 'p1', description: text, resolutionNote: '[[sensivel: nota]] ok' },
      { id: 't2', projectId: 'p2', description: text }
    ],
    ideas: [{ id: 'i1', ownerId: 'dono', description: text }]
  }
};

describe('limpeza da resposta por espectador', () => {
  const run = (viewer: string | null, deps = viewable(['p1'])) => redactJsonForViewer(payload as any, viewer, deps).then(r => JSON.stringify(r));

  it('visitante sem login não recebe nada sensível (e nem consulta o banco)', async () => {
    const deps = viewable(['p1']);
    const out = await run(null, deps);
    expect(out).not.toMatch(/1234|abc|chave|"nota"/);
    expect(out).toContain('Público antes.');
    expect(deps.resolveViewable).not.toHaveBeenCalled();
  });

  it('dono e membro veem o projeto e as atividades dele, mas só o dono vê a ideia', async () => {
    for (const viewer of ['dono', 'membro']) {
      const out = JSON.parse(await run(viewer));
      expect(out.data.projects[0].description).toContain('1234');
      expect(out.data.tasks[0].description).toContain('1234');
      expect(out.data.tasks[0].resolutionNote).toContain('nota');
      expect(out.data.tasks[1].description).not.toContain('1234'); // projeto p2 sem vínculo
    }
    expect(JSON.parse(await run('dono')).data.ideas[0].description).toContain('1234');
    expect(JSON.parse(await run('membro')).data.ideas[0].description).not.toContain('1234');
  });

  it('usuário logado sem vínculo não vê; super usuário vê tudo', async () => {
    const stranger = JSON.parse(await run('estranho', viewable([])));
    expect(JSON.stringify(stranger)).not.toMatch(/1234/);
    const sup = JSON.parse(await run('super', viewable([], true)));
    expect(sup.data.tasks[1].description).toContain('1234');
  });

  it('se a consulta de acesso falhar, esconde (falha fechada)', async () => {
    const out = await redactJsonForViewer(payload as any, 'dono', { resolveViewable: async () => { throw new Error('db'); } });
    // o vínculo de dono vem do próprio objeto; as atividades dependem da consulta e ficam ocultas
    expect(JSON.stringify((out as any).data.tasks)).not.toMatch(/1234|nota/);
  });

  it('corpo sem marcador passa intacto; corpo não-JSON também', async () => {
    const deps = viewable([]);
    const body = JSON.stringify({ a: 'texto normal' });
    expect(await redactResponseBody(body, null, deps)).toBe(body);
    expect(await redactResponseBody('não é json com sensível', null, deps)).toBe('não é json com sensível');
    const redacted = JSON.parse(await redactResponseBody(JSON.stringify({ projectId: 'x', d: 'a\n:::sensivel\nS\n:::' }), null, deps));
    expect(redacted.d).toBe('a');
  });
});

describe('verificação do ID token do Firebase', () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const jwk = { ...publicKey.export({ format: 'jwk' }), kid: 'k1' };
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const sign = (payload: object, header: object = { alg: 'RS256', kid: 'k1', typ: 'JWT' }, key = privateKey) => {
    const data = `${b64(header)}.${b64(payload)}`;
    return `${data}.${createSign('RSA-SHA256').update(data).sign(key).toString('base64url')}`;
  };
  const now = 1_800_000_000_000;
  const good = { aud: 'meu-proj', iss: 'https://securetoken.google.com/meu-proj', sub: 'uid-1', iat: now / 1000 - 10, exp: now / 1000 + 3000 };
  const deps = { projectId: 'meu-proj', fetchJwks: async () => [jwk], now: () => now };

  it('aceita token válido e devolve o uid', async () => {
    expect(await verifyFirebaseIdToken(sign(good), deps)).toBe('uid-1');
  });

  it('rejeita expirado, audiência/emissor errados, kid desconhecido e assinatura de outra chave', async () => {
    expect(await verifyFirebaseIdToken(sign({ ...good, exp: now / 1000 - 1 }), deps)).toBeNull();
    expect(await verifyFirebaseIdToken(sign({ ...good, aud: 'outro' }), deps)).toBeNull();
    expect(await verifyFirebaseIdToken(sign({ ...good, iss: 'https://securetoken.google.com/outro' }), deps)).toBeNull();
    expect(await verifyFirebaseIdToken(sign(good, { alg: 'RS256', kid: 'zzz' }), deps)).toBeNull();
    const other = generateKeyPairSync('rsa', { modulusLength: 2048 }).privateKey;
    expect(await verifyFirebaseIdToken(sign(good, undefined, other), deps)).toBeNull();
  });

  it('rejeita alg=none, lixo e ausência de projeto configurado', async () => {
    expect(await verifyFirebaseIdToken(`${b64({ alg: 'none', kid: 'k1' })}.${b64(good)}.`, deps)).toBeNull();
    expect(await verifyFirebaseIdToken('abc', deps)).toBeNull();
    expect(await verifyFirebaseIdToken(undefined, deps)).toBeNull();
    expect(await verifyFirebaseIdToken(sign(good), { ...deps, projectId: '' })).toBeNull();
  });
});
