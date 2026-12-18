import React from 'react';
import { CalendarDays, Clock, MapPin, Users } from 'lucide-react';
import { useLanguage } from '../../contexts';
import { type SpaceEvent, getTranslatedEvent } from '../../data';
import { ProductImage } from '../ProductImage';
import { LandingAgendaSkeleton } from './LandingSkeletons';

export interface LandingAgendaProps {
  spaceEvents: SpaceEvent[];
  selectedCategory: 'todos' | 'Curso' | 'Oficina' | 'Outro Evento';
  onSelectCategory: (category: 'todos' | 'Curso' | 'Oficina' | 'Outro Evento') => void;
  filteredEvents: SpaceEvent[];
  coursesCount: number;
  workshopsCount: number;
  otherEventsCount: number;
  isLoading?: boolean;
}

export function LandingAgenda({
  spaceEvents,
  selectedCategory,
  onSelectCategory,
  filteredEvents,
  coursesCount,
  workshopsCount,
  otherEventsCount,
  isLoading = false,
}: LandingAgendaProps) {
  const { t, language } = useLanguage();

  const categoryOptions = [
    { id: 'todos' as const, label: t('agenda.all', 'Todos'), count: spaceEvents.length },
    { id: 'Curso' as const, label: t('agenda.courses', 'Cursos'), count: coursesCount },
    { id: 'Oficina' as const, label: t('agenda.workshops', 'Oficinas'), count: workshopsCount },
    {
      id: 'Outro Evento' as const,
      label: t('agenda.other_events', 'Encontros Comunitários'),
      count: otherEventsCount,
    },
  ];

  const getTranslatedVacancy = (vacancies?: string) => {
    if (!vacancies) return null;
    switch (vacancies) {
      case 'Vagas abertas · Presencial':
        return t('agenda.vacancies_open', 'Vagas abertas · Presencial');
      case 'Material incluso · Gratuito':
        return t('agenda.material_included', 'Material incluso · Gratuito');
      case 'Entrada livre para toda a família':
        return t('agenda.free_entry', 'Entrada livre para toda a família');
      case 'Iniciantes e praticantes':
        return t('agenda.beginners', 'Iniciantes e praticantes');
      case 'Aberto à comunidade':
        return t('agenda.open_community', 'Aberto à comunidade');
      default:
        return vacancies;
    }
  };

  return (
    <section
      id="agenda"
      className="py-20 md:py-28 bg-stone-50 dark:bg-stone-900 border-t border-stone-200 dark:border-stone-800 transition-colors"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10 sm:space-y-12">
        <div className="max-w-3xl mx-auto text-center space-y-3">
          <p className="text-xs sm:text-sm font-bold uppercase tracking-widest text-emerald-800 dark:text-emerald-400">
            Convivência & Saberes · Presencial
          </p>
          <h2 className="text-3xl sm:text-5xl font-black text-stone-900 dark:text-white tracking-tight">
            {t('agenda.title', 'Agenda do Espaço Local')}
          </h2>
          <p className="text-lg sm:text-xl text-stone-600 dark:text-stone-300 leading-relaxed font-normal">
            {t(
              'agenda.subtitle',
              'Programação comunitária presencial com cursos, oficinas práticas e rodas de saberes abertas na nossa associação.'
            )}
          </p>

          {spaceEvents.length > 0 && (
            <div
              className="flex flex-wrap items-center justify-center gap-2.5 pt-4"
              role="group"
              aria-label="Filtrar eventos por tipo"
            >
              {categoryOptions.map((opt) => {
                const isSelected = selectedCategory === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSelectCategory(opt.id)}
                    className={`min-h-[48px] px-5 py-2.5 rounded-xl font-bold text-sm sm:text-base transition-colors border cursor-pointer tabular-nums ${
                      isSelected
                        ? 'bg-stone-900 text-white border-stone-900 dark:bg-stone-100 dark:text-stone-900 dark:border-stone-100 shadow-2xs'
                        : 'bg-white text-stone-700 hover:border-stone-400 dark:bg-stone-800 dark:text-stone-200 border-stone-200 dark:border-stone-700'
                    }`}
                  >
                    <span>
                      {opt.label} ({opt.count})
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {isLoading && spaceEvents.length === 0 ? (
          <LandingAgendaSkeleton />
        ) : filteredEvents.length > 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-stretch">
            {filteredEvents.map((rawEvent) => {
              const event = getTranslatedEvent(rawEvent, language);
              const isCourse = event.type === 'Curso';
              const isWorkshop = event.type === 'Oficina';
              const typeLabel = isCourse
                ? t('agenda.type_course', 'Curso')
                : isWorkshop
                  ? t('agenda.type_workshop', 'Oficina')
                  : t('agenda.type_other', 'Encontro Comunitário');

              return (
                <article
                  key={event.id}
                  className="bg-white dark:bg-stone-950/60 rounded-2xl overflow-hidden border border-stone-200 dark:border-stone-800 shadow-2xs hover:border-stone-300 dark:hover:border-stone-700 transition-colors flex flex-col h-full"
                >
                  {event.image && (
                    <div className="h-48 overflow-hidden bg-stone-100 dark:bg-stone-900 border-b border-stone-100 dark:border-stone-800">
                      <ProductImage
                        src={event.image}
                        alt={event.title}
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}

                  <div className="p-6 sm:p-7 flex flex-col flex-grow justify-between gap-6">
                    <div className="space-y-3">
                      {/* Faixa editorial de tipo + data/horário sem empilhar pills */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm font-bold">
                        <span
                          className={`uppercase tracking-wider ${
                            isCourse
                              ? 'text-amber-800 dark:text-amber-400'
                              : 'text-emerald-800 dark:text-emerald-400'
                          }`}
                        >
                          {typeLabel}
                        </span>

                        {event.vacancies && (
                          <span className="text-stone-500 dark:text-stone-400 font-medium">
                            {getTranslatedVacancy(event.vacancies)}
                          </span>
                        )}
                      </div>

                      <h3 className="text-2xl font-extrabold text-stone-900 dark:text-white leading-snug">
                        {event.title}
                      </h3>

                      <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 font-normal leading-relaxed">
                        {event.description}
                      </p>
                    </div>

                    {/* Metadados práticos alinhados diretamente por linha divisória sutil (sem card dentro de card) */}
                    <dl className="pt-4 border-t border-stone-100 dark:border-stone-800 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm sm:text-base">
                      <div className="flex items-start gap-2.5">
                        <CalendarDays
                          className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0 mt-0.5"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="sr-only">Data</dt>
                          <dd className="font-bold text-stone-900 dark:text-white">
                            {event.day}
                            {event.date ? (
                              <span className="font-normal text-stone-600 dark:text-stone-300">
                                {' '}
                                · {event.date}
                              </span>
                            ) : null}
                          </dd>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5">
                        <Clock
                          className="w-5 h-5 text-emerald-800 dark:text-emerald-400 shrink-0"
                          aria-hidden="true"
                        />
                        <div>
                          <dt className="sr-only">Horário</dt>
                          <dd className="font-bold text-stone-900 dark:text-white tabular-nums">
                            {event.time}
                          </dd>
                        </div>
                      </div>

                      {event.location && (
                        <div className="flex items-start gap-2.5">
                          <MapPin
                            className="w-5 h-5 text-stone-500 dark:text-stone-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div>
                            <dt className="sr-only">Local</dt>
                            <dd className="text-stone-700 dark:text-stone-300 font-medium">
                              {event.location}
                            </dd>
                          </div>
                        </div>
                      )}

                      {event.instructor && (
                        <div className="flex items-start gap-2.5">
                          <Users
                            className="w-5 h-5 text-stone-500 dark:text-stone-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <div>
                            <dt className="sr-only">Responsável</dt>
                            <dd className="text-stone-700 dark:text-stone-300 font-medium">
                              {event.instructor}
                            </dd>
                          </div>
                        </div>
                      )}
                    </dl>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="text-center py-14 bg-white dark:bg-stone-950/60 rounded-2xl p-8 border border-stone-200 dark:border-stone-800 max-w-xl mx-auto space-y-4">
            <CalendarDays className="w-10 h-10 text-stone-400 mx-auto" />
            <p className="text-xl text-stone-700 dark:text-stone-300 font-bold">
              {spaceEvents.length === 0
                ? t('agenda.empty_all', 'Nenhum evento agendado no momento.')
                : t('agenda.empty', 'Nenhum evento desta categoria agendado no momento.')}
            </p>
            {selectedCategory !== 'todos' && spaceEvents.length > 0 && (
              <button
                type="button"
                onClick={() => onSelectCategory('todos')}
                className="min-h-[48px] px-6 py-2.5 bg-stone-100 hover:bg-stone-200 dark:bg-stone-800 dark:hover:bg-stone-700 text-emerald-800 dark:text-emerald-300 font-bold text-base rounded-xl border border-stone-200 dark:border-stone-700 cursor-pointer"
              >
                {t('agenda.view_all', 'Ver todos os eventos')}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
