create type finalidade as enum ('venda', 'locacao');
create type tipo_imovel as enum ('apartamento', 'casa', 'terreno', 'comercial', 'rural');
create type status_imovel as enum ('rascunho', 'publicado', 'arquivado');
create type papel as enum ('admin', 'corretor');

create table tenants (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  slug text unique not null,
  logo_url text,
  cor_primaria text not null default '#1f4e3d',
  whatsapp text,
  email_contato text,
  ativo boolean not null default true,
  created_at timestamptz not null default now()
);

-- Um tenant pode ter vários domínios (ex.: com e sem www)
create table tenant_domains (
  domain text primary key,
  tenant_id uuid not null references tenants on delete cascade,
  principal boolean not null default false,
  verificado boolean not null default false
);

create table memberships (
  user_id uuid not null references auth.users on delete cascade,
  tenant_id uuid not null references tenants on delete cascade,
  papel papel not null default 'corretor',
  primary key (user_id, tenant_id)
);

create table properties (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants on delete cascade,
  slug text not null,
  titulo text not null,
  descricao text,
  finalidade finalidade not null,
  tipo tipo_imovel not null,
  status status_imovel not null default 'rascunho',
  preco numeric(14,2) not null,
  condominio numeric(10,2),
  iptu numeric(10,2),
  quartos int, banheiros int, vagas int,
  area_m2 numeric(10,2),
  cep text, endereco text, bairro text, cidade text, uf char(2),
  lat double precision, lng double precision,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (tenant_id, slug)
);
create index on properties (tenant_id, status, finalidade, tipo);
create index on properties (tenant_id, bairro);

create table property_images (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties on delete cascade,
  tenant_id uuid not null references tenants on delete cascade,
  url text not null,
  ordem int not null default 0
);
create index on property_images (property_id, ordem);

create table leads (
  id uuid primary key default gen_random_uuid(),
  tenant_id uuid not null references tenants on delete cascade,
  property_id uuid references properties on delete set null,
  nome text not null,
  email text,
  telefone text,
  mensagem text,
  created_at timestamptz not null default now()
);
create index on leads (tenant_id, created_at desc);

-- RLS ---------------------------------------------------------------
create function is_member(t uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships where user_id = auth.uid() and tenant_id = t)
$$;

alter table tenants enable row level security;
alter table tenant_domains enable row level security;
alter table memberships enable row level security;
alter table properties enable row level security;
alter table property_images enable row level security;
alter table leads enable row level security;

create policy "tenants: leitura pública" on tenants for select using (ativo);
create policy "tenants: membros editam" on tenants for update using (is_member(id));
create policy "domínios: leitura pública" on tenant_domains for select using (true);
create policy "memberships: ver os próprios" on memberships for select using (user_id = auth.uid());

create policy "imóveis: público vê publicados" on properties for select using (status = 'publicado');
create policy "imóveis: membros gerenciam" on properties for all using (is_member(tenant_id)) with check (is_member(tenant_id));

create policy "fotos: leitura pública" on property_images for select using (true);
create policy "fotos: membros gerenciam" on property_images for all using (is_member(tenant_id)) with check (is_member(tenant_id));

create policy "leads: qualquer visitante envia" on leads for insert
  with check (exists (select 1 from tenants where id = tenant_id and ativo));
create policy "leads: só membros leem" on leads for select using (is_member(tenant_id));
