-- =============================================================================
-- ASSOCIAÇÃO JULIETA BARROS — VITRINE ROSA MÍSTICA (NATAL/RN)
-- Script Oficial PostgreSQL / Supabase: Hardening RLS, Views O2O e Cota Free
-- Compatível com Django 6.x + Django REST Framework | 100% Idempotente
-- =============================================================================

BEGIN;

-- 1. Fuso horário regional da comunidade (Natal/RN)
SET LOCAL timezone = 'America/Fortaleza';

-- 2. Blindagem da Data API pública (PostgREST) do Supabase
-- Revoga privilégios diretos das roles públicas 'anon' e 'authenticated' sobre o
-- schema public, garantindo que todo acesso ocorra exclusivamente via Django REST + RBAC.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
        REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;
        REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM anon;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM anon;
    END IF;

    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
        REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;
        REVOKE ALL ON ALL ROUTINES IN SCHEMA public FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM authenticated;
        ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON ROUTINES FROM authenticated;
    END IF;
END
$$;

-- 3. Ativação idempotente de Row Level Security (RLS) em todas as tabelas geridas pelo Django
-- Como o backend Django conecta como role proprietária (postgres), o ORM opera normalmente
-- enquanto acessos externos diretos via chave pública permanecem bloqueados por padrão.
DO $$
DECLARE
    tbl RECORD;
BEGIN
    FOR tbl IN
        SELECT tablename
        FROM pg_tables
        WHERE schemaname = 'public'
    LOOP
        EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', tbl.tablename);
    END LOOP;
END
$$;

-- 4. Índices compostos voltados às consultas do Funil O2O e da Agenda Comunitária
DO $$
BEGIN
    IF to_regclass('public.associacao_produto') IS NOT NULL THEN
        CREATE INDEX IF NOT EXISTS idx_produto_o2o_publicado
            ON public.associacao_produto (status, disponivel, estoque)
            WHERE status = 'publicado';

        CREATE INDEX IF NOT EXISTS idx_produto_produtor_status
            ON public.associacao_produto (produtor_id, status);
    END IF;

    IF to_regclass('public.associacao_desejovisitante') IS NOT NULL THEN
        CREATE INDEX IF NOT EXISTS idx_desejo_produto_criado
            ON public.associacao_desejovisitante (produto_id, criado_em DESC);
    END IF;

    IF to_regclass('public.associacao_evento') IS NOT NULL THEN
        CREATE INDEX IF NOT EXISTS idx_evento_ativo_data_hora
            ON public.associacao_evento (ativo, data_hora);
    END IF;
END
$$;

-- 5. Views Analíticas O2O (Lista de Desejos x Procuras no WhatsApp — Custo Zero de Linha Extra)
CREATE OR REPLACE VIEW public.vw_indicadores_o2o_tecnica AS
SELECT
    COALESCE(NULLIF(TRIM(p.tecnica), ''), NULLIF(TRIM(p.categoria), ''), 'Artesanato') AS tecnica,
    COUNT(p.id) AS total_pecas,
    SUM(CASE WHEN p.disponivel AND p.estoque > 0 THEN 1 ELSE 0 END) AS pecas_disponiveis,
    COALESCE(SUM(COALESCE(w.total_desejos, 0)), 0) AS total_desejos,
    COALESCE(SUM(p.contatos_recebidos), 0) AS total_contatos_whatsapp
FROM public.associacao_produto p
LEFT JOIN (
    SELECT produto_id, COUNT(id) AS total_desejos
    FROM public.associacao_desejovisitante
    GROUP BY produto_id
) w ON w.produto_id = p.id
WHERE p.status = 'publicado'
GROUP BY COALESCE(NULLIF(TRIM(p.tecnica), ''), NULLIF(TRIM(p.categoria), ''), 'Artesanato');

CREATE OR REPLACE VIEW public.vw_indicadores_o2o_peca AS
SELECT
    p.id AS produto_id,
    p.nome AS titulo,
    COALESCE(NULLIF(TRIM(p.tecnica), ''), NULLIF(TRIM(p.categoria), ''), 'Artesanato') AS tecnica,
    p.produtor_id,
    p.preco,
    p.estoque,
    p.disponivel,
    COALESCE(w.total_desejos, 0) AS total_desejos,
    p.contatos_recebidos AS total_contatos_whatsapp,
    (COALESCE(w.total_desejos, 0) + p.contatos_recebidos) AS engajamento_total
FROM public.associacao_produto p
LEFT JOIN (
    SELECT produto_id, COUNT(id) AS total_desejos
    FROM public.associacao_desejovisitante
    GROUP BY produto_id
) w ON w.produto_id = p.id
WHERE p.status = 'publicado';

CREATE OR REPLACE VIEW public.vw_funil_o2o_associacao AS
SELECT
    COUNT(produto_id) AS total_pecas_publicadas,
    COALESCE(SUM(CASE WHEN disponivel AND estoque > 0 THEN 1 ELSE 0 END), 0) AS pecas_em_estoque,
    COALESCE(SUM(total_desejos), 0) AS total_desejos_guardados,
    COALESCE(SUM(total_contatos_whatsapp), 0) AS total_procuras_whatsapp,
    CASE
        WHEN COALESCE(SUM(total_desejos), 0) > 0
            THEN ROUND(SUM(total_contatos_whatsapp)::NUMERIC / SUM(total_desejos)::NUMERIC, 2)
        ELSE COALESCE(SUM(total_contatos_whatsapp), 0)::NUMERIC
    END AS razao_procuras_por_desejo
FROM public.vw_indicadores_o2o_peca;

CREATE OR REPLACE VIEW public.vw_metricas_o2o_por_produtor AS
SELECT
    pm.id AS produtor_perfil_id,
    COALESCE(
        NULLIF(TRIM(CONCAT(au.first_name, ' ', au.last_name)), ''),
        au.username
    ) AS produtor_nome,
    COUNT(p.id) FILTER (WHERE p.status = 'publicado') AS pecas_publicadas,
    COALESCE(SUM(COALESCE(w.total_desejos, 0)) FILTER (WHERE p.status = 'publicado'), 0) AS desejos_recebidos,
    COALESCE(SUM(p.contatos_recebidos) FILTER (WHERE p.status = 'publicado'), 0) AS procuras_whatsapp,
    COALESCE(
        SUM(COALESCE(w.total_desejos, 0) + p.contatos_recebidos) FILTER (WHERE p.status = 'publicado'),
        0
    ) AS engajamento_total
FROM public.associacao_perfilmembro pm
JOIN public.auth_user au ON au.id = pm.user_id
LEFT JOIN public.associacao_produto p ON p.produtor_id = pm.id
LEFT JOIN (
    SELECT produto_id, COUNT(id) AS total_desejos
    FROM public.associacao_desejovisitante
    GROUP BY produto_id
) w ON w.produto_id = p.id
WHERE pm.role IN ('produtor', 'gestor', 'admin')
GROUP BY pm.id, au.first_name, au.last_name, au.username;

-- 6. Rotina utilitária de higienização para preservação da cota gratuita (Free Plan)
-- Remove sessões expiradas, eventos já ocorridos e mantém apenas os 500 logs mais recentes.
CREATE OR REPLACE FUNCTION public.fn_manutencao_cota_associacao()
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    v_sessoes_removidas INTEGER := 0;
    v_eventos_removidos INTEGER := 0;
    v_logs_removidos INTEGER := 0;
BEGIN
    IF to_regclass('public.django_session') IS NOT NULL THEN
        DELETE FROM public.django_session WHERE expire_date < NOW();
        GET DIAGNOSTICS v_sessoes_removidas = ROW_COUNT;
    END IF;

    IF to_regclass('public.associacao_evento') IS NOT NULL THEN
        DELETE FROM public.associacao_evento WHERE data_hora < NOW();
        GET DIAGNOSTICS v_eventos_removidos = ROW_COUNT;
    END IF;

    IF to_regclass('public.associacao_logauditoria') IS NOT NULL THEN
        DELETE FROM public.associacao_logauditoria
        WHERE id NOT IN (
            SELECT id
            FROM public.associacao_logauditoria
            ORDER BY criado_em DESC, id DESC
            LIMIT 500
        );
        GET DIAGNOSTICS v_logs_removidos = ROW_COUNT;
    END IF;

    RETURN jsonb_build_object(
        'executado_em', NOW(),
        'sessoes_expiradas_removidas', v_sessoes_removidas,
        'eventos_expirados_removidos', v_eventos_removidos,
        'logs_antigos_removidos', v_logs_removidos
    );
END;
$$;

REVOKE ALL ON FUNCTION public.fn_manutencao_cota_associacao() FROM PUBLIC;

COMMIT;
