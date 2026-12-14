import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { mockAllProducts, type ShowcaseProduct } from '../data';
import {
  cooperativeApi,
  isDjangoBackendEnabled,
  readCachedStore,
  writeCachedStore,
  type CreateProductPayload,
  type UpdateProductPayload,
} from '../services';
import type { ProducerWishlistSummary, ProductItem, VisitorWishSummaryItem } from '../types';
import { useAuth, type UserProfile } from './AuthContext';

export interface ProductContextValue {
  /** Lista de peças reais vindas do backend (sem itens de sandbox de treino). */
  products: ProductItem[];
  /** Lista isolada de peças de treino para ambientes Aprendiz. */
  trainingProducts: ProductItem[];
  /** Lista unificada considerando o perfil ativo (reais + treino apenas para aprendizes). */
  allProducts: ProductItem[];
  /** Peças reais aprovadas e publicadas para a vitrine pública. */
  publishedProducts: ProductItem[];
  /** Peças publicadas já formatadas para os componentes da Vitrine Pública. */
  showcaseProducts: ShowcaseProduct[];
  /** IDs das peças na Lista de Desejos do visitante/usuário autenticado. */
  wishlistIds: number[];
  /** Peças publicadas presentes na Lista de Desejos do usuário atual. */
  wishlistProducts: ProductItem[];
  /** Resumo de quantos desejos cada visitante colocou nas peças do produtor atual. */
  producerWishlistSummary: ProducerWishlistSummary;
  isLoading: boolean;
  isSyncing: boolean;
  error: string | null;
  lastSyncedAt: string | null;
  isProductWishlisted: (productId: number) => boolean;
  toggleWishlist: (productId: number) => Promise<{ wishlisted: boolean }>;
  refreshProducerWishlistSummary: () => Promise<void>;
  refreshProducts: () => Promise<ProductItem[]>;
  createProduct: (payload: CreateProductPayload) => Promise<ProductItem>;
  updateProduct: (id: number, payload: UpdateProductPayload) => Promise<ProductItem>;
  approveProduct: (id: number) => Promise<ProductItem>;
  requestProductAdjustment: (id: number, reason: string) => Promise<ProductItem>;
  deleteProduct: (id: number) => Promise<void>;
  createTrainingProduct: (item: ProductItem) => void;
  updateTrainingProduct: (id: number, updater: (current: ProductItem) => ProductItem) => void;
  deleteTrainingProduct: (id: number) => void;
}

export const ProductContext = createContext<ProductContextValue | undefined>(undefined);

const PUBLIC_PRODUCTS_STORAGE_KEY = 'potengi_public_products';
const LOCAL_WISHLIST_LEDGER_KEY = 'potengi_wishlist_ledger_v1';

interface LocalVisitorWishEntry {
  visitorLabel: string;
  productIds: number[];
  updatedAt: string;
}

type LocalWishlistLedger = Record<string, LocalVisitorWishEntry>;

const EMPTY_WISHLIST_SUMMARY: ProducerWishlistSummary = {
  totalWishes: 0,
  visitorsCount: 0,
  byVisitor: [],
};

function readLocalWishlistLedger(): LocalWishlistLedger {
  try {
    const raw = localStorage.getItem(LOCAL_WISHLIST_LEDGER_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as LocalWishlistLedger) : {};
  } catch {
    return {};
  }
}

function writeLocalWishlistLedger(ledger: LocalWishlistLedger): void {
  try {
    localStorage.setItem(LOCAL_WISHLIST_LEDGER_KEY, JSON.stringify(ledger));
  } catch {
    // Ignora restrições de armazenamento local
  }
}

function formatVisitorLgpdLabel(profile: UserProfile | null): string {
  if (!profile) return 'Visitante';
  const first = (profile.first_name || '').trim();
  const last = (profile.last_name || '').trim();
  if (first && last && !last.startsWith('(')) {
    return `${first} ${last[0].toUpperCase()}.`;
  }
  if (first) return first;
  const parts = (profile.display_name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2 && !parts[1].startsWith('(')) {
    return `${parts[0]} ${parts[1][0].toUpperCase()}.`;
  }
  return parts[0] || 'Visitante';
}

function isProductOwnedByCurrentProducer(product: ProductItem, profile: UserProfile | null): boolean {
  if (!profile) return false;
  if (product.ownerUid && profile.uid && product.ownerUid === profile.uid) return true;
  if (
    product.ownerEmail &&
    profile.email &&
    product.ownerEmail.toLowerCase() === profile.email.toLowerCase()
  ) {
    return true;
  }
  const artist = (product.artist || '').trim().toLowerCase();
  const display = (profile.display_name || '').trim().toLowerCase();
  return Boolean(artist && display && artist === display);
}

function computeLocalProducerSummary(
  ledger: LocalWishlistLedger,
  realProducts: ProductItem[],
  profile: UserProfile | null,
  onlyMine: boolean
): ProducerWishlistSummary {
  const targetProducts = new Map<number, ProductItem>();
  for (const p of realProducts) {
    if (p.isTraining || p.status !== 'publicado') continue;
    if (!onlyMine || isProductOwnedByCurrentProducer(p, profile)) {
      targetProducts.set(p.id, p);
    }
  }

  const byVisitor: VisitorWishSummaryItem[] = [];
  let totalWishes = 0;

  for (const [uid, entry] of Object.entries(ledger)) {
    if (!entry || !Array.isArray(entry.productIds)) continue;
    const matchedTitles: string[] = [];
    for (const pid of entry.productIds) {
      const prod = targetProducts.get(pid);
      if (prod) {
        matchedTitles.push(prod.title);
      }
    }
    if (matchedTitles.length > 0) {
      totalWishes += matchedTitles.length;
      byVisitor.push({
        visitorId: uid,
        visitorLabel: entry.visitorLabel || 'Visitante',
        wishesCount: matchedTitles.length,
        pieceTitles: matchedTitles,
        lastAddedAt: entry.updatedAt,
      });
    }
  }

  byVisitor.sort((a, b) => b.wishesCount - a.wishesCount || a.visitorLabel.localeCompare(b.visitorLabel));

  return {
    totalWishes,
    visitorsCount: byVisitor.length,
    byVisitor,
  };
}

function computeLocalCountsByProduct(ledger: LocalWishlistLedger): Map<number, number> {
  const counts = new Map<number, number>();
  for (const entry of Object.values(ledger)) {
    if (!entry || !Array.isArray(entry.productIds)) continue;
    const uniqueIds = new Set(entry.productIds);
    for (const pid of uniqueIds) {
      counts.set(pid, (counts.get(pid) || 0) + 1);
    }
  }
  return counts;
}

function deduplicateRealProducts(items: ProductItem[]): ProductItem[] {
  const seen = new Set<number>();
  const result: ProductItem[] = [];
  for (const item of items) {
    if (!item || item.isTraining) continue;
    if (seen.has(item.id)) continue;
    seen.add(item.id);
    result.push(item);
  }
  return result;
}

function mapProductToShowcase(product: ProductItem, isWishlisted = false): ShowcaseProduct {
  return {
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
    wishlistCount: product.wishlistCount || 0,
    isWishlisted,
  };
}

function writePublicProductsSnapshot(realProducts: ProductItem[]): void {
  try {
    const publicList = realProducts
      .filter((p) => !p.isTraining && p.status === 'publicado')
      .map((p) => mapProductToShowcase(p, false));
    localStorage.setItem(PUBLIC_PRODUCTS_STORAGE_KEY, JSON.stringify(publicList));
  } catch {
    // Ignora erros de cota do armazenamento local
  }
}

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { role, user, userProfile, loading: authLoading, getIdToken } = useAuth();
  const isTrainingRole = role === 'aprendiz' || role === 'aprendiz_gestor';
  const activeUid = userProfile?.uid || user?.uid || '';

  const [products, setProducts] = useState<ProductItem[]>(() => {
    const cached = readCachedStore();
    return Array.isArray(cached.products) ? deduplicateRealProducts(cached.products) : [];
  });
  const [trainingProducts, setTrainingProducts] = useState<ProductItem[]>(() =>
    mockAllProducts.filter((p) => Boolean(p.isTraining))
  );
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [producerWishlistSummary, setProducerWishlistSummary] =
    useState<ProducerWishlistSummary>(EMPTY_WISHLIST_SUMMARY);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);

  const syncVersionRef = useRef<number>(0);
  const productsRef = useRef<ProductItem[]>(products);
  productsRef.current = products;

  const commitRealProducts = useCallback((nextList: ProductItem[]) => {
    const normalized = deduplicateRealProducts(nextList);
    productsRef.current = normalized;
    setProducts(normalized);
    writeCachedStore({ products: normalized });
    writePublicProductsSnapshot(normalized);
    return normalized;
  }, []);

  const refreshWishlistForCurrentUser = useCallback(async () => {
    if (!activeUid) {
      setWishlistIds([]);
      return;
    }

    const ledger = readLocalWishlistLedger();
    const localIds = Array.isArray(ledger[activeUid]?.productIds) ? ledger[activeUid].productIds : [];

    if (!isDjangoBackendEnabled()) {
      setWishlistIds(localIds);
      return;
    }

    try {
      const token = await getIdToken().catch(() => null);
      if (!token) {
        setWishlistIds(localIds);
        return;
      }
      const res = await cooperativeApi.getMyWishlist(token);
      if (Array.isArray(res?.productIds)) {
        setWishlistIds(res.productIds);
        ledger[activeUid] = {
          visitorLabel: formatVisitorLgpdLabel(userProfile),
          productIds: res.productIds,
          updatedAt: new Date().toLocaleString('pt-BR'),
        };
        writeLocalWishlistLedger(ledger);
      }
    } catch {
      setWishlistIds(localIds);
    }
  }, [activeUid, getIdToken, userProfile]);

  const refreshProducerWishlistSummary = useCallback(async () => {
    const canViewSummary = role === 'produtor' || role === 'gestor' || role === 'adm';
    if (!canViewSummary) {
      setProducerWishlistSummary(EMPTY_WISHLIST_SUMMARY);
      return;
    }

    const onlyMine = role === 'produtor';
    if (!isDjangoBackendEnabled()) {
      const ledger = readLocalWishlistLedger();
      setProducerWishlistSummary(
        computeLocalProducerSummary(ledger, productsRef.current, userProfile, onlyMine)
      );
      return;
    }

    try {
      const token = await getIdToken().catch(() => null);
      if (!token) return;
      const res = await cooperativeApi.getProducerWishlistSummary(token, onlyMine);
      if (res && Array.isArray(res.byVisitor)) {
        setProducerWishlistSummary({
          totalWishes: Number(res.totalWishes) || 0,
          visitorsCount: Number(res.visitorsCount) || res.byVisitor.length,
          byVisitor: res.byVisitor,
        });
        return;
      }
    } catch {
      // Fallback para o livro local caso o servidor Django esteja desligado em desenvolvimento
      const ledger = readLocalWishlistLedger();
      setProducerWishlistSummary(
        computeLocalProducerSummary(ledger, productsRef.current, userProfile, onlyMine)
      );
    }
  }, [getIdToken, role, userProfile]);

  const refreshProducts = useCallback(async (): Promise<ProductItem[]> => {
    const requestSeq = ++syncVersionRef.current;

    if (!isDjangoBackendEnabled()) {
      const cached = readCachedStore();
      const baseList =
        Array.isArray(cached.products) && cached.products.length > 0
          ? cached.products
          : mockAllProducts.filter((p) => !p.isTraining);
      const localCounts = computeLocalCountsByProduct(readLocalWishlistLedger());
      const enrichedLocal = baseList.map((item) => ({
        ...item,
        wishlistCount: localCounts.get(item.id) ?? item.wishlistCount ?? 0,
      }));
      const committed = commitRealProducts(enrichedLocal);
      setError(null);
      setLastSyncedAt(null);
      setIsLoading(false);
      setIsSyncing(false);
      return committed;
    }

    setIsSyncing(true);
    try {
      const token = await getIdToken().catch(() => null);
      const apiProducts = await cooperativeApi.getProducts(token);
      if (requestSeq === syncVersionRef.current) {
        const committed = commitRealProducts(Array.isArray(apiProducts) ? apiProducts : []);
        setError(null);
        setLastSyncedAt(new Date().toISOString());
        return committed;
      }
      return productsRef.current;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erro ao sincronizar catálogo de produtos.';
      if (requestSeq === syncVersionRef.current) {
        setError(message);
        if (productsRef.current.length === 0) {
          const localCounts = computeLocalCountsByProduct(readLocalWishlistLedger());
          commitRealProducts(
            mockAllProducts
              .filter((p) => !p.isTraining)
              .map((item) => ({ ...item, wishlistCount: localCounts.get(item.id) ?? 0 }))
          );
        }
      }
      return productsRef.current;
    } finally {
      setIsLoading(false);
      setIsSyncing(false);
    }
  }, [commitRealProducts, getIdToken]);

  useEffect(() => {
    if (authLoading) return;
    void refreshProducts().then(() => {
      void refreshWishlistForCurrentUser();
      void refreshProducerWishlistSummary();
    });

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void refreshProducts();
        void refreshWishlistForCurrentUser();
        void refreshProducerWishlistSummary();
      }
    };

    const handleConnectionRestored = () => {
      void refreshProducts();
      void refreshWishlistForCurrentUser();
      void refreshProducerWishlistSummary();
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('potengi:sw-online', handleConnectionRestored);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);
    return () => {
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('potengi:sw-online', handleConnectionRestored);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [
    authLoading,
    refreshProducerWishlistSummary,
    refreshProducts,
    refreshWishlistForCurrentUser,
    role,
    activeUid,
  ]);

  const wishlistIdSet = useMemo(() => new Set(wishlistIds), [wishlistIds]);

  const isProductWishlisted = useCallback(
    (productId: number): boolean => wishlistIdSet.has(productId),
    [wishlistIdSet]
  );

  const toggleWishlist = useCallback(
    async (productId: number): Promise<{ wishlisted: boolean }> => {
      if (!activeUid) {
        throw new Error('Faça login para adicionar peças à sua Lista de Desejos.');
      }

      const currentlyWishlisted = wishlistIdSet.has(productId);
      const nextWishlisted = !currentlyWishlisted;
      const desiredAction: 'add' | 'remove' = nextWishlisted ? 'add' : 'remove';

      // Atualização otimista imediata na interface e no livro local
      const optimisticIds = nextWishlisted
        ? [productId, ...wishlistIds.filter((id) => id !== productId)]
        : wishlistIds.filter((id) => id !== productId);
      setWishlistIds(optimisticIds);

      const ledger = readLocalWishlistLedger();
      ledger[activeUid] = {
        visitorLabel: formatVisitorLgpdLabel(userProfile),
        productIds: optimisticIds,
        updatedAt: new Date().toLocaleString('pt-BR'),
      };
      writeLocalWishlistLedger(ledger);

      const updatedLocalProducts = productsRef.current.map((p) => {
        if (p.id !== productId) return p;
        const currentCount = p.wishlistCount || 0;
        return {
          ...p,
          wishlistCount: Math.max(0, currentCount + (nextWishlisted ? 1 : -1)),
        };
      });
      commitRealProducts(updatedLocalProducts);

      if (!isDjangoBackendEnabled()) {
        if (role === 'produtor' || role === 'gestor' || role === 'adm') {
          setProducerWishlistSummary(
            computeLocalProducerSummary(ledger, updatedLocalProducts, userProfile, role === 'produtor')
          );
        }
        return { wishlisted: nextWishlisted };
      }

      try {
        const token = await getIdToken().catch(() => null);
        const res = await cooperativeApi.toggleProductWishlist(productId, desiredAction, token);
        const serverIds = Array.isArray(res?.productIds) ? res.productIds : optimisticIds;
        setWishlistIds(serverIds);
        ledger[activeUid] = {
          visitorLabel: formatVisitorLgpdLabel(userProfile),
          productIds: serverIds,
          updatedAt: new Date().toLocaleString('pt-BR'),
        };
        writeLocalWishlistLedger(ledger);

        commitRealProducts(
          productsRef.current.map((p) =>
            p.id === productId ? { ...p, wishlistCount: res.wishlistCount } : p
          )
        );
        if (role === 'produtor' || role === 'gestor' || role === 'adm') {
          void refreshProducerWishlistSummary();
        }
        return { wishlisted: res.wishlisted };
      } catch (err: any) {
        // Se for erro de rede/servidor desligado em dev, mantém estado local funcional; se for 4xx real, reverte
        if (err?.status && err.status >= 400 && err.status < 500) {
          setWishlistIds(wishlistIds);
          throw err;
        }
        return { wishlisted: nextWishlisted };
      }
    },
    [
      activeUid,
      commitRealProducts,
      getIdToken,
      refreshProducerWishlistSummary,
      role,
      userProfile,
      wishlistIdSet,
      wishlistIds,
    ]
  );

  const assertCanMutateCatalog = useCallback(() => {
    if (!role || role === 'visitante') {
      throw new Error('Permissão insuficiente: visitantes não podem alterar o catálogo de produtos.');
    }
  }, [role]);

  const createProduct = useCallback(
    async (payload: CreateProductPayload): Promise<ProductItem> => {
      assertCanMutateCatalog();
      syncVersionRef.current += 1;
      setIsSyncing(true);
      try {
        const token = await getIdToken().catch(() => null);
        const created = await cooperativeApi.createProduct(payload, token);
        commitRealProducts([created, ...productsRef.current.filter((p) => p.id !== created.id)]);
        await refreshProducts();
        setError(null);
        return created;
      } finally {
        setIsSyncing(false);
      }
    },
    [assertCanMutateCatalog, commitRealProducts, getIdToken, refreshProducts]
  );

  const updateProduct = useCallback(
    async (id: number, payload: UpdateProductPayload): Promise<ProductItem> => {
      assertCanMutateCatalog();
      const existing = productsRef.current.find((p) => p.id === id);
      if (existing?.status === 'em_revisao') {
        throw new Error('Peça em revisão pela gestão — edição travada até a conclusão da análise.');
      }
      syncVersionRef.current += 1;
      setIsSyncing(true);
      try {
        const token = await getIdToken().catch(() => null);
        const updated = await cooperativeApi.updateProduct(id, payload, token);
        commitRealProducts(productsRef.current.map((p) => (p.id === id ? updated : p)));
        await refreshProducts();
        setError(null);
        return updated;
      } finally {
        setIsSyncing(false);
      }
    },
    [assertCanMutateCatalog, commitRealProducts, getIdToken, refreshProducts]
  );

  const approveProduct = useCallback(
    async (id: number): Promise<ProductItem> => {
      if (role !== 'gestor' && role !== 'adm') {
        throw new Error('Apenas gestores ou administradores podem aprovar peças.');
      }
      syncVersionRef.current += 1;
      setIsSyncing(true);
      try {
        const token = await getIdToken().catch(() => null);
        const approved = await cooperativeApi.approveProduct(id, token);
        commitRealProducts(productsRef.current.map((p) => (p.id === id ? approved : p)));
        await refreshProducts();
        setError(null);
        return approved;
      } finally {
        setIsSyncing(false);
      }
    },
    [commitRealProducts, getIdToken, refreshProducts, role]
  );

  const requestProductAdjustment = useCallback(
    async (id: number, reason: string): Promise<ProductItem> => {
      if (role !== 'gestor' && role !== 'adm') {
        throw new Error('Apenas gestores ou administradores podem solicitar ajustes.');
      }
      syncVersionRef.current += 1;
      setIsSyncing(true);
      try {
        const token = await getIdToken().catch(() => null);
        const updated = await cooperativeApi.requestProductAdjustment(id, reason, token);
        commitRealProducts(productsRef.current.map((p) => (p.id === id ? updated : p)));
        await refreshProducts();
        setError(null);
        return updated;
      } finally {
        setIsSyncing(false);
      }
    },
    [commitRealProducts, getIdToken, refreshProducts, role]
  );

  const deleteProduct = useCallback(
    async (id: number): Promise<void> => {
      assertCanMutateCatalog();
      const existing = productsRef.current.find((p) => p.id === id);
      if (existing?.status === 'em_revisao') {
        throw new Error('Peça em revisão pela gestão — exclusão bloqueada até a conclusão da análise.');
      }
      syncVersionRef.current += 1;
      setIsSyncing(true);
      try {
        const token = await getIdToken().catch(() => null);
        await cooperativeApi.deleteProduct(id, token);
        commitRealProducts(productsRef.current.filter((p) => p.id !== id));
        await refreshProducts();
        setError(null);
      } finally {
        setIsSyncing(false);
      }
    },
    [assertCanMutateCatalog, commitRealProducts, getIdToken, refreshProducts]
  );

  const createTrainingProduct = useCallback((item: ProductItem) => {
    setTrainingProducts((prev) => [item, ...prev.filter((p) => p.id !== item.id)]);
  }, []);

  const updateTrainingProduct = useCallback((id: number, updater: (current: ProductItem) => ProductItem) => {
    setTrainingProducts((prev) => prev.map((p) => (p.id === id ? updater(p) : p)));
  }, []);

  const deleteTrainingProduct = useCallback((id: number) => {
    setTrainingProducts((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const allProducts = useMemo(
    () => (isTrainingRole ? [...products, ...trainingProducts] : products),
    [isTrainingRole, products, trainingProducts]
  );

  const publishedProducts = useMemo(
    () => products.filter((p) => !p.isTraining && p.status === 'publicado'),
    [products]
  );

  const wishlistProducts = useMemo(
    () => publishedProducts.filter((p) => wishlistIdSet.has(p.id)),
    [publishedProducts, wishlistIdSet]
  );

  const showcaseProducts = useMemo(
    () => publishedProducts.map((p) => mapProductToShowcase(p, wishlistIdSet.has(p.id))),
    [publishedProducts, wishlistIdSet]
  );

  const value = useMemo<ProductContextValue>(
    () => ({
      products,
      trainingProducts,
      allProducts,
      publishedProducts,
      showcaseProducts,
      wishlistIds,
      wishlistProducts,
      producerWishlistSummary,
      isLoading,
      isSyncing,
      error,
      lastSyncedAt,
      isProductWishlisted,
      toggleWishlist,
      refreshProducerWishlistSummary,
      refreshProducts,
      createProduct,
      updateProduct,
      approveProduct,
      requestProductAdjustment,
      deleteProduct,
      createTrainingProduct,
      updateTrainingProduct,
      deleteTrainingProduct,
    }),
    [
      products,
      trainingProducts,
      allProducts,
      publishedProducts,
      showcaseProducts,
      wishlistIds,
      wishlistProducts,
      producerWishlistSummary,
      isLoading,
      isSyncing,
      error,
      lastSyncedAt,
      isProductWishlisted,
      toggleWishlist,
      refreshProducerWishlistSummary,
      refreshProducts,
      createProduct,
      updateProduct,
      approveProduct,
      requestProductAdjustment,
      deleteProduct,
      createTrainingProduct,
      updateTrainingProduct,
      deleteTrainingProduct,
    ]
  );

  return <ProductContext.Provider value={value}>{children}</ProductContext.Provider>;
};

export function useProducts(): ProductContextValue {
  const ctx = useContext(ProductContext);
  if (!ctx) {
    throw new Error('useProducts deve ser usado dentro de um ProductProvider.');
  }
  return ctx;
}
