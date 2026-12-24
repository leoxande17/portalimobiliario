create function is_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t and papel = 'admin')
$$;

-- Só administradores editam a marca
drop policy "tenants: membros editam" on tenants;
create policy "tenants: admins editam" on tenants for update using (is_admin(id));

-- Administradores cadastram e removem domínios, mas nunca marcam como verificado:
-- a verificação (DNS) é feita no servidor com a service role.
create policy "domínios: admins cadastram" on tenant_domains for insert
  with check (is_admin(tenant_id) and verificado = false and principal = false);
create policy "domínios: admins removem" on tenant_domains for delete using (is_admin(tenant_id));

-- Funções usadas apenas pelo servidor (service role)
create function admin_user_id_by_email(e text) returns uuid
language sql security definer set search_path = auth, public as $$
  select id from auth.users where lower(email) = lower(e) limit 1
$$;

create function equipe_do_tenant(t uuid) returns table (user_id uuid, email text, papel text)
language sql security definer set search_path = public, auth as $$
  select m.user_id, u.email::text, m.papel::text
  from memberships m join auth.users u on u.id = m.user_id
  where m.tenant_id = t order by u.email
$$;

revoke all on function admin_user_id_by_email(text) from public, anon, authenticated;
revoke all on function equipe_do_tenant(uuid) from public, anon, authenticated;
grant execute on function admin_user_id_by_email(text) to service_role;
grant execute on function equipe_do_tenant(uuid) to service_role;
