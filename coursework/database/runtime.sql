-- Only the Edge Function's server identity may invoke the SQL adapter.
CREATE FUNCTION public.execute_batch(statements jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE st jsonb; parts text[]; query text; item jsonb; results jsonb:='[]'; n integer;
BEGIN
 IF jsonb_array_length(statements)>300 THEN RAISE EXCEPTION 'batch_too_large'; END IF;
 PERFORM pg_advisory_xact_lock(824107);
 FOR st IN SELECT value FROM jsonb_array_elements(statements) LOOP
  parts:=string_to_array(st->>'sql','?');
  IF cardinality(parts)-1<>jsonb_array_length(st->'args') THEN RAISE EXCEPTION 'parameter_count'; END IF;
  query:=parts[1];
  FOR n IN 1..cardinality(parts)-1 LOOP query:=query||quote_nullable(st->'args'->>(n-1))||parts[n+1]; END LOOP;
  IF query ~* '^\s*SELECT' THEN
   EXECUTE 'SELECT COALESCE(jsonb_agg(to_jsonb(r)),''[]''::jsonb) FROM ('||query||') r' INTO item;
  ELSE EXECUTE query; item:='[]'; END IF;
  results:=results||jsonb_build_array(jsonb_build_object('results',item));
 END LOOP;
 RETURN results;
END $$;
REVOKE ALL ON FUNCTION public.execute_batch(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.execute_batch(jsonb) TO service_role;

CREATE TABLE public."AdminAccess" (email text PRIMARY KEY);
INSERT INTO public."AdminAccess" VALUES ('admin@example.com');
CREATE TABLE public."TabletDevice" (user_id uuid PRIMARY KEY REFERENCES auth.users(id),table_id integer NOT NULL REFERENCES public."BilliardTable", label text NOT NULL, active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX device_table ON public."TabletDevice"(table_id);
CREATE TABLE public."PairCode" (code_hash text PRIMARY KEY,table_id integer NOT NULL REFERENCES public."BilliardTable",expires_at timestamptz NOT NULL,used_at timestamptz);
CREATE TABLE public."LiveRevision" (id integer PRIMARY KEY CHECK(id=1),revision integer NOT NULL);
INSERT INTO public."LiveRevision" VALUES(1,0);
ALTER TABLE public."AdminAccess" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."TabletDevice" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."PairCode" ENABLE ROW LEVEL SECURITY;
ALTER TABLE public."LiveRevision" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public."AdminAccess",public."TabletDevice",public."PairCode",public."LiveRevision" FROM anon,authenticated;
GRANT ALL ON public."AdminAccess",public."TabletDevice",public."PairCode",public."LiveRevision" TO service_role;
GRANT SELECT ON public."AdminAccess",public."TabletDevice",public."LiveRevision" TO authenticated;
CREATE POLICY admin_self ON public."AdminAccess" FOR SELECT TO authenticated USING(email=lower((select auth.jwt())->>'email'));
CREATE POLICY device_self ON public."TabletDevice" FOR SELECT TO authenticated USING(user_id=(select auth.uid()) AND active);
CREATE POLICY live_authorized ON public."LiveRevision" FOR SELECT TO authenticated USING(
 EXISTS(SELECT 1 FROM public."AdminAccess" WHERE email=lower((select auth.jwt())->>'email')) OR
 EXISTS(SELECT 1 FROM public."TabletDevice" WHERE user_id=(select auth.uid()) AND active));
ALTER PUBLICATION supabase_realtime ADD TABLE public."LiveRevision";

CREATE FUNCTION public.claim_pairing(code_digest text,device_user uuid) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path=public,pg_temp AS $$
DECLARE tid integer;
BEGIN
 UPDATE "PairCode" SET used_at=now() WHERE code_hash=code_digest AND used_at IS NULL AND expires_at>now() RETURNING table_id INTO tid;
 IF tid IS NULL THEN RAISE EXCEPTION 'invalid_pairing_code'; END IF;
 INSERT INTO "TabletDevice"(user_id,table_id,label) VALUES(device_user,tid,'당구대 태블릿');
 RETURN tid;
END $$;
REVOKE ALL ON FUNCTION public.claim_pairing(text,uuid) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.claim_pairing(text,uuid) TO service_role;

CREATE FUNCTION public.guard_revision() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE current_revision integer;
BEGIN
 SELECT revision INTO current_revision FROM "ShopSettings" WHERE id=1 FOR UPDATE;
 IF NEW.expected_revision IS DISTINCT FROM current_revision THEN RAISE EXCEPTION 'stale_revision'; END IF;
 UPDATE "ShopSettings" SET revision=revision+1 WHERE id=1;
 UPDATE "LiveRevision" SET revision=current_revision+1 WHERE id=1;
 RETURN NEW;
END $$;
CREATE TRIGGER assert_store_revision BEFORE INSERT ON public."AuditEvent" FOR EACH ROW EXECUTE FUNCTION public.guard_revision();
CREATE FUNCTION public.guard_closed() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
BEGIN IF OLD.ended_at IS NOT NULL THEN RAISE EXCEPTION 'closed_session_is_immutable'; END IF; RETURN NEW; END $$;
CREATE TRIGGER freeze_closed_session BEFORE UPDATE ON public."PlaySession" FOR EACH ROW EXECUTE FUNCTION public.guard_closed();
CREATE FUNCTION public.guard_repayment() RETURNS trigger LANGUAGE plpgsql SET search_path=public,pg_temp AS $$
DECLARE owed integer;
BEGIN
 SELECT credit_amount INTO owed FROM "CreditAccount" WHERE credit_id=NEW.credit_id FOR UPDATE;
 IF NEW.repayment_amount>owed-COALESCE((SELECT SUM(repayment_amount) FROM "CreditRepayment" WHERE credit_id=NEW.credit_id),0) THEN RAISE EXCEPTION 'repayment_exceeds_balance'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER protect_credit_balance BEFORE INSERT ON public."CreditRepayment" FOR EACH ROW EXECUTE FUNCTION public.guard_repayment();
REVOKE ALL ON FUNCTION public.guard_revision(),public.guard_closed(),public.guard_repayment() FROM PUBLIC,anon,authenticated;

INSERT INTO "ShopSettings"(id,shop_name,rounding,minimum_fee,base_fee,revision,created_at) VALUES(1,'월드당구장','floor10',0,3000,0,to_char(now() AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'));
INSERT INTO "BilliardTable"(table_no,table_type,rate_per_10min,is_enabled) SELECT n,CASE WHEN n<=5 THEN '국제식 대대' ELSE '일반 4구' END,CASE WHEN n<=5 THEN 1400 ELSE 1200 END,1 FROM generate_series(1,10) n;
