import Link from "next/link";
import type { Metadata } from "next";
import { exigirAdmin, papelLabel, type Papel } from "@/lib/admin";
import BotaoEnviar from "@/lib/BotaoEnviar";
import Aviso from "@/lib/Aviso";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import { foneBR } from "@/lib/format";
import { serviceClient } from "@/lib/supabase/admin";
import { convidarMembro, removerMembro } from "./actions";

export const metadata: Metadata = { title: "Equipe" };

export type Membro = { user_id: string; email: string; papel: Papel; nome: string | null; telefone: string | null; creci: string | null; ativo: boolean; convite_pendente: boolean };

const msgs: Record<string, string> = {
  "ok=convidado": "Pronto. Se a pessoa é nova, ela recebeu um e-mail de convite para criar a senha.",
  "ok=atualizado": "Dados do membro salvos.",
  "ok=removido": "Acesso removido. Os imóveis dessa pessoa continuam na imobiliária, sem responsável.",
  "erro=email": "E-mail inválido.",
  "erro=convite": "Não foi possível enviar o convite. Tente novamente.",
  "erro=outra": "Este usuário já pertence a outra imobiliária.",
  "erro=voce": "Você não pode remover o seu próprio acesso.",
};

export default async function Equipe({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  const aviso = msgs[sp.ok ? `ok=${sp.ok}` : sp.erro ? `erro=${sp.erro}` : ""];
  const { tenant, user } = await exigirAdmin();
  const { data } = await serviceClient().rpc("equipe_do_tenant", { t: tenant.id });
  const equipe = (data as Membro[] | null) ?? [];

  return (
    <>
      <div className="titulo-tela"><h1>Equipe</h1></div>
      {aviso && <Aviso tipo={sp.erro ? "erro" : "ok"}>{aviso}</Aviso>}
      <h2 className="subtitulo">Cadastrar corretor ou membro</h2>
      <form action={convidarMembro} className="form-imovel">
        <label>E-mail<span className="obrig" aria-hidden="true"> *</span><input className="campo" name="email" type="email" placeholder="email@exemplo.com" required maxLength={160} /></label>
        <label>Nome<input className="campo" name="nome" maxLength={120} placeholder="Nome completo" /></label>
        <label>Perfil
          <select className="campo" name="papel" defaultValue="corretor">
            <option value="corretor">Corretor</option>
            <option value="gerente">Gerente</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <label>Telefone<input className="campo" name="telefone" type="tel" maxLength={30} placeholder="(43) 99999-0000" /></label>
        <label>CRECI<input className="campo" name="creci" maxLength={30} placeholder="Ex.: 12345-F" /></label>
        <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Convidando…">Convidar</BotaoEnviar></div>
      </form>
      <p className="meta">A pessoa recebe um e-mail para criar a senha. O que cada perfil pode fazer fica em <Link href="/admin/perfis">Perfis</Link>.</p>
      <table className="tabela cartoes">
        <thead><tr><th>Nome</th><th>Telefone</th><th>CRECI</th><th>Perfil</th><th>Situação</th><th></th></tr></thead>
        <tbody>
          {equipe.map((m) => (
            <tr key={m.user_id}>
              <td>
                <Link href={`/admin/equipe/${m.user_id}`}><b>{m.nome || m.email}</b></Link>{m.user_id === user.id && <span className="meta"> (você)</span>}
                {m.nome && <><br /><span className="meta">{m.email}</span></>}
              </td>
              <td data-rotulo="Telefone">{m.telefone ? foneBR(m.telefone) : "—"}</td>
              <td data-rotulo="CRECI">{m.creci || "—"}</td>
              <td data-rotulo="Perfil">{papelLabel[m.papel] ?? m.papel}</td>
              <td data-rotulo="Situação">
                <span className={`selo ${m.ativo ? "selo-publicado" : "selo-arquivado"}`}>{m.ativo ? "Ativo" : "Inativo"}</span>
                {m.convite_pendente && <><br /><span className="meta">Convite pendente</span></>}
              </td>
              <td className="sem-rotulo">
                <Link href={`/admin/equipe/${m.user_id}`} className="meta">Editar</Link>
                {m.user_id !== user.id && <form action={removerMembro}><input type="hidden" name="user_id" value={m.user_id} /><BotaoConfirmar rotulo="Remover" /></form>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
