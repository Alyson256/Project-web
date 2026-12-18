import React from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  BarChart3,
  CheckCircle2,
  ClipboardList,
  Clock,
  Eye,
  FileSpreadsheet,
  Heart,
  MessageCircle,
  Package,
  RefreshCw,
  Ticket,
  UserCheck,
} from 'lucide-react';
import type { AdmAuditLogEntry } from '../../../hooks';
import type {
  O2OIndicatorsResponse,
  ProductItem,
  SystemHealthSnapshot,
  UserItem,
} from '../../../types';

export type AdmOverviewTabTarget =
  | 'overview'
  | 'training'
  | 'catalog'
  | 'agenda'
  | 'users'
  | 'content'
  | 'tickets'
  | 'tech_tickets'
  | 'permissions'
  | 'audit'
  | 'diagnostics';

interface AdmOverviewTabProps {
  isAdm: boolean;
  openTechTicketsCount: number;
  openTicketsCount: number;
  openProdutorTicketsCount: number;
  recentPromotionsCount: number;
  completedTrainees: UserItem[];
  pendingApprovalProducts: ProductItem[];
  auditLogs: AdmAuditLogEntry[];
  systemHealth: SystemHealthSnapshot;
  o2oIndicators: O2OIndicatorsResponse;
  onSelectTab: (tab: AdmOverviewTabTarget) => void;
  onOpenTeamUsers: () => void;
  onPromoteClick: (user: UserItem) => void;
  onOpenSalesReport: () => void;
  onRefreshTelemetry: () => void;
}

const O2OFunnelSummaryCard: React.FC<{
  indicators: O2OIndicatorsResponse;
  onOpenSalesReport: () => void;
}> = ({ indicators, onOpenSalesReport }) => {
  const { summary, byTechnique } = indicators;
  const topTechniques = byTechnique.slice(0, 3);

  return (
    <section
      aria-labelledby="o2o-funnel-heading"
      className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-xs space-y-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-stone-200 dark:border-stone-800">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 flex items-center justify-center text-emerald-800 dark:text-emerald-300 shrink-0">
            <BarChart3 className="w-6 h-6" aria-hidden="true" />
          </div>
          <div>
            <h3
              id="o2o-funnel-heading"
              className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white leading-tight"
            >
              Indicadores O2O da Vitrine Rosa Mística
            </h3>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 font-medium mt-0.5">
              Interesse real registrado entre Lista de Desejos e procuras diretas no WhatsApp
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onOpenSalesReport}
          className="min-h-[52px] px-5 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
        >
          <FileSpreadsheet className="w-5 h-5 shrink-0" />
          <span>Relatório O2O</span>
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80">
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-400 text-sm font-semibold">
            <span>Peças publicadas</span>
            <Package className="w-4 h-4 text-stone-500 dark:text-stone-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 tabular-nums">
            {summary.totalPublishedPieces}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80">
          <div className="flex items-center justify-between text-rose-800 dark:text-rose-300 text-sm font-semibold">
            <span>Lista de Desejos</span>
            <Heart className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 tabular-nums">
            {summary.totalWishes}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80">
          <div className="flex items-center justify-between text-emerald-800 dark:text-emerald-300 text-sm font-semibold">
            <span>Procuras WhatsApp</span>
            <MessageCircle className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 tabular-nums">
            {summary.totalWhatsappContacts}
          </p>
        </div>

        <div className="p-4 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-200 dark:border-stone-700/80">
          <div className="flex items-center justify-between text-stone-600 dark:text-stone-400 text-sm font-semibold">
            <span>Procuras / Desejo</span>
            <Activity className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" />
          </div>
          <p className="text-2xl sm:text-3xl font-black text-stone-900 dark:text-white mt-1 tabular-nums">
            {summary.whatsappPerWishRatio.toFixed(2).replace('.', ',')}x
          </p>
        </div>
      </div>

      {topTechniques.length > 0 && (
        <div className="pt-2">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400 mb-2.5">
            Técnicas com maior interesse acumulado
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {topTechniques.map((tech) => (
              <div
                key={tech.technique}
                className="px-4 py-3 rounded-xl bg-stone-50/80 dark:bg-stone-800/40 border border-stone-200 dark:border-stone-700/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-bold text-stone-900 dark:text-white truncate text-base">
                    {tech.technique}
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400 font-semibold tabular-nums">
                    {tech.piecesCount} {tech.piecesCount === 1 ? 'peça' : 'peças'}
                  </p>
                </div>
                <div className="flex items-center gap-3 shrink-0 text-sm font-bold tabular-nums">
                  <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300" title="Desejos">
                    <Heart className="w-3.5 h-3.5 fill-current" />
                    {tech.totalWishes}
                  </span>
                  <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300" title="Procuras no WhatsApp">
                    <MessageCircle className="w-3.5 h-3.5" />
                    {tech.totalWhatsappContacts}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
};

export const AdmOverviewTab: React.FC<AdmOverviewTabProps> = ({
  isAdm,
  openTechTicketsCount,
  openTicketsCount,
  openProdutorTicketsCount,
  recentPromotionsCount,
  completedTrainees,
  pendingApprovalProducts,
  auditLogs,
  systemHealth,
  o2oIndicators,
  onSelectTab,
  onOpenTeamUsers,
  onPromoteClick,
  onOpenSalesReport,
  onRefreshTelemetry,
}) => {
  if (isAdm) {
    const isHealthy = systemHealth.status === 'operational';
    const isChecking = systemHealth.status === 'checking';
    const recentLogs = auditLogs.slice(0, 4);

    return (
      <div className="space-y-6 w-full">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-3xl font-black text-stone-900 dark:text-white">
              Painel da Administração Técnica
            </h2>
            <p className="text-base sm:text-lg text-stone-700 dark:text-stone-300 font-medium mt-1">
              Monitoramento real de integridade, indicadores O2O e suporte à equipe da associação
            </p>
          </div>
          <button
            type="button"
            onClick={onRefreshTelemetry}
            className="self-start sm:self-auto min-h-[48px] px-4 py-2.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-300 dark:border-stone-700 hover:bg-stone-50 dark:hover:bg-stone-800 text-stone-800 dark:text-stone-200 font-bold text-sm inline-flex items-center gap-2 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-4 h-4 shrink-0" />
            <span>Atualizar dados</span>
          </button>
        </div>

        <div className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-xs grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* 1. Status real do Backend / Banco */}
          <div
            className={`lg:col-span-2 p-5 sm:p-6 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 ${
              isHealthy
                ? 'bg-emerald-50/70 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800'
                : isChecking
                  ? 'bg-stone-50 dark:bg-stone-800/60 border-stone-200 dark:border-stone-700'
                  : 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-700'
            }`}
          >
            <div className="flex items-center gap-4">
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center shrink-0 ${
                  isHealthy
                    ? 'bg-emerald-100 dark:bg-emerald-900/60 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-300'
                    : isChecking
                      ? 'bg-stone-200/70 dark:bg-stone-800 border-stone-300 dark:border-stone-700 text-stone-700 dark:text-stone-300'
                      : 'bg-amber-100 dark:bg-amber-900/60 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-300'
                }`}
              >
                {isHealthy ? (
                  <CheckCircle2 className="w-6 h-6" />
                ) : (
                  <AlertTriangle className="w-6 h-6" />
                )}
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white leading-tight">
                  {isChecking
                    ? 'Verificando conexão com o servidor...'
                    : isHealthy
                      ? systemHealth.mode === 'django'
                        ? 'Servidor e Banco Operacionais'
                        : 'Modo Local Ativo'
                      : 'Servidor Django sem resposta no momento'}
                </h3>
                <p className="text-sm sm:text-base font-semibold text-stone-700 dark:text-stone-300 mt-1 flex flex-wrap items-center gap-2">
                  <span>
                    {systemHealth.checkedAt
                      ? `Verificado às ${systemHealth.checkedAt}`
                      : 'Verificação automática em andamento'}
                  </span>
                  <span className="text-stone-400" aria-hidden="true">•</span>
                  <span className="text-stone-800 dark:text-stone-200 font-bold">
                    {systemHealth.backendLabel} · {systemHealth.databaseLabel}
                  </span>
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('diagnostics')}
              className="w-full sm:w-auto min-h-[52px] px-6 py-3 bg-stone-900 hover:bg-stone-800 dark:bg-stone-100 dark:hover:bg-white text-white dark:text-stone-900 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shrink-0"
            >
              <Activity className="w-5 h-5" />
              <span>Diagnóstico completo</span>
            </button>
          </div>

          {/* 2. Chamados técnicos abertos */}
          <div className="p-5 sm:p-6 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-amber-100/80 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-800 flex items-center justify-center text-amber-800 dark:text-amber-300 shrink-0">
                <Ticket className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-stone-900 dark:text-white leading-tight tabular-nums">
                  Chamados técnicos abertos: {openTechTicketsCount}
                </h3>
                <p className="text-sm sm:text-base font-medium text-stone-600 dark:text-stone-400 mt-0.5">
                  Solicitações aguardando resposta do suporte
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onSelectTab('tech_tickets')}
              className="w-full sm:w-auto self-start min-h-[52px] px-6 py-2.5 bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Eye className="w-5 h-5" />
              <span>Ver chamados</span>
            </button>
          </div>

          {/* 3. Promoções recentes */}
          <div className="p-5 sm:p-6 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 flex flex-col justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-xl bg-emerald-100/80 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 flex items-center justify-center text-emerald-800 dark:text-emerald-300 shrink-0">
                <UserCheck className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-extrabold text-stone-900 dark:text-white leading-tight tabular-nums">
                  Promoções registradas: {recentPromotionsCount}
                </h3>
                <p className="text-sm sm:text-base font-medium text-stone-600 dark:text-stone-400 mt-0.5">
                  Mudanças reais de função na equipe da associação
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenTeamUsers}
              className="w-full sm:w-auto self-start min-h-[52px] px-6 py-2.5 bg-white hover:bg-stone-100 dark:bg-stone-900 dark:hover:bg-stone-800 text-stone-900 dark:text-stone-100 border border-stone-300 dark:border-stone-700 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <Eye className="w-5 h-5" />
              <span>Ver equipe</span>
            </button>
          </div>

          {/* 4. Últimas alterações reais da Auditoria */}
          <div className="lg:col-span-2 p-5 sm:p-6 rounded-xl bg-stone-50 dark:bg-stone-800/50 border border-stone-200 dark:border-stone-700/80 space-y-4">
            <div className="flex items-center justify-between pb-2.5 border-b border-stone-200 dark:border-stone-700">
              <h3 className="text-lg sm:text-xl font-extrabold text-stone-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                <span>Últimas alterações registradas</span>
              </h3>
              <button
                type="button"
                onClick={() => onSelectTab('audit')}
                className="min-h-[44px] px-2 text-base font-bold text-emerald-800 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
              >
                <span>Histórico completo</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {recentLogs.length === 0 ? (
              <p className="py-4 text-base text-stone-600 dark:text-stone-400 font-medium">
                Nenhuma alteração registrada ainda no histórico de auditoria.
              </p>
            ) : (
              <div className="space-y-2">
                {recentLogs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3.5 rounded-xl bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-700 text-sm sm:text-base text-stone-800 dark:text-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5"
                  >
                    <div className="flex items-start sm:items-center gap-2.5 min-w-0">
                      <Clock className="w-4 h-4 text-stone-400 shrink-0 mt-1 sm:mt-0" />
                      <span className="font-semibold">
                        <strong className="font-extrabold text-stone-900 dark:text-white">
                          {log.user || 'Equipe'}
                        </strong>{' '}
                        — {log.action}: {log.details}
                      </span>
                    </div>
                    <span className="text-xs sm:text-sm font-semibold text-stone-500 dark:text-stone-400 shrink-0 tabular-nums pl-6 sm:pl-0">
                      {log.date}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <O2OFunnelSummaryCard indicators={o2oIndicators} onOpenSalesReport={onOpenSalesReport} />
      </div>
    );
  }

  const hasPendingProducts = pendingApprovalProducts.length > 0;
  const hasOpenTickets = openTicketsCount > 0;
  const totalPending = completedTrainees.length + (hasPendingProducts ? 1 : 0) + (hasOpenTickets ? 1 : 0);

  return (
    <div className="space-y-6 sm:space-y-8">
      <div>
        <h2 className="text-3xl font-black text-stone-900 dark:text-white">Painel de Gestão</h2>
        <p className="text-base sm:text-lg text-stone-700 dark:text-stone-300 font-medium mt-1">
          Acompanhe as prioridades da associação e o interesse real nas peças da vitrine.
        </p>
      </div>

      {/* Seção Principal: O que precisa da sua atenção hoje */}
      <div className="bg-white dark:bg-stone-900 rounded-2xl p-5 sm:p-7 border border-stone-200 dark:border-stone-800 shadow-xs space-y-5">
        <div className="flex items-center gap-3.5 pb-4 border-b border-stone-200 dark:border-stone-800">
          <div className="w-11 h-11 rounded-xl bg-amber-100/80 dark:bg-amber-950/60 flex items-center justify-center text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800 shrink-0">
            <AlertTriangle className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white leading-tight">
              Prioridades de hoje
            </h3>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 font-medium">
              Aprovações, dúvidas e acompanhamentos pendentes na comunidade
            </p>
          </div>
        </div>

        {totalPending === 0 ? (
          <div className="py-8 px-4 sm:px-6 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-center space-y-2">
            <div className="w-12 h-12 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 flex items-center justify-center mx-auto border border-emerald-300 dark:border-emerald-700">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h4 className="text-xl sm:text-2xl font-extrabold text-stone-900 dark:text-white">
              Tudo em dia na gestão
            </h4>
            <p className="text-sm sm:text-base text-stone-600 dark:text-stone-400 font-medium max-w-md mx-auto">
              Não há peças aguardando revisão, dúvidas abertas nem pessoas aguardando promoção no momento.
            </p>
          </div>
        ) : (
          <div className={totalPending > 1 ? 'grid grid-cols-1 xl:grid-cols-2 gap-4' : 'space-y-4'}>
            {completedTrainees.map((trainee) => (
              <div
                key={`attention-trainee-${trainee.id}`}
                className="p-4 sm:p-5 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 border border-emerald-300 dark:border-emerald-700 flex items-center justify-center text-emerald-800 dark:text-emerald-300 shrink-0">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-xl font-extrabold text-stone-900 dark:text-white leading-snug line-clamp-2">
                      {trainee.name} concluiu o treino
                    </h4>
                    <p className="text-xs sm:text-sm font-semibold text-emerald-800 dark:text-emerald-300 mt-0.5">
                      Etapas concluídas e prontas para avaliação da gestão
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onPromoteClick(trainee)}
                  className="min-h-[52px] px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
                >
                  <UserCheck className="w-5 h-5 shrink-0" />
                  <span>Promover</span>
                </button>
              </div>
            ))}

            {hasPendingProducts && (
              <div className="p-4 sm:p-5 rounded-xl bg-amber-50/70 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-amber-100 dark:bg-amber-900/60 border border-amber-300 dark:border-amber-700 flex items-center justify-center text-amber-800 dark:text-amber-300 shrink-0">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-xl font-extrabold text-stone-900 dark:text-white leading-snug">
                      {pendingApprovalProducts.length}{' '}
                      {pendingApprovalProducts.length === 1 ? 'peça aguardando revisão' : 'peças aguardando revisão'}
                    </h4>
                    <p className="text-xs sm:text-sm font-semibold text-amber-800 dark:text-amber-300 mt-0.5">
                      Enviadas pelos produtores para a vitrine Rosa Mística
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTab('catalog')}
                  className="min-h-[52px] px-6 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
                >
                  <Eye className="w-5 h-5 shrink-0" />
                  <span>Revisar</span>
                </button>
              </div>
            )}

            {openProdutorTicketsCount > 0 && (
              <div className="p-4 sm:p-5 rounded-xl bg-stone-50 dark:bg-stone-800/60 border border-stone-300 dark:border-stone-700 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 sm:gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-11 h-11 rounded-xl bg-stone-200/80 dark:bg-stone-800 border border-stone-300 dark:border-stone-600 flex items-center justify-center text-stone-800 dark:text-stone-200 shrink-0">
                    <Ticket className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h4 className="text-base sm:text-xl font-extrabold text-stone-900 dark:text-white leading-snug">
                      {openProdutorTicketsCount}{' '}
                      {openProdutorTicketsCount === 1 ? 'dúvida de produtor' : 'dúvidas de produtores'}
                    </h4>
                    <p className="text-xs sm:text-sm font-semibold text-stone-600 dark:text-stone-400 mt-0.5">
                      Mensagens aguardando orientação da gestão
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onSelectTab('tickets')}
                  className="min-h-[52px] px-6 py-2.5 bg-stone-900 hover:bg-stone-800 dark:bg-white dark:hover:bg-stone-100 text-white dark:text-stone-900 rounded-xl font-bold text-base inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap w-full sm:w-auto shrink-0"
                >
                  <Eye className="w-5 h-5 shrink-0" />
                  <span>Responder</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <O2OFunnelSummaryCard indicators={o2oIndicators} onOpenSalesReport={onOpenSalesReport} />
    </div>
  );
};
