import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { createClient } from "./supabase/server";

export type Permissao = "imoveis_ver_todos" | "imoveis_publicar" | "imoveis_excluir" | "imoveis_atribuir" | "contatos_ver_todos";
export type Papel = "admin" | "gerente" | "corretor";

export const PERMISSOES: Permissao[] = ["imoveis_ver_todos", "imoveis_publicar", "imoveis_excluir", "imoveis_atribuir", "contatos_ver_todos"];
export const papelLabel: Record<Papel, string> = { admin: "Administrador", gerente: "Gerente", corretor: "Corretor" };
export const permissaoLabel: Record<Permissao, string> = {
  imoveis_ver_todos: "Ver e editar os imóveis de toda a imobiliária",
  imoveis_publicar: "Publicar imóveis no site",
  imoveis_excluir: "Excluir imóveis",
  imoveis_atribuir: "Escolher o corretor responsável pelo imóvel",
  contatos_ver_todos: "Ver os contatos de toda a imobiliária",
};
// Igual a permissao_padrao() no banco (migração 0008)
export const permissaoPadrao = (papel: Papel, p: Permissao) => papel !== "corretor" || p === "imoveis_publicar";

type Cliente = Awaited<ReturnType<typeof createClient>>;
export async function ehAdminPlataforma(supabase: Cliente) {
  const { data } = await supabase.rpc("is_platform_admin");
  return data === true;
}

// Imobiliária que o organizador da plataforma abriu para trabalhar (escolhida em /admin/plataforma).
// É só uma escolha de tela: quem pode o quê continua sendo decidido no banco (is_platform_admin).
export const COOKIE_IMOBILIARIA = "plataforma_imobiliaria";

export async function getContext() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const [{ data: m }, plataforma] = await Promise.all([
    supabase.from("memberships").select("papel, ativo, tenants(id,nome,slug,ativo)").eq("user_id", user.id).limit(1).maybeSingle(),
    ehAdminPlataforma(supabase),
  ]);
  let tenant = m?.tenants as unknown as { id: string; nome: string; slug: string; ativo: boolean } | null | undefined;
  let papel = m?.papel as Papel;
  if (plataforma) {
    // O organizador não tem "a sua" imobiliária: entra na plataforma e abre a que quiser
    const escolhida = (await cookies()).get(COOKIE_IMOBILIARIA)?.value ?? "";
    const { data: t } = /^[0-9a-f-]{36}$/i.test(escolhida)
      ? await supabase.from("tenants").select("id,nome,slug,ativo").eq("id", escolhida).maybeSingle()
      : { data: null };
    if (!t) redirect("/admin/plataforma");
    tenant = t; papel = "admin";
  } else if (!m || !m.ativo || !tenant || !tenant.ativo) {
    redirect(`/admin/login?erro=${!m ? "semacesso" : !m.ativo ? "inativo" : "imobiliaria"}`);
  }
  const { data: perms } = await supabase.rpc("minhas_permissoes", { t: tenant!.id });
  const permissoes = new Set((perms as Permissao[] | null) ?? []);
  return { supabase, user, tenant: tenant!, papel, plataforma, pode: (p: Permissao) => permissoes.has(p) };
}

// Para telas e ações restritas a administradores da imobiliária
export async function exigirAdmin() {
  const ctx = await getContext();
  if (ctx.papel !== "admin") redirect("/admin?erro=permissao");
  return ctx;
}

// Para a área da plataforma (cadastro de imobiliárias)
export async function exigirPlataforma() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  if (!(await ehAdminPlataforma(supabase))) redirect("/admin?erro=permissao");
  return { supabase, user };
}
