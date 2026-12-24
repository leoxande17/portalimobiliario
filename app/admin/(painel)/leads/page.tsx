import { getContext } from "@/lib/admin";

export default async function Leads() {
  const { supabase, tenant } = await getContext();
  const { data: leads } = await supabase
    .from("leads").select("id,nome,email,telefone,mensagem,created_at,properties(titulo)")
    .eq("tenant_id", tenant.id).order("created_at", { ascending: false }).limit(100);

  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Contatos recebidos</h1>
      {!leads?.length ? <p className="meta">Nenhum contato recebido ainda.</p> : (
        <table className="tabela">
          <thead><tr><th>Data</th><th>Nome</th><th>Telefone</th><th>E-mail</th><th>Imóvel</th><th>Mensagem</th></tr></thead>
          <tbody>
            {leads.map((l) => (
              <tr key={l.id}>
                <td>{new Date(l.created_at).toLocaleDateString("pt-BR")}</td>
                <td>{l.nome}</td><td>{l.telefone}</td><td>{l.email}</td>
                <td>{(l.properties as unknown as { titulo: string } | null)?.titulo}</td>
                <td>{l.mensagem}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
