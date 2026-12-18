import type { ProductItem } from '../types';

export function parseEventDateTimeMs(dateStr?: string, timeStr?: string): number | null {
  if (!dateStr) return null;
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!isoMatch) return null;

  const year = Number(isoMatch[1]);
  const month = Number(isoMatch[2]);
  const day = Number(isoMatch[3]);

  let hours = 23;
  let minutes = 59;
  const timeMatch = /^(\d{1,2}):(\d{2})/.exec((timeStr || '').trim());
  if (timeMatch) {
    hours = Math.min(23, Math.max(0, Number(timeMatch[1])));
    minutes = Math.min(59, Math.max(0, Number(timeMatch[2])));
  }

  return new Date(year, month - 1, day, hours, minutes, 0, 0).getTime();
}

export function isEventExpired(
  dateStr?: string,
  timeStr?: string,
  nowMs: number = Date.now()
): boolean {
  const targetMs = parseEventDateTimeMs(dateStr, timeStr);
  if (targetMs === null) return false;
  return nowMs >= targetMs;
}

export function formatEventCountdown(
  dateStr?: string,
  timeStr?: string,
  nowMs: number = Date.now()
): string {
  const targetMs = parseEventDateTimeMs(dateStr, timeStr);
  if (targetMs === null) return 'Data flexível';

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return 'Encerrado';

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) {
    return `Em ${days}d ${hours}h`;
  }
  if (hours > 0) {
    return `Hoje em ${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  if (minutes > 0) {
    return `Em ${minutes}m ${String(seconds).padStart(2, '0')}s`;
  }
  return `Em ${seconds}s`;
}

export function formatLocalDatePtBr(dateStr?: string): string {
  if (!dateStr) return 'A definir';
  const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (isoMatch) {
    const year = Number(isoMatch[1]);
    const month = Number(isoMatch[2]);
    const day = Number(isoMatch[3]);
    return new Date(year, month - 1, day).toLocaleDateString('pt-BR');
  }
  const parsed = new Date(dateStr);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toLocaleDateString('pt-BR');
  }
  return dateStr;
}

export function syncPublishedProductToPublicStorage(action: 'upsert' | 'remove', product: ProductItem) {
  if (product.isTraining) return;
  try {
    const raw = localStorage.getItem('potengi_public_products');
    const parsed = raw ? JSON.parse(raw) : [];
    const baseList = Array.isArray(parsed) ? [...parsed] : [];
    const shouldBePublic = action === 'upsert' && !product.isTraining && product.status === 'publicado';
    if (!shouldBePublic) {
      const filtered = baseList.filter((item: any) => item.id !== product.id);
      localStorage.setItem('potengi_public_products', JSON.stringify(filtered));
      return;
    }
    const mapped = {
      id: product.id,
      title: product.title,
      technique: product.technique,
      category: (product.technique || 'Artesanato').split(' ')[0] || 'Artesanato',
      image: product.image || '',
      artist: product.artist,
      artistPhoto: product.artistPhoto,
      isAvailable: product.isAvailable,
      price: product.price || 0,
      description: product.description || '',
      sellerWhatsapp: product.sellerWhatsapp,
      sellerAvailable: product.sellerAvailable,
    };
    const idx = baseList.findIndex((item: any) => item.id === product.id);
    if (idx >= 0) {
      baseList[idx] = { ...baseList[idx], ...mapped };
    } else {
      baseList.unshift(mapped);
    }
    localStorage.setItem('potengi_public_products', JSON.stringify(baseList));
  } catch {
    // Ignora erros de armazenamento local
  }
}
