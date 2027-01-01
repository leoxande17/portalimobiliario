import "server-only";
import { serviceClient } from "./supabase/admin";
import type { Papel } from "./admin";
import { origemPlataforma } from "./plataforma";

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
    const { data, error } = await svc.auth.admin.inviteUserByEmail(email, { redirectTo: await destinoDosEmails() });
    if (error || !data.user) return "convite";
    uid = data.user.id;
  }
  const { data: outras } = await svc.from("memberships").select("tenant_id").eq("user_id", uid).neq("tenant_id", tenantId);
  if (outras?.length) return "outra";
  const { error } = await svc.from("memberships").upsert({ user_id: uid, tenant_id: tenantId, papel, ativo: true, ...dados }, { onConflict: "user_id,tenant_id" });
  return error ? "convite" : "ok";
}

// Para onde os links dos e-mails do Supabase voltam. /auth/callback entende os dois formatos de link
// (token_hash na URL ou tokens no # depois do endereço), então o convite funciona com ou sem o template personalizado.
export async function destinoDosEmails() {
  return `${await origemPlataforma()}/auth/callback`;
}

type Pendente = { email: string; confirmado: boolean };

// Usuário da imobiliária que ainda não entrou nenhuma vez (convite pendente). Fora disso, não gera acesso:
// o organizador não deve conseguir entrar na conta de quem já usa o painel.
async function usuarioPendente(tenantId: string, uid: string): Promise<Pendente | null> {
  if (!/^[0-9a-f-]{36}$/i.test(tenantId) || !/^[0-9a-f-]{36}$/i.test(uid)) return null;
  const svc = serviceClient();
  const { data: m } = await svc.from("memberships").select("user_id").eq("tenant_id", tenantId).eq("user_id", uid).maybeSingle();
  if (!m) return null;
  const { data, error } = await svc.auth.admin.getUserById(uid);
  const u = data?.user;
  if (error || !u?.email || u.last_sign_in_at) return null;
  return { email: u.email, confirmado: !!u.email_confirmed_at };
}

// Link de primeiro acesso, sem enviar e-mail: o organizador copia e manda por WhatsApp, por exemplo.
// Leva a /auth/entrar, que só valida o link quando a pessoa toca em Continuar (pré-visualização de link não o gasta).
export async function gerarLinkDeAcesso(tenantId: string, uid: string): Promise<{ link: string } | { erro: "pendente" | "gerar" }> {
  const u = await usuarioPendente(tenantId, uid);
  if (!u) return { erro: "pendente" };
  const type = u.confirmado ? "recovery" : "invite";
  const { data, error } = await serviceClient().auth.admin.generateLink({ type, email: u.email });
  const hash = data?.properties?.hashed_token;
  if (error || !hash) return { erro: "gerar" };
  const q = new URLSearchParams({ token_hash: hash, type });
  return { link: `${await origemPlataforma()}/auth/entrar?${q}` };
}

// Reenvia o e-mail de primeiro acesso (convite, ou redefinição de senha se o e-mail já foi confirmado)
export async function reenviarEmailDeAcesso(tenantId: string, uid: string): Promise<"ok" | "pendente" | "enviar"> {
  const u = await usuarioPendente(tenantId, uid);
  if (!u) return "pendente";
  const svc = serviceClient();
  const redirectTo = await destinoDosEmails();
  const { error } = u.confirmado
    ? await svc.auth.resetPasswordForEmail(u.email, { redirectTo })
    : await svc.auth.admin.inviteUserByEmail(u.email, { redirectTo });
  if (error) console.error("reenviar acesso:", error.status, error.code ?? error.message);
  return error ? "enviar" : "ok";
}
