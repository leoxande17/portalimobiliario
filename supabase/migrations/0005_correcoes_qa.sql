-- 0004 criou uma segunda relação imóvel->fotos e a API passou a falhar (PGRST201). A FK composta já cobre a antiga.
alter table property_images drop constraint property_images_property_id_fkey;

-- Fotos de rascunhos e arquivados deixam de ser visíveis ao público
drop policy "fotos: leitura pública" on property_images;
create policy "fotos: público vê de publicados" on property_images for select
  using (exists (select 1 from properties p where p.id = property_id and p.status = 'publicado'));

-- O contato só pode apontar para um imóvel da própria imobiliária
drop policy "leads: qualquer visitante envia" on leads;
create policy "leads: qualquer visitante envia" on leads for insert
  with check (
    exists (select 1 from tenants t where t.id = leads.tenant_id and t.ativo)
    and (leads.property_id is null or exists (select 1 from properties p where p.id = leads.property_id and p.tenant_id = leads.tenant_id))
  );
