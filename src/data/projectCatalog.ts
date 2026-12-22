// Gerado a partir da análise dos repositórios em 2026-12-21. Edite os dados no Gestor; este arquivo é só a carga inicial.
// Custos em reais (BRL) por mês. Itens ESTIMADO/DESCONHECIDO precisam ser confirmados nas faturas.
import { CatalogEntry } from '@/types';

export const CATALOG_SNAPSHOT_DATE = '2026-12-21';

export const PROJECT_CATALOG: CatalogEntry[] = [
  {
    "repo": "wiki-parfum",
    "name": "Wiki Parfum",
    "slug": "wiki-parfum",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Enciclopédia visual e catálogo interativo de perfumes para o mercado brasileiro.",
    "description": "Catálogo com mais de 10 mil fragrâncias e 741 marcas, com busca por acordes, notas, público e preço, comparação entre originais e contratipos, páginas SEO estáticas e identificação de perfume por foto (DINOv2 + Gemini).",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS",
      "Firebase",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://wikiparfum.cloud",
      "hostingSummary": "Front estático na Netlify; dados e funções no Firebase (projeto wiki-parfum-br).",
      "infra": [
        {
          "id": "wiki-parfum-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "wiki-parfum-infra-2",
          "name": "Firebase (Firestore, Storage, Functions)",
          "category": "BANCO_DE_DADOS",
          "plan": "Provável Blaze (pay-as-you-go)",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Cloud Functions exige o plano Blaze. Custo real depende do uso; verificar a fatura do Google Cloud. Projeto Firebase \"wiki-parfum-br\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/wiki-parfum-br/overview"
        },
        {
          "id": "wiki-parfum-infra-3",
          "name": "Gemini API",
          "category": "IA_API",
          "plan": "Pay-as-you-go",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Uso limitado por PHOTO_ID_DAILY_LIMIT / PHOTO_ID_GLOBAL_DAILY_LIMIT. Verificar consumo no Google AI Studio."
        },
        {
          "id": "wiki-parfum-infra-4",
          "name": "Domínio wikiparfum.cloud",
          "category": "DOMINIO",
          "plan": "Registro anual",
          "monthlyCost": 9,
          "confidence": "ESTIMADO",
          "notes": "Valor anual estimado dividido por 12. Confirmar no registrador."
        }
      ],
      "tools": [
        "Netlify",
        "Firebase (Firestore, Storage, Cloud Functions)",
        "Gemini API",
        "Hugging Face Transformers (DINOv2)",
        "sharp",
        "Amazon Associates"
      ],
      "envVars": [
        "VITE_FIREBASE_API_KEY",
        "VITE_FIREBASE_PROJECT_ID",
        "VITE_DATA_SOURCE",
        "VITE_AMAZON_ASSOCIATE_TAG",
        "GOOGLE_APPLICATION_CREDENTIALS"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "wiki-parfum",
      "url": "https://github.com/victor-reghini/wiki-parfum",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/wiki-parfum"
      },
      {
        "title": "Produção",
        "url": "https://wikiparfum.cloud"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-20T03:19:46-03:00",
      "commits30d": 10,
      "recent": [
        {
          "sha": "7e4ac4b",
          "date": "2026-12-20T03:19:46-03:00",
          "message": "feat: add kids perfumes, clean catalog names and harden security"
        },
        {
          "sha": "60bf168",
          "date": "2026-12-20T00:36:16-03:00",
          "message": "feat: add 360 national-brand perfumes, fix bottle images and suggest national alternatives"
        },
        {
          "sha": "ecc046b",
          "date": "2026-12-18T20:50:20-03:00",
          "message": "feat: add DINOv2 visual bottle search and Gemini verification for photo identification"
        },
        {
          "sha": "13a57d4",
          "date": "2026-12-18T13:33:13-03:00",
          "message": "docs: update README with comprehensive project documentation and architecture details"
        },
        {
          "sha": "3816566",
          "date": "2026-12-18T11:15:21-03:00",
          "message": "refactor: generate static SEO pages and sitemaps during build"
        }
      ]
    },
    "tasks": [
      {
        "title": "Configurar CI (typecheck + testes) no GitHub Actions",
        "priority": "MEDIA",
        "description": "Rodar `npm run typecheck` e `npm test` a cada push/PR.",
        "evidence": "Existem 16 arquivos de teste e scripts `typecheck`/`test`, mas não há .github/workflows."
      },
      {
        "title": "Levantar custo real de Firebase e Gemini e atualizar a ficha técnica",
        "priority": "MEDIA",
        "description": "Conferir a fatura do Google Cloud e o consumo do Gemini; registrar valores confirmados no Gestor.",
        "evidence": "Custos marcados como DESCONHECIDO: Cloud Functions exige Blaze e a identificação por foto consome a API Gemini."
      }
    ]
  },
  {
    "repo": "enneagram",
    "name": "Enneagram Axes",
    "slug": "enneagram",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Quiz de 12 eixos que mapeia os 9 tipos do Eneagrama e as 3 variantes instintivas.",
    "description": "Teste com banco de 240 itens, motor de pontuação e simulação, resultados compartilháveis (/r/:id) com metatags dinâmicas via Edge Function e persistência no Neon.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS",
      "Zod",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://enneagram-axes.netlify.app",
      "hostingSummary": "Netlify (SPA + Functions + Edge Function) com Postgres na Neon.",
      "infra": [
        {
          "id": "enneagram-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "enneagram-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        }
      ],
      "tools": [
        "Netlify Functions",
        "Netlify Edge Functions",
        "Neon",
        "Chrome headless (geração de og-image)"
      ],
      "envVars": [
        "DATABASE_URL",
        "RESULT_SIGNING_SECRET"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "enneagram",
      "url": "https://github.com/victor-reghini/enneagram",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/enneagram"
      },
      {
        "title": "Produção",
        "url": "https://enneagram-axes.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-20T00:55:08-03:00",
      "commits30d": 3,
      "recent": [
        {
          "sha": "8b81e2b",
          "date": "2026-12-20T00:55:08-03:00",
          "message": "feat(questões): revisão editorial dos 240 itens e auditoria do banco"
        },
        {
          "sha": "db41975",
          "date": "2026-12-19T22:58:30-03:00",
          "message": "feat(seo): og-image, sitemap, canonical e noindex para resultados"
        },
        {
          "sha": "8b0fbda",
          "date": "2026-12-19T22:39:03-03:00",
          "message": "feat: Enneagram Axes — quiz de 12 eixos (9 tipos + 3 instintos)"
        }
      ]
    },
    "tasks": [
      {
        "title": "Atualizar docs/PROJECT.md: og-image e sitemap já foram entregues",
        "priority": "BAIXA",
        "description": "Marcar como concluído o item \"og-image.png estática e sitemap.xml\".",
        "evidence": "public/og-image.png e public/sitemap.xml existem e o commit db41975 entregou o SEO."
      },
      {
        "title": "Gráfico radial dos 9 tipos na tela de resultado",
        "priority": "MEDIA",
        "description": "Item aberto do docs/PROJECT.md.",
        "evidence": "Item não marcado e nenhum componente de radar/polígono encontrado em src/."
      },
      {
        "title": "Teste e2e automatizado no CI",
        "priority": "MEDIA",
        "description": "Criar pipeline de CI com testes e2e (hoje só há testes unitários).",
        "evidence": "Não existe pasta e2e nem .github/workflows; os 43 testes citados no README rodam apenas localmente."
      },
      {
        "title": "Tabela de compatibilidade 9×9 escrita à mão",
        "priority": "BAIXA",
        "description": "Hoje a análise é composta por regras + textos por tipo.",
        "evidence": "Item aberto do docs/PROJECT.md."
      },
      {
        "title": "Revisão de acessibilidade com leitor de tela",
        "priority": "MEDIA",
        "description": "Revisar o quiz e os resultados com leitor de tela.",
        "evidence": "Item aberto do docs/PROJECT.md; atributos aria/role aparecem em apenas 7 arquivos de src/."
      }
    ]
  },
  {
    "repo": "e-commerce-livraria",
    "name": "E-commerce Livraria — Backend",
    "slug": "e-commerce-livraria",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Backend multi-tenant de e-commerce, PDV e gestão para livrarias (Java 21 + Spring Boot).",
    "description": "API com e-commerce, PDV offline-first, módulo fiscal, ebooks e administração, rodando em Kubernetes (k3s) num VPS com observabilidade (Prometheus, Grafana, Loki) e pipeline CI/CD com imagem assinada (cosign).",
    "technologies": [
      "Java 21",
      "Spring Boot",
      "PostgreSQL",
      "Redis",
      "RabbitMQ",
      "Docker",
      "Kubernetes (k3s)"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://ecommerce-livraria.netlify.app",
      "hostingSummary": "VPS Hostinger KVM4 (4 vCPU, 16 GB) com k3s em nó único; frontend na Netlify.",
      "infra": [
        {
          "id": "e-commerce-livraria-infra-1",
          "name": "VPS Hostinger KVM4",
          "category": "HOSPEDAGEM",
          "plan": "4 vCPU / 16 GB / 193 GB",
          "monthlyCost": 90,
          "confidence": "ESTIMADO",
          "notes": "Valor estimado; a documentação do repositório não informa o preço. Confirmar na fatura da Hostinger.",
          "url": "https://hpanel.hostinger.com/"
        },
        {
          "id": "e-commerce-livraria-infra-2",
          "name": "GitHub Container Registry",
          "category": "CI_CD",
          "plan": "Gratuito",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Imagens do backend em ghcr.io."
        },
        {
          "id": "e-commerce-livraria-infra-3",
          "name": "Domínio",
          "category": "DOMINIO",
          "plan": "sslip.io (sem domínio próprio)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "A API usa api.<ip>.sslip.io; não há domínio próprio."
        }
      ],
      "tools": [
        "Traefik",
        "cert-manager (Let's Encrypt)",
        "MinIO (S3)",
        "Prometheus",
        "Grafana",
        "Loki",
        "Headlamp",
        "GitHub Actions",
        "GHCR",
        "cosign"
      ],
      "envVars": [
        "SPRING_DATASOURCE_URL",
        "JWT_SECRET",
        "AWS_S3_BUCKET_MEDIA",
        "CORS_ALLOWED_ORIGINS"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "e-commerce-livraria",
      "url": "https://github.com/victor-reghini/e-commerce-livraria",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/e-commerce-livraria"
      },
      {
        "title": "Produção",
        "url": "https://ecommerce-livraria.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-19T18:34:45-03:00",
      "commits30d": 10,
      "recent": [
        {
          "sha": "707f0d7",
          "date": "2026-12-19T18:34:45-03:00",
          "message": "Merge pull request #3 from victor-reghini/claude/wizardly-ride-3obye8"
        },
        {
          "sha": "11e95f0",
          "date": "2026-12-19T21:16:53+00:00",
          "message": "fix(headlamp): remove flag inexistente; contexto in-cluster se chama 'main'"
        },
        {
          "sha": "4ca9560",
          "date": "2026-12-19T21:15:07+00:00",
          "message": "feat(ops): painel central de operações, Headlamp (gestão do cluster) e seção Kubernetes na documentação"
        },
        {
          "sha": "107d133",
          "date": "2026-12-19T21:07:41+00:00",
          "message": "docs(portal): links de Grafana/Prometheus/RabbitMQ/MinIO e exemplos seguem o domínio da API"
        },
        {
          "sha": "9e59395",
          "date": "2026-12-19T20:54:03+00:00",
          "message": "docs(deploy): document monitoring and admin endpoints"
        }
      ]
    },
    "tasks": [
      {
        "title": "Corrigir badge de CI do README (aponta para github.com/usuario/...)",
        "priority": "BAIXA",
        "description": "Trocar o placeholder `usuario` por `victor-reghini` nas URLs dos badges.",
        "evidence": "README.md aponta o badge para github.com/usuario/e-commerce-livraria."
      },
      {
        "title": "Corrigir o 500 ao criar usuário com filiais e ao vincular filiais (POST /api/v1/users e /users/{id}/companies)",
        "priority": "ALTA",
        "description": "Criar um usuário já com companyIds, ou vinculá-lo depois a filiais, retorna 500 (DataIntegrityViolationException na inserção em user_companies, violação de FK user_companies_user_id_fkey). Provável causa: o vínculo é gravado antes de o usuário ser persistido/confirmado na mesma transação. Adicionar teste de integração cobrindo os dois fluxos.",
        "evidence": "Reproduzido em 22/12/2026 rodando o backend local (Java 21 + Postgres 16): POST /users com companyIds e POST /users/{id}/companies responderam 500; sem companyIds o usuário é criado normalmente."
      },
      {
        "title": "Alinhar a senha documentada do admin de desenvolvimento ao hash do seed V2",
        "priority": "MEDIA",
        "description": "O login com a senha documentada (Admin@123456, também preenchida pelo botão de acesso rápido do frontend) falha com 401: o hash BCrypt de V2__seed_initial_tenant.sql não corresponde a ela. Gerar o hash correto (ou trocar a senha documentada) e cobrir com um teste de login do admin seed. Atenção: o login exige o header X-Tenant-ID por causa do RLS.",
        "evidence": "Em 22/12/2026 o login do admin seed retornou 401 com a senha documentada; só funcionou após regravar o hash localmente."
      },
      {
        "title": "Retornar 400 (e não 500) em GET /api/v1/stock/available sem companyId",
        "priority": "BAIXA",
        "description": "O parâmetro companyId é obrigatório, mas a ausência dele gera erro interno. Tratar MissingServletRequestParameterException no GlobalExceptionHandler.",
        "evidence": "Chamada sem o parâmetro respondeu 500 em 22/12/2026."
      },
      {
        "title": "Plano de alta disponibilidade e teste de restauração de backup",
        "priority": "MEDIA",
        "description": "O nó único é ponto único de falha; validar a restauração dos backups em /var/backups.",
        "evidence": "deploy/README.md reconhece que um servidor só não garante 100% de disponibilidade."
      },
      {
        "title": "Registrar domínio próprio para API e S3",
        "priority": "MEDIA",
        "description": "Substituir os hosts sslip.io por domínio próprio com HTTPS.",
        "evidence": "ADMIN.md: \"não há domínio próprio\"."
      },
      {
        "title": "Confirmar o custo real do VPS na ficha técnica",
        "priority": "BAIXA",
        "description": "Trocar a estimativa pelo valor da fatura.",
        "evidence": "Custo do VPS marcado como ESTIMADO."
      }
    ]
  },
  {
    "repo": "e-commerce-livraria-frontend",
    "name": "E-commerce Livraria — Frontend",
    "slug": "e-commerce-livraria-frontend",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Loja virtual, PDV móvel offline-first e painel administrativo (Next.js 15).",
    "description": "Cliente da plataforma de livrarias: loja pública, carrinho e checkout Pagar.me v5, módulos administrativos (pedidos, frete, pagamentos, banners), PDV com leitura de código de barras e orçamento B2B.",
    "technologies": [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS",
      "Zustand",
      "TanStack Query",
      "Dexie (IndexedDB)",
      "Zod"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://ecommerce-livraria.netlify.app",
      "hostingSummary": "Netlify, consumindo a API do VPS.",
      "infra": [
        {
          "id": "e-commerce-livraria-frontend-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "e-commerce-livraria-frontend-infra-2",
          "name": "Pagar.me",
          "category": "PAGAMENTOS",
          "plan": "Taxa por transação",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Sem custo fixo conhecido; taxas dependem do contrato com o gateway."
        }
      ],
      "tools": [
        "Netlify",
        "Pagar.me v5",
        "ZXing (leitura de código de barras)"
      ],
      "envVars": [
        "NEXT_PUBLIC_API_URL",
        "NEXT_PUBLIC_DEFAULT_TENANT_ID"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "e-commerce-livraria-frontend",
      "url": "https://github.com/victor-reghini/e-commerce-livraria-frontend",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/e-commerce-livraria-frontend"
      },
      {
        "title": "Produção",
        "url": "https://ecommerce-livraria.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-03T14:10:57-03:00",
      "commits30d": 9,
      "recent": [
        {
          "sha": "62e6887",
          "date": "2026-12-03T14:10:57-03:00",
          "message": "feat: add support for digital ebook SKUs and file uploads in catalog management"
        },
        {
          "sha": "cb98d37",
          "date": "2026-12-02T11:47:56-03:00",
          "message": "refactor: enhance catalog page with robust kit builder and stock integration"
        },
        {
          "sha": "77b9b0c",
          "date": "2026-12-02T10:45:52-03:00",
          "message": "feat: implement admin modules for orders, shipping, payments, settings, and banners"
        },
        {
          "sha": "c33eba6",
          "date": "2026-12-02T09:18:21-03:00",
          "message": "refactor: expand audit and telemetry administrative modules with advanced monitoring and filtering"
        },
        {
          "sha": "fea7f8a",
          "date": "2026-12-02T09:04:18-03:00",
          "message": "feat: add public e-commerce store, storefront PDP, cart state, Pagar.me V5 checkout, and B2B budget module"
        }
      ]
    },
    "tasks": [
      {
        "title": "Corrigir o erro de hidratação do Next.js na loja (/store)",
        "priority": "MEDIA",
        "description": "O console acusa \"Hydration failed because the server rendered HTML didn't match the client\" ao abrir as páginas da loja. Investigar conteúdo que difere entre servidor e cliente (estado persistido do carrinho/sessão, datas, valores aleatórios) e renderizá-lo apenas após a montagem.",
        "evidence": "Erro de hidratação reproduzido em 22/12/2026 com next dev (Next 15) ao navegar pela loja e pelo checkout."
      },
      {
        "title": "Versionar a configuração de deploy (netlify.toml)",
        "priority": "MEDIA",
        "description": "O site roda na Netlify, mas o build não está descrito no repositório.",
        "evidence": "Não há netlify.toml, vercel.json nem workflow de deploy na raiz do repositório."
      },
      {
        "title": "Adicionar testes e CI",
        "priority": "MEDIA",
        "description": "Cobrir ao menos carrinho, checkout e regras de preço do PDV.",
        "evidence": "Nenhum arquivo de teste encontrado e nenhum workflow."
      }
    ]
  },
  {
    "repo": "mega-sena-statistics",
    "name": "Atlas Estatístico das Loterias Caixa",
    "slug": "mega-sena-statistics",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Consulta de resultados históricos, estatísticas e simulador de apostas das loterias da Caixa.",
    "description": "Aplicação sem dependências de front com histórico oficial de todas as loterias, análise de frequências e atrasos, simulação financeira e exportações pagas via Stripe. Resultados sincronizados 3x ao dia por GitHub Actions.",
    "technologies": [
      "JavaScript",
      "Python",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://lotery-statistics.netlify.app",
      "hostingSummary": "Netlify (estático + Functions); dados atualizados por GitHub Actions.",
      "infra": [
        {
          "id": "mega-sena-statistics-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "mega-sena-statistics-infra-2",
          "name": "Stripe",
          "category": "PAGAMENTOS",
          "plan": "Sem mensalidade",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Sem custo fixo; cobra taxa por transação (consultar tabela vigente). Custo real depende do volume de vendas.",
          "url": "https://dashboard.stripe.com/"
        },
        {
          "id": "mega-sena-statistics-infra-3",
          "name": "SMTP (e-mail)",
          "category": "OUTRO",
          "plan": "Conta SMTP/Gmail",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Provedor SMTP não identificado no repositório."
        },
        {
          "id": "mega-sena-statistics-infra-4",
          "name": "GitHub Actions",
          "category": "CI_CD",
          "plan": "Gratuito (repositório público)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Workflow sync-draws.yml roda 3x ao dia."
        }
      ],
      "tools": [
        "Netlify Functions",
        "GitHub Actions (cron)",
        "Stripe",
        "Nodemailer (SMTP)",
        "Google AdSense"
      ],
      "envVars": [
        "STRIPE_SECRET_KEY",
        "SMTP_USER",
        "SMTP_HOST"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "mega-sena-statistics",
      "url": "https://github.com/victor-reghini/mega-sena-statistics",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/mega-sena-statistics"
      },
      {
        "title": "Produção",
        "url": "https://lotery-statistics.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-19T02:03:10+00:00",
      "commits30d": 10,
      "recent": [
        {
          "sha": "03cbd86",
          "date": "2026-12-19T02:03:10+00:00",
          "message": "chore(data): atualizar resultados (diadesorte,duplasena,lotofacil,lotomania,maismilionaria,quina,supersete)..."
        },
        {
          "sha": "d0f335e",
          "date": "2026-12-18T09:28:23+00:00",
          "message": "chore(data): atualizar resultados (diadesorte,quina,timemania) [skip ci]"
        },
        {
          "sha": "ad701b4",
          "date": "2026-12-18T02:14:02+00:00",
          "message": "chore(data): atualizar resultados (lotofacil) [skip ci]"
        },
        {
          "sha": "e076e4c",
          "date": "2026-12-17T03:13:36+00:00",
          "message": "chore(data): atualizar resultados (diadesorte,duplasena,lotofacil,lotomania,maismilionaria,megasena,quina,s..."
        },
        {
          "sha": "f632ac0",
          "date": "2026-12-15T16:43:52+00:00",
          "message": "chore(data): atualizar resultados (diadesorte,duplasena,lotofacil,lotomania,quina,supersete) [skip ci]"
        }
      ]
    },
    "tasks": [
      {
        "title": "Revisar dependência do cliente em loteriascaixa-api.herokuapp.com",
        "priority": "MEDIA",
        "description": "O navegador consulta uma API de terceiros no Heroku; os dados já são sincronizados pelo Actions. Verificar disponibilidade e considerar remover.",
        "evidence": "app.js:2084 e 2100 fazem fetch para loteriascaixa-api.herokuapp.com."
      },
      {
        "title": "Adicionar testes automatizados",
        "priority": "BAIXA",
        "description": "Cobrir cálculo de frequências, atrasos e simulador.",
        "evidence": "Nenhum arquivo de teste encontrado."
      }
    ]
  },
  {
    "repo": "Escalas-Teen",
    "name": "App Escalas",
    "slug": "escalas-teen",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Gestão e geração automática de escalas de voluntários para eventos.",
    "description": "Cadastro global de voluntários vinculáveis a vários eventos, cálculo de desgaste, rotação de funções, importação de planilhas, exportação em PDF/PNG/WhatsApp, PWA offline e mapa público ilustrado do evento.",
    "technologies": [
      "JavaScript",
      "Vite",
      "Node.js",
      "PostgreSQL"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://app-escalas.netlify.app",
      "hostingSummary": "Netlify (SPA + Functions) com Postgres na Neon e autenticação Firebase (projeto Firebase escalas-teen).",
      "infra": [
        {
          "id": "escalas-teen-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "escalas-teen-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        },
        {
          "id": "escalas-teen-infra-3",
          "name": "Firebase Auth",
          "category": "AUTENTICACAO",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"escalas-teen\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/escalas-teen/overview"
        }
      ],
      "tools": [
        "Netlify Functions",
        "Neon",
        "Firebase Auth",
        "jsPDF",
        "html2canvas",
        "PDF.js",
        "PWA / Service Worker"
      ],
      "envVars": [
        "DATABASE_URL",
        "DATABASE_URL_UNPOOLED",
        "FIREBASE_PROJECT_ID"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "Escalas-Teen",
      "url": "https://github.com/victor-reghini/Escalas-Teen",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/Escalas-Teen"
      },
      {
        "title": "Produção",
        "url": "https://app-escalas.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-18T18:19:39-03:00",
      "commits30d": 10,
      "recent": [
        {
          "sha": "6c2b442",
          "date": "2026-12-18T18:19:39-03:00",
          "message": "Merge remote-tracking branch 'origin/main' into feat/mapa-evento"
        },
        {
          "sha": "9d286e4",
          "date": "2026-12-18T18:19:14-03:00",
          "message": "feat: add public illustrated event map with staff guides"
        },
        {
          "sha": "6f3ecc0",
          "date": "2026-11-27T10:23:29-03:00",
          "message": "feat: add PWA support with offline caching, manifest, and service worker"
        },
        {
          "sha": "7e6fccf",
          "date": "2026-11-26T11:40:41-03:00",
          "message": "feat: add mobile support with web share API for PNG exports"
        },
        {
          "sha": "2d88bd8",
          "date": "2026-11-26T11:03:54-03:00",
          "message": "feat: add schedule import, shift timelines, and leadership role support"
        }
      ]
    },
    "tasks": [
      {
        "title": "Aplicar a migração de banco do mapa do evento em produção e publicar a versão",
        "priority": "ALTA",
        "description": "Rodar `npm run db:migrate` na Neon (events.map_config, events.staff_map_token, schedules.map_zone_id, public_description, staff_guide) e fechar a seção \"Não lançado\" do CHANGELOG.",
        "evidence": "CHANGELOG.md tem seção [Não lançado] com novos campos de banco; a branch feat/mapa-evento foi mesclada em 18/12."
      },
      {
        "title": "Configurar CI (testes) no GitHub Actions",
        "priority": "MEDIA",
        "description": "Executar `npm test` a cada push/PR.",
        "evidence": "Existem 9 arquivos de teste, mas não há .github/workflows."
      }
    ]
  },
  {
    "repo": "dev-books-summary",
    "name": "DevBooks Classroom",
    "slug": "dev-books-summary",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Resumos visuais e interativos de livros clássicos de engenharia de software.",
    "description": "Estante de livros com resumos por capítulo, simuladores SVG animados, laboratórios e exercícios com autoavaliação, em português, inglês e espanhol, com tema claro/escuro e recursos de leitura (progresso, favoritos, atalhos).",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS",
      "Node.js (sem dependências)"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://dev-books.netlify.app",
      "hostingSummary": "Netlify (URL listada no Portfólio); o README também cita um deploy na Vercel.",
      "infra": [
        {
          "id": "dev-books-summary-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        }
      ],
      "tools": [
        "Netlify",
        "Vercel"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "dev-books-summary",
      "url": "https://github.com/victor-reghini/dev-books-summary",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/dev-books-summary"
      },
      {
        "title": "Produção",
        "url": "https://dev-books.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-18T13:25:24-03:00",
      "commits30d": 1,
      "recent": [
        {
          "sha": "8195b02",
          "date": "2026-12-18T13:25:24-03:00",
          "message": "feat: add learning aids including reading progress, bookmarks, and shortcuts"
        },
        {
          "sha": "1e539a5",
          "date": "2026-11-10T14:26:23-03:00",
          "message": "refactor: remove unnecessary animations from books"
        },
        {
          "sha": "ba72c5e",
          "date": "2026-11-10T13:22:08-03:00",
          "message": "feat: add java and node books and pattern localizer integrations"
        },
        {
          "sha": "781631b",
          "date": "2026-11-09T16:34:38-03:00",
          "message": "feat: add complete interactive animations and data specifications for Grokking Algorithms chapters"
        },
        {
          "sha": "157db46",
          "date": "2026-11-06T16:52:20-03:00",
          "message": "feat: add dynamic SEO management and enhance metadata for better search indexing"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "entregas",
    "name": "Organiza Entregas",
    "slug": "entregas",
    "status": "EM_ANDAMENTO",
    "shortDescription": "PWA e app Android (com Android Auto) para roteirização e conferência de entregas offline.",
    "description": "Roteirização inteligente, conferência de carga por câmera, execução de entregas 100% offline, anúncios AdMob e assinatura via Stripe/Play Billing. Web PWA em produção e app Android em preparação para a Play Store.",
    "technologies": [
      "JavaScript",
      "Kotlin",
      "Leaflet",
      "Android (WebView)",
      "Android Auto"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://organizaentregas.netlify.app",
      "hostingSummary": "Netlify (PWA + Functions) com Firebase; app Android distribuído pela Play Store (projeto Firebase entregas-d2f39).",
      "infra": [
        {
          "id": "entregas-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "entregas-infra-2",
          "name": "Firebase (Auth, RTDB, Storage)",
          "category": "BANCO_DE_DADOS",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido; o volume de fotos pode exigir Blaze. Projeto Firebase \"entregas-d2f39\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/entregas-d2f39/overview"
        },
        {
          "id": "entregas-infra-3",
          "name": "Stripe",
          "category": "PAGAMENTOS",
          "plan": "Sem mensalidade",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Sem custo fixo; cobra taxa por transação (consultar tabela vigente). Custo real depende do volume de vendas.",
          "url": "https://dashboard.stripe.com/"
        },
        {
          "id": "entregas-infra-4",
          "name": "Google Play Console",
          "category": "OUTRO",
          "plan": "Taxa única de desenvolvedor",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Pagamento único de registro (cerca de US$ 25); sem custo mensal."
        }
      ],
      "tools": [
        "Netlify Functions",
        "Firebase (Auth, Realtime Database, Storage)",
        "Stripe",
        "Google AdMob",
        "Google Play Billing",
        "Service Worker (PWA)"
      ],
      "envVars": [
        "FIREBASE_API_KEY",
        "FIREBASE_PROJECT_ID",
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "entregas",
      "url": "https://github.com/victor-reghini/entregas",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/entregas"
      },
      {
        "title": "Produção",
        "url": "https://organizaentregas.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-15T13:14:50-03:00",
      "commits30d": 3,
      "recent": [
        {
          "sha": "15e9d83",
          "date": "2026-12-15T13:14:50-03:00",
          "message": "refactor: enhance route deletion logic and history management in firebase service"
        },
        {
          "sha": "703b99d",
          "date": "2026-12-15T09:12:14-03:00",
          "message": "refactor: optimize package registry handling and sync with team scoping options"
        },
        {
          "sha": "4678639",
          "date": "2026-11-27T16:57:20-03:00",
          "message": "docs: add codebase map, ignore node_modules, and update agent policy"
        },
        {
          "sha": "666b0d2",
          "date": "2026-11-20T14:40:51-03:00",
          "message": "feat: add manual package addition and camera label scanner in UI"
        },
        {
          "sha": "f0f8530",
          "date": "2026-11-20T09:05:46-03:00",
          "message": "refactor: update app version to 1.2.75 and improve installed PWA layout and navigation UI"
        }
      ]
    },
    "tasks": [
      {
        "title": "Gerar keystore de release e configurar android/keystore.properties",
        "priority": "ALTA",
        "description": "Criar a keystore, guardar backup seguro e configurar as credenciais de assinatura.",
        "evidence": "android/keystore.properties não existe no repositório (item 1–2 do PUBLICACAO_PLAY_STORE.md)."
      },
      {
        "title": "Trocar os IDs de teste do AdMob pelos de produção",
        "priority": "ALTA",
        "description": "App ID e Ad Unit IDs ainda são os de exemplo do Google.",
        "evidence": "AdMobManager.kt e strings.xml usam ca-app-pub-3940256099942544 (IDs de teste)."
      },
      {
        "title": "Publicar app-ads.txt na raiz do domínio",
        "priority": "MEDIA",
        "description": "Necessário para validar o inventário de anúncios.",
        "evidence": "Arquivo app-ads.txt não existe na raiz do repositório."
      },
      {
        "title": "Sincronizar versões entre package.json, sw.js, build.gradle.kts e README",
        "priority": "MEDIA",
        "description": "As versões divergem, violando o invariante nº 2 do próprio checklist.",
        "evidence": "package.json=1.2.67, build.gradle.kts=1.2.76, CACHE_NAME=v88 e badge do README=1.2.54."
      },
      {
        "title": "Fase 3 do roadmap: soberania de infra (OSRM, PMTiles, CEPs)",
        "priority": "BAIXA",
        "description": "Próxima fase estratégica do ROADMAP.md.",
        "evidence": "ROADMAP.md marca Fases 1 e 2 como concluídas e a Fase 3 como pendente."
      }
    ]
  },
  {
    "repo": "event-planner",
    "name": "Event Planner",
    "slug": "event-planner",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Plataforma colaborativa de planejamento de eventos para grupos e voluntários.",
    "description": "MVP full-stack com API Hono em Netlify Functions, banco Neon via Drizzle, login Google e design system \"Frosted Aura\". Possui documentação de visão, regras de negócio e arquitetura.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS",
      "Hono",
      "Drizzle ORM",
      "Zod",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Preparado para Netlify + Neon; URL de produção não identificada.",
      "infra": [
        {
          "id": "event-planner-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "event-planner-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        }
      ],
      "tools": [
        "Netlify Functions",
        "Neon",
        "Google OAuth"
      ],
      "envVars": [
        "DATABASE_URL",
        "GOOGLE_CLIENT_ID",
        "GOOGLE_REDIRECT_URI"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "event-planner",
      "url": "https://github.com/victor-reghini/event-planner",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/event-planner"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-07T16:56:26-03:00",
      "commits30d": 3,
      "recent": [
        {
          "sha": "f35e370",
          "date": "2026-12-07T16:56:26-03:00",
          "message": "refactor: update design system to Frosted Aura and refactor UI components"
        },
        {
          "sha": "9d21d6e",
          "date": "2026-12-04T17:28:59-03:00",
          "message": "feat: initialize event planner project with full-stack MVP architecture"
        },
        {
          "sha": "6aecff1",
          "date": "2026-12-04T15:48:33-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "spreadsheet_filter",
    "name": "Spreadsheet Filter",
    "slug": "spreadsheet-filter",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Ferramenta web para filtrar planilhas.",
    "description": "Aplicação em JavaScript modular (clean architecture, ES modules) com Bootstrap e testes, refatorada em dezembro.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Hospedagem não identificada.",
      "infra": [],
      "tools": [
        "Bootstrap"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "spreadsheet_filter",
      "url": "https://github.com/victor-reghini/spreadsheet_filter",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/spreadsheet_filter"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-07T11:23:30-03:00",
      "commits30d": 1,
      "recent": [
        {
          "sha": "96d3d5e",
          "date": "2026-12-07T11:23:30-03:00",
          "message": "refactor: modularize application architecture with clean architecture and modern ES modules"
        },
        {
          "sha": "4edd58c",
          "date": "2025-05-18T14:44:49-03:00",
          "message": "first commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README e .gitignore",
        "priority": "BAIXA",
        "description": "Documentar uso e ignorar artefatos.",
        "evidence": "O repositório não possui README nem .gitignore."
      }
    ]
  },
  {
    "repo": "worship-live",
    "name": "Worship Live",
    "slug": "worship-live",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Ferramenta ultraleve de palco e ensaio para equipes de louvor.",
    "description": "Mixer de 6 stems em tempo real, detecção de tom e cifras, letras por scraper em cascata, sem IA e sem dependências npm externas, pronta para o plano gratuito da Netlify.",
    "technologies": [
      "JavaScript",
      "Node.js (sem dependências)",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Netlify (CDN + Functions); URL de produção não identificada.",
      "infra": [
        {
          "id": "worship-live-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        }
      ],
      "tools": [
        "Netlify Functions"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "worship-live",
      "url": "https://github.com/victor-reghini/worship-live",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/worship-live"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-12-01T15:18:11-03:00",
      "commits30d": 6,
      "recent": [
        {
          "sha": "546faf5",
          "date": "2026-12-01T15:18:11-03:00",
          "message": "feat: improve key detection and chord management in domain and use-cases"
        },
        {
          "sha": "fa3e7c8",
          "date": "2026-12-01T15:00:51-03:00",
          "message": "feat: add zero-AI lyrics scraper cascade and fallback audio loader for YouTube tracks"
        },
        {
          "sha": "2b3303d",
          "date": "2026-12-01T14:42:05-03:00",
          "message": "refactor: remove unused application port contracts and python artifacts from gitignore"
        },
        {
          "sha": "f79cddc",
          "date": "2026-12-01T14:40:24-03:00",
          "message": "feat: implement worship-live application with clean architecture and vanilla web stack"
        },
        {
          "sha": "72f3ed0",
          "date": "2026-12-01T14:08:39-03:00",
          "message": "initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Configurar CI (testes) no GitHub Actions",
        "priority": "MEDIA",
        "description": "Rodar `npm test` a cada push/PR.",
        "evidence": "Existem 8 arquivos de teste, mas não há .github/workflows."
      },
      {
        "title": "Revisar conformidade da função youtube-audio com os termos do YouTube",
        "priority": "BAIXA",
        "description": "A função serverless extrai áudio de vídeos; avaliar riscos de termos de uso antes de expor publicamente.",
        "evidence": "netlify.toml redireciona /api/youtube/audio e /api/youtube/metadata para Functions."
      }
    ]
  },
  {
    "repo": "house-maintenance",
    "name": "House Maintenance",
    "slug": "house-maintenance",
    "status": "PLANEJAMENTO",
    "shortDescription": "Facilitador de manutenção residencial.",
    "description": "Repositório recém-criado, ainda sem código: apenas o README com a ideia inicial.",
    "technologies": [],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Ainda não definida.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "house-maintenance",
      "url": "https://github.com/victor-reghini/house-maintenance",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/house-maintenance"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-27T11:26:13-03:00",
      "commits30d": 1,
      "recent": [
        {
          "sha": "34ce1ce",
          "date": "2026-11-27T11:26:13-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Definir escopo, requisitos e stack do projeto",
        "priority": "MEDIA",
        "description": "Transformar a ideia em requisitos e escolher a stack antes de codar.",
        "evidence": "O repositório contém um único arquivo (README.md) com uma linha de descrição."
      }
    ]
  },
  {
    "repo": "bible-marathon",
    "name": "Bible Marathon",
    "slug": "bible-marathon",
    "status": "EM_ANDAMENTO",
    "shortDescription": "PWA de acompanhamento de leitura bíblica com planos, comunidades e diário.",
    "description": "Múltiplos planos de leitura, previsão de conclusão, comunidades, diário com humor e progresso por tradução (cânones de 66 e 73 livros) em 5 idiomas, com Clean Architecture.",
    "technologies": [
      "Next.js",
      "React",
      "TypeScript",
      "Drizzle ORM",
      "Zod",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Netlify com Postgres na Neon e autenticação Firebase; URL de produção não identificada (projeto Firebase bible-marathon-db3b9).",
      "infra": [
        {
          "id": "bible-marathon-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "bible-marathon-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        },
        {
          "id": "bible-marathon-infra-3",
          "name": "Firebase Auth",
          "category": "AUTENTICACAO",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"bible-marathon-db3b9\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/bible-marathon-db3b9/overview"
        }
      ],
      "tools": [
        "Netlify",
        "Neon",
        "Firebase Auth",
        "jose (JWT)",
        "PWA"
      ],
      "envVars": [
        "DATABASE_URL",
        "NEXT_PUBLIC_FIREBASE_API_KEY"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "bible-marathon",
      "url": "https://github.com/victor-reghini/bible-marathon",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/bible-marathon"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-27T09:36:44-03:00",
      "commits30d": 4,
      "recent": [
        {
          "sha": "93f955b",
          "date": "2026-11-27T09:36:44-03:00",
          "message": "fix: improve localization fallbacks, PWA caching logic, and translation UI icons"
        },
        {
          "sha": "450ca48",
          "date": "2026-11-26T17:31:40-03:00",
          "message": "feat: add pagination to admin, communities, and readings views with Netlify build config"
        },
        {
          "sha": "fb1951f",
          "date": "2026-11-26T17:09:55-03:00",
          "message": "feat: initial project structure and implementation of bible marathon app"
        },
        {
          "sha": "d9289d0",
          "date": "2026-11-26T15:14:48-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Configurar CI (build + testes) no GitHub Actions",
        "priority": "MEDIA",
        "description": "Rodar build e `npm test` a cada push/PR.",
        "evidence": "Existem 3 arquivos de teste, mas não há .github/workflows."
      }
    ]
  },
  {
    "repo": "contratos",
    "name": "Meus Contratos",
    "slug": "contratos",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Gestão de contratos com alertas de vencimento e importação de planilhas.",
    "description": "Sistema multiempresa com autenticação por sessão, controle de valores e prazos, alertas internos e por e-mail, importação em lote de Excel/CSV e proteções de segurança (rate limiting, cabeçalhos estritos).",
    "technologies": [
      "Next.js",
      "React",
      "TypeScript",
      "Tailwind CSS",
      "Drizzle ORM",
      "Zod",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Netlify com Postgres na Neon; URL de produção não identificada.",
      "infra": [
        {
          "id": "contratos-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "contratos-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        },
        {
          "id": "contratos-infra-3",
          "name": "SMTP (e-mail)",
          "category": "OUTRO",
          "plan": "Conta SMTP",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Provedor SMTP não identificado no repositório."
        }
      ],
      "tools": [
        "Netlify",
        "Neon",
        "bcryptjs",
        "Nodemailer (SMTP)"
      ],
      "envVars": [
        "DATABASE_URL",
        "ENCRYPTION_KEY",
        "CRON_SECRET",
        "SMTP_HOST"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "contratos",
      "url": "https://github.com/victor-reghini/contratos",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/contratos"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-25T16:20:18-03:00",
      "commits30d": 5,
      "recent": [
        {
          "sha": "ec94f42",
          "date": "2026-11-25T16:20:18-03:00",
          "message": "fix netlify build error"
        },
        {
          "sha": "85a04c9",
          "date": "2026-11-25T16:10:35-03:00",
          "message": "feature: multi company support"
        },
        {
          "sha": "4c37822",
          "date": "2026-11-25T13:45:09-03:00",
          "message": "fix: enhance security with rate limiting, strict headers, and hardened input validation"
        },
        {
          "sha": "133e035",
          "date": "2026-11-25T11:23:21-03:00",
          "message": "feat: add contract value tracking and automated email notifications"
        },
        {
          "sha": "180b240",
          "date": "2026-11-25T10:59:18-03:00",
          "message": "refactor: update dependencies, Next.js, Zod, and add spreadsheet parser utility"
        }
      ]
    },
    "tasks": [
      {
        "title": "Confirmar que o deploy na Netlify voltou a passar",
        "priority": "ALTA",
        "description": "O último commit corrigiu um erro de build; validar o deploy em produção.",
        "evidence": "Último commit (ec94f42): \"fix netlify build error\"."
      },
      {
        "title": "Validar o agendamento do job de alertas por e-mail",
        "priority": "MEDIA",
        "description": "O código usa CRON_SECRET para disparar alertas, mas não há agendamento descrito.",
        "evidence": "netlify.toml não define função agendada nem há workflow de cron."
      }
    ]
  },
  {
    "repo": "prospecta-brasil",
    "name": "Prospecta Brasil",
    "slug": "prospecta-brasil",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Plataforma B2B de prospecção sobre dados abertos da Receita Federal.",
    "description": "Segmentação em PostgreSQL particionado por UF, ETL dos dados da RFB, precificação dinâmica, checkout e webhooks idempotentes via Stripe e exportação XLSX em streaming para S3/Cloudflare R2.",
    "technologies": [
      "TypeScript",
      "Node.js",
      "Express",
      "PostgreSQL"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Ainda sem deploy identificado (execução local com Postgres).",
      "infra": [
        {
          "id": "prospecta-brasil-infra-1",
          "name": "PostgreSQL + armazenamento de exportações",
          "category": "BANCO_DE_DADOS",
          "plan": "A definir",
          "monthlyCost": 0,
          "confidence": "DESCONHECIDO",
          "notes": "Base da RFB é grande (dezenas de GB); definir provedor e custo antes do deploy."
        },
        {
          "id": "prospecta-brasil-infra-2",
          "name": "Stripe",
          "category": "PAGAMENTOS",
          "plan": "Sem mensalidade",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Sem custo fixo; cobra taxa por transação (consultar tabela vigente). Custo real depende do volume de vendas.",
          "url": "https://dashboard.stripe.com/"
        }
      ],
      "tools": [
        "Stripe",
        "AWS S3 / Cloudflare R2",
        "ExcelJS"
      ],
      "envVars": [
        "DATABASE_URL",
        "STRIPE_SECRET_KEY",
        "S3_BUCKET",
        "RFB_DATA_DIR"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "prospecta-brasil",
      "url": "https://github.com/victor-reghini/prospecta-brasil",
      "defaultBranch": "master"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/prospecta-brasil"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-25T08:47:32-03:00",
      "commits30d": 2,
      "recent": [
        {
          "sha": "8f9cdc3",
          "date": "2026-11-25T08:47:32-03:00",
          "message": "feat: replace CSV exports and single-select filters with XLSX support and multi-select dropdowns"
        },
        {
          "sha": "1c8774f",
          "date": "2026-11-24T17:22:54-03:00",
          "message": "feat: initialize B2B prospect platform with RFB ETL pipeline and Stripe checkout"
        }
      ]
    },
    "tasks": [
      {
        "title": "Remover a URL de banco com senha do fallback em src/db.ts",
        "priority": "MEDIA",
        "description": "Exigir DATABASE_URL via ambiente, sem valor padrão com credencial.",
        "evidence": "src/db.ts:374 tem um fallback postgres://prospecta:<senha>@localhost."
      },
      {
        "title": "Criar o frontend da plataforma",
        "priority": "MEDIA",
        "description": "O backend referencia FRONTEND_URL, mas não há interface neste repositório.",
        "evidence": "Repositório só contém TypeScript de servidor, SQL e documentação."
      },
      {
        "title": "Definir hospedagem e custo (Postgres + R2)",
        "priority": "ALTA",
        "description": "Escolher provedor e estimar custo mensal para a base da RFB.",
        "evidence": "Nenhum netlify.toml/Dockerfile/workflow de deploy encontrado."
      }
    ]
  },
  {
    "repo": "mychords",
    "name": "MyChords",
    "slug": "mychords",
    "status": "EM_ANDAMENTO",
    "shortDescription": "App de cifras, escalas, círculo de quintas e campo harmônico com apostila em PDF.",
    "description": "Ferramenta musical em JavaScript com instrumentos, escalas, círculo de quintas, campo harmônico, geração de apostila em PDF e checkout Stripe.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS",
      "Node.js"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Netlify (estático + Functions); URL de produção não identificada.",
      "infra": [
        {
          "id": "mychords-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "mychords-infra-2",
          "name": "Stripe",
          "category": "PAGAMENTOS",
          "plan": "Sem mensalidade",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Sem custo fixo; cobra taxa por transação (consultar tabela vigente). Custo real depende do volume de vendas.",
          "url": "https://dashboard.stripe.com/"
        }
      ],
      "tools": [
        "Netlify Functions",
        "Stripe",
        "PDFKit",
        "Nodemailer (SMTP)"
      ],
      "envVars": [
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        "SMTP_HOST"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "mychords",
      "url": "https://github.com/victor-reghini/mychords",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/mychords"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-23T16:03:06-03:00",
      "commits30d": 2,
      "recent": [
        {
          "sha": "49330d1",
          "date": "2026-11-23T16:03:06-03:00",
          "message": "fix(security): remove string literals matching Netlify environment variables"
        },
        {
          "sha": "6759d2b",
          "date": "2026-11-23T15:55:49-03:00",
          "message": "feat: aprimora app com novos instrumentos, circulo de quintas, campo harmonico, apostila e stripe checkout"
        },
        {
          "sha": "e8ecd0d",
          "date": "2025-04-27T12:55:04-03:00",
          "message": "fix notes"
        },
        {
          "sha": "5f6f1cd",
          "date": "2025-04-26T21:24:14-03:00",
          "message": "adicionando escalas"
        },
        {
          "sha": "6d80edb",
          "date": "2025-04-26T20:12:12-03:00",
          "message": "first commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README",
        "priority": "BAIXA",
        "description": "Documentar funcionalidades, variáveis de ambiente e deploy.",
        "evidence": "O repositório não possui README."
      }
    ]
  },
  {
    "repo": "Portfolio",
    "name": "Portfólio Profissional",
    "slug": "portfolio",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Portfólio FullStack em 5 idiomas com projetos reais, histórico e artigos.",
    "description": "Site pessoal sóbrio e de alta densidade técnica, com i18n em 5 idiomas, que apresenta os projetos de engenharia de software.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS"
    ],
    "techProfile": {
      "category": "PERFIL",
      "hostingSummary": "Hospedagem não identificada no repositório.",
      "infra": [],
      "tools": [
        "Bun (tipos)"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "Portfolio",
      "url": "https://github.com/victor-reghini/Portfolio",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/Portfolio"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-18T13:43:48-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "985feb6",
          "date": "2026-11-18T13:43:48-03:00",
          "message": "feat: initial portfolio application with React, TypeScript, and Tailwind CSS"
        },
        {
          "sha": "df3784d",
          "date": "2026-07-27T20:34:47-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar prints dos projetos que dependem de login ou backend",
        "priority": "MEDIA",
        "description": "O portfólio já tem 19 projetos, 16 com galeria de prints e explicação técnica em 5 idiomas. Faltam prints (e entrada no portfólio, quando ainda não existir) de: entregas, Escalas-Teen, bible-marathon, contratos, event-planner, quizz-app, colab-todo e Refei-es-Teen. Todos exigem conta no Firebase/Supabase ou backend; criar contas de demonstração com dados fictícios (ou rodar localmente com emulador) e capturar as telas principais. Seguir o padrão de src/data/projectEnrichment.ts e projects.extra.ts, e nunca expor dados reais nem credenciais.",
        "evidence": "Em 21–22/12/2026 foram adicionados 10 projetos novos e galerias a 6 existentes; os listados acima não puderam ser executados sem login."
      },
      {
        "title": "Atualizar as imagens antigas de event-schedule, biblioteca-api e meli_category_browser",
        "priority": "BAIXA",
        "description": "Esses projetos continuam com a imagem única anterior (SVG ou JPG antigo) e sem texto de visão técnica. Gerar prints atuais e preencher architectureDescription e screenshots.",
        "evidence": "Projetos sem entrada em projectEnrichment.ts."
      }
    ]
  },
  {
    "repo": "temperamentos",
    "name": "Temperamentos",
    "slug": "temperamentos",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Teste dos temperamentos com resultado em PDF desbloqueado por pagamento.",
    "description": "Quiz com motor psicométrico, gráficos, resultado em PDF premium (desbloqueio persistente após checkout Stripe) e metadados SEO.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS",
      "Zod",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://temperamentos.com.br",
      "hostingSummary": "Netlify (SPA + Functions) com Supabase.",
      "infra": [
        {
          "id": "temperamentos-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "temperamentos-infra-2",
          "name": "Supabase",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido.",
          "url": "https://supabase.com/dashboard"
        },
        {
          "id": "temperamentos-infra-3",
          "name": "Stripe",
          "category": "PAGAMENTOS",
          "plan": "Sem mensalidade",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Sem custo fixo; cobra taxa por transação (consultar tabela vigente). Custo real depende do volume de vendas.",
          "url": "https://dashboard.stripe.com/"
        },
        {
          "id": "temperamentos-infra-4",
          "name": "Domínio temperamentos.com.br",
          "category": "DOMINIO",
          "plan": "Registro anual",
          "monthlyCost": 3.5,
          "confidence": "ESTIMADO",
          "notes": "Valor anual estimado dividido por 12. Confirmar no registrador."
        }
      ],
      "tools": [
        "Netlify Functions",
        "Supabase",
        "Stripe",
        "@react-pdf/renderer"
      ],
      "envVars": [
        "STRIPE_SECRET_KEY",
        "STRIPE_WEBHOOK_SECRET",
        "SUPABASE_SERVICE_ROLE_KEY"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "temperamentos",
      "url": "https://github.com/victor-reghini/temperamentos",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/temperamentos"
      },
      {
        "title": "Produção",
        "url": "https://temperamentos.com.br"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-09T20:47:19-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "469a881",
          "date": "2026-11-09T20:47:19-03:00",
          "message": "feat: add Stripe session verification function and secure token storage"
        },
        {
          "sha": "96460d9",
          "date": "2026-11-09T20:34:29-03:00",
          "message": "feat: add persistent PDF unlock state and update stripe checkout session configuration"
        },
        {
          "sha": "23d0f64",
          "date": "2026-11-08T23:41:15-03:00",
          "message": "feat: add SEO metadata, assets, and component charts for temperament application"
        },
        {
          "sha": "f967ad6",
          "date": "2026-11-07T21:16:55-03:00",
          "message": "feat: initialize temperaments web app with quiz, psychometric engine, and Stripe integration"
        },
        {
          "sha": "d647dc6",
          "date": "2026-06-24T15:49:39-03:00",
          "message": "Update index.html"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README",
        "priority": "BAIXA",
        "description": "Documentar o produto, variáveis de ambiente e o fluxo de pagamento.",
        "evidence": "O repositório não possui README."
      }
    ]
  },
  {
    "repo": "imposto",
    "name": "Imposto",
    "slug": "imposto",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Transparência fiscal: simulador de carga tributária e evolução dos impostos no Brasil.",
    "description": "App Vite + React + TypeScript com motor de cálculo tributário (parâmetros de 2015 a 2026), simulações e testes automatizados. O README ainda descreve só o esqueleto inicial.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Ainda sem deploy.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "imposto",
      "url": "https://github.com/victor-reghini/imposto",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/imposto"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-09T11:38:34-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "ca9e463",
          "date": "2026-11-09T11:38:34-03:00",
          "message": "first commit"
        },
        {
          "sha": "fda2dc7",
          "date": "2026-11-09T09:44:18-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Atualizar o README com o escopo real do projeto",
        "priority": "BAIXA",
        "description": "Documentar o motor de cálculo, os parâmetros por ano e como rodar os testes.",
        "evidence": "O README tem uma linha, mas o código já tem o motor tributário e testes."
      }
    ]
  },
  {
    "repo": "restaurant-log",
    "name": "RestôLog",
    "slug": "restaurant-log",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Diário e curadoria de restaurantes com cardápios, preços e avaliações.",
    "description": "Lista pessoal de restaurantes com preços, cardápio e horários, hoje com Postgres local em Docker e Supabase previsto, evoluindo para app mobile.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Tailwind CSS",
      "PostgreSQL",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Ainda sem deploy (desenvolvimento local com Docker).",
      "infra": [
        {
          "id": "restaurant-log-infra-1",
          "name": "Supabase",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido.",
          "url": "https://supabase.com/dashboard"
        }
      ],
      "tools": [
        "Supabase",
        "Docker"
      ],
      "envVars": [
        "DATABASE_URL",
        "VITE_SUPABASE_URL",
        "VITE_SUPABASE_ANON_KEY"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "restaurant-log",
      "url": "https://github.com/victor-reghini/restaurant-log",
      "defaultBranch": "master"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/restaurant-log"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-09T09:45:17-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "2413a28",
          "date": "2026-11-09T09:45:17-03:00",
          "message": "Ajustes DB"
        },
        {
          "sha": "a0b8b78",
          "date": "2026-11-04T09:20:44-03:00",
          "message": "feat: add local postgresql docker support and database seeding scripts"
        },
        {
          "sha": "29154ff",
          "date": "2026-11-03T16:01:02-03:00",
          "message": "feat: initialize restolog project with clean architecture and react stack"
        }
      ]
    },
    "tasks": [
      {
        "title": "Atividade 2.3: autenticação e RBAC",
        "priority": "ALTA",
        "description": "Item aberto do ROADMAP.md.",
        "evidence": "Nenhum código de login, signIn ou papéis encontrado em src/."
      },
      {
        "title": "Atividade 2.4: upload e miniaturas de fotos no Supabase Storage",
        "priority": "MEDIA",
        "description": "Item aberto do ROADMAP.md.",
        "evidence": "Item não marcado no ROADMAP.md."
      },
      {
        "title": "Atividade 3.1: transformar em PWA",
        "priority": "MEDIA",
        "description": "Item aberto do ROADMAP.md.",
        "evidence": "public/ não possui manifest nem service worker."
      },
      {
        "title": "Atividades 3.2 e 3.3: empacotar com Capacitor e preparar as lojas",
        "priority": "BAIXA",
        "description": "Itens abertos do ROADMAP.md.",
        "evidence": "Itens não marcados no ROADMAP.md."
      },
      {
        "title": "Fase 4: pool de conexões, cache de borda, particionamento e rate limiting",
        "priority": "BAIXA",
        "description": "Itens 4.1–4.4 do ROADMAP.md (escala).",
        "evidence": "Itens não marcados no ROADMAP.md."
      },
      {
        "title": "Remover .env.development do versionamento",
        "priority": "BAIXA",
        "description": "Usar .env.example e ignorar o arquivo real.",
        "evidence": ".env.development está versionado e contém DATABASE_URL local com senha."
      }
    ]
  },
  {
    "repo": "design-patterns",
    "name": "Pattern Explorer (GoF)",
    "slug": "design-patterns",
    "status": "CONCLUIDO",
    "shortDescription": "Visualizador interativo dos 23 padrões de projeto do GoF.",
    "description": "Portal com animações passo a passo, inspetor de objetos, quizzes e laboratórios, em português, inglês e espanhol, com modo claro/escuro.",
    "technologies": [
      "JavaScript",
      "Vite",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Hospedagem não identificada.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "design-patterns",
      "url": "https://github.com/victor-reghini/design-patterns",
      "defaultBranch": "master"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/design-patterns"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-06T10:22:13-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "cac5673",
          "date": "2026-11-06T10:22:13-03:00",
          "message": "feat: enhance quiz engine with practical exercises, architecture scenarios, and difficulty filters"
        },
        {
          "sha": "0e6a1e7",
          "date": "2026-11-06T09:56:00-03:00",
          "message": "refactor: enhance pattern visualizer topology rendering and layout structure"
        },
        {
          "sha": "1d54e3e",
          "date": "2026-11-06T07:07:36-03:00",
          "message": "refactor: update dark mode color palette and improve link and button styling"
        },
        {
          "sha": "69131c1",
          "date": "2026-11-05T17:07:40-03:00",
          "message": "feat: add syntax highlighter utility and update code themes and i18n labels"
        },
        {
          "sha": "a9c089c",
          "date": "2026-11-05T16:37:05-03:00",
          "message": "feat: enhance pattern visualizer with dynamic object inspector and safe packet pill positioning"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "mapa-de-eleicoes-brasil",
    "name": "Mapa Eleitoral Interativo do Brasil",
    "slug": "mapa-de-eleicoes-brasil",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Mapa interativo dos resultados presidenciais de 1989 a 2022 (UF, municípios e zonas).",
    "description": "Visualização geoespacial com D3/TopoJSON, globo 3D para votos no exterior, Boletim de Urna e dados do TSE/IBGE, com pipeline Python e sincronização com Turso.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "D3",
      "Python",
      "SQLite"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://mapa-eleicoes-brasil.netlify.app",
      "hostingSummary": "Netlify (estático) com dados no Turso. O Portfólio lista outro endereço (elections-brazil.netlify.app).",
      "infra": [
        {
          "id": "mapa-de-eleicoes-brasil-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "mapa-de-eleicoes-brasil-infra-2",
          "name": "Turso (libSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido.",
          "url": "https://turso.tech/"
        }
      ],
      "tools": [
        "Netlify",
        "Turso (libSQL)",
        "Google AdSense"
      ],
      "envVars": [
        "VITE_TURSO_DATABASE_URL",
        "VITE_TURSO_AUTH_TOKEN"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "mapa-de-eleicoes-brasil",
      "url": "https://github.com/victor-reghini/mapa-de-eleicoes-brasil",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/mapa-de-eleicoes-brasil"
      },
      {
        "title": "Produção",
        "url": "https://mapa-eleicoes-brasil.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-03T20:32:47-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "0a7d612",
          "date": "2026-11-03T20:32:47-03:00",
          "message": "feat: add support for municipal election data and mapping"
        },
        {
          "sha": "ef9c5e8",
          "date": "2026-10-31T23:40:24-03:00",
          "message": "feat: add Turso sync and support for remote database fallback"
        },
        {
          "sha": "a54659c",
          "date": "2026-10-31T13:50:58-03:00",
          "message": "feat: add SEO metadata, structured data, Google AdSense, and social share assets"
        },
        {
          "sha": "2af87df",
          "date": "2026-10-31T13:26:57-03:00",
          "message": "feat: add electoral data JSON files for municipalities, sections, and zones"
        },
        {
          "sha": "1d7e5b8",
          "date": "2026-10-31T12:55:56-03:00",
          "message": "chores: upgrade Node.js to version 22 and add graceful fallback for node:sqlite"
        }
      ]
    },
    "tasks": [
      {
        "title": "Reconciliar ROADMAP_IMPLEMENTACAO.md com o código (1.1, 1.3 e 2.1 já existem)",
        "priority": "BAIXA",
        "description": "Marcar como concluídas as atividades já entregues.",
        "evidence": "docker-compose.yml, scripts/db_connector.py e scripts/seed_test_data.py existem, mas os itens estão desmarcados."
      },
      {
        "title": "Atividades 1.4 e 2.2: init_db.py e populate_database.py",
        "priority": "MEDIA",
        "description": "Scripts de inicialização de schema e ingestão em stream.",
        "evidence": "scripts/init_db.py e scripts/populate_database.py não existem."
      },
      {
        "title": "Atividades 4.1–4.5: menu lateral, painel de controles, exportar mapa, modo bivariado e totalização",
        "priority": "MEDIA",
        "description": "Componentes de UI do roadmap.",
        "evidence": "AppSidebarNav.tsx, MapControlPanel.tsx e TotalizationPanel.tsx não existem em src/components."
      },
      {
        "title": "Atividades 5.1–5.4: Na sua Cidade, Radar, Financiamento e Emendas",
        "priority": "BAIXA",
        "description": "Módulos analíticos do roadmap.",
        "evidence": "Nenhum código correspondente encontrado em src/."
      },
      {
        "title": "Unificar o endereço de produção (Portfólio × canonical do site)",
        "priority": "BAIXA",
        "description": "O site usa mapa-eleicoes-brasil.netlify.app; o Portfólio aponta elections-brazil.netlify.app.",
        "evidence": "URLs divergentes entre Portfolio/src/data/projects.ts e os metadados do repositório."
      }
    ]
  },
  {
    "repo": "knowledge-dump",
    "name": "Knowledge Dump",
    "slug": "knowledge-dump",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Gestão pessoal de conhecimento local-first com notas, referências e pesquisa.",
    "description": "Editor rico (Tiptap) com biblioteca, estudos e referências em PDF, backup no Google Drive, PWA, execução em Docker e launcher desktop.",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Fastify",
      "Tiptap",
      "Vitest"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Executado localmente (Docker / launcher desktop).",
      "infra": [
        {
          "id": "knowledge-dump-infra-1",
          "name": "Execução local",
          "category": "HOSPEDAGEM",
          "plan": "Local-first",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Sem hospedagem em nuvem."
        }
      ],
      "tools": [
        "Docker",
        "Google Drive API",
        "PWA"
      ],
      "envVars": [
        "GOOGLE_CLIENT_ID",
        "GOOGLE_CLIENT_SECRET"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "knowledge-dump",
      "url": "https://github.com/victor-reghini/knowledge-dump",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/knowledge-dump"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-03T17:34:29-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "217e3bc",
          "date": "2026-11-03T17:34:29-03:00",
          "message": "feat: add desktop app launcher, custom icons, and modular UI components for library, studies, and references"
        },
        {
          "sha": "f44513e",
          "date": "2026-10-19T14:27:02-03:00",
          "message": "feat: add dedicated Google Drive backup folder and automatic old backup pruning"
        },
        {
          "sha": "adf65f5",
          "date": "2026-10-19T11:42:10-03:00",
          "message": "feat: add NotesListColumn component and integrate Google Drive sync tests"
        },
        {
          "sha": "6af236d",
          "date": "2026-10-17T17:41:01-03:00",
          "message": "fix: replace native confirm with in-app ConfirmModal to prevent auto-dismiss bug"
        },
        {
          "sha": "c2cca9b",
          "date": "2026-10-17T17:06:03-03:00",
          "message": "fix: allow deleting notes and reference files across directory, sidebar, and viewers"
        }
      ]
    },
    "tasks": [
      {
        "title": "Configurar CI (testes) no GitHub Actions",
        "priority": "BAIXA",
        "description": "Rodar `npm test` a cada push/PR.",
        "evidence": "Existem 18 arquivos de teste, mas não há .github/workflows."
      }
    ]
  },
  {
    "repo": "event-schedule",
    "name": "Sincroniza",
    "slug": "event-schedule",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Agendador coletivo que sugere horários por quórum máximo.",
    "description": "Encontros e eventos em grupo com votação de locais, disponibilidade por perfil, eventos recorrentes e sugestão algorítmica de horários.",
    "technologies": [
      "React",
      "JavaScript",
      "Vite"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://sincroniza.app",
      "hostingSummary": "Netlify com Supabase; domínio próprio sincroniza.app.",
      "infra": [
        {
          "id": "event-schedule-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "event-schedule-infra-2",
          "name": "Supabase",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido.",
          "url": "https://supabase.com/dashboard"
        },
        {
          "id": "event-schedule-infra-3",
          "name": "Domínio sincroniza.app",
          "category": "DOMINIO",
          "plan": "Registro anual",
          "monthlyCost": 9,
          "confidence": "ESTIMADO",
          "notes": "Valor anual estimado dividido por 12. Confirmar no registrador."
        }
      ],
      "tools": [
        "Supabase",
        "Netlify",
        "canvas-confetti"
      ],
      "envVars": [
        "VITE_SUPABASE_URL",
        "VITE_SUPABASE_ANON_KEY"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "event-schedule",
      "url": "https://github.com/victor-reghini/event-schedule",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/event-schedule"
      },
      {
        "title": "Produção",
        "url": "https://sincroniza.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-10-30T17:30:13-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "a0547d8",
          "date": "2026-10-30T17:30:13-03:00",
          "message": "refactor: replace emoji icons with lucide react components in CalendarAvailabilityView"
        },
        {
          "sha": "fdd636c",
          "date": "2026-10-30T17:26:26-03:00",
          "message": "feat: add recurring event support and user profile availability routines to calendar view"
        },
        {
          "sha": "d2d44ac",
          "date": "2026-10-30T15:03:15-03:00",
          "message": "refactor: replace inline styles with CSS classes in event modal components for better maintainability"
        },
        {
          "sha": "ca8d7eb",
          "date": "2026-10-30T14:25:40-03:00",
          "message": "feat: add mobile language selector to navigation menu and support event date range updates"
        },
        {
          "sha": "d43df9a",
          "date": "2026-10-30T11:50:16-03:00",
          "message": "feat: add support for editing and deleting events with UI modals and database functions"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "wheel-of-procrastination",
    "name": "Roleta Anti-Procrastinação",
    "slug": "wheel-of-procrastination",
    "status": "CONCLUIDO",
    "shortDescription": "Roleta que sorteia a próxima tarefa ponderando prioridade e dificuldade.",
    "description": "Aplicação web com roleta em canvas, tamanho das fatias proporcional à prioridade e inversamente à dificuldade, 5 idiomas e anúncios AdSense.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://roleta-antiprocrastinacao.com",
      "hostingSummary": "Netlify com domínio próprio.",
      "infra": [
        {
          "id": "wheel-of-procrastination-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "wheel-of-procrastination-infra-2",
          "name": "Domínio roleta-antiprocrastinacao.com",
          "category": "DOMINIO",
          "plan": "Registro anual",
          "monthlyCost": 6,
          "confidence": "ESTIMADO",
          "notes": "Valor anual estimado dividido por 12. Confirmar no registrador."
        }
      ],
      "tools": [
        "Netlify",
        "Google AdSense"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "wheel-of-procrastination",
      "url": "https://github.com/victor-reghini/wheel-of-procrastination",
      "defaultBranch": "master"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/wheel-of-procrastination"
      },
      {
        "title": "Produção",
        "url": "https://roleta-antiprocrastinacao.com"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-10-29T08:46:53-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "b20f924",
          "date": "2026-10-29T08:46:53-03:00",
          "message": "feat: integrate Google AdSense with publisher ID and ads.txt"
        },
        {
          "sha": "addeb2b",
          "date": "2026-10-28T16:56:09-03:00",
          "message": "feat: add custom language dropdown with SVG flags and improve i18n handling"
        },
        {
          "sha": "cfe4dea",
          "date": "2026-10-28T16:56:02-03:00",
          "message": "feat: add internationalization support with five languages and update core app logic"
        },
        {
          "sha": "b89f619",
          "date": "2026-10-28T16:18:11-03:00",
          "message": "feat: integrate Google AdSense ad slot into UI and documentation"
        },
        {
          "sha": "0068392",
          "date": "2026-10-28T15:55:15-03:00",
          "message": "feat: implement wheel rotation engine and canvas rendering logic"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "Refei-es-Teen",
    "name": "Refeições Teen",
    "slug": "refei-es-teen",
    "status": "PAUSADO",
    "shortDescription": "Controle de refeições com galeria de fotos, métricas e exportação em PDF.",
    "description": "App web com Firebase (Firestore) para registrar refeições contratadas, anexar imagens pelo celular e gerar relatórios.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS",
      "Bootstrap"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Hospedagem não identificada (projeto Firebase refeicoes-teen).",
      "infra": [
        {
          "id": "refei-es-teen-infra-1",
          "name": "Firebase Firestore",
          "category": "BANCO_DE_DADOS",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"refeicoes-teen\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/refeicoes-teen/overview"
        }
      ],
      "tools": [
        "Firebase Firestore"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "Refei-es-Teen",
      "url": "https://github.com/victor-reghini/Refei-es-Teen",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/Refei-es-Teen"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-09-13T12:02:29-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "849f85c",
          "date": "2026-09-13T12:02:29-03:00",
          "message": "feat: add contracted meal tracking and percentage metrics"
        },
        {
          "sha": "4959c9f",
          "date": "2026-09-13T11:42:46-03:00",
          "message": "add: galeria"
        },
        {
          "sha": "0dae0ee",
          "date": "2026-09-13T11:29:32-03:00",
          "message": "fix: anexar imagens pelo celular"
        },
        {
          "sha": "12c50dd",
          "date": "2026-09-13T10:32:00-03:00",
          "message": "refatoração: firebase"
        },
        {
          "sha": "35c59e2",
          "date": "2026-06-18T20:21:16-03:00",
          "message": "wip: test"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README e .gitignore",
        "priority": "BAIXA",
        "description": "Documentar uso e ignorar artefatos.",
        "evidence": "O repositório não possui README nem .gitignore."
      }
    ]
  },
  {
    "repo": "quizz-app",
    "name": "Quizz App",
    "slug": "quizz-app",
    "status": "PAUSADO",
    "shortDescription": "Aplicativo de questionários com criação, edição e visualização de respostas.",
    "description": "Quiz web com login, criação/edição de questionários e revisão de respostas, usando Firebase.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Hospedagem não identificada (projeto Firebase quizzapp-961b0).",
      "infra": [
        {
          "id": "quizz-app-infra-1",
          "name": "Firebase Auth",
          "category": "AUTENTICACAO",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"quizzapp-961b0\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/quizzapp-961b0/overview"
        }
      ],
      "tools": [
        "Firebase (Auth, Firestore)"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "quizz-app",
      "url": "https://github.com/victor-reghini/quizz-app",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/quizz-app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-08-26T19:44:06-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "3cc8e02",
          "date": "2026-08-26T19:44:06-03:00",
          "message": "add: visualização de respostas"
        },
        {
          "sha": "8e0a67c",
          "date": "2026-08-26T13:19:57-03:00",
          "message": "fix: remover exibição da pontuação da questão"
        },
        {
          "sha": "502e72c",
          "date": "2026-08-26T13:16:53-03:00",
          "message": "fix: cleaning code"
        },
        {
          "sha": "41b6b05",
          "date": "2026-08-25T21:10:12-03:00",
          "message": "add: edição e criação de questionários"
        },
        {
          "sha": "efb1ce0",
          "date": "2026-08-25T19:14:40-03:00",
          "message": "fix: identidade visual"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README e .gitignore",
        "priority": "BAIXA",
        "description": "Documentar uso e ignorar artefatos.",
        "evidence": "O repositório não possui README nem .gitignore."
      }
    ]
  },
  {
    "repo": "colab-todo",
    "name": "Colab Todo",
    "slug": "colab-todo",
    "status": "PAUSADO",
    "shortDescription": "Listas de tarefas colaborativas com compartilhamento por WhatsApp.",
    "description": "Página única com múltiplas listas, sincronização via Firebase Realtime Database e deploy automático no GitHub Pages.",
    "technologies": [
      "JavaScript",
      "HTML"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "GitHub Pages (workflow deploy.yml) (projeto Firebase colab-todo-e7e77).",
      "infra": [
        {
          "id": "colab-todo-infra-1",
          "name": "GitHub Pages",
          "category": "HOSPEDAGEM",
          "plan": "Gratuito (repositório público)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Publicação estática gratuita para repositórios públicos."
        },
        {
          "id": "colab-todo-infra-2",
          "name": "Firebase Realtime Database",
          "category": "BANCO_DE_DADOS",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"colab-todo-e7e77\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/colab-todo-e7e77/overview"
        }
      ],
      "tools": [
        "Firebase Realtime Database",
        "GitHub Actions"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "colab-todo",
      "url": "https://github.com/victor-reghini/colab-todo",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/colab-todo"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-07-11T11:26:28-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "708645e",
          "date": "2026-07-11T11:26:28-03:00",
          "message": "ajuste de exibiçao na listagem de listas"
        },
        {
          "sha": "b159685",
          "date": "2026-07-11T11:17:38-03:00",
          "message": "add multiplas listas de TODO"
        },
        {
          "sha": "6edeb54",
          "date": "2026-07-10T22:51:02-03:00",
          "message": "add share on whatsapp"
        },
        {
          "sha": "db3d2f1",
          "date": "2026-07-10T16:15:15-03:00",
          "message": "removendo comentários desnecessários"
        },
        {
          "sha": "34db38f",
          "date": "2026-07-10T16:09:34-03:00",
          "message": "ajuste simples de texto"
        }
      ]
    },
    "tasks": [
      {
        "title": "Adicionar README e .gitignore",
        "priority": "BAIXA",
        "description": "Documentar uso e configuração dos segredos do Firebase.",
        "evidence": "O repositório não possui README nem .gitignore; o workflow injeta segredos do Firebase no index.html."
      }
    ]
  },
  {
    "repo": "victor-reghini",
    "name": "Perfil do GitHub",
    "slug": "victor-reghini",
    "status": "CONCLUIDO",
    "shortDescription": "README do perfil no GitHub.",
    "description": "Repositório especial que exibe o perfil profissional na página inicial do GitHub.",
    "technologies": [
      "Markdown"
    ],
    "techProfile": {
      "category": "PERFIL",
      "hostingSummary": "GitHub.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "victor-reghini",
      "url": "https://github.com/victor-reghini/victor-reghini",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/victor-reghini"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-03-23T20:21:14-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "8b7a896",
          "date": "2026-03-23T20:21:14-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "bf0a6c2",
          "date": "2025-05-10T14:43:40-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "38be9da",
          "date": "2024-10-16T23:20:02-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "568a383",
          "date": "2024-03-31T19:30:39-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "bbdbfc4",
          "date": "2024-03-02T17:42:47-03:00",
          "message": "Update README.md"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "finances_app_frontend",
    "name": "Finances App — Frontend",
    "slug": "finances-app-frontend",
    "status": "PAUSADO",
    "shortDescription": "Interface do app de finanças pessoais (ainda apenas o esqueleto).",
    "description": "Frontend do finances_app. Hoje contém somente o boilerplate do Create React App.",
    "technologies": [
      "React",
      "JavaScript",
      "Create React App"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Ainda sem deploy.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "finances_app_frontend",
      "url": "https://github.com/victor-reghini/finances_app_frontend",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/finances_app_frontend"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-03-16T18:10:04-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "1a65644",
          "date": "2026-03-16T18:10:04-03:00",
          "message": "first commit"
        },
        {
          "sha": "96ceec9",
          "date": "2026-03-14T10:51:54-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": [
      {
        "title": "Implementar o front base (telas de contas, gastos e gráficos)",
        "priority": "MEDIA",
        "description": "O README do finances_app lista front base, login, monitoramento de gastos e filtros como pendentes. Considerar migrar de CRA (descontinuado) para Vite.",
        "evidence": "src/ tem cerca de 30 linhas de boilerplate do CRA; \"Front base\" está desmarcado no README do backend."
      }
    ]
  },
  {
    "repo": "Biblioteca",
    "name": "Biblioteca API",
    "slug": "biblioteca",
    "status": "CONCLUIDO",
    "shortDescription": "API REST de livros, usuários e empréstimos com sistema de recomendação.",
    "description": "Java 17 + Spring Boot + PostgreSQL em camadas, com testes JUnit 5 / Mockito / MockMvc e documentação do sistema de recomendação.",
    "technologies": [
      "Java 17",
      "Spring Boot",
      "PostgreSQL",
      "JUnit 5"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [
        "Mockito",
        "MockMvc"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "Biblioteca",
      "url": "https://github.com/victor-reghini/Biblioteca",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/Biblioteca"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-01-11T16:48:43-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "3ee0d52",
          "date": "2026-01-11T16:48:43-03:00",
          "message": "adicionando documentação do sistema de recomendação de livros"
        },
        {
          "sha": "0074fb0",
          "date": "2026-01-11T04:52:54-03:00",
          "message": "adicionando sistema de recomendação de livros"
        },
        {
          "sha": "8996b2b",
          "date": "2026-01-11T03:40:24-03:00",
          "message": "atualizando instruções do projeto no readme"
        },
        {
          "sha": "7e285b7",
          "date": "2026-01-11T03:31:50-03:00",
          "message": "atualizando instruções do projeto no readme"
        },
        {
          "sha": "995c4ef",
          "date": "2026-01-11T03:03:46-03:00",
          "message": "testes unitários"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "document_validator",
    "name": "Validador de Documentos",
    "slug": "document-validator",
    "status": "CONCLUIDO",
    "shortDescription": "Script Python de validação de documentos.",
    "description": "Arquivo único main.py.",
    "technologies": [
      "Python"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "document_validator",
      "url": "https://github.com/victor-reghini/document_validator",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/document_validator"
      }
    ],
    "activity": {
      "lastCommitAt": "2025-06-21T14:13:24-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "063cb5e",
          "date": "2025-06-21T14:13:24-03:00",
          "message": "first commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "color_tools",
    "name": "Color Tools",
    "slug": "color-tools",
    "status": "CONCLUIDO",
    "shortDescription": "Ferramentas de cores em HTML/JS.",
    "description": "Página única com utilitários de cor.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Hospedagem não identificada.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "color_tools",
      "url": "https://github.com/victor-reghini/color_tools",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/color_tools"
      }
    ],
    "activity": {
      "lastCommitAt": "2025-05-14T11:24:41-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "3776bdc",
          "date": "2025-05-14T11:24:41-03:00",
          "message": "Delete CNAME"
        },
        {
          "sha": "4a05b36",
          "date": "2025-05-14T09:42:35-03:00",
          "message": "Create CNAME"
        },
        {
          "sha": "ba4182a",
          "date": "2025-05-13T21:11:53-03:00",
          "message": "Update index.html"
        },
        {
          "sha": "7631b91",
          "date": "2025-05-13T21:09:39-03:00",
          "message": "Update index.html"
        },
        {
          "sha": "7031c2e",
          "date": "2025-05-13T19:54:28-03:00",
          "message": "Create index.html"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "irrah-tech-challenges",
    "name": "Teste Técnico — Big Chat Brasil",
    "slug": "irrah-tech-challenges",
    "status": "ARQUIVADO",
    "shortDescription": "Fork do teste técnico BCB (plataforma de chat).",
    "description": "Fork com o enunciado do desafio técnico; sem implementação própria.",
    "technologies": [],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Não se aplica.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "irrah-tech-challenges",
      "url": "https://github.com/victor-reghini/irrah-tech-challenges",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/irrah-tech-challenges"
      }
    ],
    "activity": {
      "lastCommitAt": "2025-04-10T14:53:44-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "33ac336",
          "date": "2025-04-10T14:53:44-03:00",
          "message": "Add files via upload"
        },
        {
          "sha": "1f331c6",
          "date": "2025-04-10T14:53:14-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "32b637f",
          "date": "2025-04-10T14:52:44-03:00",
          "message": "Delete docs directory"
        },
        {
          "sha": "a238340",
          "date": "2025-04-10T12:40:22-03:00",
          "message": "Add files via upload"
        },
        {
          "sha": "ab92e5e",
          "date": "2025-04-10T12:39:37-03:00",
          "message": "Update README.md"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "single_file_projects",
    "name": "Single File Projects",
    "slug": "single-file-projects",
    "status": "CONCLUIDO",
    "shortDescription": "Ferramentas de um único arquivo HTML para casos de uso diários.",
    "description": "Coleção de utilitários (ex.: formatador de texto) publicada no GitHub Pages.",
    "technologies": [
      "HTML",
      "JavaScript",
      "CSS"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "productionUrl": "https://victor-reghini.github.io/single_file_projects/",
      "hostingSummary": "GitHub Pages.",
      "infra": [
        {
          "id": "single-file-projects-infra-1",
          "name": "GitHub Pages",
          "category": "HOSPEDAGEM",
          "plan": "Gratuito (repositório público)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Publicação estática gratuita para repositórios públicos."
        }
      ],
      "tools": [
        "GitHub Pages"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "single_file_projects",
      "url": "https://github.com/victor-reghini/single_file_projects",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/single_file_projects"
      },
      {
        "title": "Produção",
        "url": "https://victor-reghini.github.io/single_file_projects/"
      }
    ],
    "activity": {
      "lastCommitAt": "2025-03-07T10:54:22-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "9765bfd",
          "date": "2025-03-07T10:54:22-03:00",
          "message": "Update buscador_de_infos_do_mlb.html"
        },
        {
          "sha": "7aeea23",
          "date": "2025-03-07T10:51:12-03:00",
          "message": "Update buscador_de_infos_do_mlb.html"
        },
        {
          "sha": "544cd44",
          "date": "2025-03-07T09:55:33-03:00",
          "message": "Update buscador_de_infos_do_mlb.html"
        },
        {
          "sha": "91610f1",
          "date": "2025-03-07T09:51:57-03:00",
          "message": "Update buscador_de_infos_do_mlb.html"
        },
        {
          "sha": "79aeab4",
          "date": "2025-03-07T09:43:11-03:00",
          "message": "Merge pull request #5 from victor-reghini/victor-reghini-patch-3"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "browser_home_page",
    "name": "Browser Home Page",
    "slug": "browser-home-page",
    "status": "CONCLUIDO",
    "shortDescription": "Página inicial personalizada para o navegador.",
    "description": "Página estática com atalhos e imagens.",
    "technologies": [
      "HTML",
      "CSS",
      "JavaScript"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Uso local.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "browser_home_page",
      "url": "https://github.com/victor-reghini/browser_home_page",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/browser_home_page"
      }
    ],
    "activity": {
      "lastCommitAt": "2025-01-04T08:47:03-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "4042a2c",
          "date": "2025-01-04T08:47:03-03:00",
          "message": "Update financeiro"
        },
        {
          "sha": "4124d06",
          "date": "2024-03-09T21:29:25-03:00",
          "message": "alterando alura para udemy"
        },
        {
          "sha": "5843920",
          "date": "2024-03-02T17:18:59-03:00",
          "message": "updating links and adding paramount"
        },
        {
          "sha": "ad8e312",
          "date": "2023-08-12T13:35:52-03:00",
          "message": "first commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "finances_app",
    "name": "Finances App — Backend",
    "slug": "finances-app",
    "status": "PAUSADO",
    "shortDescription": "API de finanças pessoais (Java/Spring Boot).",
    "description": "Banco de dados e CRUD base prontos; login, validações, testes e planejamento financeiro pendentes.",
    "technologies": [
      "Java",
      "Spring Boot",
      "PostgreSQL",
      "Maven"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [
        "Jenkins"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "finances_app",
      "url": "https://github.com/victor-reghini/finances_app",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/finances_app"
      }
    ],
    "activity": {
      "lastCommitAt": "2024-10-19T23:32:09-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "3431424",
          "date": "2024-10-19T23:32:09-03:00",
          "message": "Added Jenkinsfile"
        },
        {
          "sha": "5e39516",
          "date": "2024-10-19T23:22:26-03:00",
          "message": "Added Jenkinsfile"
        },
        {
          "sha": "ffe8844",
          "date": "2024-10-19T23:19:10-03:00",
          "message": "Added Jenkinsfile"
        },
        {
          "sha": "9dbc646",
          "date": "2024-09-08T19:59:37-03:00",
          "message": "add: DTO para expenses e filtros também"
        },
        {
          "sha": "c8da850",
          "date": "2024-09-08T19:09:54-03:00",
          "message": "add: DTO para cards, categories, expense groups e payment types além de filtros de userId"
        }
      ]
    },
    "tasks": [
      {
        "title": "Login, autenticação e segurança",
        "priority": "ALTA",
        "description": "Itens abertos do README.",
        "evidence": "\"Login e autenticação\" e \"Login, Autenticação e Segurança\" estão desmarcados no README."
      },
      {
        "title": "Validação de dados e testes",
        "priority": "MEDIA",
        "description": "Itens abertos do README.",
        "evidence": "\"Validações e Testes\" e \"Validação dos dados recebidos\" estão desmarcados."
      },
      {
        "title": "Planejamento financeiro, visão de tabela/gráficos e filtros",
        "priority": "BAIXA",
        "description": "Funcionalidades abertas do README.",
        "evidence": "Itens de visão de tabela, gráficos e filtros desmarcados."
      }
    ]
  },
  {
    "repo": "tools_any",
    "name": "Bigode Tools",
    "slug": "tools-any",
    "status": "ARQUIVADO",
    "shortDescription": "Ferramentas para o ANY (buscador de categorias do Mercado Livre, formatador XML).",
    "description": "Utilitários internos de trabalho com APIs do Mercado Livre, publicados via GitHub Pages.",
    "technologies": [
      "React",
      "JavaScript"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "GitHub Pages (repositório privado).",
      "infra": [],
      "tools": [
        "Mercado Livre API",
        "GitHub Pages"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "tools_any",
      "url": "https://github.com/victor-reghini/tools_any",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/tools_any"
      }
    ],
    "activity": {
      "lastCommitAt": "2024-10-04T21:43:20-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "9b52bc7",
          "date": "2024-10-04T21:43:20-03:00",
          "message": "add: atalho do xml formatter"
        },
        {
          "sha": "8daf9dc",
          "date": "2024-05-18T00:22:58-03:00",
          "message": "atualizando dependências"
        },
        {
          "sha": "3921d6d",
          "date": "2024-05-17T23:31:22-03:00",
          "message": "adding more links and making some adjustments"
        },
        {
          "sha": "8c17d2f",
          "date": "2023-11-20T12:22:54-03:00",
          "message": "fix logstash day link"
        },
        {
          "sha": "dd2583b",
          "date": "2023-11-20T12:21:59-03:00",
          "message": "Update version"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "todo_list",
    "name": "TODO List API",
    "slug": "todo-list",
    "status": "ARQUIVADO",
    "shortDescription": "API CRUD de tarefas feita para estudo de back-end.",
    "description": "Projeto de estudo seguindo videoaula, com Spring Boot.",
    "technologies": [
      "Java",
      "Spring Boot",
      "Maven"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "todo_list",
      "url": "https://github.com/victor-reghini/todo_list",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/todo_list"
      }
    ],
    "activity": {
      "lastCommitAt": "2024-03-31T18:39:58-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "6b24d3a",
          "date": "2024-03-31T18:39:58-03:00",
          "message": "fixing project structure"
        },
        {
          "sha": "dc858e4",
          "date": "2024-03-31T18:39:38-03:00",
          "message": "fixing project structure"
        },
        {
          "sha": "c1f794c",
          "date": "2024-03-31T18:33:38-03:00",
          "message": "doc: improving documentation and adjusting api"
        },
        {
          "sha": "7388d4f",
          "date": "2024-03-31T16:08:55-03:00",
          "message": "First commit"
        },
        {
          "sha": "1dbdc77",
          "date": "2024-03-31T16:02:33-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "report_maker",
    "name": "Report Maker",
    "slug": "report-maker",
    "status": "ARQUIVADO",
    "shortDescription": "Criador de relatórios personalizados para bancos SQL.",
    "description": "Ideia inicial (construtor de relatórios e estrutura de dados) com apenas o primeiro commit.",
    "technologies": [
      "JavaScript",
      "HTML"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Não se aplica.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "report_maker",
      "url": "https://github.com/victor-reghini/report_maker",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/report_maker"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-09-08T21:41:41-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "aa0b266",
          "date": "2023-09-08T21:41:41-03:00",
          "message": "first commit?"
        },
        {
          "sha": "87eaf9b",
          "date": "2023-01-07T11:46:25-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "python_study",
    "name": "Python Study",
    "slug": "python-study",
    "status": "ARQUIVADO",
    "shortDescription": "Exercícios de Python (Hello World, conversor de pace, jogo da velha).",
    "description": "Repositório de estudo.",
    "technologies": [
      "Python"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "python_study",
      "url": "https://github.com/victor-reghini/python_study",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/python_study"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-09-08T21:38:52-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "137ab34",
          "date": "2023-09-08T21:38:52-03:00",
          "message": "wip: tic tac toe"
        },
        {
          "sha": "5390c4b",
          "date": "2023-08-19T15:59:26-03:00",
          "message": "Create README.md"
        },
        {
          "sha": "5a527ec",
          "date": "2023-08-19T15:55:44-03:00",
          "message": "Create README.md"
        },
        {
          "sha": "58a5c45",
          "date": "2023-08-19T15:49:00-03:00",
          "message": "Tic Tac Toe in Python"
        },
        {
          "sha": "30caefb",
          "date": "2023-08-16T22:55:25-03:00",
          "message": "simple converter project"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "java_study",
    "name": "Java Study",
    "slug": "java-study",
    "status": "ARQUIVADO",
    "shortDescription": "Exercícios de Java (calculadora, campo minado, cronômetro, jogo da velha).",
    "description": "Repositório de estudo.",
    "technologies": [
      "Java"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "hostingSummary": "Execução local.",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "java_study",
      "url": "https://github.com/victor-reghini/java_study",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/java_study"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-09-08T21:36:14-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "ad5ea74",
          "date": "2023-09-08T21:36:14-03:00",
          "message": "wip: text file finder"
        },
        {
          "sha": "fe7f2fe",
          "date": "2023-08-15T18:04:25-03:00",
          "message": "Merge pull request #10 from victor-reghini/develop"
        },
        {
          "sha": "c07dbda",
          "date": "2023-08-15T18:03:10-03:00",
          "message": "adding Minesweeper to main README file"
        },
        {
          "sha": "af35d29",
          "date": "2023-08-15T18:01:34-03:00",
          "message": "Merge pull request #9 from victor-reghini/develop"
        },
        {
          "sha": "419d68f",
          "date": "2023-08-15T18:00:18-03:00",
          "message": "fixing commands"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "freight_spreadsheet_formatter",
    "name": "Formatador de Planilhas de Frete",
    "slug": "freight-spreadsheet-formatter",
    "status": "ARQUIVADO",
    "shortDescription": "Formata planilhas de frete para o padrão ANY.",
    "description": "Ferramenta React para ajustar planilhas; repositório arquivado no GitHub.",
    "technologies": [
      "React",
      "JavaScript"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "hostingSummary": "Não se aplica (arquivado).",
      "infra": [],
      "tools": [],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "freight_spreadsheet_formatter",
      "url": "https://github.com/victor-reghini/freight_spreadsheet_formatter",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/freight_spreadsheet_formatter"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-08-30T21:47:15-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "4d3c205",
          "date": "2023-08-30T21:47:15-03:00",
          "message": "fixed crossdocking keys"
        },
        {
          "sha": "30654b0",
          "date": "2023-08-30T21:19:43-03:00",
          "message": "added table view and made some formatting changes"
        },
        {
          "sha": "835f7de",
          "date": "2023-08-30T14:16:18-03:00",
          "message": "fix json item"
        },
        {
          "sha": "51bff5a",
          "date": "2023-08-29T23:43:29-03:00",
          "message": "fixing export button view"
        },
        {
          "sha": "eacc285",
          "date": "2023-08-29T23:39:50-03:00",
          "message": "Merge branch 'main' of https://github.com/victor-reghini/freight_spreadsheet_formatter"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "meli_category_browser",
    "name": "Mercado Livre Category Browser",
    "slug": "meli-category-browser",
    "status": "ARQUIVADO",
    "shortDescription": "Navegador da API de categorias do Mercado Livre.",
    "description": "Busca por código ou árvore de categorias; repositório arquivado no GitHub.",
    "technologies": [
      "JavaScript",
      "HTML",
      "CSS"
    ],
    "techProfile": {
      "category": "FERRAMENTA",
      "productionUrl": "https://victor-reghini.github.io/meli_category_browser/",
      "hostingSummary": "GitHub Pages.",
      "infra": [
        {
          "id": "meli-category-browser-infra-1",
          "name": "GitHub Pages",
          "category": "HOSPEDAGEM",
          "plan": "Gratuito (repositório público)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Publicação estática gratuita para repositórios públicos."
        }
      ],
      "tools": [
        "Mercado Livre API",
        "GitHub Pages"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "meli_category_browser",
      "url": "https://github.com/victor-reghini/meli_category_browser",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/meli_category_browser"
      },
      {
        "title": "Produção",
        "url": "https://victor-reghini.github.io/meli_category_browser/"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-08-05T10:41:52-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "5428363",
          "date": "2023-08-05T10:41:52-03:00",
          "message": "Update README.md"
        },
        {
          "sha": "fc0bc10",
          "date": "2023-08-05T10:31:19-03:00",
          "message": "style and logic improvements"
        },
        {
          "sha": "bee54d1",
          "date": "2023-08-05T01:17:21-03:00",
          "message": "style adjustments"
        },
        {
          "sha": "d6e4761",
          "date": "2023-08-05T01:05:49-03:00",
          "message": "improving original design"
        },
        {
          "sha": "4180f36",
          "date": "2023-08-04T21:57:04-03:00",
          "message": "Initial commit"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "mario",
    "name": "Mario Chrome Dinossour",
    "slug": "mario",
    "status": "CONCLUIDO",
    "shortDescription": "Jogo estilo dinossauro do Chrome com tema Mario.",
    "description": "Projeto de estudo em HTML, CSS e JavaScript.",
    "technologies": [
      "HTML",
      "CSS",
      "JavaScript"
    ],
    "techProfile": {
      "category": "ESTUDO",
      "productionUrl": "https://victor-reghini.github.io/mario/",
      "hostingSummary": "GitHub Pages.",
      "infra": [
        {
          "id": "mario-infra-1",
          "name": "GitHub Pages",
          "category": "HOSPEDAGEM",
          "plan": "Gratuito (repositório público)",
          "monthlyCost": 0,
          "confidence": "CONFIRMADO",
          "notes": "Publicação estática gratuita para repositórios públicos."
        }
      ],
      "tools": [
        "GitHub Pages"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "mario",
      "url": "https://github.com/victor-reghini/mario",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/mario"
      },
      {
        "title": "Produção",
        "url": "https://victor-reghini.github.io/mario/"
      }
    ],
    "activity": {
      "lastCommitAt": "2023-08-04T13:47:33-03:00",
      "commits30d": 0,
      "recent": [
        {
          "sha": "c3a5486",
          "date": "2023-08-04T13:47:33-03:00",
          "message": "fix github pages link"
        },
        {
          "sha": "a0d6149",
          "date": "2023-08-03T23:05:10-03:00",
          "message": "add link"
        },
        {
          "sha": "2d8ecec",
          "date": "2023-08-02T23:04:57-03:00",
          "message": "readme updates"
        },
        {
          "sha": "a670048",
          "date": "2023-08-02T23:03:03-03:00",
          "message": "fix"
        },
        {
          "sha": "d996033",
          "date": "2023-08-02T23:02:36-03:00",
          "message": "update readme"
        }
      ]
    },
    "tasks": []
  },
  {
    "repo": "Gestao-de-Projetos",
    "name": "Gestor de Projetos, Ideias & API REST de Feedbacks",
    "slug": "gestao-de-projetos",
    "status": "EM_ANDAMENTO",
    "shortDescription": "Hub central de projetos, Kanban, ideias, documentação e API pública de feedbacks.",
    "description": "Plataforma pessoal de gestão: projetos, Kanban dinâmico, ideias, documentação Markdown/Mermaid, portal público e API REST v1. Persistência híbrida (Neon + Firebase Realtime + cache local).",
    "technologies": [
      "React",
      "TypeScript",
      "Vite",
      "Firebase",
      "PostgreSQL",
      "Vitest"
    ],
    "techProfile": {
      "category": "PRODUTO",
      "productionUrl": "https://my-projects-manager.netlify.app",
      "hostingSummary": "Netlify (SPA + Functions) com Neon e Firebase (projeto gestao-projetos-ea44c).",
      "infra": [
        {
          "id": "gestao-de-projetos-infra-1",
          "name": "Netlify",
          "category": "HOSPEDAGEM",
          "plan": "Starter (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido (há netlify.toml no repositório). Confirmar no painel.",
          "url": "https://app.netlify.com/"
        },
        {
          "id": "gestao-de-projetos-infra-2",
          "name": "Neon (PostgreSQL)",
          "category": "BANCO_DE_DADOS",
          "plan": "Free",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Confirmar no console da Neon.",
          "url": "https://console.neon.tech/"
        },
        {
          "id": "gestao-de-projetos-infra-3",
          "name": "Firebase (Auth, RTDB, Storage)",
          "category": "BANCO_DE_DADOS",
          "plan": "Spark (gratuito)",
          "monthlyCost": 0,
          "confidence": "ESTIMADO",
          "notes": "Plano gratuito presumido. Projeto Firebase \"gestao-projetos-ea44c\" confirmado no console em 21/12/2026. O plano (Spark/Blaze) e o custo real não aparecem na listagem: conferir em Uso e faturamento.",
          "url": "https://console.firebase.google.com/project/gestao-projetos-ea44c/overview"
        }
      ],
      "tools": [
        "Netlify Functions",
        "Neon",
        "Firebase (Auth, Realtime Database, Storage)",
        "Mermaid",
        "PWA"
      ],
      "envVars": [
        "VITE_FIREBASE_API_KEY",
        "DATABASE_URL",
        "DATABASE_URL_UNPOOLED"
      ],
      "reviewedAt": "2026-12-21"
    },
    "repository": {
      "provider": "github",
      "owner": "victor-reghini",
      "name": "Gestao-de-Projetos",
      "url": "https://github.com/victor-reghini/Gestao-de-Projetos",
      "defaultBranch": "main"
    },
    "links": [
      {
        "title": "Repositório GitHub",
        "url": "https://github.com/victor-reghini/Gestao-de-Projetos"
      },
      {
        "title": "Produção",
        "url": "https://my-projects-manager.netlify.app"
      }
    ],
    "activity": {
      "lastCommitAt": "2026-11-27T15:33:08-03:00",
      "commits30d": 4,
      "recent": [
        {
          "sha": "f2ae331",
          "date": "2026-11-27T15:33:08-03:00",
          "message": "Merge pull request #19 from victor-reghini/feature/neondb-migration-pwa"
        },
        {
          "sha": "456c45b",
          "date": "2026-11-27T15:26:42-03:00",
          "message": "refactor: sanitize environment variables to strip quotes and ignore placeholders"
        },
        {
          "sha": "bc92cb9",
          "date": "2026-11-27T14:33:57-03:00",
          "message": "fix: prevent duplicate project columns and handle database unavailability gracefully"
        },
        {
          "sha": "e09c9b9",
          "date": "2026-11-27T14:03:08-03:00",
          "message": "refactor: migrate backend from Google Cloud SQL to NeonDB and add PWA support"
        },
        {
          "sha": "644dfb6",
          "date": "2026-11-10T09:36:25-03:00",
          "message": "feat: add cURL request snippets and copy functionality to profile api token section"
        }
      ]
    },
    "tasks": [
      {
        "title": "Exigir autenticação nos endpoints de leitura /api/v1/cloudsql/*",
        "priority": "ALTA",
        "description": "Os GETs (projects, all, tasks...) respondem sem verificar quem pergunta; o userId vem de query string. Agora também expõem a ficha técnica (custos e hospedagem).",
        "evidence": "apiHandler.ts: o bloqueio 401 existe só para POST; GETs usam rawUserIdHeader/queryParams.userId sem validação de token."
      },
      {
        "title": "Remover a configuração real do Firebase usada como valor padrão em src/services/firebase.ts",
        "priority": "ALTA",
        "description": "O arquivo traz como fallback a configuração do projeto de produção (gestao-projetos-ea44c). Quando as variáveis VITE_FIREBASE_* não estão definidas (ex.: testes e execuções locais), o app conversa com o Firebase real: em 21/12/2026 testes automatizados chegaram a criar contas de teste no Auth de produção (já apagadas). Exigir as variáveis de ambiente, falhar com mensagem clara quando ausentes e usar o modo demo local em desenvolvimento. Se possível, restringir a chave do Firebase por domínio no console.",
        "evidence": "src/services/firebase.ts contém valores padrão da configuração real; testes com Playwright registraram usuários reais via googleapis."
      },
      {
        "title": "Completar a hospedagem e os custos das fichas técnicas com dados da Netlify",
        "priority": "MEDIA",
        "description": "As fichas trazem a hospedagem inferida do código (netlify.toml/functions). O token da Netlify salvo no ambiente foi recusado (401), então plano, domínios e uso real não foram conferidos. Gerar um novo token pessoal, ou conferir no painel, e atualizar plano/custo de cada site. Também registrar na ficha do Portfólio onde ele está hospedado.",
        "evidence": "Chamadas à API da Netlify retornaram 401 em 21/12/2026."
      },
      {
        "title": "Decidir o destino do projeto Firebase portifolio-335221",
        "priority": "BAIXA",
        "description": "Aparece em `firebase projects:list`, mas nenhum repositório o referencia. Descobrir se ainda é usado (ex.: portfólio antigo) e vinculá-lo a um projeto ou encerrá-lo para evitar custo e superfície de ataque.",
        "evidence": "Nenhum dos 46 repositórios catalogados contém esse id."
      },
      {
        "title": "Atualizar AGENTS.md, README e WIP_SUMMARY: ainda descrevem o Google Cloud SQL",
        "priority": "MEDIA",
        "description": "O backend migrou para o Neon em 27/11, mas a documentação continua citando Cloud SQL, PGHOST e o resumo de 01/10.",
        "evidence": "AGENTS.md linhas 46–49 e 64 citam Cloud SQL; .env.example e o commit e09c9b9 usam Neon."
      }
    ]
  }
];
