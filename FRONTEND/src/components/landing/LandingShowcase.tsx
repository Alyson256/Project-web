import React from 'react';
import { Leaf, Search } from 'lucide-react';
import { useLanguage } from '../../contexts';
import { type ShowcaseProduct, formatCategoryName, getTranslatedProduct } from '../../data';
import { ShowcaseProductCard } from '../ShowcaseProductCard';
import { LandingShowcaseSkeleton } from './LandingSkeletons';

export interface LandingShowcaseProps {
  products: ShowcaseProduct[];
  filteredProducts: ShowcaseProduct[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  activeFilter: string;
  setActiveFilter: (filter: string) => void;
  availableCategories: string[];
  sortOption: 'recent' | 'price_asc' | 'price_desc';
  setSortOption: (option: 'recent' | 'price_asc' | 'price_desc') => void;
  isAuthenticated: boolean;
  isSellerAvailable: boolean;
  interestId: number | null;
  onSelectProductDetail: (product: ShowcaseProduct) => void;
  onInitiateSellerContact: (product: ShowcaseProduct) => void;
  onToggleWishlist?: (product: ShowcaseProduct) => void;
  onNavigateLogin: () => void;
  isLoading?: boolean;
}

export function LandingShowcase({
  products,
  filteredProducts,
  searchQuery,
  setSearchQuery,
  activeFilter,
  setActiveFilter,
  availableCategories,
  sortOption,
  setSortOption,
  isAuthenticated,
  isSellerAvailable,
  interestId,
  onSelectProductDetail,
  onInitiateSellerContact,
  onToggleWishlist,
  onNavigateLogin,
  isLoading = false,
}: LandingShowcaseProps) {
  const { t, language } = useLanguage();

  return (
    <section
      id="vitrine"
      className="bg-stone-100/80 dark:bg-stone-900/50 py-20 md:py-28 border-t border-stone-200 dark:border-stone-800 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-emerald-800 dark:text-emerald-400">
            Departamento de Vendas · Associação Julieta Barros
          </p>
          <h2 className="text-3xl sm:text-5xl font-black text-stone-900 dark:text-white tracking-tight">
            {t('vitrine.title', 'Vitrine Rosa Mística')}
          </h2>
          <p className="text-lg sm:text-xl text-stone-600 dark:text-stone-300 font-normal leading-relaxed">
            {t(
              'vitrine.subtitle',
              'Peças autorais produzidas na nossa comunidade. Você conhece quem fez cada criação e combina a encomenda ou compra diretamente com quem produziu.'
            )}
          </p>
        </div>

        {isLoading && products.length === 0 ? (
          <LandingShowcaseSkeleton />
        ) : (
          <>
            {products.length > 0 && (
              <div className="max-w-5xl mx-auto space-y-4">
                <div className="flex flex-col md:flex-row gap-3">
                  <div className="relative flex-1">
                    <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                      <Search className="h-5 w-5 text-stone-400" />
                    </div>
                    <input
                      type="text"
                      className="block w-full min-h-[54px] pl-12 pr-4 py-3 border border-stone-300 dark:border-stone-700 rounded-xl bg-white dark:bg-stone-900 placeholder-stone-400 text-stone-900 dark:text-white text-base sm:text-lg font-medium focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 transition-colors shadow-2xs"
                      placeholder={t(
                        'vitrine.search_placeholder',
                        'Buscar peça, técnica ou nome de quem produziu...'
                      )}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                    />
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <label
                      htmlFor="showcase-sort-select"
                      className="text-sm font-bold text-stone-600 dark:text-stone-400 whitespace-nowrap"
                    >
                      {t('vitrine.sort_label', 'Ordenar:')}
                    </label>
                    <select
                      id="showcase-sort-select"
                      value={sortOption}
                      onChange={(e) =>
                        setSortOption(e.target.value as 'recent' | 'price_asc' | 'price_desc')
                      }
                      className="w-full md:w-auto min-h-[54px] bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 rounded-xl px-4 py-2.5 text-base font-semibold text-stone-800 dark:text-stone-200 focus:outline-none focus:ring-2 focus:ring-emerald-600 cursor-pointer"
                    >
                      <option value="recent">{t('vitrine.sort_recent', 'Mais Recentes')}</option>
                      <option value="price_asc">{t('vitrine.sort_price_asc', 'Menor Preço')}</option>
                      <option value="price_desc">{t('vitrine.sort_price_desc', 'Maior Preço')}</option>
                    </select>
                  </div>
                </div>

                {availableCategories.length > 1 && (
                  <div
                    className="flex flex-wrap items-center gap-2"
                    role="group"
                    aria-label="Filtrar peças por técnica ou categoria"
                  >
                    {availableCategories.map((filter) => {
                      const active = activeFilter === filter;
                      return (
                        <button
                          key={filter}
                          type="button"
                          onClick={() => setActiveFilter(filter)}
                          className={`min-h-[44px] px-4 py-2 rounded-xl font-bold text-sm sm:text-base transition-colors border cursor-pointer ${
                            active
                              ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100'
                              : 'bg-white text-stone-700 border-stone-200 hover:border-stone-400 dark:bg-stone-900 dark:text-stone-300 dark:border-stone-800'
                          }`}
                        >
                          {formatCategoryName(filter, language)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {products.length === 0 ? (
              <div className="bg-white dark:bg-stone-900 rounded-2xl p-12 sm:p-16 text-center border border-stone-200 dark:border-stone-800 max-w-2xl mx-auto shadow-2xs">
                <div className="w-14 h-14 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 mx-auto mb-4 flex items-center justify-center border border-emerald-200 dark:border-emerald-800">
                  <Leaf className="w-7 h-7" />
                </div>
                <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white mb-2">
                  {t('vitrine.empty_showcase_title', 'Em breve teremos novas peças por aqui.')}
                </h3>
                <p className="text-base sm:text-lg text-stone-600 dark:text-stone-400 font-normal">
                  {t(
                    'vitrine.empty_showcase_desc',
                    'Nossa comunidade está preparando novas criações artesanais para a vitrine.'
                  )}
                </p>
              </div>
            ) : filteredProducts.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7 sm:gap-8 auto-rows-fr">
                {filteredProducts.map((rawProduct) => {
                  const product = getTranslatedProduct(rawProduct, language);
                  return (
                    <ShowcaseProductCard
                      key={product.id}
                      product={product}
                      variant="public"
                      isAuthenticated={isAuthenticated}
                      globalSellerAvailable={isSellerAvailable}
                      isContactRegistered={interestId === product.id}
                      isWishlisted={Boolean(product.isWishlisted)}
                      onSelectDetail={() => onSelectProductDetail(product)}
                      onToggleWishlist={
                        onToggleWishlist ? () => onToggleWishlist(product) : undefined
                      }
                      onInitiateContact={() => onInitiateSellerContact(product)}
                      onNavigateLogin={onNavigateLogin}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-14 bg-white dark:bg-stone-900 rounded-2xl p-8 border border-stone-200 dark:border-stone-800 max-w-xl mx-auto">
                <p className="text-xl text-stone-700 dark:text-stone-300 font-bold">
                  {t('vitrine.empty_title', 'Nenhuma peça encontrada para esta busca.')}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setActiveFilter('Todos');
                  }}
                  className="mt-4 min-h-[48px] px-6 py-2.5 bg-stone-100 dark:bg-stone-800 text-emerald-800 dark:text-emerald-400 font-bold rounded-xl hover:bg-stone-200 dark:hover:bg-stone-700 transition-colors cursor-pointer"
                >
                  {t('vitrine.empty_btn', 'Limpar filtros')}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
