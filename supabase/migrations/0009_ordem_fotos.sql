-- Ordem das fotos e capa escolhidas no painel.
-- A capa continua sendo a foto de menor "ordem" (a primeira), então as fotos que já existem
-- mantêm a capa atual sem nenhuma mudança nos dados. Migração só aditiva.

-- Grava a nova ordem de todas as fotos de um imóvel de uma vez (numa só transação).
-- Roda com as permissões de quem chama: a política "fotos: quem edita o imóvel gerencia"
-- continua valendo, e a função recusa antes se a pessoa não pode editar o imóvel.
create or replace function reordenar_fotos(pid uuid, ids uuid[]) returns void
language plpgsql security invoker set search_path = public as $$
declare atuais uuid[];
begin
  if not pode_editar_imovel(pid) then
    raise exception 'perfil sem permissão para editar este imóvel' using errcode = '42501';
  end if;
  select coalesce(array_agg(id order by id), '{}') into atuais from property_images where property_id = pid;
  -- A lista tem de trazer exatamente as fotos do imóvel, cada uma uma vez
  if coalesce(array_length(ids, 1), 0) <> coalesce(array_length(atuais, 1), 0)
     or (select coalesce(array_agg(x order by x), '{}') from (select distinct unnest(ids) x) s) <> atuais then
    raise exception 'a lista de fotos mudou; recarregue a página' using errcode = '22023';
  end if;
  update property_images set ordem = array_position(ids, id) - 1
   where property_id = pid and ordem is distinct from array_position(ids, id) - 1;
end $$;

revoke all on function reordenar_fotos(uuid, uuid[]) from public, anon;
grant execute on function reordenar_fotos(uuid, uuid[]) to authenticated;
