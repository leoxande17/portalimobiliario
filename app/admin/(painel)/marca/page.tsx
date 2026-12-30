import { exigirAdmin } from "@/lib/admin";
import { foneBR } from "@/lib/format";
import BotaoEnviar from "@/lib/BotaoEnviar";
import Aviso from "@/lib/Aviso";
import type { Metadata } from "next";
import { salvarMarca } from "./actions";

export const metadata: Metadata = { title: "Marca" };

export default async function Marca({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { supabase, tenant } = await exigirAdmin();
  const { data: t } = await supabase.from("tenants")
    .select("nome,logo_url,cor_primaria,whatsapp,email_contato").eq("id", tenant.id).single();

  return (
    <>
      <div className="titulo-tela"><h1>Marca do site</h1></div>
      {ok && <Aviso tipo="ok">Alterações salvas. O site já mostra a nova marca.</Aviso>}
      {erro && <Aviso tipo="erro">Não foi possível enviar o logo. Use uma imagem PNG, JPG, WebP ou SVG de até 2 MB.</Aviso>}
      <p className="meta">Essas informações aparecem no topo, no rodapé e nos botões de contato do seu site.</p>
      <form action={salvarMarca} className="form-imovel">
        <label className="full">Nome da imobiliária<input className="campo" name="nome" defaultValue={t?.nome} required /></label>
        <label>Cor principal<input className="campo" name="cor_primaria" type="color" defaultValue={t?.cor_primaria ?? "#1f4e3d"} style={{ height: 44, padding: 4 }} /></label>
        <label>WhatsApp (com DDD)<input className="campo" name="whatsapp" inputMode="tel" placeholder="(43) 99999-0000" defaultValue={foneBR(t?.whatsapp)} /><span className="ajuda">Usado no botão “Chamar no WhatsApp”.</span></label>
        <label>E-mail de contato<input className="campo" name="email_contato" type="email" defaultValue={t?.email_contato ?? ""} /></label>
        <div className="full">
          <label>Logo (PNG, JPG ou WebP, até 2 MB)<input className="campo" name="logo" type="file" accept="image/png,image/jpeg,image/webp" /></label>
          {t?.logo_url && (
            <p><img src={t.logo_url} alt="Logo atual" style={{ height: 48, verticalAlign: "middle" }} />{" "}
              <label style={{ display: "inline" }}><input type="checkbox" name="remover_logo" /> Remover logo atual</label></p>
          )}
        </div>
        <div className="full"><BotaoEnviar>Salvar marca</BotaoEnviar></div>
      </form>
    </>
  );
}
