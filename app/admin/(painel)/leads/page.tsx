import Link from "next/link";
import type { Metadata } from "next";
import { getContext } from "@/lib/admin";
import { foneBR, waLink } from "@/lib/format";

export const metadata: Metadata = { title: "Contatos" };

type Lead = { id: string; nome: string; email: string | null; telefone: string | null; mensagem: string | null; created_at: string; property_id: string | null; properties: { titulo: string } | null };

export default async function Leads() {
  const { supabase, tenant } = await getContext();
  const { data } = await supabase
    .from("leads").select("id,nome,email,telefone,mensagem,created_at,property_id,properties(titulo)")
    .eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(100);
  const leads = data as unknown as Lead[] | null;
  const quando = (d: string) => new Date(d).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short", timeZone: "America/Sao_Paulo" });

  return (
    <>
      <div className="titulo-tela"><h1>Contatos recebidos</h1></div>
      {!leads?.length ? (
        <p className="meta">Nenhum contato ainda. Eles aparecem aqui quando um visitante usa o formulário de um anúncio.</p>
      ) : (
        <table className="tabela cartoes">
          <thead><tr><th>Recebido</th><th>Nome</th><th>Contato</th><th>Imóvel</th><th>Mensagem</th></tr></thead>
          <tbody>
            {leads.map((l) => {
              const wa = waLink(l.telefone, `Olá, ${l.nome}! Recebemos seu contato${l.properties ? ` sobre o imóvel "${l.properties.titulo}"` : ""}.`);
              return (
                <tr key={l.id}>
                  <td data-rotulo="Recebido" style={{ whiteSpace: "nowrap" }}>{quando(l.created_at)}</td>
                  <td><b>{l.nome}</b></td>
                  <td>
                    <div className="contato-acoes">
                      {l.telefone && <a href={`tel:${l.telefone.replace(/[^\d+]/g, "")}`}>{foneBR(l.telefone)}</a>}
                      {wa && <a href={wa} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                      {l.email && <a href={`mailto:${l.email}`}>{l.email}</a>}
                    </div>
                  </td>
                  <td data-rotulo="Imóvel">{l.property_id && l.properties ? <Link href={`/admin/imoveis/${l.property_id}`}>{l.properties.titulo}</Link> : "—"}</td>
                  <td data-rotulo="Mensagem" style={{ whiteSpace: "pre-line" }}>{l.mensagem || "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </>
  );
}
