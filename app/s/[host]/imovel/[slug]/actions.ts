"use server";
import { supabase } from "@/lib/supabase";

export type EstadoLead = { ok?: boolean; erro?: string };

export async function enviarLead(_: EstadoLead, formData: FormData): Promise<EstadoLead> {
  const campo = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const nome = campo("nome", 120);
  const telefone = campo("telefone", 30);
  if (!nome || telefone.replace(/\D/g, "").length < 8) return { erro: "Informe seu nome e um telefone válido." };
  const { error } = await supabase.from("leads").insert({
    tenant_id: formData.get("tenant_id"),
    property_id: formData.get("property_id"),
    nome, telefone,
    email: campo("email", 160) || null,
    mensagem: campo("mensagem", 2000) || null,
  });
  return error ? { erro: "Não foi possível enviar agora. Tente novamente." } : { ok: true };
}
