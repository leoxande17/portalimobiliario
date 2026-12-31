import Link from "next/link";
import type { Metadata } from "next";
import { exigirPlataforma } from "@/lib/admin";
import Aviso from "@/lib/Aviso";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { baseUrl } from "@/lib/site";
import { serviceClient } from "@/lib/supabase/admin";
import { dominioBase } from "@/lib/subdominio";
import { alternarImobiliaria, criarImobiliaria, abrirPainel, convidarUsuario, novoImovelEm } from "./actions";

export const metadata: Metadata = { title: "Imobiliárias" };

const msgs: Record<string, string> = {
  "ok=ativada": "Imobiliária ativada. O site e o painel dela voltaram a funcionar.",
  "ok=desativada": "Imobiliária desativada. O site sai do ar e a equipe dela perde o acesso ao painel.",
  "erro=nome": "Informe o nome da imobiliária.",
  "erro=slug": "Endereço inválido. Use letras minúsculas, números e hífen (ex.: imobiliaria-silva).",
  "erro=existe": "Já existe uma imobiliária com esse endereço. Escolha outro.",
  "erro=salvar": "Não foi possível salvar. Tente novamente.",
  "erro=escolha": "Escolha a imobiliária.",
};

type Linha = { id: string; nome: string; slug: string; ativo: boolean; created_at: string; tenant_domains: { domain: string; principal: boolean; verificado: boolean }[]; memberships: { count: number }[]; properties: { count: number }[] };

export default async function Plataforma({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const sp = await searchParams;
  await exigirPlataforma();
  const { data } = await serviceClient().from("tenants")
    .select("id,nome,slug,ativo,created_at,tenant_domains(domain,principal,verificado),memberships(count),properties(count)")
    .order("nome");
  const lista = (data as unknown as Linha[] | null) ?? [];
  const aviso = msgs[sp.ok ? `ok=${sp.ok}` : sp.erro ? `erro=${sp.erro}` : ""];

  return (
    <>
      <div className="titulo-tela"><h1>Imobiliárias</h1></div>
      {aviso && <Aviso tipo={sp.erro ? "erro" : "ok"}>{aviso}</Aviso>}
      <h2 className="subtitulo">Cadastrar imobiliária</h2>
      <form action={criarImobiliaria} className="form-imovel">
        <label>Nome da imobiliária<span className="obrig" aria-hidden="true"> *</span><input className="campo" name="nome" required maxLength={120} placeholder="Ex.: Imobiliária Silva" /></label>
        <label>Endereço do site<input className="campo" name="slug" maxLength={40} placeholder="imobiliaria-silva" pattern="[a-z0-9-]*" /><span className="ajuda">Fica {`nome.${dominioBase()}`}. Vazio = gerado pelo nome.</span></label>
        <span />
        <label>E-mail do administrador<input className="campo" name="email" type="email" maxLength={160} placeholder="dono@imobiliaria.com" /><span className="ajuda">Recebe o convite para criar a senha.</span></label>
        <label>Nome do administrador<input className="campo" name="nome_admin" maxLength={120} placeholder="Nome completo" /></label>
        <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Cadastrando…">Cadastrar imobiliária</BotaoEnviar></div>
      </form>
      {lista.length > 0 && <>
        <h2 className="subtitulo">Cadastrar imóvel</h2>
        <form action={novoImovelEm} className="form-imovel">
          <label>Imobiliária<span className="obrig" aria-hidden="true"> *</span>
            <select className="campo" name="id" required defaultValue="">
              <option value="" disabled>Escolha</option>
              {lista.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
          <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Abrindo…">Cadastrar imóvel</BotaoEnviar></div>
        </form>

        <h2 className="subtitulo">Cadastrar usuário</h2>
        <form action={convidarUsuario} className="form-imovel">
          <label>Imobiliária<span className="obrig" aria-hidden="true"> *</span>
            <select className="campo" name="id" required defaultValue="">
              <option value="" disabled>Escolha</option>
              {lista.map((t) => <option key={t.id} value={t.id}>{t.nome}</option>)}
            </select>
          </label>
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
          <div style={{ alignSelf: "end" }}><BotaoEnviar enviando="Cadastrando…">Cadastrar usuário</BotaoEnviar></div>
        </form>
        <p className="meta">A pessoa recebe um e-mail para criar a senha. Para editar, mudar o perfil ou remover alguém, abra Usuários na imobiliária.</p>
      </>}
      <h2 className="subtitulo">Imobiliárias cadastradas</h2>
      <table className="tabela cartoes">
        <thead><tr><th>Imobiliária</th><th>Site</th><th>Equipe</th><th>Imóveis</th><th>Situação</th><th></th></tr></thead>
        <tbody>
          {lista.map((t) => {
            const dom = t.tenant_domains.find((d) => d.principal && d.verificado) ?? t.tenant_domains.find((d) => d.verificado);
            return (
              <tr key={t.id}>
                <td><Link href={`/admin/plataforma/${t.id}`}><b>{t.nome}</b></Link></td>
                <td data-rotulo="Site">{dom ? <a href={baseUrl(dom.domain)} target="_blank" rel="noopener noreferrer">{dom.domain}</a> : "—"}</td>
                <td data-rotulo="Equipe">{t.memberships[0]?.count ?? 0}</td>
                <td data-rotulo="Imóveis">{t.properties[0]?.count ?? 0}</td>
                <td data-rotulo="Situação"><span className={`selo ${t.ativo ? "selo-publicado" : "selo-arquivado"}`}>{t.ativo ? "Ativa" : "Desativada"}</span></td>
                <td className="sem-rotulo">
                  <form action={abrirPainel}><input type="hidden" name="id" value={t.id} /><button className="link-discreto">Imóveis e painel</button></form>
                  <Link href={`/admin/plataforma/${t.id}`} className="meta">Usuários</Link>
                  <form action={alternarImobiliaria}>
                    <input type="hidden" name="id" value={t.id} /><input type="hidden" name="ativo" value={t.ativo ? "nao" : "sim"} />
                    <button className="link-discreto">{t.ativo ? "Desativar" : "Ativar"}</button>
                  </form>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}
