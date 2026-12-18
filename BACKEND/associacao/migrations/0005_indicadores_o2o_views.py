from django.db import migrations


SQL_CREATE_VW_TECNICA = """
CREATE VIEW vw_indicadores_o2o_tecnica AS
SELECT
    COALESCE(NULLIF(TRIM(p.tecnica), ''), NULLIF(TRIM(p.categoria), ''), 'Artesanato') AS tecnica,
    COUNT(p.id) AS total_pecas,
    SUM(CASE WHEN p.disponivel AND p.estoque > 0 THEN 1 ELSE 0 END) AS pecas_disponiveis,
    COALESCE(SUM(COALESCE(w.total_desejos, 0)), 0) AS total_desejos,
    COALESCE(SUM(p.contatos_recebidos), 0) AS total_contatos_whatsapp
FROM associacao_produto p
LEFT JOIN (
    SELECT produto_id, COUNT(id) AS total_desejos
    FROM associacao_desejovisitante
    GROUP BY produto_id
) w ON w.produto_id = p.id
WHERE p.status = 'publicado'
GROUP BY COALESCE(NULLIF(TRIM(p.tecnica), ''), NULLIF(TRIM(p.categoria), ''), 'Artesanato');
"""

SQL_DROP_VW_TECNICA = "DROP VIEW IF EXISTS vw_indicadores_o2o_tecnica;"

SQL_CREATE_VW_PECA = """
CREATE VIEW vw_indicadores_o2o_peca AS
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
FROM associacao_produto p
LEFT JOIN (
    SELECT produto_id, COUNT(id) AS total_desejos
    FROM associacao_desejovisitante
    GROUP BY produto_id
) w ON w.produto_id = p.id
WHERE p.status = 'publicado';
"""

SQL_DROP_VW_PECA = "DROP VIEW IF EXISTS vw_indicadores_o2o_peca;"


class Migration(migrations.Migration):

    dependencies = [
        ("associacao", "0004_desejovisitante"),
    ]

    operations = [
        migrations.RunSQL(sql=SQL_CREATE_VW_TECNICA, reverse_sql=SQL_DROP_VW_TECNICA),
        migrations.RunSQL(sql=SQL_CREATE_VW_PECA, reverse_sql=SQL_DROP_VW_PECA),
    ]
