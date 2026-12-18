import { CalendarDays, Clock, MessageCircle } from 'lucide-react';
import type { EventItem } from '../../../types';

export interface VisitorAgendaTabProps {
  events: EventItem[];
  language: string;
  associationEventsWhatsappUrl: string;
}

export function VisitorAgendaTab({
  events,
  language,
  associationEventsWhatsappUrl,
}: VisitorAgendaTabProps) {
  return (
    <div className="space-y-6 sm:space-y-8 animate-in fade-in duration-200">
      <div className="bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-2xl p-6 sm:p-7 shadow-2xs flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-stone-900 dark:text-white">
            Agenda e Oficinas
          </h2>
          <p className="text-base sm:text-lg text-stone-600 dark:text-stone-300 font-normal mt-1 max-w-2xl leading-relaxed">
            Programação presencial de oficinas, feiras comunitárias e encontros culturais abertos na Associação Julieta Barros.
          </p>
        </div>
        <a
          href={associationEventsWhatsappUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={
            language === 'pt'
              ? 'Tirar dúvidas sobre eventos e oficinas com a associação pelo WhatsApp (abre em nova janela)'
              : 'Ask the association about events and workshops via WhatsApp (opens in a new window)'
          }
          className="min-h-[52px] px-5 py-3 bg-stone-100 hover:bg-stone-200/80 dark:bg-stone-800 dark:hover:bg-stone-700 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2.5 shrink-0 transition-colors cursor-pointer w-full md:w-auto"
        >
          <MessageCircle className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0" />
          <span>{language === 'pt' ? 'Dúvidas sobre eventos' : 'Event questions'}</span>
        </a>
      </div>

      {events.length === 0 ? (
        <div className="bg-white dark:bg-stone-900 rounded-2xl p-12 text-center border border-stone-200 dark:border-stone-800">
          <CalendarDays className="w-12 h-12 text-stone-400 mx-auto mb-3" />
          <h3 className="text-xl font-extrabold text-stone-900 dark:text-white mb-1">
            Nenhum evento agendado no momento
          </h3>
          <p className="text-base sm:text-lg text-stone-600 dark:text-stone-400">
            Assim que a gestão cadastrar novas oficinas ou encontros, eles aparecerão aqui.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 auto-rows-fr">
          {events.map((event) => (
            <article
              key={event.id}
              className="bg-white dark:bg-stone-900 rounded-2xl p-6 border border-stone-200 dark:border-stone-800 shadow-2xs flex flex-col justify-between gap-4"
            >
              <div className="space-y-2.5">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400 block">
                  {event.type}
                </span>

                <h3 className="text-xl font-extrabold text-stone-900 dark:text-white leading-snug">
                  {event.title}
                </h3>

                {event.description && (
                  <p className="text-base text-stone-600 dark:text-stone-300 font-normal leading-relaxed">
                    {event.description}
                  </p>
                )}
              </div>

              <div className="pt-3.5 border-t border-stone-100 dark:border-stone-800 flex flex-wrap items-center justify-between gap-2 text-sm font-semibold text-stone-700 dark:text-stone-300 tabular-nums">
                <span className="inline-flex items-center gap-1.5">
                  <CalendarDays className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>{event.date}</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <span>{event.time}</span>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
