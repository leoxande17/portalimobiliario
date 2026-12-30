-- Revisão de segurança (skill seguranca). Nada aqui apaga ou reescreve dados:
-- só restringe permissões e acrescenta limites. Compatível com o código anterior.

-- 1) Fotos e logos: visitantes continuam vendo os arquivos pela URL pública
--    (bucket público), mas não podem mais LISTAR todos os arquivos de todas as
--    imobiliárias. Membros ainda enxergam os da própria imobiliária (necessário para remover).
drop policy if exists "imoveis: leitura pública" on storage.objects;
drop policy if exists "imoveis: membros listam os seus" on storage.objects;
create policy "imoveis: membros listam os seus" on storage.objects for select to authenticated
  using (bucket_id = 'imoveis' and is_member(((storage.foldername(name))[1])::uuid));

-- 2) Só imagens comuns, até 5 MB (SVG pode carregar script e fica de fora)
do $$ begin
  if exists (select 1 from information_schema.columns
              where table_schema = 'storage' and table_name = 'buckets' and column_name = 'file_size_limit') then
    update storage.buckets
       set file_size_limit = 5 * 1024 * 1024,
           allowed_mime_types = array['image/jpeg','image/png','image/webp']
     where id = 'imoveis';
  end if;
end $$;

-- 3) Administradores editam só a marca, não o slug nem o status (ativo) da imobiliária
revoke update on tenants from authenticated, anon;
grant update (nome, logo_url, cor_primaria, whatsapp, email_contato) on tenants to authenticated;

-- 4) Políticas de membros valem só para quem está logado, e as funções de
--    checagem deixam de ser chamáveis por visitantes anônimos
alter policy "imóveis: membros gerenciam" on properties to authenticated;
alter policy "fotos: membros gerenciam" on property_images to authenticated;
alter policy "leads: só membros leem" on leads to authenticated;
alter policy "memberships: ver os próprios" on memberships to authenticated;
alter policy "tenants: admins editam" on tenants to authenticated;
alter policy "domínios: admins cadastram" on tenant_domains to authenticated;
alter policy "domínios: admins removem" on tenant_domains to authenticated;
revoke execute on function is_member(uuid) from public, anon;
revoke execute on function is_admin(uuid) from public, anon;
grant execute on function is_member(uuid) to authenticated, service_role;
grant execute on function is_admin(uuid) to authenticated, service_role;

-- 5) Limites no banco para o formulário de contato (vale também para quem
--    chama a API direto com a chave pública)
alter table leads
  add constraint leads_nome_tam check (char_length(nome) between 1 and 120),
  add constraint leads_telefone_tam check (char_length(telefone) between 8 and 30),
  add constraint leads_email_tam check (email is null or char_length(email) <= 160),
  add constraint leads_mensagem_tam check (mensagem is null or char_length(mensagem) <= 2000);

-- Contato só para imóvel publicado
drop policy if exists "leads: qualquer visitante envia" on leads;
create policy "leads: qualquer visitante envia" on leads for insert
  with check (
    exists (select 1 from tenants t where t.id = leads.tenant_id and t.ativo)
    and (property_id is null or exists (
      select 1 from properties p
       where p.id = leads.property_id and p.tenant_id = leads.tenant_id and p.status = 'publicado'))
  );

-- 6) Endereço das fotos precisa ser http(s)
alter table property_images add constraint property_images_url_http check (url ~* '^https?://');
