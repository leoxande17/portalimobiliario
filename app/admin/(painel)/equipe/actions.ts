"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";
import { lerDadosMembro, lerPapel, vincularPorEmail } from "@/lib/convite";

function volta(q: string): never {
  revalidatePath("/admin/equipe");
  redirect(`/admin/equipe?${q}`);
}

export async function convidarMembro(formData: FormData) {
  const { tenant } = await exigirAdmin();
  const r = await vincularPorEmail(tenant.id, String(formData.get("email") ?? ""), lerPapel(formData.get("papel")), lerDadosMembro(formData));
  volta(r === "ok" ? "ok=convidado" : `erro=${r}`);
}

export async function atualizarMembro(formData: FormData) {
  const { tenant, user } = await exigirAdmin();
  const uid = String(formData.get("user_id") ?? "");
  const papel = lerPapel(formData.get("papel"));
  const ativo = formData.get("ativo") !== "nao";
  // Ninguém tira o próprio acesso de administrador: a imobiliária nunca fica sem administrador
  if (uid === user.id && (papel !== "admin" || !ativo)) redirect(`/admin/equipe/${uid}?erro=voce`);
  const svc = serviceClient();
  const { data, error } = await svc.from("memberships").update({ ...lerDadosMembro(formData), papel, ativo })
    .eq("user_id", uid).eq("tenant_id", tenant.id).select("user_id");
  if (error || !data?.length) redirect(`/admin/equipe/${uid}?erro=salvar`);
  volta("ok=atualizado");
}

export async function removerMembro(formData: FormData) {
  const { tenant, user } = await exigirAdmin();
  const uid = String(formData.get("user_id"));
  if (uid === user.id) volta("erro=voce");
  const svc = serviceClient();
  // Os imóveis dele voltam a ser da imobiliária (sem responsável)
  await svc.from("properties").update({ responsavel_id: null }).eq("tenant_id", tenant.id).eq("responsavel_id", uid);
  await svc.from("memberships").delete().eq("user_id", uid).eq("tenant_id", tenant.id);
  volta("ok=removido");
}
