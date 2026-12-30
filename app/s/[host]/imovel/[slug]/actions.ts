"use server";
import { headers } from "next/headers";
import { supabase } from "@/lib/supabase";
import { getTenantByHost } from "@/lib/tenant";

export type EstadoLead = { ok?: boolean; erro?: string };

export async function enviarLead(_: EstadoLead, formData: FormData): Promise<EstadoLead> {
  // Campo isca preenchido: provavelmente robô. Responde como sucesso e não grava nada.
  if (String(formData.get("site") ?? "").trim()) return { ok: true };

  const campo = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const nome = campo("nome", 120);
  const telefone = campo("telefone", 30);
  if (!nome || telefone.replace(/\D/g, "").length < 8) return { erro: "Informe seu nome e um telefone válido." };

  // A imobiliária vem do domínio do site, não do formulário
  const tenant = await getTenantByHost((await headers()).get("host") ?? "");
  if (!tenant) return { erro: "Não foi possível enviar agora. Tente novamente." };
  const propertyId = campo("property_id", 40);
  const { data: imovel } = await supabase.from("properties").select("id")
    .eq("id", propertyId).eq("tenant_id", tenant.id).eq("status", "publicado").maybeSingle();
  if (!imovel) return { erro: "Este imóvel não está mais disponível." };

  const { error } = await supabase.from("leads").insert({
    tenant_id: tenant.id,
    property_id: imovel.id,
    nome, telefone,
    email: campo("email", 160) || null,
    mensagem: campo("mensagem", 2000) || null,
  });
  return error ? { erro: "Não foi possível enviar agora. Tente novamente." } : { ok: true };
}
