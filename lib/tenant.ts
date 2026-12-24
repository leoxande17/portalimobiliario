import { cache } from "react";
import { supabase } from "./supabase";

export type Tenant = {
  id: string; nome: string; slug: string; logo_url: string | null;
  cor_primaria: string; whatsapp: string | null; email_contato: string | null;
  dominio_principal: string;
};

// Só domínios verificados resolvem um tenant
export const getTenantByHost = cache(async (rawHost: string): Promise<Tenant | null> => {
  const host = decodeURIComponent(rawHost).toLowerCase();
  const { data } = await supabase
    .from("tenant_domains")
    .select("tenants!inner(id,nome,slug,logo_url,cor_primaria,whatsapp,email_contato,ativo)")
    .eq("domain", host).eq("verificado", true).eq("tenants.ativo", true)
    .maybeSingle();
  const tenant = data?.tenants as unknown as Omit<Tenant, "dominio_principal"> | undefined;
  if (!tenant) return null;

  const { data: p } = await supabase
    .from("tenant_domains").select("domain")
    .eq("tenant_id", tenant.id).eq("principal", true).eq("verificado", true).maybeSingle();
  return { ...tenant, dominio_principal: p?.domain ?? host };
});
