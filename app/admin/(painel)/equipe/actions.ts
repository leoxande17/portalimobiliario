"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";

function volta(q: string): never {
  revalidatePath("/admin/equipe");
  redirect(`/admin/equipe?${q}`);
}

export async function convidarMembro(formData: FormData) {
  const { tenant } = await exigirAdmin();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const papel = formData.get("papel") === "admin" ? "admin" : "corretor";
  if (!/^\S+@\S+\.\S+$/.test(email)) volta("erro=email");

  const svc = serviceClient();
  const { data: existente } = await svc.rpc("admin_user_id_by_email", { e: email });
  let uid = existente as string | null;
  if (!uid) {
    const { data, error } = await svc.auth.admin.inviteUserByEmail(email);
    if (error || !data.user) volta("erro=convite");
    uid = data!.user.id;
  }
  const { data: outras } = await svc.from("memberships").select("tenant_id").eq("user_id", uid).neq("tenant_id", tenant.id);
  if (outras?.length) volta("erro=outra");

  await svc.from("memberships").upsert({ user_id: uid, tenant_id: tenant.id, papel }, { onConflict: "user_id,tenant_id" });
  volta("ok=convidado");
}

export async function removerMembro(formData: FormData) {
  const { tenant, user } = await exigirAdmin();
  const uid = String(formData.get("user_id"));
  if (uid === user.id) volta("erro=voce");
  await serviceClient().from("memberships").delete().eq("user_id", uid).eq("tenant_id", tenant.id);
  volta("ok=removido");
}
