import Link from "next/link";
import { getContext } from "@/lib/admin";
import { brl, finalidadeLabel } from "@/lib/format";

export default async function Imoveis({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const { supabase, tenant } = await getContext();
  const { data: imoveis } = await supabase
    .from("properties").select("id,titulo,finalidade,tipo,status,preco,bairro,cidade")
    .eq("tenant_id", tenant.id).order("created_at", { ascending: false });

  return (
    <>
      {erro === "permissao" && <p role="alert" style={{ color: "#a32" }}>Você não tem permissão para acessar essa tela.</p>}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "28px 0" }}>
        <h1 style={{ margin: 0 }}>Imóveis</h1>
        <Link href="/admin/imoveis/novo" className="btn">Cadastrar imóvel</Link>
      </div>
      {!imoveis?.length ? <p className="meta">Nenhum imóvel cadastrado ainda. Comece cadastrando o primeiro.</p> : (
        <table className="tabela">
          <thead><tr><th>Título</th><th>Finalidade</th><th>Preço</th><th>Local</th><th>Situação</th></tr></thead>
          <tbody>
            {imoveis.map((i) => (
              <tr key={i.id}>
                <td><Link href={`/admin/imoveis/${i.id}`}>{i.titulo}</Link></td>
                <td>{finalidadeLabel[i.finalidade as keyof typeof finalidadeLabel]}</td>
                <td>{brl(i.preco)}</td>
                <td>{[i.bairro, i.cidade].filter(Boolean).join(", ")}</td>
                <td>{i.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
