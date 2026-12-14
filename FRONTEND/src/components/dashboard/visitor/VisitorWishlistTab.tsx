import { ArrowRight, Clock, Heart, MessageCircle, Trash2 } from 'lucide-react';
import type { ProductItem } from '../../../types';
import { ProductImage } from '../..';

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
      <div className="bg-white dark:bg-stone-900 border-2 border-stone-200 dark:border-stone-800 rounded-2xl sm:rounded-3xl p-4 sm:p-8 shadow-xs">
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-950/60 border border-rose-300 dark:border-rose-700 flex items-center justify-center text-rose-700 dark:text-rose-300 shrink-0">
              <Heart className="w-6 h-6 fill-current" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-xl sm:text-3xl font-black text-stone-900 dark:text-white leading-tight">
                Minha Lista de Desejos
              </h2>
              <p className="text-sm sm:text-lg text-stone-700 dark:text-stone-300 font-medium mt-1 max-w-2xl leading-relaxed">
                Guarde aqui as peças artesanais que você mais gostou para conversar depois com quem produz ou mostrar para quem produz quais peças despertam mais interesse.
              </p>
            </div>
          </div>

          <div className="px-3.5 py-2 sm:px-5 sm:py-3 rounded-xl sm:rounded-2xl bg-rose-50 dark:bg-rose-950/50 text-rose-900 dark:text-rose-200 font-extrabold text-xs sm:text-base border border-rose-200 dark:border-rose-800 text-center shrink-0 tabular-nums">
            {wishlistPieces.length === 1
              ? '1 peça guardada'
              : `${wishlistPieces.length} peças guardadas`}
          </div>
        </div>
      </div>

      {wishlistPieces.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-3xl p-10 sm:p-14 text-center border-2 border-stone-200 dark:border-stone-800 space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 flex items-center justify-center text-rose-600 dark:text-rose-400 mx-auto">
            <Heart className="w-8 h-8" aria-hidden="true" />
          </div>
          <h3 className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white">
            Sua Lista de Desejos ainda está vazia
          </h3>
          <p className="text-base sm:text-[18px] text-stone-600 dark:text-stone-400 max-w-lg mx-auto font-medium">
            Toque em &quot;Guardar nos desejos&quot; em qualquer peça da Vitrine Rosa Mística para salvá-la aqui.
          </p>
          <button
            type="button"
            onClick={onGoToShowcase}
            className="min-h-[56px] px-7 py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-black text-[18px] inline-flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer active:scale-95"
          >
            <span>Explorar a Vitrine</span>
            <ArrowRight className="w-5 h-5 shrink-0" />
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr">
          {wishlistPieces.map((piece) => (
            <div
              key={piece.id}
              className="bg-white dark:bg-stone-900 rounded-3xl overflow-hidden border-2 border-rose-200 dark:border-rose-900/70 shadow-sm flex flex-col justify-between transition-all hover:shadow-md h-full"
            >
              <div>
                <div className="relative aspect-[16/10] bg-stone-100 dark:bg-stone-800 overflow-hidden">
                  <ProductImage
                    src={piece.image}
                    alt={piece.title}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute top-3 left-3">
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-stone-900/80 text-white backdrop-blur-sm">
                      {piece.technique}
                    </span>
                  </div>
                  <div className="absolute top-3 right-3">
                    <span
                      className={`px-3 py-1 rounded-full text-xs font-black shadow-xs ${
                        piece.isAvailable ? 'bg-emerald-600 text-white' : 'bg-red-600 text-white'
                      }`}
                    >
                      {piece.isAvailable ? 'Disponível' : 'Esgotado'}
                    </span>
                  </div>
                </div>

                <div className="p-6 space-y-2.5">
                  <h3 className="text-2xl font-black text-stone-900 dark:text-white leading-tight">
                    {piece.title}
                  </h3>
                  <p className="text-[16px] font-bold text-emerald-800 dark:text-emerald-400">
                    Autoria: {piece.artist}
                  </p>
                  {piece.description && (
                    <p className="text-[17px] text-stone-600 dark:text-stone-300 font-medium line-clamp-2 leading-relaxed">
                      {piece.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="p-6 pt-0 space-y-3">
                <div className="flex items-baseline justify-between border-t border-stone-100 dark:border-stone-800 pt-4">
                  <span className="text-base font-bold text-stone-500 dark:text-stone-400">
                    Valor Sugerido
                  </span>
                  <span className="text-2xl font-black text-stone-900 dark:text-white tabular-nums">
                    R$ {(piece.price || 0).toFixed(2).replace('.', ',')}
                  </span>
                </div>

                {!(piece.sellerAvailable !== undefined ? piece.sellerAvailable : isSellerAvailable) ? (
                  <div className="w-full min-h-[52px] px-5 py-3 bg-stone-100 dark:bg-stone-800 text-stone-600 dark:text-stone-300 font-bold text-base rounded-2xl border-2 border-stone-200 dark:border-stone-700 flex items-center justify-center gap-2 shadow-xs">
                    <Clock className="w-5 h-5 text-stone-500 dark:text-stone-400 shrink-0" />
                    <span>Vendedor indisponível no momento</span>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => onInitiateSellerContact(piece)}
                    className="w-full min-h-[54px] px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-black text-[17px] flex items-center justify-center gap-2.5 shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <MessageCircle className="w-5 h-5 shrink-0" />
                    <span>Falar com o vendedor no WhatsApp</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onToggleWishlist(piece.id, piece.title)}
                  aria-label={`Remover ${piece.title} da Lista de Desejos`}
                  className="w-full min-h-[48px] px-4 py-2.5 rounded-2xl border-2 border-rose-200 dark:border-rose-800 bg-rose-50/70 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/50 text-rose-800 dark:text-rose-200 font-extrabold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" />
                  <span>Remover dos desejos</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
