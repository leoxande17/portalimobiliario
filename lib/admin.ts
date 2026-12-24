import { redirect } from "next/navigation";
import { createClient } from "./supabase/server";

export async function getContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const { data: m } = await supabase
    .from("memberships").select("papel, tenants(id,nome,slug)")
    .eq("user_id", user.id).limit(1).maybeSingle();
  if (!m) redirect("/admin/login?erro=semacesso");
  const tenant = m.tenants as unknown as { id: string; nome: string; slug: string };
  return { supabase, user, tenant, papel: m.papel as string };
}

// Para telas e ações restritas a administradores da imobiliária
export async function exigirAdmin() {
  const ctx = await getContext();
  if (ctx.papel !== "admin") redirect("/admin?erro=permissao");
  return ctx;
}
