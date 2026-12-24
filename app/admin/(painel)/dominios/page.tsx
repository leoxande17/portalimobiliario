import { exigirAdmin } from "@/lib/admin";
import { adicionarDominio, removerDominio, tornarPrincipal, verificarDominio } from "./actions";

const msgs: Record<string, string> = {
  "ok=adicionado": "Domínio cadastrado. Configure o DNS e clique em Verificar.",
  "ok=verificado": "Domínio verificado. Já está no ar.",
  "ok=principal": "Domínio principal atualizado.",
  "ok=removido": "Domínio removido.",
  "erro=invalido": "Domínio inválido.",
  "erro=existe": "Este domínio já está cadastrado.",
  "erro=dns": "O DNS ainda não aponta para a plataforma. A propagação pode levar de minutos a algumas horas.",
};

export default async function Dominios({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const aviso = msgs[sp.ok ? `ok=${sp.ok}` : sp.erro ? `erro=${sp.erro}` : ""];
  const { supabase, tenant } = await exigirAdmin();
  const { data: dominios } = await supabase.from("tenant_domains").select("domain,principal,verificado").eq("tenant_id", tenant.id).order("domain");
  const cname = process.env.CNAME_TARGET ?? "cname.vercel-dns.com";
  const ip = process.env.A_TARGET ?? "76.76.21.21";

  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Domínios</h1>
      {aviso && <p role={sp.erro ? "alert" : "status"} style={{ color: sp.erro ? "#a32" : undefined }}>{aviso}</p>}

      <form action={adicionarDominio} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="campo" name="dominio" placeholder="www.suaimobiliaria.com.br" required style={{ minWidth: 280 }} />
        <button className="btn">Adicionar domínio</button>
      </form>
      <p className="meta">No painel do seu provedor de domínio, crie um registro <b>CNAME</b> apontando para <code>{cname}</code>. Para domínio raiz (sem www), use um registro <b>A</b> com o valor <code>{ip}</code>. Depois clique em Verificar.</p>

      {!dominios?.length ? <p className="meta">Nenhum domínio cadastrado.</p> : (
        <table className="tabela">
          <thead><tr><th>Domínio</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            {dominios.map((d) => (
              <tr key={d.domain}>
                <td>{d.domain}</td>
                <td>{d.verificado ? (d.principal ? "Verificado · principal" : "Verificado") : "Aguardando DNS"}</td>
                <td style={{ display: "flex", gap: 12 }}>
                  {!d.verificado && <form action={verificarDominio}><input type="hidden" name="dominio" value={d.domain} /><button className="btn">Verificar</button></form>}
                  {d.verificado && !d.principal && <form action={tornarPrincipal}><input type="hidden" name="dominio" value={d.domain} /><button className="meta" style={{ background: "none", border: 0, cursor: "pointer" }}>Tornar principal</button></form>}
                  <form action={removerDominio}><input type="hidden" name="dominio" value={d.domain} /><button className="meta" style={{ background: "none", border: 0, cursor: "pointer", color: "#a32" }}>Remover</button></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
