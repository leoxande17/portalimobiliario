"use client";
import { useActionState } from "react";
import { enviarLead } from "./actions";

export default function FormContato({ tenantId, propertyId, titulo }: { tenantId: string; propertyId: string; titulo: string }) {
  const [estado, acao, enviando] = useActionState(enviarLead, {});
  if (estado.ok) return <p className="aviso aviso-ok" role="status">Contato enviado. A imobiliária vai retornar em breve.</p>;
  return (
    <form action={acao} className="lead">
      <input type="hidden" name="tenant_id" value={tenantId} />
      <input type="hidden" name="property_id" value={propertyId} />
      {/* Campo isca: pessoas não veem; robôs costumam preencher */}
      <input type="text" name="site" tabIndex={-1} autoComplete="off" aria-hidden="true" style={{ position: "absolute", left: "-9999px" }} />
      <label>Nome<input className="campo" name="nome" required autoComplete="name" maxLength={120} /></label>
      <label>Telefone ou WhatsApp<input className="campo" name="telefone" type="tel" required autoComplete="tel" inputMode="tel" placeholder="(43) 99999-0000" maxLength={30} /></label>
      <label>E-mail (opcional)<input className="campo" name="email" type="email" autoComplete="email" maxLength={160} /></label>
      <label>Mensagem<textarea className="campo" name="mensagem" rows={3} maxLength={2000} defaultValue={`Olá! Tenho interesse no imóvel "${titulo}". Podem me passar mais informações?`} /></label>
      {estado.erro && <p className="aviso aviso-erro" role="alert" style={{ margin: 0 }}>{estado.erro}</p>}
      <button className="btn" disabled={enviando}>{enviando ? "Enviando…" : "Enviar contato"}</button>
    </form>
  );
}
