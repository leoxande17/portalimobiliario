"use server";
import { supabase } from "@/lib/supabase";

export async function enviarLead(formData: FormData) {
  const nome = String(formData.get("nome") ?? "").trim();
  const contato = String(formData.get("telefone") ?? "").trim();
  if (!nome || !contato) return;
  await supabase.from("leads").insert({
    tenant_id: formData.get("tenant_id"),
    property_id: formData.get("property_id"),
    nome,
    email: String(formData.get("email") ?? "") || null,
    telefone: contato,
    mensagem: String(formData.get("mensagem") ?? "") || null,
  });
}
