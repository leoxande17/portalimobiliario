"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirAdmin, PERMISSOES, permissaoPadrao } from "@/lib/admin";

export async function salvarPerfis(formData: FormData) {
  const { supabase, tenant } = await exigirAdmin();
  const linhas = (["gerente", "corretor"] as const).flatMap((papel) =>
    PERMISSOES.map((permissao) => ({ tenant_id: tenant.id, papel, permissao, permitido: formData.get(`${papel}:${permissao}`) === "on" })));
  // Grava com a sessão do administrador: a política do banco confere que ele é administrador desta imobiliária
  const { error } = await supabase.from("role_permissions").upsert(linhas, { onConflict: "tenant_id,papel,permissao" });
  revalidatePath("/admin", "layout");
  redirect(error ? "/admin/perfis?erro=1" : "/admin/perfis?ok=1");
}

export async function restaurarPadrao() {
  const { supabase, tenant } = await exigirAdmin();
  const linhas = (["gerente", "corretor"] as const).flatMap((papel) =>
    PERMISSOES.map((permissao) => ({ tenant_id: tenant.id, papel, permissao, permitido: permissaoPadrao(papel, permissao) })));
  const { error } = await supabase.from("role_permissions").upsert(linhas, { onConflict: "tenant_id,papel,permissao" });
  revalidatePath("/admin", "layout");
  redirect(error ? "/admin/perfis?erro=1" : "/admin/perfis?ok=padrao");
}
