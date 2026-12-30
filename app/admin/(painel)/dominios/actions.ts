"use server";
import { resolve4, resolveCname } from "dns/promises";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirAdmin } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";
import { vercelAddDomain, vercelRemoveDomain } from "@/lib/vercel";

const limpar = (d: string) => d.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/?#].*$/, "");
const valido = (d: string) => /^(?!-)([a-z0-9-]{1,63}\.)+[a-z]{2,}$/.test(d);
function volta(q: string): never {
  revalidatePath("/admin/dominios");
  redirect(`/admin/dominios?${q}`);
}

export async function adicionarDominio(formData: FormData) {
  const { supabase, tenant } = await exigirAdmin();
  const dominio = limpar(String(formData.get("dominio") ?? ""));
  const plataforma = (process.env.PLATFORM_HOSTS ?? "").split(",").map((h) => h.trim().toLowerCase());
  if (!valido(dominio) || plataforma.includes(dominio)) volta("erro=invalido");
  const { error } = await supabase.from("tenant_domains").insert({ domain: dominio, tenant_id: tenant.id });
  if (error) volta("erro=existe");
  await vercelAddDomain(dominio);
  volta("ok=adicionado");
}

export async function verificarDominio(formData: FormData) {
  const { supabase, tenant } = await exigirAdmin();
  const dominio = String(formData.get("dominio"));
  const { data: d } = await supabase.from("tenant_domains").select("domain").eq("domain", dominio).eq("tenant_id", tenant.id).maybeSingle();
  if (!d) volta("erro=invalido");

  const alvo = (process.env.CNAME_TARGET ?? "cname.vercel-dns.com").toLowerCase();
  const ip = process.env.A_TARGET ?? "76.76.21.21";
  let ok = false;
  // A Vercel também recomenda um CNAME por projeto (xxxx.vercel-dns-017.com) e IPs novos
  const naVercel = alvo.endsWith(".vercel-dns.com");
  const cnameAceito = (c: string) => c === alvo || (naVercel && /\.vercel-dns(-\d+)?\.com$/.test(c));
  const ips = naVercel ? [ip, "76.76.21.21", "216.198.79.1", "216.198.79.65", "64.29.17.1"] : [ip];
  try { ok = (await resolveCname(dominio)).some((c) => cnameAceito(c.replace(/\.$/, "").toLowerCase())); } catch {}
  if (!ok) { try { ok = (await resolve4(dominio)).some((r) => ips.includes(r)); } catch {} }
  if (!ok) volta("erro=dns");

  const svc = serviceClient();
  await svc.from("tenant_domains").update({ verificado: true }).eq("domain", dominio).eq("tenant_id", tenant.id);
  const { count } = await svc.from("tenant_domains").select("domain", { count: "exact", head: true }).eq("tenant_id", tenant.id).eq("principal", true);
  if (!count) await svc.from("tenant_domains").update({ principal: true }).eq("domain", dominio);
  volta("ok=verificado");
}

export async function tornarPrincipal(formData: FormData) {
  const { tenant } = await exigirAdmin();
  const dominio = String(formData.get("dominio"));
  const svc = serviceClient();
  const { data: d } = await svc.from("tenant_domains").select("domain").eq("domain", dominio).eq("tenant_id", tenant.id).eq("verificado", true).maybeSingle();
  if (!d) volta("erro=invalido");
  await svc.from("tenant_domains").update({ principal: false }).eq("tenant_id", tenant.id);
  await svc.from("tenant_domains").update({ principal: true }).eq("domain", dominio);
  volta("ok=principal");
}

export async function removerDominio(formData: FormData) {
  const { supabase, tenant } = await exigirAdmin();
  const dominio = String(formData.get("dominio"));
  await supabase.from("tenant_domains").delete().eq("domain", dominio).eq("tenant_id", tenant.id);
  await vercelRemoveDomain(dominio);
  volta("ok=removido");
}
