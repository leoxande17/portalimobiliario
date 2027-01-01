import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { exigirPlataforma, papelLabel, type Papel } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import BotaoConfirmar from "@/lib/BotaoConfirmar";
import { foneBR } from "@/lib/format";
import { baseUrl } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/admin";
import { abrirPainel, convidarUsuario, removerUsuario, salvarImobiliaria } from "../actions";

export const metadata: Metadata = { title: "Imobiliária" };

const msgs: Record<string, string> = {
  "ok=criada": "Imobiliária cadastrada. O administrador recebe um e-mail para criar a senha.",
  "ok=salva": "Alterações salvas.",
  "ok=convidado": "Usuário cadastrado. Se ainda não tinha conta, recebe um e-mail para criar a senha.",
  "ok=atualizado": "Dados do usuário salvos.",
  "ok=removido": "Acesso removido. Os imóveis dessa pessoa continuam na imobiliária, sem responsável.",
  "erro=nome": "Informe o nome da imobiliária.",
  "erro=salvar": "Não foi possível salvar. Tente novamente.",
  "erro=email": "E-mail inválido.",
  "erro=convite": "Não foi possível enviar o convite. Tente novamente.",
  "erro=ja_entrou": "Essa pessoa já entrou no painel, então não precisa de novo convite.",
  "erro=outra": "Esse e-mail já está vinculado a outra imobiliária. Cada usuário pertence a uma só.",
};

export type Membro = { user_id: string; email: string; papel: Papel; nome: string | null; telefone: string | null; creci: string | null; ativo: boolean; convite_pendente: boolean };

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
      <div className="titulo-tela">
        <h1>{t.nome}</h1>
        <form action={abrirPainel}><input type="hidden" name="id" value={t.id} /><BotaoEnviar enviando="Abrindo…">Imóveis e painel</BotaoEnviar></form>
      </div>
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

      <h2 className="subtitulo">Usuários</h2>
      <p className="ajuda">Só você cadastra, edita e desativa os usuários desta imobiliária. O administrador dela vê a equipe, mas não muda nada aqui.</p>
      <form action={convidarUsuario} className="form-imovel">
        <input type="hidden" name="id" value={t.id} />
        <label>E-mail<span className="obrig" aria-hidden="true"> *</span><input className="campo" name="email" type="email" placeholder="email@exemplo.com" required maxLength={160} /></label>
        <label>Nome<input className="campo" name="nome" maxLength={120} placeholder="Nome completo" /></label>
        <label>Perfil
          <select className="campo" name="papel" defaultValue={equipe.length ? "corretor" : "admin"}>
            <option value="corretor">Corretor</option>
            <option value="gerente">Gerente</option>
            <option value="admin">Administrador</option>
          </select>
        </label>
        <label>Telefone<input className="campo" name="telefone" type="tel" maxLength={30} placeholder="(43) 99999-0000" /></label>
        <label>CRECI<input className="campo" name="creci" maxLength={30} placeholder="Ex.: 12345-F" /></label>
        <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Cadastrando…">Cadastrar usuário</BotaoEnviar></div>
      </form>
      <p className="meta">A pessoa recebe um e-mail para criar a senha. Se não chegar, abra o usuário e gere um link de acesso para mandar a ela.</p>
      {equipe.length ? (
        <table className="tabela cartoes">
          <thead><tr><th>Nome</th><th>Telefone</th><th>CRECI</th><th>Perfil</th><th>Situação</th><th></th></tr></thead>
          <tbody>
            {equipe.map((m) => (
              <tr key={m.user_id}>
                <td>
                  <Link href={`/admin/plataforma/${t.id}/usuario/${m.user_id}`}><b>{m.nome || m.email}</b></Link>
                  {m.nome && <><br /><span className="meta">{m.email}</span></>}
                </td>
                <td data-rotulo="Telefone">{m.telefone ? foneBR(m.telefone) : "—"}</td>
                <td data-rotulo="CRECI">{m.creci || "—"}</td>
                <td data-rotulo="Perfil">{papelLabel[m.papel] ?? m.papel}</td>
                <td data-rotulo="Situação">
                  <span className={`selo ${m.ativo ? "selo-publicado" : "selo-arquivado"}`}>{m.ativo ? "Ativo" : "Inativo"}</span>
                  {m.convite_pendente && <><br /><Link href={`/admin/plataforma/${t.id}/usuario/${m.user_id}`} className="meta">Convite pendente · enviar acesso</Link></>}
                </td>
                <td className="sem-rotulo">
                  <Link href={`/admin/plataforma/${t.id}/usuario/${m.user_id}`} className="meta">Editar</Link>
                  <form action={removerUsuario}><input type="hidden" name="id" value={t.id} /><input type="hidden" name="user_id" value={m.user_id} /><BotaoConfirmar rotulo="Remover" /></form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="meta">Ninguém cadastrado ainda. Comece pelo administrador da imobiliária.</p>}
    </>
  );
}
