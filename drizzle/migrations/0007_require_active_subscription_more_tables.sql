DROP POLICY IF EXISTS own_expenses ON public.expenses;
CREATE POLICY own_expenses ON public.expenses FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS own_stock_movements ON public.stock_movements;
CREATE POLICY own_stock_movements ON public.stock_movements FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS own_customers ON public.customers;
CREATE POLICY own_customers ON public.customers FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS own_settings ON public.app_settings;
CREATE POLICY own_settings ON public.app_settings FOR ALL TO authenticated
  USING (auth.uid() = user_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = user_id AND public.has_active_subscription());

DROP POLICY IF EXISTS "Owner manages own trucks" ON public.trucks;
CREATE POLICY "Owner manages own trucks" ON public.trucks FOR ALL TO authenticated
  USING (auth.uid() = owner_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = owner_id AND public.has_active_subscription());

DROP POLICY IF EXISTS "Owner manages distributions" ON public.truck_distributions;
CREATE POLICY "Owner manages distributions" ON public.truck_distributions FOR ALL TO authenticated
  USING (auth.uid() = owner_id AND public.has_active_subscription())
  WITH CHECK (auth.uid() = owner_id AND public.has_active_subscription());