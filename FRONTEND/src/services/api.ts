import { getApiBaseUrl, isDjangoBackendEnabled } from './djangoApi';

export interface ProdutoApi {
  id: number;
  nome: string;
  tecnica?: string;
  descricao: string;
  categoria: string;
  preco: string | number;
  estoque?: number;
  disponivel: boolean;
  status?: string;
  imagem: string | null;
  imagem_resolvida?: string;
  produtor: number;
  produtor_nome?: string;
  produtor_foto?: string;
  produtor_disponivel?: boolean;
  produtor_whatsapp?: string;
}

export interface EventoApi {
  id: number;
  titulo: string;
  tipo?: string;
  descricao: string;
  data_hora: string;
  local: string;
  instrutor?: string;
  vagas?: string;
  imagem: string | null;
  ativo: boolean;
}

export interface PerfilMembroApi {
  id: number;
  user: number;
  role: 'ADMIN' | 'GESTOR' | 'PRODUTOR' | 'APRENDIZ' | 'APRENDIZ_GESTOR' | 'VISITANTE';
  role_frontend?: string;
  telefone_whatsapp?: string;
  bio?: string;
  ativo: boolean;
}

async function getLista<T>(endpoint: string): Promise<T[]> {
  if (!isDjangoBackendEnabled()) {
    return [];
  }

  const baseUrl = getApiBaseUrl();
  const response = await fetch(`${baseUrl}/${endpoint.replace(/^\/+|\/+$/g, '')}/`);
  if (!response.ok) {
    throw new Error(`Falha ao carregar ${endpoint}: HTTP ${response.status}`);
  }

  const data: unknown = await response.json();
  if (Array.isArray(data)) {
    return data as T[];
  }
  if (data && typeof data === 'object' && Array.isArray((data as { results?: unknown[] }).results)) {
    return (data as { results: T[] }).results;
  }

  throw new Error(`Resposta inválida ao carregar ${endpoint}.`);
}

export function listarProdutos(): Promise<ProdutoApi[]> {
  return getLista<ProdutoApi>('produtos');
}

export function listarEventos(): Promise<EventoApi[]> {
  return getLista<EventoApi>('eventos');
}

export function resolverUrlImagem(imagem: string | null | undefined): string {
  if (!imagem) return '';

  if (/^[a-z][a-z\d+.-]*:/i.test(imagem)) {
    return imagem;
  }

  const baseUrl = getApiBaseUrl() || window.location.origin;
  const apiUrl = new URL(baseUrl, window.location.origin);
  const apiOrigin = `${apiUrl.protocol}//${apiUrl.host}`;
  return new URL(imagem, apiOrigin).toString();
}
