import "server-only";
import { serviceClient } from "./supabase/admin";
import type { Papel } from "./admin";

export type DadosMembro = { nome: string | null; telefone: string | null; creci: string | null };

const texto = (v: FormDataEntryValue | null, max: number) => String(v ?? "").trim().slice(0, max) || null;

export function lerDadosMembro(formData: FormData): DadosMembro {
  return { nome: texto(formData.get("nome"), 120), telefone: texto(formData.get("telefone"), 30), creci: texto(formData.get("creci"), 30) };
}

export function lerPapel(v: FormDataEntryValue | null): Papel {
  return v === "admin" || v === "gerente" ? v : "corretor";
}

// Convida (ou reaproveita) o usuário e o vincula à imobiliária. Um usuário pertence a uma só imobiliária.
export async function vincularPorEmail(tenantId: string, emailBruto: string, papel: Papel, dados: DadosMembro):
  Promise<"ok" | "email" | "convite" | "outra"> {
  const email = emailBruto.trim().toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email) || email.length > 160) return "email";
  const svc = serviceClient();
  const { data: existente } = await svc.rpc("admin_user_id_by_email", { e: email });
  let uid = existente as string | null;
  if (!uid) {
    const { data, error } = await svc.auth.admin.inviteUserByEmail(email);
    if (error || !data.user) return "convite";
    uid = data.user.id;
  }
  const { data: outras } = await svc.from("memberships").select("tenant_id").eq("user_id", uid).neq("tenant_id", tenantId);
  if (outras?.length) return "outra";
  const { error } = await svc.from("memberships").upsert({ user_id: uid, tenant_id: tenantId, papel, ativo: true, ...dados }, { onConflict: "user_id,tenant_id" });
  return error ? "convite" : "ok";
}
