import { exigirAdmin } from "@/lib/admin";
import { serviceClient } from "@/lib/supabase/admin";
import { convidarMembro, removerMembro } from "./actions";

const msgs: Record<string, string> = {
  "ok=convidado": "Pronto. Se a pessoa é nova, ela recebeu um e-mail de convite para criar a senha.",
  "ok=removido": "Acesso removido.",
  "erro=email": "E-mail inválido.",
  "erro=convite": "Não foi possível enviar o convite. Tente novamente.",
  "erro=outra": "Este usuário já pertence a outra imobiliária.",
  "erro=voce": "Você não pode remover o seu próprio acesso.",
};

export default async function Equipe({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const aviso = msgs[sp.ok ? `ok=${sp.ok}` : sp.erro ? `erro=${sp.erro}` : ""];
  const { tenant, user } = await exigirAdmin();
  const { data: equipe } = await serviceClient().rpc("equipe_do_tenant", { t: tenant.id });

  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Equipe</h1>
      {aviso && <p role={sp.erro ? "alert" : "status"} style={{ color: sp.erro ? "#a32" : undefined }}>{aviso}</p>}
      <form action={convidarMembro} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <input className="campo" name="email" type="email" placeholder="email@exemplo.com" required style={{ minWidth: 260 }} />
        <select className="campo" name="papel" defaultValue="corretor">
          <option value="corretor">Corretor</option>
          <option value="admin">Administrador</option>
        </select>
        <button className="btn">Convidar</button>
      </form>
      <p className="meta">Corretores cadastram imóveis e veem contatos. Administradores também gerenciam marca, domínios e equipe.</p>
      <table className="tabela">
        <thead><tr><th>E-mail</th><th>Papel</th><th></th></tr></thead>
        <tbody>
          {(equipe as { user_id: string; email: string; papel: string }[] | null)?.map((m) => (
            <tr key={m.user_id}>
              <td>{m.email}</td>
              <td>{m.papel === "admin" ? "Administrador" : "Corretor"}</td>
              <td>{m.user_id !== user.id && <form action={removerMembro}><input type="hidden" name="user_id" value={m.user_id} /><button className="meta" style={{ background: "none", border: 0, cursor: "pointer", color: "#a32" }}>Remover</button></form>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
