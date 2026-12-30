-- Cadastro de imobiliárias pela plataforma, dados dos corretores e permissões por perfil.
-- Só acrescenta tabelas, colunas, funções e políticas. Nenhum dado é apagado ou reescrito.
-- Perfis: admin (tudo na imobiliária), gerente e corretor (ajustáveis em "Perfis").

-- 1) Administradores da plataforma (cadastram imobiliárias). Entram só por SQL/servidor.
create table if not exists platform_admins (
  user_id uuid primary key references auth.users on delete cascade,
  created_at timestamptz not null default now()
);
alter table platform_admins enable row level security;
create policy "plataforma: ver o próprio registro" on platform_admins for select to authenticated using (user_id = auth.uid());

create or replace function is_platform_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from platform_admins where user_id = auth.uid())
$$;

-- 2) Dados do membro da equipe
alter table memberships
  add column if not exists nome text,
  add column if not exists telefone text,
  add column if not exists creci text,
  add column if not exists ativo boolean not null default true,
  add column if not exists created_at timestamptz not null default now();
alter table memberships
  add constraint memberships_nome_tam check (nome is null or char_length(nome) <= 120),
  add constraint memberships_telefone_tam check (telefone is null or char_length(telefone) <= 30),
  add constraint memberships_creci_tam check (creci is null or char_length(creci) <= 30);

-- Membros desativados perdem o acesso
create or replace function is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t and ativo)
$$;
create or replace function is_admin(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t and papel = 'admin' and ativo)
$$;

-- 3) Corretor responsável pelo imóvel (vazio = da imobiliária)
alter table properties add column if not exists responsavel_id uuid references auth.users on delete set null;
create index if not exists properties_responsavel_idx on properties (tenant_id, responsavel_id);

-- 4) Permissões por perfil, por imobiliária. Sem linha = vale o padrão.
create table if not exists role_permissions (
  tenant_id uuid not null references tenants on delete cascade,
  papel text not null check (papel in ('gerente', 'corretor')),
  permissao text not null check (permissao in ('imoveis_ver_todos', 'imoveis_publicar', 'imoveis_excluir', 'imoveis_atribuir', 'contatos_ver_todos')),
  permitido boolean not null,
  primary key (tenant_id, papel, permissao)
);
alter table role_permissions enable row level security;
create policy "perfis: membros leem" on role_permissions for select to authenticated using (is_member(tenant_id));
create policy "perfis: admins gerenciam" on role_permissions for all to authenticated
  using (is_admin(tenant_id)) with check (is_admin(tenant_id));

create or replace function permissao_padrao(p text, perm text) returns boolean
language sql immutable set search_path = public as $$
  select case p
    when 'admin' then true
    when 'gerente' then true
    when 'corretor' then perm = 'imoveis_publicar'
    else false end
$$;

create or replace function tem_permissao(t uuid, perm text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((
    select case when m.papel::text = 'admin' then true
                else coalesce(rp.permitido, permissao_padrao(m.papel::text, perm)) end
      from memberships m
      left join role_permissions rp on rp.tenant_id = m.tenant_id and rp.papel = m.papel::text and rp.permissao = perm
     where m.user_id = auth.uid() and m.tenant_id = t and m.ativo
  ), false)
$$;

create or replace function minhas_permissoes(t uuid) returns text[]
language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(p), '{}') from unnest(array['imoveis_ver_todos', 'imoveis_publicar', 'imoveis_excluir', 'imoveis_atribuir', 'contatos_ver_todos']) p
   where tem_permissao(t, p)
$$;

create or replace function membro_ativo(u uuid, t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_member(t) and exists (select 1 from memberships where user_id = u and tenant_id = t and ativo)
$$;

create or replace function pode_editar_imovel(pid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from properties p
     where p.id = pid and is_member(p.tenant_id)
       and (p.responsavel_id = auth.uid() or tem_permissao(p.tenant_id, 'imoveis_ver_todos')))
$$;

-- Equipe para escolher o responsável de um imóvel (só membros da própria imobiliária)
create or replace function corretores_do_tenant(t uuid) returns table (user_id uuid, nome text, email text)
language sql stable security definer set search_path = public, auth as $$
  select m.user_id, coalesce(nullif(m.nome, ''), u.email::text), u.email::text
    from memberships m join auth.users u on u.id = m.user_id
   where m.tenant_id = t and m.ativo and is_member(t)
     and (tem_permissao(t, 'imoveis_atribuir') or tem_permissao(t, 'imoveis_ver_todos'))
   order by 2
$$;

-- Equipe completa (servidor, depois de checar que é administrador)
drop function if exists equipe_do_tenant(uuid);
create function equipe_do_tenant(t uuid)
returns table (user_id uuid, email text, papel text, nome text, telefone text, creci text, ativo boolean, convite_pendente boolean)
language sql security definer set search_path = public, auth as $$
  select m.user_id, u.email::text, m.papel::text, m.nome, m.telefone, m.creci, m.ativo,
         (u.last_sign_in_at is null)
    from memberships m join auth.users u on u.id = m.user_id
   where m.tenant_id = t order by m.ativo desc, coalesce(m.nome, u.email::text)
$$;

-- 5) Imóveis: o que cada perfil vê e faz
drop policy if exists "imóveis: membros gerenciam" on properties;
create policy "imóveis: membros veem conforme o perfil" on properties for select to authenticated
  using (is_member(tenant_id) and (responsavel_id = auth.uid() or tem_permissao(tenant_id, 'imoveis_ver_todos')));
create policy "imóveis: membros cadastram" on properties for insert to authenticated
  with check (is_member(tenant_id)
              and (responsavel_id = auth.uid() or tem_permissao(tenant_id, 'imoveis_atribuir'))
              and (responsavel_id is null or membro_ativo(responsavel_id, tenant_id)));
create policy "imóveis: membros editam conforme o perfil" on properties for update to authenticated
  using (is_member(tenant_id) and (responsavel_id = auth.uid() or tem_permissao(tenant_id, 'imoveis_ver_todos')))
  with check (is_member(tenant_id) and (responsavel_id is null or membro_ativo(responsavel_id, tenant_id)));
create policy "imóveis: membros excluem conforme o perfil" on properties for delete to authenticated
  using (is_member(tenant_id) and tem_permissao(tenant_id, 'imoveis_excluir')
         and (responsavel_id = auth.uid() or tem_permissao(tenant_id, 'imoveis_ver_todos')));

-- Publicar e trocar o responsável dependem do perfil (vale para quem está logado;
-- o servidor com a service role e o SQL direto não passam por aqui)
create or replace function properties_regras_perfil() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.status = 'publicado' and (tg_op = 'INSERT' or old.status is distinct from 'publicado')
     and not tem_permissao(new.tenant_id, 'imoveis_publicar') then
    raise exception 'perfil sem permissão para publicar' using errcode = '42501';
  end if;
  if tg_op = 'UPDATE' then
    if new.tenant_id <> old.tenant_id then
      raise exception 'imóvel não muda de imobiliária' using errcode = '42501';
    end if;
    if new.responsavel_id is distinct from old.responsavel_id and not tem_permissao(new.tenant_id, 'imoveis_atribuir') then
      raise exception 'perfil sem permissão para trocar o responsável' using errcode = '42501';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists properties_regras_perfil on properties;
create trigger properties_regras_perfil before insert or update on properties
  for each row execute function properties_regras_perfil();

-- Fotos: só quem pode editar o imóvel
drop policy if exists "fotos: membros gerenciam" on property_images;
create policy "fotos: quem edita o imóvel gerencia" on property_images for all to authenticated
  using (pode_editar_imovel(property_id)) with check (is_member(tenant_id) and pode_editar_imovel(property_id));

-- Arquivos: fotos só de imóveis que a pessoa edita; logo só por administradores
create or replace function pode_gravar_arquivo(nome text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare partes text[] := string_to_array(nome, '/'); t uuid; p uuid;
begin
  if coalesce(array_length(partes, 1), 0) <> 3 then return false; end if;
  begin t := partes[1]::uuid; exception when others then return false; end;
  if partes[2] = 'marca' then return is_admin(t); end if;
  begin p := partes[2]::uuid; exception when others then return false; end;
  return exists (select 1 from properties where id = p and tenant_id = t) and pode_editar_imovel(p);
end $$;

drop policy if exists "imoveis: membros enviam" on storage.objects;
drop policy if exists "imoveis: membros atualizam" on storage.objects;
drop policy if exists "imoveis: membros removem" on storage.objects;
create policy "imoveis: membros enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'imoveis' and pode_gravar_arquivo(name));
create policy "imoveis: membros atualizam" on storage.objects for update to authenticated
  using (bucket_id = 'imoveis' and pode_gravar_arquivo(name));
create policy "imoveis: membros removem" on storage.objects for delete to authenticated
  using (bucket_id = 'imoveis' and pode_gravar_arquivo(name));

-- 6) Contatos: todos (perfil com permissão) ou só os dos imóveis do corretor
drop policy if exists "leads: só membros leem" on leads;
create policy "leads: membros leem conforme o perfil" on leads for select to authenticated
  using (is_member(tenant_id) and (
    tem_permissao(tenant_id, 'contatos_ver_todos')
    or (property_id is not null and exists (
      select 1 from properties p where p.id = leads.property_id and p.responsavel_id = auth.uid()))));

-- 7) Imobiliárias: membros veem a sua mesmo desativada (o painel avisa);
--    a plataforma vê todas. Criar e desativar é feito no servidor, depois de checar is_platform_admin().
create policy "tenants: membros veem a sua" on tenants for select to authenticated using (is_member(id));
create policy "tenants: plataforma vê todas" on tenants for select to authenticated using (is_platform_admin());

-- 8) Quem executa as funções novas
revoke execute on function is_platform_admin() from public, anon;
revoke execute on function tem_permissao(uuid, text) from public, anon;
revoke execute on function minhas_permissoes(uuid) from public, anon;
revoke execute on function membro_ativo(uuid, uuid) from public, anon;
revoke execute on function pode_editar_imovel(uuid) from public, anon;
revoke execute on function corretores_do_tenant(uuid) from public, anon;
revoke execute on function pode_gravar_arquivo(text) from public, anon;
revoke execute on function permissao_padrao(text, text) from public, anon;
revoke execute on function properties_regras_perfil() from public, anon, authenticated;
revoke all on function equipe_do_tenant(uuid) from public, anon, authenticated;
grant execute on function is_platform_admin(), tem_permissao(uuid, text), minhas_permissoes(uuid), membro_ativo(uuid, uuid),
  pode_editar_imovel(uuid), corretores_do_tenant(uuid), pode_gravar_arquivo(text), permissao_padrao(text, text)
  to authenticated, service_role;
grant execute on function equipe_do_tenant(uuid) to service_role;
-- is_member/is_admin foram recriadas: garante de novo que anônimo não executa
revoke execute on function is_member(uuid) from public, anon;
revoke execute on function is_admin(uuid) from public, anon;
grant execute on function is_member(uuid), is_admin(uuid) to authenticated, service_role;
