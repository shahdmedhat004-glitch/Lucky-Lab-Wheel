DROP POLICY "Staff can read entries" ON public.entries;
CREATE POLICY "Staff can read entries"
ON public.entries FOR SELECT TO authenticated
USING ((SELECT public.has_role((SELECT auth.uid()), 'staff')));

DROP POLICY "Users can read their own roles" ON public.user_roles;
CREATE POLICY "Users can read their own roles"
ON public.user_roles FOR SELECT TO authenticated
USING (user_id = (SELECT auth.uid()));