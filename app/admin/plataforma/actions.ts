"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { COOKIE_IMOBILIARIA, exigirPlataforma } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";
import { gerarLinkDeAcesso, lerDadosMembro, lerPapel, reenviarEmailDeAcesso, vincularPorEmail } from "@/lib/convite";
import { dominioBase, slugify, slugValido } from "@/lib/subdominio";
import { vercelAddDomain } from "@/lib/vercel";
import { origemPlataforma } from "@/lib/plataforma";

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

async function imobiliariaExiste(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return false;
  const { data } = await serviceClient().from("tenants").select("id").eq("id", id).maybeSingle();
  return !!data;
}

function voltaImobiliaria(id: string, q: string): never {
  revalidatePath(`/admin/plataforma/${id}`);
  redirect(`/admin/plataforma/${id}?${q}`);
}

// Usuários das imobiliárias: só o organizador da plataforma cria, edita e remove
export async function convidarUsuario(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  if (!(await imobiliariaExiste(id))) redirect("/admin/plataforma?erro=escolha");
  const r = await vincularPorEmail(id, String(formData.get("email") ?? ""), lerPapel(formData.get("papel")), lerDadosMembro(formData));
  voltaImobiliaria(id, r === "ok" ? "ok=convidado" : `erro=${r}`);
}

export async function atualizarUsuario(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const uid = String(formData.get("user_id") ?? "");
  const ativo = formData.get("ativo") !== "nao";
  if (!/^[0-9a-f-]{36}$/i.test(id) || !/^[0-9a-f-]{36}$/i.test(uid)) redirect("/admin/plataforma?erro=salvar");
  const { data, error } = await serviceClient().from("memberships")
    .update({ ...lerDadosMembro(formData), papel: lerPapel(formData.get("papel")), ativo })
    .eq("user_id", uid).eq("tenant_id", id).select("user_id");
  if (error || !data?.length) redirect(`/admin/plataforma/${id}/usuario/${uid}?erro=salvar`);
  voltaImobiliaria(id, "ok=atualizado");
}

// Primeiro acesso de quem ainda não entrou: link para copiar (sem e-mail) ou reenvio do e-mail
export type EstadoLink = { link?: string; erro?: string };
export async function linkDeAcesso(_: EstadoLink, formData: FormData): Promise<EstadoLink> {
  await exigirPlataforma();
  const r = await gerarLinkDeAcesso(String(formData.get("id") ?? ""), String(formData.get("user_id") ?? ""));
  if ("link" in r) return { link: r.link };
  return { erro: r.erro === "pendente" ? "Essa pessoa já entrou no painel. Se esqueceu a senha, ela usa “Esqueci minha senha” no login." : "Não foi possível gerar o link. Tente novamente." };
}

export async function reenviarAcesso(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const uid = String(formData.get("user_id") ?? "");
  const r = await reenviarEmailDeAcesso(id, uid);
  if (r === "pendente") redirect(`/admin/plataforma/${id}?erro=ja_entrou`);
  redirect(`/admin/plataforma/${id}/usuario/${uid}?${r === "ok" ? "ok=reenviado" : "erro=reenviar"}`);
}

export async function removerUsuario(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  const uid = String(formData.get("user_id") ?? "");
  if (!(await imobiliariaExiste(id)) || !/^[0-9a-f-]{36}$/i.test(uid)) redirect("/admin/plataforma?erro=salvar");
  const svc = serviceClient();
  // Os imóveis dele continuam na imobiliária, sem responsável. A conta de acesso não é apagada.
  await svc.from("properties").update({ responsavel_id: null }).eq("tenant_id", id).eq("responsavel_id", uid);
  await svc.from("memberships").delete().eq("user_id", uid).eq("tenant_id", id);
  voltaImobiliaria(id, "ok=removido");
}

// Abre o painel de uma imobiliária (imóveis, contatos, marca, domínios, perfis) para o organizador trabalhar nela
export async function abrirPainel(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  if (!(await imobiliariaExiste(id))) redirect("/admin/plataforma?erro=salvar");
  (await cookies()).set(COOKIE_IMOBILIARIA, id, { httpOnly: true, sameSite: "lax", secure: (await origemPlataforma()).startsWith("https:"), path: "/" });
  redirect("/admin");
}

// Atalho da plataforma: escolhe a imobiliária e abre o cadastro de imóvel dela
export async function novoImovelEm(formData: FormData) {
  await exigirPlataforma();
  const id = String(formData.get("id") ?? "");
  if (!(await imobiliariaExiste(id))) redirect("/admin/plataforma?erro=escolha");
  (await cookies()).set(COOKIE_IMOBILIARIA, id, { httpOnly: true, sameSite: "lax", secure: (await origemPlataforma()).startsWith("https:"), path: "/" });
  redirect("/admin/imoveis/novo");
}
