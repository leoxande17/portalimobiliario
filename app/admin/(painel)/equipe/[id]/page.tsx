import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { exigirAdmin } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { serviceClient } from "@/lib/supabase/admin";
import { atualizarMembro } from "../actions";
import type { Membro } from "../page";

export const metadata: Metadata = { title: "Editar membro" };

export default async function EditarMembro({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ erro?: string }> }) {
  const { id } = await params;
  const { erro } = await searchParams;
  const { tenant, user } = await exigirAdmin();
  const { data } = await serviceClient().rpc("equipe_do_tenant", { t: tenant.id });
  const m = ((data as Membro[] | null) ?? []).find((x) => x.user_id === id);
  if (!m) notFound();
  const voce = m.user_id === user.id;

  return (
    <>
      <Link href="/admin/equipe" className="voltar">← Voltar à equipe</Link>
      <h1 style={{ margin: "12px 0 4px" }}>{m.nome || m.email}</h1>
      <p className="meta" style={{ marginTop: 0 }}>{m.email}</p>
      {erro && <Aviso tipo="erro">{erro === "voce" ? "Você não pode tirar o seu próprio perfil de administrador nem desativar o seu acesso." : "Não foi possível salvar. Tente novamente."}</Aviso>}
      <form action={atualizarMembro} className="form-imovel">
        <input type="hidden" name="user_id" value={m.user_id} />
        <label>Nome<input className="campo" name="nome" maxLength={120} defaultValue={m.nome ?? ""} /></label>
        <label>Telefone<input className="campo" name="telefone" type="tel" maxLength={30} defaultValue={m.telefone ?? ""} /></label>
        <label>CRECI<input className="campo" name="creci" maxLength={30} defaultValue={m.creci ?? ""} /></label>
        <label>Perfil
          <select className="campo" name="papel" defaultValue={m.papel} disabled={voce}>
            <option value="corretor">Corretor</option>
            <option value="gerente">Gerente</option>
            <option value="admin">Administrador</option>
          </select>
          {voce && <input type="hidden" name="papel" value="admin" />}
        </label>
        <label>Situação
          <select className="campo" name="ativo" defaultValue={m.ativo ? "sim" : "nao"} disabled={voce}>
            <option value="sim">Ativo</option>
            <option value="nao">Inativo (sem acesso ao painel)</option>
          </select>
          {voce && <input type="hidden" name="ativo" value="sim" />}
        </label>
        <div className="full"><BotaoEnviar>Salvar</BotaoEnviar></div>
      </form>
    </>
  );
}
