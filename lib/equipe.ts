import type { getContext } from "./admin";
import type { OpcaoEquipe } from "@/app/admin/(painel)/imoveis/FormImovel";

type Ctx = Awaited<ReturnType<typeof getContext>>;

// Membros ativos da imobiliária, para escolher o responsável (lista só para quem pode atribuir)
export async function opcoesEquipe(ctx: Ctx): Promise<OpcaoEquipe[] | undefined> {
  if (!ctx.pode("imoveis_atribuir")) return undefined;
  const { data } = await ctx.supabase.rpc("corretores_do_tenant", { t: ctx.tenant.id });
  return ((data as { user_id: string; nome: string }[] | null) ?? []).map((m) => ({ user_id: m.user_id, nome: m.nome }));
}
