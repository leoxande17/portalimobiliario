"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirPlataforma } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";
import { lerDadosMembro, vincularPorEmail } from "@/lib/convite";
import { dominioBase, slugify, slugValido } from "@/lib/subdominio";
import { vercelAddDomain } from "@/lib/vercel";

// Todas as ações conferem antes, no banco, que quem chama é administrador da plataforma (is_platform_admin)
// e só então usam a service role.

export async function criarImobiliaria(formData: FormData) {
  await exigirPlataforma();
  const nome = String(formData.get("nome") ?? "").trim().slice(0, 120);
  const slug = slugify(String(formData.get("slug") ?? "").trim() || nome);
  const email = String(formData.get("email") ?? "");
  if (!nome) redirect("/admin/plataforma?erro=nome");
  if (!slugValido(slug)) redirect("/admin/plataforma?erro=slug");

  const svc = serviceClient();
  const dominio = `${slug}.${dominioBase()}`;
  const { data: livre } = await svc.from("tenant_domains").select("domain").eq("domain", dominio).maybeSingle();
  if (livre) redirect("/admin/plataforma?erro=existe");
  const { data: t, error } = await svc.from("tenants").insert({ nome, slug }).select("id").single();
  if (error || !t) redirect(`/admin/plataforma?erro=${error?.code === "23505" ? "existe" : "salvar"}`);
  // Subdomínio da plataforma: já nasce verificado e principal (o domínio base é da própria plataforma)
  await svc.from("tenant_domains").insert({ domain: dominio, tenant_id: t.id, principal: true, verificado: true });
  await vercelAddDomain(dominio);

  if (email.trim()) {
    const r = await vincularPorEmail(t.id, email, "admin", { nome: String(formData.get("nome_admin") ?? "").trim().slice(0, 120) || null, telefone: null, creci: null });
    if (r !== "ok") redirect(`/admin/plataforma/${t.id}?erro=${r}&criada=1`);
  }
  revalidatePath("/admin/plataforma");
  redirect(`/admin/plataforma/${t.id}?ok=criada`);
}

export async function salvarImobiliaria(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const nome = String(formData.get("nome") ?? "").trim().slice(0, 120);
  if (!nome) redirect(`/admin/plataforma/${id}?erro=nome`);
  const ativo = formData.get("ativo") !== "nao";
  const { error } = await serviceClient().from("tenants").update({ nome, ativo }).eq("id", id);
  revalidatePath("/admin/plataforma");
  redirect(`/admin/plataforma/${id}?${error ? "erro=salvar" : "ok=salva"}`);
}

export async function alternarImobiliaria(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const ativo = formData.get("ativo") === "sim";
  await serviceClient().from("tenants").update({ ativo }).eq("id", id);
  revalidatePath("/admin/plataforma");
  redirect(`/admin/plataforma?ok=${ativo ? "ativada" : "desativada"}`);
}

export async function convidarAdministrador(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const { data: t } = await serviceClient().from("tenants").select("id").eq("id", id).maybeSingle();
  if (!t) redirect("/admin/plataforma?erro=salvar");
  const r = await vincularPorEmail(id, String(formData.get("email") ?? ""), "admin", lerDadosMembro(formData));
  revalidatePath(`/admin/plataforma/${id}`);
  redirect(`/admin/plataforma/${id}?${r === "ok" ? "ok=convidado" : `erro=${r}`}`);
}
