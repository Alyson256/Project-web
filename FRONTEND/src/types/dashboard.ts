export interface ProductItem {
  id: number;
  title: string;
  technique: string;
  description: string;
  image: string;
  isAvailable: boolean;
  stock: number;
  price: number;
  artist: string;
  artistPhoto?: string;
  ownerUid?: string;
  ownerEmail?: string;
  status?: 'publicado' | 'em_revisao' | 'rascunho' | 'ajuste_solicitado';
  adjustmentFeedback?: string;
  contactsCount?: number;
  wishlistCount?: number;
  isWishlisted?: boolean;
  isTraining?: boolean;
  sellerWhatsapp?: string;
  sellerAvailable?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface UserItem {
  id: number;
  uid?: string;
  name: string;
  email?: string;
  role: string;
  cooperativeStatus?: 'ativo' | 'em_aprovacao' | 'treinamento' | null;
  stepText?: string;
  trainingTarget?: 'produtor' | 'colaborador' | 'gestor';
  completedStepsCount?: number;
  totalStepsCount?: number;
  completedAt?: string;
  lastActivityDate?: string;
  practicedItems?: string[];
}

export interface AnnouncementItem {
  id: number;
  title: string;
  category: 'Mudança' | 'Publicação' | 'Aviso';
  date: string;
  summary: string;
  content: string;
  author: string;
}

export interface EventItem {
  id: number;
  title: string;
  date: string;
  time: string;
  type: string;
  description?: string;
}

export interface VisitorWishSummaryItem {
  visitorId: string;
  visitorLabel: string;
  wishesCount: number;
  pieceTitles: string[];
  lastAddedAt?: string;
}

export interface ProducerWishlistSummary {
  totalWishes: number;
  visitorsCount: number;
  byVisitor: VisitorWishSummaryItem[];
}

export interface O2OTechniqueMetric {
  technique: string;
  piecesCount: number;
  availablePiecesCount: number;
  totalWishes: number;
  totalWhatsappContacts: number;
  whatsappPerWishRatio: number;
  totalEngagement: number;
}

export interface O2OPieceMetric {
  id: number;
  title: string;
  technique: string;
  artist: string;
  price: number;
  stock: number;
  isAvailable: boolean;
  wishlistCount: number;
  contactsCount: number;
  totalEngagement: number;
}

export interface O2OIndicatorsSummary {
  totalPublishedPieces: number;
  totalWishes: number;
  totalWhatsappContacts: number;
  whatsappPerWishRatio: number;
}

export interface O2OIndicatorsResponse {
  success: boolean;
  scope: 'association' | 'mine';
  sqlViews?: string[];
  summary: O2OIndicatorsSummary;
  byTechnique: O2OTechniqueMetric[];
  topPieces: O2OPieceMetric[];
}

export interface SystemHealthSnapshot {
  mode: 'django' | 'local';
  status: 'checking' | 'operational' | 'degraded' | 'offline';
  backendLabel: string;
  databaseLabel: string;
  checkedAt: string | null;
}



