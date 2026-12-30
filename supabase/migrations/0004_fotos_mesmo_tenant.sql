-- A foto precisa pertencer à mesma imobiliária do imóvel
alter table properties add constraint properties_id_tenant_key unique (id, tenant_id);
alter table property_images
  add constraint property_images_mesmo_tenant
  foreign key (property_id, tenant_id) references properties (id, tenant_id) on delete cascade;
