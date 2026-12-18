import { ArrowRight, Heart } from 'lucide-react';
import type { ProductItem } from '../../../types';
import { ShowcaseProductCard } from '../..';

export interface VisitorWishlistTabProps {
  wishlistPieces: ProductItem[];
  isSellerAvailable: boolean;
  onToggleWishlist: (productId: number, title: string) => void;
  onInitiateSellerContact: (piece: ProductItem) => void;
  onGoToShowcase: () => void;
}

export function VisitorWishlistTab({
  wishlistPieces,
  isSellerAvailable,
  onToggleWishlist,
  onInitiateSellerContact,
  onGoToShowcase,
}: VisitorWishlistTabProps) {
  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-7 shadow-2xs">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
              <Heart className="w-5 h-5 fill-current" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-white leading-tight">
                Minha Lista de Desejos
              </h2>
              <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 font-normal mt-1 max-w-2xl leading-relaxed">
                Suas peças artesanais favoritas ficam guardadas aqui para facilitar o contato direto com quem produziu.
              </p>
            </div>
          </div>

          <div className="px-4 py-2.5 rounded-xl bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 font-bold text-xs sm:text-sm border border-rose-200 dark:border-rose-800 text-center shrink-0 tabular-nums">
            {wishlistPieces.length === 1
              ? '1 peça guardada'
              : `${wishlistPieces.length} peças guardadas`}
          </div>
        </div>
      </div>

      {wishlistPieces.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-10 sm:p-14 text-center border border-stone-200 dark:border-stone-800 space-y-4">
          <div className="w-14 h-14 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto">
            <Heart className="w-7 h-7" aria-hidden="true" />
          </div>
          <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white">
            Sua Lista de Desejos ainda está vazia
          </h3>
          <p className="text-base text-stone-600 dark:text-stone-400 max-w-lg mx-auto font-normal">
            Toque no ícone de coração em qualquer peça da Vitrine Rosa Mística para guardá-la aqui.
          </p>
          <button
            type="button"
            onClick={onGoToShowcase}
            className="min-h-[54px] px-7 py-3 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl font-bold text-base sm:text-lg inline-flex items-center justify-center gap-2.5 shadow-2xs transition-colors cursor-pointer"
          >
            <span>Explorar a Vitrine</span>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr">
          {wishlistPieces.map((piece) => (
            <ShowcaseProductCard
              key={piece.id}
              product={piece}
              variant="wishlist"
              isAuthenticated
              globalSellerAvailable={isSellerAvailable}
              isWishlisted
              onToggleWishlist={() => onToggleWishlist(piece.id, piece.title)}
              onInitiateContact={() => onInitiateSellerContact(piece)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
