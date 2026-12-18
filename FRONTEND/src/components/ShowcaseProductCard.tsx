import React from 'react';
import { Check, Clock, Heart, MessageCircle, Trash2, UserCheck } from 'lucide-react';
import { useLanguage } from '../contexts';
import { getArtistPhoto } from '../lib';
import { ProductImage } from './ProductImage';

export interface ShowcaseCardData {
  id: number;
  title: string;
  technique?: string;
  category?: string;
  description?: string;
  image: string;
  artist: string;
  artistPhoto?: string;
  isAvailable: boolean;
  price: number;
  sellerAvailable?: boolean;
  wishlistCount?: number;
  isWishlisted?: boolean;
}

export type ShowcaseProductCardVariant = 'public' | 'visitor' | 'wishlist' | 'preview';

export interface ShowcaseProductCardProps {
  product: ShowcaseCardData;
  variant?: ShowcaseProductCardVariant;
  isAuthenticated?: boolean;
  globalSellerAvailable?: boolean;
  isContactRegistered?: boolean;
  isWishlisted?: boolean;
  onSelectDetail?: () => void;
  onToggleWishlist?: () => void;
  onInitiateContact?: () => void;
  onNavigateLogin?: () => void;
}

export const ShowcaseProductCard: React.FC<ShowcaseProductCardProps> = ({
  product,
  variant = 'public',
  isAuthenticated = true,
  globalSellerAvailable = true,
  isContactRegistered = false,
  isWishlisted: explicitWishlisted,
  onSelectDetail,
  onToggleWishlist,
  onInitiateContact,
  onNavigateLogin,
}) => {
  const { t, language } = useLanguage();
  const wishlisted = explicitWishlisted ?? Boolean(product.isWishlisted);
  const canReachSeller =
    product.sellerAvailable !== undefined ? product.sellerAvailable : globalSellerAvailable;

  const formattedPrice = new Intl.NumberFormat(language === 'en' ? 'en-US' : 'pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(product.price || 0);

  const primaryCraftLabel = (product.technique || product.category || 'Artesanato Potiguar').trim();
  const secondaryCategoryLabel =
    product.category &&
    product.technique &&
    product.category.trim().toLowerCase() !== product.technique.trim().toLowerCase()
      ? product.category.trim()
      : null;

  const showFloatingWishlist =
    Boolean(onToggleWishlist) && (variant === 'public' || variant === 'visitor');

  return (
    <article className="bg-white dark:bg-stone-900 rounded-2xl overflow-hidden border border-stone-200/90 dark:border-stone-800 shadow-xs hover:shadow-md hover:border-stone-300 dark:hover:border-stone-700 transition-all flex flex-col justify-between h-full group">
      <div>
        {/* Fotografia limpa: sem empilhar múltiplas tags sobre a peça */}
        <div
          className={`relative aspect-[4/3] overflow-hidden bg-stone-100 dark:bg-stone-800 ${
            onSelectDetail ? 'cursor-pointer' : ''
          }`}
          onClick={onSelectDetail}
        >
          <ProductImage
            src={product.image}
            alt={product.title}
            className={`w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100 ${
              !product.isAvailable ? 'grayscale opacity-75' : ''
            }`}
          />

          {!product.isAvailable && (
            <div className="absolute top-3.5 left-3.5 z-10">
              <span className="inline-flex items-center px-3 py-1 rounded-lg text-xs font-bold uppercase tracking-wider bg-stone-900/90 text-white shadow-sm">
                {t('vitrine.sold_out', 'Esgotado')}
              </span>
            </div>
          )}

          {showFloatingWishlist && onToggleWishlist && (
            <button
              type="button"
              aria-pressed={wishlisted}
              aria-label={
                wishlisted
                  ? `Remover ${product.title} da Lista de Desejos`
                  : `Guardar ${product.title} na Lista de Desejos`
              }
              onClick={(e) => {
                e.stopPropagation();
                onToggleWishlist();
              }}
              className={`absolute top-3 right-3 z-10 min-w-[48px] min-h-[48px] px-3 rounded-xl border flex items-center justify-center gap-1.5 font-bold text-xs shadow-sm transition-all cursor-pointer active:scale-95 ${
                wishlisted
                  ? 'bg-rose-600 border-rose-500 text-white'
                  : 'bg-white/95 hover:bg-white dark:bg-stone-900/90 dark:hover:bg-stone-900 border-stone-200/90 dark:border-stone-700 text-stone-800 dark:text-stone-100'
              }`}
            >
              <Heart
                className={`w-5 h-5 shrink-0 ${
                  wishlisted ? 'fill-current text-white' : 'text-rose-600 dark:text-rose-400'
                }`}
              />
              {(product.wishlistCount || 0) > 0 && (
                <span className="tabular-nums">{product.wishlistCount}</span>
              )}
            </button>
          )}
        </div>

        {/* Metadados tipográficos editoriais */}
        <div className="p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider">
            <span className="text-emerald-800 dark:text-emerald-400 truncate">
              {secondaryCategoryLabel
                ? `${secondaryCategoryLabel} · ${primaryCraftLabel}`
                : primaryCraftLabel}
            </span>
            {product.isAvailable && (
              <span className="inline-flex items-center gap-1.5 text-stone-500 dark:text-stone-400 shrink-0 normal-case tracking-normal font-semibold">
                <span className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400" aria-hidden="true" />
                <span>{t('vitrine.available', 'Disponível')}</span>
              </span>
            )}
          </div>

          {onSelectDetail ? (
            <button
              type="button"
              onClick={onSelectDetail}
              className="text-left w-full cursor-pointer group/title focus:outline-none"
            >
              <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white leading-snug line-clamp-2 group-hover/title:text-emerald-800 dark:group-hover/title:text-emerald-400 transition-colors">
                {product.title}
              </h3>
            </button>
          ) : (
            <h3
              className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white leading-snug line-clamp-2"
              title={product.title}
            >
              {product.title}
            </h3>
          )}

          {product.description && variant !== 'public' && (
            <p className="text-base text-stone-600 dark:text-stone-300 font-normal line-clamp-2 leading-relaxed">
              {product.description}
            </p>
          )}
        </div>
      </div>

      {/* Rodapé do Card: Autoria, Valor e Ação */}
      <div className="px-5 sm:px-6 pb-5 sm:pb-6 pt-0 space-y-4">
        <div className="flex items-center justify-between gap-3 pt-4 border-t border-stone-100 dark:border-stone-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={product.artistPhoto || getArtistPhoto(product.artist)}
              alt={product.artist}
              className="w-10 h-10 rounded-full object-cover border border-stone-300 dark:border-stone-700 shrink-0"
            />
            <div className="min-w-0">
              <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
                {t('vitrine.artisan_label', 'Autoria')}
              </span>
              <span className="font-bold text-sm sm:text-base text-stone-800 dark:text-stone-200 truncate block">
                {product.artist}
              </span>
            </div>
          </div>

          <div className="text-right shrink-0">
            <span className="text-[11px] font-semibold text-stone-500 dark:text-stone-400 uppercase tracking-wider block">
              {t('vitrine.suggested_price', 'Valor')}
            </span>
            <span className="text-xl sm:text-2xl font-black text-stone-900 dark:text-white tabular-nums">
              {formattedPrice}
            </span>
          </div>
        </div>

        {onSelectDetail && variant === 'public' && (
          <div className="flex justify-end -mt-1">
            <button
              type="button"
              onClick={onSelectDetail}
              className="text-sm font-bold text-emerald-800 dark:text-emerald-400 hover:underline cursor-pointer"
            >
              {t('vitrine.view_details', 'Ver história e detalhes da peça')}
            </button>
          </div>
        )}

        {/* Ações Contextuais (Acessibilidade 48px-56px preservada) */}
        {variant !== 'preview' && product.isAvailable && (
          <div className="space-y-2.5 pt-1">
            {!isAuthenticated ? (
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={onNavigateLogin}
                  className="w-full min-h-[54px] px-5 py-3 bg-stone-100 hover:bg-stone-200/80 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 font-bold text-base sm:text-[17px] rounded-xl border border-stone-300 dark:border-stone-700 transition-colors flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  <UserCheck className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0" />
                  <span>{t('vitrine.login_to_contact', 'Entrar para falar com quem fez')}</span>
                </button>
                <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 font-medium text-center">
                  {t(
                    'vitrine.login_safety_note',
                    'Para a segurança de quem produz com a gente, entre para conversar.'
                  )}
                </p>
              </div>
            ) : !canReachSeller ? (
              <div className="w-full min-h-[54px] px-5 py-3 bg-stone-100 dark:bg-stone-800/80 text-stone-600 dark:text-stone-300 font-semibold text-base rounded-xl border border-stone-200 dark:border-stone-700 flex items-center justify-center gap-2">
                <Clock className="w-5 h-5 text-stone-500 shrink-0" />
                <span>{t('vitrine.seller_unavailable', 'Produtor indisponível no momento')}</span>
              </div>
            ) : isContactRegistered ? (
              <div className="w-full min-h-[54px] flex items-center justify-center gap-2.5 bg-emerald-50 dark:bg-emerald-950/60 text-emerald-900 dark:text-emerald-200 font-bold text-base sm:text-[17px] px-5 py-3 rounded-xl border border-emerald-300 dark:border-emerald-700">
                <Check className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
                <span>{t('vitrine.contact_registered', 'Procura registrada!')}</span>
              </div>
            ) : (
              onInitiateContact && (
                <button
                  type="button"
                  onClick={onInitiateContact}
                  className="w-full min-h-[54px] flex items-center justify-center gap-2.5 bg-emerald-800 hover:bg-emerald-900 dark:bg-emerald-700 dark:hover:bg-emerald-600 text-white font-bold text-base sm:text-[17px] px-5 py-3 rounded-xl shadow-xs transition-colors cursor-pointer active:scale-[0.99]"
                >
                  <MessageCircle className="w-5 h-5 shrink-0" />
                  <span>{t('vitrine.contact_whatsapp', 'Conversar no WhatsApp')}</span>
                </button>
              )
            )}
          </div>
        )}

        {variant === 'wishlist' && onToggleWishlist && (
          <button
            type="button"
            onClick={onToggleWishlist}
            aria-label={`Remover ${product.title} da Lista de Desejos`}
            className="w-full min-h-[48px] px-4 py-2.5 rounded-xl border border-stone-200 dark:border-stone-700 hover:border-rose-300 dark:hover:border-rose-800 bg-stone-50 hover:bg-rose-50/70 dark:bg-stone-800/60 dark:hover:bg-rose-950/40 text-stone-700 hover:text-rose-800 dark:text-stone-300 dark:hover:text-rose-200 font-bold text-sm sm:text-base flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Trash2 className="w-4 h-4 shrink-0" />
            <span>Remover da lista</span>
          </button>
        )}
      </div>
    </article>
  );
};
