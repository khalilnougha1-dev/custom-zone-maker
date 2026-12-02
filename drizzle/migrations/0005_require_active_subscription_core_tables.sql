-- Owner access to core business tables requires an active subscription (same rule as sales).
DROP POLICY IF EXISTS "own_products" ON public.products;
CREATE POLICY "own_products" ON public.products FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS "own_purchases" ON public.purchases;
CREATE POLICY "own_purchases" ON public.purchases FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS "own_purchase_items" ON public.purchase_items;
CREATE POLICY "own_purchase_items" ON public.purchase_items FOR ALL TO authenticated
  USING (public.has_active_subscription() AND EXISTS (SELECT 1 FROM public.purchases p WHERE p.id = purchase_items.purchase_id AND p.user_id = auth.uid()))
  WITH CHECK (public.has_active_subscription() AND EXISTS (SELECT 1 FROM public.purchases p WHERE p.id = purchase_items.purchase_id AND p.user_id = auth.uid()));

DROP POLICY IF EXISTS "own_suppliers" ON public.suppliers;
CREATE POLICY "own_suppliers" ON public.suppliers FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS "Users view own cash tx" ON public.cash_transactions;
DROP POLICY IF EXISTS "Users insert own cash tx" ON public.cash_transactions;
DROP POLICY IF EXISTS "Users update own cash tx" ON public.cash_transactions;
DROP POLICY IF EXISTS "Users delete own cash tx" ON public.cash_transactions;
CREATE POLICY "own_cash_transactions" ON public.cash_transactions FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

-- Activation codes: the creator is always the signed-in admin and cannot be changed later.
CREATE OR REPLACE FUNCTION public.stamp_activation_code_creator()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    IF TG_OP = 'INSERT' THEN
      NEW.created_by := auth.uid();
    ELSE
      NEW.created_by := OLD.created_by;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS stamp_activation_code_creator ON public.activation_codes;
CREATE TRIGGER stamp_activation_code_creator
  BEFORE INSERT OR UPDATE ON public.activation_codes
  FOR EACH ROW EXECUTE FUNCTION public.stamp_activation_code_creator();

-- A code cannot be redeemed by the admin who issued it.
CREATE OR REPLACE FUNCTION public.redeem_activation_code(_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _uid uuid := auth.uid();
  _device_id text;
  _row public.activation_codes%ROWTYPE;
  _current_expiry timestamptz;
  _new_expiry timestamptz;
  _normalized_code text;
BEGIN
  IF _uid IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'not_authenticated');
  END IF;

  _device_id := lower(substr(replace(_uid::text, '-', ''), 1, 16));
  _normalized_code := upper(trim(_code));

  SELECT * INTO _row FROM public.activation_codes
   WHERE upper(trim(code)) = _normalized_code
   LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'code_not_found');
  END IF;

  IF _row.is_used THEN
    RETURN jsonb_build_object('success', false, 'error', 'code_already_used');
  END IF;

  IF _row.created_by IS NOT DISTINCT FROM _uid THEN
    RETURN jsonb_build_object('success', false, 'error', 'self_issued');
  END IF;

  IF _row.device_id IS NOT NULL AND lower(trim(_row.device_id)) <> _device_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'device_mismatch');
  END IF;

  SELECT subscription_expires_at INTO _current_expiry FROM public.profiles WHERE id = _uid;

  IF _row.is_permanent THEN
    _new_expiry := now() + INTERVAL '100 years';
  ELSE
    _new_expiry := GREATEST(COALESCE(_current_expiry, now()), now())
                   + make_interval(days => _row.duration_days);
  END IF;

  UPDATE public.profiles
     SET subscription_expires_at = _new_expiry,
         subscription_status = CASE WHEN _row.is_permanent THEN 'permanent' ELSE 'active' END,
         is_active = true,
         updated_at = now()
   WHERE id = _uid;

  UPDATE public.activation_codes
     SET is_used = true,
         used_at = now(),
         user_id = _uid,
         device_id = COALESCE(device_id, _device_id)
   WHERE id = _row.id;

  INSERT INTO public.subscription_audit_log (target_user_id, changed_by, action, old_value, new_value, notes)
  VALUES (
    _uid, _uid, 'code_redeemed',
    jsonb_build_object('expires_at', _current_expiry),
    jsonb_build_object('expires_at', _new_expiry, 'is_permanent', _row.is_permanent, 'code', _row.code),
    'تفعيل عبر مفتاح من لوحة المسؤول'
  );

  RETURN jsonb_build_object(
    'success', true,
    'expires_at', _new_expiry,
    'is_permanent', _row.is_permanent
  );
END;
$function$;