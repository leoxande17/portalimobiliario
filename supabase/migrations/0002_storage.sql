alter table property_images add column storage_path text;

insert into storage.buckets (id, name, public) values ('imoveis', 'imoveis', true)
on conflict (id) do nothing;

-- Caminho dos arquivos: {tenant_id}/{property_id}/{arquivo}
create policy "imoveis: leitura pública" on storage.objects for select
  using (bucket_id = 'imoveis');
create policy "imoveis: membros enviam" on storage.objects for insert to authenticated
  with check (bucket_id = 'imoveis' and is_member(((storage.foldername(name))[1])::uuid));
create policy "imoveis: membros atualizam" on storage.objects for update to authenticated
  using (bucket_id = 'imoveis' and is_member(((storage.foldername(name))[1])::uuid));
create policy "imoveis: membros removem" on storage.objects for delete to authenticated
  using (bucket_id = 'imoveis' and is_member(((storage.foldername(name))[1])::uuid));
