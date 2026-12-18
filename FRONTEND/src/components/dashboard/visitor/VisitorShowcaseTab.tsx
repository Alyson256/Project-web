import { Box } from 'lucide-react';
import type { ProductItem } from '../../../types';
import { ShowcaseProductCard } from '../..';

export interface VisitorShowcaseTabProps {
  publicPieces: ProductItem[];
  isSellerAvailable: boolean;
  isProductWishlisted: (productId: number) => boolean;
  onToggleWishlist: (productId: number, title: string) => void;
  onInitiateSellerContact: (piece: ProductItem) => void;
}

export function VisitorShowcaseTab({
  publicPieces,
  isSellerAvailable,
  isProductWishlisted,
  onToggleWishlist,
  onInitiateSellerContact,
}: VisitorShowcaseTabProps) {
  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-5 sm:p-7 shadow-2xs">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div>
            <h2 className="text-xl sm:text-3xl font-extrabold text-stone-900 dark:text-white leading-tight">
              Vitrine Rosa Mística
            </h2>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-300 font-normal mt-1 max-w-2xl leading-relaxed">
              Peças artesanais expostas no departamento Rosa Mística. Para encomendar ou tirar dúvidas, converse diretamente com quem produziu pelo botão de cada peça.
            </p>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-xs sm:text-sm border border-stone-200 dark:border-stone-700 text-center shrink-0 tabular-nums">
            {publicPieces.length === 1
              ? '1 peça disponível'
              : `${publicPieces.length} peças disponíveis`}
          </div>
        </div>
      </div>

      {publicPieces.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-12 text-center border border-stone-200 dark:border-stone-800">
          <Box className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-white mb-1">
            Nenhuma peça disponível no momento
          </h3>
          <p className="text-base sm:text-lg text-stone-600 dark:text-stone-400">
            Novas criações artesanais da associação serão publicadas em breve.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr">
          {publicPieces.map((piece) => (
            <ShowcaseProductCard
              key={piece.id}
              product={piece}
              variant="visitor"
              isAuthenticated
              globalSellerAvailable={isSellerAvailable}
              isWishlisted={isProductWishlisted(piece.id)}
              onToggleWishlist={() => onToggleWishlist(piece.id, piece.title)}
              onInitiateContact={() => onInitiateSellerContact(piece)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
