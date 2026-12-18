import React from 'react';
import { Box } from 'lucide-react';
import type { ProductItem } from '../../../types';
import { ShowcaseProductCard } from '../..';

interface ProducerCatalogViewProps {
  allProducts: ProductItem[];
}

export const ProducerCatalogView: React.FC<ProducerCatalogViewProps> = ({ allProducts }) => {
  const publicProducts = allProducts.filter((p) => !p.isTraining && p.status === 'publicado');

  return (
    <div className="w-full max-w-7xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-200 motion-reduce:animate-none">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 sm:p-7 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white tracking-tight">
            Vitrine Rosa Mística
          </h1>
          <p className="text-base text-stone-600 dark:text-stone-300 font-normal max-w-2xl mt-1 leading-relaxed">
            Visualização fiel de como as peças aprovadas da nossa associação aparecem para os visitantes.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-xl bg-stone-100 dark:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-sm border border-stone-200 dark:border-stone-700 shrink-0 tabular-nums">
          {publicProducts.length === 1
            ? '1 peça na vitrine'
            : `${publicProducts.length} peças na vitrine`}
        </div>
      </div>

      {publicProducts.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-12 text-center border border-stone-200 dark:border-stone-800">
          <Box className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h2 className="text-xl font-extrabold text-stone-900 dark:text-white mb-1">
            Nenhuma peça publicada ainda
          </h2>
          <p className="text-base text-stone-600 dark:text-stone-400">
            Assim que a gestão aprovar novas criações, elas aparecerão automaticamente aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6 auto-rows-fr">
          {publicProducts.map((product) => (
            <ShowcaseProductCard key={product.id} product={product} variant="preview" />
          ))}
        </div>
      )}
    </div>
  );
};
