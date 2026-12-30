import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { exigirPlataforma, papelLabel, type Papel } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { baseUrl } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/admin";
import { convidarAdministrador, salvarImobiliaria } from "../actions";

export const metadata: Metadata = { title: "Imobiliária" };

const msgs: Record<string, string> = {
  "ok=criada": "Imobiliária cadastrada. O administrador recebe um e-mail para criar a senha.",
  "ok=salva": "Alterações salvas.",
  "ok=convidado": "Administrador adicionado. Se ainda não tinha conta, recebe um e-mail para criar a senha.",
  "erro=nome": "Informe o nome da imobiliária.",
  "erro=salvar": "Não foi possível salvar. Tente novamente.",
  "erro=email": "E-mail inválido.",
  "erro=convite": "Não foi possível enviar o convite. Tente novamente.",
  "erro=outra": "Esse e-mail já está vinculado a outra imobiliária. Cada usuário pertence a uma só.",
};

type Membro = { user_id: string; email: string; papel: Papel; nome: string | null; ativo: boolean; convite_pendente: boolean };

export default async function Imobiliaria({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; erro?: string; criada?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  await exigirPlataforma();
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const svc = serviceClient();
  const { data: t } = await svc.from("tenants").select("id,nome,slug,ativo,tenant_domains(domain,principal,verificado)").eq("id", id).maybeSingle();
  if (!t) notFound();
  const { data: eq } = await svc.rpc("equipe_do_tenant", { t: id });
  const equipe = ((eq as Membro[] | null) ?? []).sort((a, b) => (a.papel === "admin" ? 0 : 1) - (b.papel === "admin" ? 0 : 1));
  const dominios = (t.tenant_domains as { domain: string; principal: boolean; verificado: boolean }[]).filter((d) => d.verificado);
  let aviso = msgs[sp.ok ? `ok=${sp.ok}` : sp.erro ? `erro=${sp.erro}` : ""];
  if (sp.erro && sp.criada) aviso = `Imobiliária cadastrada, mas o administrador não foi adicionado. ${aviso ?? ""}`;

  return (
    <>
      <Link href="/admin/plataforma" className="voltar">← Imobiliárias</Link>
      <div className="titulo-tela"><h1>{t.nome}</h1></div>
      {aviso && <Aviso tipo={sp.erro ? "erro" : "ok"}>{aviso}</Aviso>}
      <p>Site: {dominios.length ? dominios.map((d, i) => <span key={d.domain}>{i > 0 && ", "}<a href={baseUrl(d.domain)} target="_blank" rel="noopener noreferrer">{d.domain}</a></span>) : "nenhum domínio ativo"}</p>

      <h2 className="subtitulo">Dados</h2>
      <form action={salvarImobiliaria} className="form-imovel">
        <input type="hidden" name="id" value={t.id} />
        <label>Nome<input className="campo" name="nome" defaultValue={t.nome} required maxLength={120} /></label>
        <label>Situação
          <select className="campo" name="ativo" defaultValue={t.ativo ? "sim" : "nao"}>
            <option value="sim">Ativa</option><option value="nao">Desativada (site fora do ar e equipe sem acesso)</option>
          </select>
        </label>
        <div style={{ alignSelf: "end" }}><BotaoEnviar>Salvar</BotaoEnviar></div>
      </form>

      <h2 className="subtitulo">Equipe</h2>
      {equipe.length ? (
        <table className="tabela cartoes">
          <thead><tr><th>Nome</th><th>E-mail</th><th>Perfil</th><th>Situação</th></tr></thead>
          <tbody>
            {equipe.map((m) => (
              <tr key={m.user_id}>
                <td>{m.nome ?? "—"}</td>
                <td data-rotulo="E-mail">{m.email}</td>
                <td data-rotulo="Perfil">{papelLabel[m.papel] ?? m.papel}</td>
                <td data-rotulo="Situação">{!m.ativo ? "Inativo" : m.convite_pendente ? "Convite pendente" : "Ativo"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="meta">Ninguém na equipe ainda. Adicione o administrador abaixo.</p>}

      <h2 className="subtitulo">Adicionar administrador</h2>
      <p className="ajuda">O administrador da imobiliária cadastra o resto da equipe em Equipe, no painel dela.</p>
      <form action={convidarAdministrador} className="form-imovel">
        <input type="hidden" name="id" value={t.id} />
        <label>E-mail<span className="obrig" aria-hidden="true"> *</span><input className="campo" name="email" type="email" required maxLength={160} /></label>
        <label>Nome<input className="campo" name="nome" maxLength={120} /></label>
        <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Enviando…">Adicionar</BotaoEnviar></div>
      </form>
    </>
  );
}
