export interface AuditHistoryEntry {
  id: string;
  sentence: string;
  person: string;
  type: 'texto' | 'foto' | 'video' | 'promocao';
  date: string;
  dateFilter: 'hoje' | 'semana' | 'antigo';
  beforeContent?: string;
  afterContent?: string;
}

export interface TrashItem {
  id: string;
  title: string;
  type: 'foto' | 'video';
  url: string;
  removedDate: string;
  deletedTimestamp?: number;
  daysRemaining?: number;
  removedBy: string;
  originalData?: any;
}

export function calculateDaysRemaining(deletedTimestamp?: number): number {
  if (!deletedTimestamp) return 30;
  const elapsedDays = Math.floor((Date.now() - deletedTimestamp) / (1000 * 60 * 60 * 24));
  return Math.max(0, 30 - elapsedDays);
}

