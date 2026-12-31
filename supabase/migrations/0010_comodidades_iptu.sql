-- Comodidades do imóvel (piscina, elevador, playground…) e período do IPTU.
-- Só acrescenta colunas com valor padrão: imóveis existentes continuam como estão.
-- As políticas e o gatilho de perfis (0008) já valem para as colunas novas.

alter table properties add column if not exists comodidades text[] not null default '{}';
alter table properties drop constraint if exists properties_comodidades_formato;
alter table properties add constraint properties_comodidades_formato check (
  cardinality(comodidades) <= 60
  and array_to_string(comodidades, ',') ~ '^([a-z0-9_]{1,40}(,|$))*$'
);
create index if not exists properties_comodidades_idx on properties using gin (comodidades);

-- O valor de iptu já existia sem dizer se era por ano ou por mês; o comum nos anúncios é o valor anual
alter table properties add column if not exists iptu_periodo text not null default 'anual';
alter table properties drop constraint if exists properties_iptu_periodo_check;
alter table properties add constraint properties_iptu_periodo_check check (iptu_periodo in ('anual', 'mensal'));
