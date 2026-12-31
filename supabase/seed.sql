-- Dados de demonstração: acesse http://acme.localhost:3000
with t as (
  insert into tenants (nome, slug, whatsapp) values ('Acme Imóveis', 'acme', '5543999999999') returning id
), d as (
  insert into tenant_domains (domain, tenant_id, principal, verificado)
  select 'acme.localhost:3000', id, true, true from t
)
insert into properties (tenant_id, slug, titulo, descricao, finalidade, tipo, status, preco, quartos, banheiros, vagas, area_m2, bairro, cidade, uf, condominio, iptu, comodidades)
select id, 'apto-centro-2q', 'Apartamento 2 quartos no Centro', 'Apartamento reformado, próximo a comércio e transporte.', 'venda'::finalidade, 'apartamento'::tipo_imovel, 'publicado'::status_imovel, 420000, 2, 1, 1, 68, 'Centro', 'Londrina', 'PR', 480, 1200, '{varanda,piscina,playground,elevador,portaria_24h}'::text[] from t
union all
select id, 'casa-gleba-palhano', 'Casa com quintal na Gleba Palhano', 'Casa térrea com 3 quartos e área gourmet.', 'locacao'::finalidade, 'casa'::tipo_imovel, 'publicado'::status_imovel, 4800, 3, 2, 2, 140, 'Gleba Palhano', 'Londrina', 'PR', null, 2400, '{churrasqueira,quintal,aceita_pets}'::text[] from t;
