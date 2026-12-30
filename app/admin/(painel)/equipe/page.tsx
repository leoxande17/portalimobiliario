import { exigirAdmin } from "@/lib/admin";
import BotaoEnviar from "@/lib/BotaoEnviar";
import Aviso from "@/lib/Aviso";
import type { Metadata } from "next";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import { serviceClient } from "@/lib/supabase/admin";
import { convidarMembro, removerMembro } from "./actions";

export const metadata: Metadata = { title: "Equipe" };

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
      <div className="titulo-tela"><h1>Equipe</h1></div>
      {aviso && <Aviso tipo={sp.erro ? "erro" : "ok"}>{aviso}</Aviso>}
      <form action={convidarMembro} style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
        <label className="oculto" htmlFor="email-convite">E-mail</label><input id="email-convite" className="campo" name="email" type="email" placeholder="email@exemplo.com" required style={{ minWidth: 260, flex: "1 1 240px" }} />
        <select className="campo" name="papel" defaultValue="corretor" aria-label="Papel">
          <option value="corretor">Corretor</option>
          <option value="admin">Administrador</option>
        </select>
        <BotaoEnviar enviando="Convidando…">Convidar</BotaoEnviar>
      </form>
      <p className="meta">Corretores cadastram imóveis e veem contatos. Administradores também gerenciam marca, domínios e equipe.</p>
      <table className="tabela cartoes">
        <thead><tr><th>E-mail</th><th>Papel</th><th></th></tr></thead>
        <tbody>
          {(equipe as { user_id: string; email: string; papel: string }[] | null)?.map((m) => (
            <tr key={m.user_id}>
              <td><b>{m.email}</b>{m.user_id === user.id && <span className="meta"> (você)</span>}</td>
              <td data-rotulo="Papel">{m.papel === "admin" ? "Administrador" : "Corretor"}</td>
              <td className="sem-rotulo">{m.user_id !== user.id && <form action={removerMembro}><input type="hidden" name="user_id" value={m.user_id} /><BotaoConfirmar rotulo="Remover" /></form>}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
