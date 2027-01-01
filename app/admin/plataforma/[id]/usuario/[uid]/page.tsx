import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { exigirPlataforma } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { serviceClient } from "@/lib/supabase/admin";
import LinkDeAcesso from "@/lib/LinkDeAcesso";
import { atualizarUsuario, linkDeAcesso, reenviarAcesso } from "../../../actions";
import type { Membro } from "../../page";

export const metadata: Metadata = { title: "Editar usuário" };

export default async function EditarUsuario({ params, searchParams }: { params: Promise<{ id: string; uid: string }>; searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const { id, uid } = await params;
  const { erro, ok } = await searchParams;
  await exigirPlataforma();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const svc = serviceClient();
  const [{ data: t }, { data }] = await Promise.all([
    svc.from("tenants").select("id,nome").eq("id", id).maybeSingle(),
    svc.rpc("equipe_do_tenant", { t: id }),
  ]);
  const m = ((data as Membro[] | null) ?? []).find((x) => x.user_id === uid);
  if (!t || !m) notFound();

  return (
    <>
      <Link href={`/admin/plataforma/${t.id}`} className="voltar">← {t.nome}</Link>
      <h1 style={{ margin: "12px 0 4px" }}>{m.nome || m.email}</h1>
      <p className="meta" style={{ marginTop: 0 }}>{m.email}</p>
      {erro && <Aviso tipo="erro">{erro === "reenviar" ? "O e-mail não pôde ser enviado. Use o link de acesso abaixo e mande para a pessoa." : "Não foi possível salvar. Tente novamente."}</Aviso>}
      {ok === "reenviado" && <Aviso tipo="ok">E-mail reenviado. Se não chegar em alguns minutos (confira o spam), use o link de acesso abaixo.</Aviso>}
      <form action={atualizarUsuario} className="form-imovel">
        <input type="hidden" name="id" value={t.id} />
        <input type="hidden" name="user_id" value={m.user_id} />
        <label>Nome<input className="campo" name="nome" maxLength={120} defaultValue={m.nome ?? ""} /></label>
        <label>Telefone<input className="campo" name="telefone" type="tel" maxLength={30} defaultValue={m.telefone ?? ""} /></label>
        <label>CRECI<input className="campo" name="creci" maxLength={30} defaultValue={m.creci ?? ""} /></label>
        <label>Perfil
          <select className="campo" name="papel" defaultValue={m.papel}>
            <option value="corretor">Corretor</option>
            <option value="gerente">Gerente</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <label>Situação
          <select className="campo" name="ativo" defaultValue={m.ativo ? "sim" : "nao"}>
            <option value="sim">Ativo</option>
            <option value="nao">Inativo (sem acesso ao painel)</option>
          </select>
        </label>
        <div className="full"><BotaoEnviar>Salvar</BotaoEnviar></div>
      </form>
      {m.convite_pendente && (
        <>
          <h2 className="subtitulo">Primeiro acesso</h2>
          <p className="ajuda">Essa pessoa ainda não entrou no painel. Se o e-mail de convite não chegou, gere um link e mande para ela, por WhatsApp por exemplo. Ao abrir, ela cria a senha.</p>
          <LinkDeAcesso acao={linkDeAcesso} id={t.id} userId={m.user_id} />
          <form action={reenviarAcesso} style={{ marginTop: 16 }}>
            <input type="hidden" name="id" value={t.id} />
            <input type="hidden" name="user_id" value={m.user_id} />
            <BotaoEnviar className="btn btn-sec" enviando="Enviando…">Reenviar e-mail de convite</BotaoEnviar>
          </form>
        </>
      )}
    </>
  );
}
