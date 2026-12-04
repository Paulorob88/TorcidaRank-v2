-- Testes de torcedores no exterior: trigger do fan_count_pais, CHECK de local por
-- país, k-anonimato do ranking_exterior e stats_contagem só com o Brasil.
-- Roda dentro de uma transação desfeita no fim (nada persiste). Falha = exceção.
BEGIN;

DO $teste$
DECLARE
  v_fla int := (SELECT id FROM public.times WHERE slug = 'flamengo');
  v_cor int := (SELECT id FROM public.times WHERE slug = 'corinthians');
  v_pal int := (SELECT id FROM public.times WHERE slug = 'palmeiras');
  v_bairro int := (SELECT bairro_id FROM public.user_profiles WHERE bairro_id IS NOT NULL LIMIT 1);
  v_br_antes bigint := (SELECT sum(total_torcedores) FROM public.fan_count_estado);
  v_stats_antes int := (SELECT sum((x->>'total')::int) FROM jsonb_array_elements(public.stats_contagem(ARRAY['time_id'])) x);
  v_id bigint;
  v_r jsonb;
  v_pt int;
  v_falhou boolean;
  i int;
BEGIN
  -- Contagem de partida conhecida: o teste não depende do que já existe no exterior.
  DELETE FROM public.fan_count_pais WHERE pais_codigo IN ('ZZ', 'ZY', 'ZX');

  -- 1. Cadastro no exterior soma no país e não no Brasil.
  INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, time_id, origem)
  VALUES ('ZZ', 'Cidade Teste', v_fla, 'teste') RETURNING id INTO v_id;
  SELECT total_torcedores INTO v_pt FROM public.fan_count_pais WHERE pais_codigo = 'ZZ' AND time_id = v_fla;
  IF v_pt IS DISTINCT FROM 1 THEN RAISE EXCEPTION '1: cadastro no exterior deveria somar 1 (veio %)', v_pt; END IF;
  IF (SELECT sum(total_torcedores) FROM public.fan_count_estado) <> v_br_antes THEN RAISE EXCEPTION '1: exterior entrou no fan_count do Brasil'; END IF;
  IF (SELECT sum((x->>'total')::int) FROM jsonb_array_elements(public.stats_contagem(ARRAY['time_id'])) x) <> v_stats_antes THEN
    RAISE EXCEPTION '1: exterior entrou no stats_contagem';
  END IF;

  -- 2. Troca de time: sai do antigo, entra no novo.
  UPDATE public.user_profiles SET time_id = v_cor WHERE id = v_id;
  IF (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZZ' AND time_id = v_fla) <> 0
     OR (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZZ' AND time_id = v_cor) <> 1 THEN
    RAISE EXCEPTION '2: troca de time não moveu a contagem do país';
  END IF;

  -- 3. Troca de país.
  UPDATE public.user_profiles SET pais_codigo = 'ZY' WHERE id = v_id;
  IF (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZZ' AND time_id = v_cor) <> 0
     OR (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZY' AND time_id = v_cor) <> 1 THEN
    RAISE EXCEPTION '3: troca de país não moveu a contagem';
  END IF;

  -- 4. Volta para o Brasil: sai do país, entra no Brasil.
  UPDATE public.user_profiles SET pais_codigo = 'BR', cidade_exterior = NULL, bairro_id = v_bairro WHERE id = v_id;
  IF (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZY' AND time_id = v_cor) <> 0 THEN
    RAISE EXCEPTION '4: volta ao Brasil não tirou do país';
  END IF;
  IF (SELECT sum(total_torcedores) FROM public.fan_count_estado) <> v_br_antes + 1 THEN RAISE EXCEPTION '4: volta ao Brasil não somou no Brasil'; END IF;

  -- 5. Exclusão de um perfil do exterior.
  UPDATE public.user_profiles SET pais_codigo = 'ZZ', cidade_exterior = 'Cidade Teste', bairro_id = NULL WHERE id = v_id;
  IF (SELECT sum(total_torcedores) FROM public.fan_count_estado) <> v_br_antes THEN RAISE EXCEPTION '5: ida ao exterior não tirou do Brasil'; END IF;
  DELETE FROM public.user_profiles WHERE id = v_id;
  IF (SELECT total_torcedores FROM public.fan_count_pais WHERE pais_codigo = 'ZZ' AND time_id = v_cor) <> 0 THEN
    RAISE EXCEPTION '5: exclusão não tirou do país';
  END IF;

  -- 6. CHECK: exterior não tem bairro; Brasil não tem cidade do exterior; completo no exterior exige cidade.
  v_falhou := false;
  BEGIN
    INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, bairro_id, origem) VALUES ('ZZ', 'X', v_bairro, 'teste');
  EXCEPTION WHEN check_violation THEN v_falhou := true;
  END;
  IF NOT v_falhou THEN RAISE EXCEPTION '6: perfil do exterior aceitou bairro'; END IF;
  v_falhou := false;
  BEGIN
    INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, origem) VALUES ('BR', 'X', 'teste');
  EXCEPTION WHEN check_violation THEN v_falhou := true;
  END;
  IF NOT v_falhou THEN RAISE EXCEPTION '6: perfil do Brasil aceitou cidade do exterior'; END IF;
  v_falhou := false;
  BEGIN
    INSERT INTO public.user_profiles (pais_codigo, time_id, origem) VALUES ('ZZ', v_fla, 'teste');
  EXCEPTION WHEN check_violation THEN v_falhou := true;
  END;
  IF NOT v_falhou THEN RAISE EXCEPTION '6: perfil completo do exterior sem cidade'; END IF;

  -- 7. k-anonimato (K = 5): ZZ com 5 COR + 1 PAL; ZY com 4 FLA; ZX com 5 FLA.
  FOR i IN 1..5 LOOP INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, time_id, origem) VALUES ('ZZ', 'A', v_cor, 'teste'); END LOOP;
  INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, time_id, origem) VALUES ('ZZ', 'A', v_pal, 'teste');
  FOR i IN 1..4 LOOP INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, time_id, origem) VALUES ('ZY', 'B', v_fla, 'teste'); END LOOP;
  FOR i IN 1..5 LOOP INSERT INTO public.user_profiles (pais_codigo, cidade_exterior, time_id, origem) VALUES ('ZX', 'C', v_fla, 'teste'); END LOOP;
  v_r := public.ranking_exterior();

  -- ZZ aparece com o total do país (6), mas só com o time de 5+ (COR); o PAL com 1 não é revelado.
  IF NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'paises') p WHERE p->>'pais_codigo' = 'ZZ' AND (p->>'total')::int = 6
                 AND (p->>'lider')::int = v_cor AND jsonb_array_length(p->'times') = 1) THEN
    RAISE EXCEPTION '7: ZZ deveria vir com total 6 e só o COR: %', v_r;
  END IF;
  -- ZY (4) não é nomeado: vai para "Outros países".
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'paises') p WHERE p->>'pais_codigo' = 'ZY') THEN
    RAISE EXCEPTION '7: país com menos de 5 foi nomeado';
  END IF;
  IF (v_r->>'outros_paises')::int < 4 THEN RAISE EXCEPTION '7: Outros países deveria somar o ZY'; END IF;
  -- Nenhuma célula país × time abaixo de 5 sai na resposta.
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'paises') p, jsonb_array_elements(p->'times') t WHERE (t->>'total')::int < 5) THEN
    RAISE EXCEPTION '7: célula abaixo de K devolvida';
  END IF;
  IF EXISTS (SELECT 1 FROM jsonb_array_elements(v_r->'times') t WHERE (t->>'total')::int < 5) THEN
    RAISE EXCEPTION '7: time abaixo de K devolvido';
  END IF;

  -- 8. O anônimo não lê a tabela crua.
  IF has_table_privilege('anon', 'public.fan_count_pais', 'select') THEN RAISE EXCEPTION '8: anon lê fan_count_pais'; END IF;

  RAISE NOTICE 'exterior: 8 grupos de testes ok';
END;
$teste$;

ROLLBACK;
