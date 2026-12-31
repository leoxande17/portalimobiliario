import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { exigirAdmin, papelLabel, type Papel } from "@/lib/admin";
import { foneBR } from "@/lib/format";
import { serviceClient } from "@/lib/supabase/admin";

export const metadata: Metadata = { title: "Equipe" };

export type Membro = { user_id: string; email: string; papel: Papel; nome: string | null; telefone: string | null; creci: string | null; ativo: boolean; convite_pendente: boolean };

// Só leitura: quem cadastra, edita e desativa usuários é o organizador, na área da plataforma
export default async function Equipe() {
  const { tenant, user, plataforma } = await exigirAdmin();
  if (plataforma) redirect(`/admin/plataforma/${tenant.id}`);
  const { data } = await serviceClient().rpc("equipe_do_tenant", { t: tenant.id });
  const equipe = (data as Membro[] | null) ?? [];

  return (
    <>
      <div className="titulo-tela"><h1>Equipe</h1></div>
      <p className="meta">Para cadastrar alguém, mudar o perfil ou desativar um acesso, fale com o organizador da plataforma. O que cada perfil pode fazer fica em <Link href="/admin/perfis">Perfis</Link>.</p>
      <table className="tabela cartoes">
        <thead><tr><th>Nome</th><th>Telefone</th><th>CRECI</th><th>Perfil</th><th>Situação</th></tr></thead>
        <tbody>
          {equipe.map((m) => (
            <tr key={m.user_id}>
              <td>
                <b>{m.nome || m.email}</b>{m.user_id === user.id && <span className="meta"> (você)</span>}
                {m.nome && <><br /><span className="meta">{m.email}</span></>}
              </td>
              <td data-rotulo="Telefone">{m.telefone ? foneBR(m.telefone) : "—"}</td>
              <td data-rotulo="CRECI">{m.creci || "—"}</td>
              <td data-rotulo="Perfil">{papelLabel[m.papel] ?? m.papel}</td>
              <td data-rotulo="Situação">
                <span className={`selo ${m.ativo ? "selo-publicado" : "selo-arquivado"}`}>{m.ativo ? "Ativo" : "Inativo"}</span>
                {m.convite_pendente && <><br /><span className="meta">Convite pendente</span></>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}
