export type Visibility = 'PRIVATE' | 'SHARED' | 'PUBLIC';

export type ProjectStatus = 'PLANEJAMENTO' | 'EM_ANDAMENTO' | 'PAUSADO' | 'CONCLUIDO' | 'ARQUIVADO';

export type TaskPriority = 'BAIXA' | 'MEDIA' | 'ALTA' | 'URGENTE';

export type IdeaStatus = 'NOVA' | 'EM_ANALISE' | 'VALIDADA' | 'ARQUIVADA' | 'CONVERTIDA';

export type MemberRole = 'owner' | 'editor' | 'viewer';

export type ItemStatus = 'ABERTO' | 'EM_ANALISE' | 'ACEITO' | 'REJEITADO' | 'RESOLVIDO';

export type BugSeverity = 'BAIXA' | 'MEDIA' | 'ALTA' | 'CRITICA';

export type DocumentType = 'markdown' | 'mermaid' | 'diagram' | 'note';

export type SyncState = 'synced' | 'syncing' | 'slow_connection' | 'offline';

export interface SyncValidationStatus {
  state: SyncState;
  lastSyncedAt?: string;
  pendingChangesCount: number;
  message: string;
  source: 'neondb' | 'realtime' | 'cloudsql' | 'localStorage';
}

export interface User {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  isSuperUser?: boolean;
  apiToken?: string;
  createdAt: string;
  updatedAt: string;
}

export type SystemTheme = 'dark' | 'light';

export interface SystemSettings {
  id: string;
  theme: SystemTheme;
  primaryColor: string;
  secondaryColor: string;
  allowRegistration: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Repository {
  provider: 'github' | 'gitlab' | 'bitbucket' | 'other';
  url: string;
  owner: string;
  name: string;
  defaultBranch: string;
}

export interface ProjectLink {
  title: string;
  url: string;
  isPrivate?: boolean;
}

export type ProjectCategory = 'PRODUTO' | 'FERRAMENTA' | 'ESTUDO' | 'PERFIL';

export type InfraCategory =
  | 'HOSPEDAGEM'
  | 'BANCO_DE_DADOS'
  | 'AUTENTICACAO'
  | 'ARMAZENAMENTO'
  | 'PAGAMENTOS'
  | 'IA_API'
  | 'DOMINIO'
  | 'CI_CD'
  | 'MONITORAMENTO'
  | 'OUTRO';

/** Grau de certeza do custo informado: CONFIRMADO (fatura/plano visto), ESTIMADO (plano presumido) ou DESCONHECIDO. */
export type CostConfidence = 'CONFIRMADO' | 'ESTIMADO' | 'DESCONHECIDO';

export interface InfraItem {
  id: string;
  name: string;
  category: InfraCategory;
  plan?: string;
  /** Custo mensal em reais (BRL). Custos anuais devem ser divididos por 12. */
  monthlyCost: number;
  confidence: CostConfidence;
  url?: string;
  notes?: string;
}

/** Ficha técnica do projeto: onde roda, quanto custa e com o que foi feito. Nunca guardar segredos aqui. */
export interface TechProfile {
  category: ProjectCategory;
  productionUrl?: string;
  hostingSummary?: string;
  infra: InfraItem[];
  /** Serviços e ferramentas (Stripe, GitHub Actions, Docker...). Linguagens/frameworks ficam em `technologies`. */
  tools: string[];
  /** Apenas NOMES de variáveis de ambiente exigidas, nunca valores. */
  envVars?: string[];
  notes?: string;
  reviewedAt: string;
}

export interface Project {
  id: string;
  ownerId: string;
  ownerName?: string;
  name: string;
  slug: string;
  shortDescription?: string;
  description: string;
  visibility: Visibility;
  status: ProjectStatus;
  technologies: string[];
  links: ProjectLink[];
  repository?: Repository;
  readme?: string;
  techProfile?: TechProfile;
  members?: ProjectMember[];
  createdAt: string;
  updatedAt: string;
}

export interface ProjectMember {
  id: string;
  projectId: string;
  userId: string;
  userName: string;
  userEmail: string;
  role: MemberRole;
  createdAt: string;
}

export interface ProjectColumn {
  id: string;
  projectId: string;
  name: string;
  key: string;
  position: number;
  color?: string;
  autoComplete?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskAttachment {
  id: string;
  name: string;
  /** URL de download do Firebase Storage. */
  url: string;
  /** Caminho no bucket (para excluir o arquivo). */
  path: string;
  contentType: string;
  size: number;
  uploadedAt: string;
  uploadedById?: string;
}

export interface Task {
  id: string;
  projectId: string;
  columnId: string;
  title: string;
  description: string;
  priority: TaskPriority;
  position: number;
  concluded?: boolean;
  dueDate?: string | null;
  assigneeId?: string | null;
  /** Nome do responsável (denormalizado para exibição sem consultar membros). */
  assigneeName?: string | null;
  /** Como a atividade foi resolvida (preenchido ao concluir). */
  resolutionNote?: string;
  /** Quando foi arquivada (ISO). Atividades arquivadas saem do quadro e das métricas. */
  archivedAt?: string | null;
  /** Quando foi concluída (ISO). Definida pelo servidor ao concluir e limpa ao reabrir; somente leitura via API. */
  concludedAt?: string | null;
  attachments?: TaskAttachment[];
  createdById: string;
  createdByName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Idea {
  id: string;
  projectId?: string | null;
  ownerId: string;
  ownerName?: string;
  title: string;
  description: string;
  visibility: Visibility;
  status: IdeaStatus;
  technologies: string[];
  links: ProjectLink[];
  convertedProjectId?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectDocument {
  id: string;
  projectId: string;
  type: DocumentType;
  title: string;
  content: string;
  position: number;
  createdAt: string;
  updatedAt: string;
}

export interface Suggestion {
  id: string;
  projectId: string;
  authorUserId?: string | null;
  authorName: string;
  authorEmail?: string | null;
  title: string;
  description: string;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BugReport {
  id: string;
  projectId: string;
  authorUserId?: string | null;
  authorName: string;
  authorEmail?: string | null;
  title: string;
  description: string;
  severity: BugSeverity;
  stepsToReproduce?: string;
  expectedBehavior?: string;
  observedBehavior?: string;
  environment?: string;
  imageUrl?: string | null;
  status: ItemStatus;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKey {
  id: string;
  ownerId: string;
  projectId?: string | null;
  name: string;
  keyHash: string;
  scopes: string[];
  lastUsedAt?: string | null;
  expiresAt?: string | null;
  createdAt: string;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  message?: string;
  pagination?: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

// ---------------------------------------------------------------------------
// Catálogo de projetos (importação para o Gestor)
// ---------------------------------------------------------------------------

export interface CatalogCommit {
  sha: string;
  date: string;
  message: string;
}

export interface CatalogTask {
  title: string;
  description: string;
  priority: TaskPriority;
  /** Situação encontrada na validação contra o código. */
  evidence: string;
}

export interface CatalogEntry {
  repo: string;
  name: string;
  slug: string;
  status: ProjectStatus;
  shortDescription: string;
  description: string;
  technologies: string[];
  techProfile: TechProfile;
  repository: Repository;
  links: ProjectLink[];
  activity: { lastCommitAt: string; commits30d: number; recent: CatalogCommit[] };
  tasks: CatalogTask[];
}
