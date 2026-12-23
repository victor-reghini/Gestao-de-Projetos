# Firebase — Gestão de Projetos

O Firebase é usado **somente para Authentication (login Google/e-mail) e Storage (avatares e prints de bugs)**.
Os dados do sistema ficam no **Neon (PostgreSQL)**. O Realtime Database e o Cloud SQL/Data Connect **não são mais usados**:
se ainda existirem no console, desative o Realtime Database (ou deixe as regras como `".read": false, ".write": false`).

## Configuração do app web

As variáveis `VITE_FIREBASE_*` são lidas de `.env`/`.env.local` (desenvolvimento), `.env.production` ou das *Environment variables* da Netlify.
Modelo em `.env.example`. **Não há valores padrão no código**: sem as variáveis o login real fica desativado (o modo demo público continua funcionando).

## Storage (`storage.rules`)

| Pasta | Leitura | Escrita |
| :--- | :--- | :--- |
| `avatars/{uid}_{timestamp}_{nome}` | pública | só o próprio usuário logado (nome começa com o UID), imagem até 2 MB |
| `bug-reports/{arquivo}` | pública | **apenas criar** (visitantes podem enviar prints), imagem até 5 MB; sem sobrescrever/apagar |
| `attachments/{projectId}/{arquivo}` | usuário logado | usuário logado, até 25 MB (autorização por projeto fica na API) |
| qualquer outro caminho | negada | negada |

Se o upload falhar, o app cai para Data URL (comportamento já existente em `dbService.ts`).

### Publicar
```bash
npx firebase-tools@13 login
npx firebase-tools@13 use <id-do-projeto>
npx firebase-tools@13 deploy --only storage
```

### Testar localmente (emuladores)
```bash
npx firebase-tools@13 emulators:start --only auth,storage --project demo-gestor
```
Os emuladores exigem Java (21 funciona com `firebase-tools@13`).

## Recomendações no console (não dá para versionar)
- **App Check** (reCAPTCHA) para Storage e Auth: reduz abuso do envio anônimo de prints.
- **Restringir a chave de API web** por referenciador HTTP (domínio do Netlify, `*.firebaseapp.com`, `localhost`) em Google Cloud › APIs e serviços › Credenciais.
- **Authentication › Configurações › Domínios autorizados**: manter só os domínios usados.
- Alertas de segurança do Firebase por e-mail devem parar depois de publicar estas regras e desativar o Realtime Database.
