import type { Metadata } from "next";
import { exigirAdmin, PERMISSOES, permissaoLabel, permissaoPadrao, type Papel, type Permissao } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { restaurarPadrao, salvarPerfis } from "./actions";

export const metadata: Metadata = { title: "Perfis" };

export default async function Perfis({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { supabase, tenant } = await exigirAdmin();
  const { data } = await supabase.from("role_permissions").select("papel,permissao,permitido").eq("tenant_id", tenant.id);
  const salvo = new Map((data ?? []).map((r) => [`${r.papel}:${r.permissao}`, r.permitido as boolean]));
  const vale = (papel: Papel, p: Permissao) => salvo.get(`${papel}:${p}`) ?? permissaoPadrao(papel, p);

  return (
    <>
      <div className="titulo-tela"><h1>Perfis e permissões</h1></div>
      {ok && <Aviso tipo="ok">{ok === "padrao" ? "Permissões voltaram ao padrão." : "Permissões salvas."}</Aviso>}
      {erro && <Aviso tipo="erro">Não foi possível salvar as permissões. Tente novamente.</Aviso>}
      <p className="meta">Administradores podem tudo na imobiliária, inclusive marca, domínios, equipe e perfis. Aqui você define o que Gerentes e Corretores podem fazer. Quem não vê todos os imóveis trabalha só com os imóveis em que é o corretor responsável e os contatos deles.</p>
      <form action={salvarPerfis}>
        <table className="tabela matriz">
          <thead><tr><th>Permissão</th><th>Gerente</th><th>Corretor</th></tr></thead>
          <tbody>
            {PERMISSOES.map((p) => (
              <tr key={p}>
                <td>{permissaoLabel[p]}</td>
                {(["gerente", "corretor"] as const).map((papel) => (
                  <td key={papel}>
                    <input type="checkbox" name={`${papel}:${p}`} defaultChecked={vale(papel, p)} aria-label={`${permissaoLabel[p]}: ${papel === "gerente" ? "Gerente" : "Corretor"}`} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p style={{ marginTop: 20 }}><BotaoEnviar>Salvar permissões</BotaoEnviar></p>
      </form>
      <form action={restaurarPadrao}><button className="link-discreto">Voltar ao padrão</button></form>
    </>
  );
}
