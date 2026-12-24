import { exigirAdmin } from "@/lib/admin";
import { salvarMarca } from "./actions";

export default async function Marca({ searchParams }: { searchParams: Promise<{ ok?: string; erro?: string }> }) {
  const { ok, erro } = await searchParams;
  const { supabase, tenant } = await exigirAdmin();
  const { data: t } = await supabase.from("tenants")
    .select("nome,logo_url,cor_primaria,whatsapp,email_contato").eq("id", tenant.id).single();

  return (
    <>
      <h1 style={{ margin: "28px 0" }}>Marca do site</h1>
      {ok && <p role="status">Alterações salvas.</p>}
      {erro && <p role="alert" style={{ color: "#a32" }}>Não foi possível enviar o logo. Use uma imagem de até 2 MB.</p>}
      <form action={salvarMarca} className="form-imovel">
        <label className="full">Nome da imobiliária<input className="campo" name="nome" defaultValue={t?.nome} required /></label>
        <label>Cor principal<input className="campo" name="cor_primaria" type="color" defaultValue={t?.cor_primaria ?? "#1f4e3d"} style={{ height: 44, padding: 4 }} /></label>
        <label>WhatsApp (com DDD)<input className="campo" name="whatsapp" inputMode="tel" placeholder="43999999999" defaultValue={t?.whatsapp ?? ""} /></label>
        <label>E-mail de contato<input className="campo" name="email_contato" type="email" defaultValue={t?.email_contato ?? ""} /></label>
        <div className="full">
          <label>Logo (PNG, JPG ou SVG, até 2 MB)<input className="campo" name="logo" type="file" accept="image/*" /></label>
          {t?.logo_url && (
            <p><img src={t.logo_url} alt="Logo atual" style={{ height: 48, verticalAlign: "middle" }} />{" "}
              <label style={{ display: "inline" }}><input type="checkbox" name="remover_logo" /> Remover logo atual</label></p>
          )}
        </div>
        <div className="full"><button className="btn">Salvar marca</button></div>
      </form>
    </>
  );
}
