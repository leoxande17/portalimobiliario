-- O organizador da plataforma (platform_admins) age como administrador de qualquer imobiliária:
-- cadastra imóveis, vê contatos, cuida de marca, domínios e perfis.
-- Só troca o corpo de três funções; não apaga nem reescreve dados. As permissões de execução
-- continuam as mesmas (create or replace mantém os grants).

create or replace function is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t and ativo)
      or (is_platform_admin() and exists (select 1 from tenants where id = t))
$$;

create or replace function is_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t and papel = 'admin' and ativo)
      or (is_platform_admin() and exists (select 1 from tenants where id = t))
$$;

create or replace function tem_permissao(t uuid, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select (is_platform_admin() and exists (select 1 from tenants where id = t)) or coalesce((
    select case when m.papel::text = 'admin' then true
                else coalesce(rp.permitido, permissao_padrao(m.papel::text, perm)) end
      from memberships m
      left join role_permissions rp on rp.tenant_id = m.tenant_id and rp.papel = m.papel::text and rp.permissao = perm
     where m.user_id = auth.uid() and m.tenant_id = t and m.ativo
  ), false)
$$;
