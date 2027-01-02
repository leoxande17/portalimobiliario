-- Mapa no anúncio: a imobiliária escolhe se mostra o ponto exato, só a região ou nada.
-- As colunas lat/lng já existiam (0001) e estavam vazias; aqui só ganham limites válidos.
-- Só acrescenta: imóveis existentes ficam sem mapa ('oculto') até alguém escolher.

alter table properties add column if not exists mapa text not null default 'oculto';
alter table properties drop constraint if exists properties_mapa_check;
alter table properties add constraint properties_mapa_check check (mapa in ('oculto', 'exato', 'aproximado'));

alter table properties drop constraint if exists properties_coordenadas_check;
alter table properties add constraint properties_coordenadas_check check (
  (lat is null) = (lng is null)
  and (lat is null or (lat between -90 and 90 and lng between -180 and 180))
);
