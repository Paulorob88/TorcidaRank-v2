-- Segurança pré-produção (auditoria de 2026-12-04, advisors do Supabase). Idempotente.
--
-- Conferido antes (grep em src/ e supabase/functions/): nenhuma das funções
-- abaixo é chamada pelo navegador. O site só chama change_address, change_team,
-- delete_own_account, heatmap_por_viewport e stats_contagem. set_bairro_geom_poly
-- e find_bairro_by_* só são chamadas por Edge Functions com a service_role.
--
-- Fora desta migration (o dono é supabase_admin, não postgres; REVOKE não tem
-- efeito e ALTER TABLE falha com "must be owner"): public.spatial_ref_sys (RLS
-- e escrita de anon/authenticated) e public.st_estimatedextent (3 assinaturas,
-- SECURITY DEFINER da PostGIS). Ver "Precisa do Paulo" no TODO.md.

-- a) Internas (trigger, Edge Functions com service_role, manutenção): só postgres/service_role.
REVOKE EXECUTE ON FUNCTION public.fn_ajustar_fan_counts(integer, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_ajustar_fan_count_pais(character, integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.fn_trigger_fan_counts_user_profiles() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.set_municipio_geom_poly(integer, text) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.recalcular_agregados_territoriais() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.cadastrar_bairro(text, integer, double precision, double precision) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.redeem_invite_code(text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_bairro_geom_poly(integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.set_municipio_geom_poly(integer, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.recalcular_agregados_territoriais() TO service_role;
GRANT EXECUTE ON FUNCTION public.cadastrar_bairro(text, integer, double precision, double precision) TO service_role;
GRANT EXECUTE ON FUNCTION public.redeem_invite_code(text) TO service_role;

-- Inertes até a fase do exterior (docs/expansao.md): ninguém do site chama.
REVOKE EXECUTE ON FUNCTION public.change_address_exterior(text, text) FROM PUBLIC, anon, authenticated;

-- b) Legadas da v1, sem uso no site (não apagadas).
REVOKE EXECUTE ON FUNCTION public.heatmap_sp_municipios() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.heatmap_sp_distritos() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.heatmap_points(text, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.normalizar_peso(bigint, bigint) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_ranking_times_bairro(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_ranking_times_estado(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_torcedores_por_time_bairro(integer, integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_total_torcedores_bairro(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_total_torcedores_municipio(integer) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.rpc_total_torcedores_estado(integer) FROM PUBLIC, anon, authenticated;

-- c) Públicas que o site usa (com k-anonimato): continuam executáveis.
GRANT EXECUTE ON FUNCTION public.heatmap_por_viewport(double precision, double precision, double precision, double precision, double precision, integer, text, text) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.stats_contagem(text[], integer, text, integer, integer) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.ranking_exterior() TO anon, authenticated;

-- d) search_path fixo nas 14 funções do advisor "function_search_path_mutable".
-- 'public, extensions' e não '': os corpos usam nomes sem schema (tabelas e
-- funções da PostGIS em public); com '' elas quebrariam.
ALTER FUNCTION public.rpc_ranking_times_bairro(integer, integer) SET search_path = public, extensions;
ALTER FUNCTION public.rpc_torcedores_por_time_bairro(integer, integer) SET search_path = public, extensions;
ALTER FUNCTION public.heatmap_sp_municipios() SET search_path = public, extensions;
ALTER FUNCTION public.rpc_total_torcedores_bairro(integer) SET search_path = public, extensions;
ALTER FUNCTION public.normalizar_peso(bigint, bigint) SET search_path = public, extensions;
ALTER FUNCTION public.rpc_ranking_times_estado(integer, integer) SET search_path = public, extensions;
ALTER FUNCTION public.rpc_total_torcedores_municipio(integer) SET search_path = public, extensions;
ALTER FUNCTION public.heatmap_points(text, integer) SET search_path = public, extensions;
ALTER FUNCTION public.fn_trigger_fan_counts() SET search_path = public, extensions;
ALTER FUNCTION public.update_updated_at() SET search_path = public, extensions;
ALTER FUNCTION public.recalcular_agregados_territoriais() SET search_path = public, extensions;
ALTER FUNCTION public.rpc_total_torcedores_estado(integer) SET search_path = public, extensions;
ALTER FUNCTION public.heatmap_sp_distritos() SET search_path = public, extensions;
ALTER FUNCTION public.cadastrar_bairro(text, integer, double precision, double precision) SET search_path = public, extensions;

-- Busca de bairro: só as Edge Functions buscar_cep e upsert_bairro (service_role) chamam.
REVOKE EXECUTE ON FUNCTION public.find_bairro_by_coords(double precision, double precision, integer, double precision) FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.find_bairro_by_nome(text, integer) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.find_bairro_by_coords(double precision, double precision, integer, double precision) TO service_role;
GRANT EXECUTE ON FUNCTION public.find_bairro_by_nome(text, integer) TO service_role;
