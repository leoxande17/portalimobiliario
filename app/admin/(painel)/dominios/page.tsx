import { exigirAdmin } from "@/lib/admin";
import BotaoEnviar from "@/lib/BotaoEnviar";
import Aviso from "@/lib/Aviso";
import type { Metadata } from "next";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import { adicionarDominio, removerDominio, tornarPrincipal, verificarDominio } from "./actions";

export const metadata: Metadata = { title: "Domínios" };

const msgs: Record<string, string> = {
  "ok=adicionado": "Domínio cadastrado. Configure o DNS e clique em Verificar.",
  "ok=verificado": "Domínio verificado. Já está no ar.",
  "ok=principal": "Domínio principal atualizado.",
  "ok=removido": "Domínio removido.",
  "erro=invalido": "Domínio inválido. Use um domínio seu, como www.suaimobiliaria.com.br (endereços da plataforma não podem ser cadastrados).",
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
      <div className="titulo-tela"><h1>Domínios</h1></div>
      {aviso && <Aviso tipo={sp.erro ? "erro" : "ok"}>{aviso}</Aviso>}

      <form action={adicionarDominio} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label className="oculto" htmlFor="dominio">Domínio</label><input id="dominio" className="campo" name="dominio" placeholder="www.suaimobiliaria.com.br" required style={{ minWidth: 280, flex: "1 1 260px" }} />
        <BotaoEnviar enviando="Adicionando…">Adicionar domínio</BotaoEnviar>
      </form>
      <ol className="meta" style={{ paddingLeft: 20 }}>
        <li>Cadastre o endereço acima.</li>
        <li>No painel onde você comprou o domínio, crie um registro <b>CNAME</b> apontando para <code>{cname}</code>. Para o domínio sem www, use um registro <b>A</b> com o valor <code>{ip}</code>.</li>
        <li>Volte aqui e clique em <b>Verificar</b>. A propagação do DNS pode levar algumas horas.</li>
      </ol>

      {!dominios?.length ? <p className="meta">Nenhum domínio cadastrado.</p> : (
        <table className="tabela cartoes">
          <thead><tr><th>Domínio</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            {dominios.map((d) => (
              <tr key={d.domain}>
                <td><b>{d.domain}</b></td>
                <td>{d.verificado ? <span className="selo selo-publicado">{d.principal ? "No ar · principal" : "No ar"}</span> : <span className="selo selo-rascunho">Aguardando DNS</span>}</td>
                <td style={{ display: "flex", gap: 12, alignItems: "center", flexWrap: "wrap" }}>
                  {!d.verificado && <form action={verificarDominio}><input type="hidden" name="dominio" value={d.domain} /><button className="btn">Verificar</button></form>}
                  {d.verificado && !d.principal && <form action={tornarPrincipal}><input type="hidden" name="dominio" value={d.domain} /><button className="link-discreto">Tornar principal</button></form>}
                  <form action={removerDominio}><input type="hidden" name="dominio" value={d.domain} /><BotaoConfirmar rotulo="Remover" /></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
