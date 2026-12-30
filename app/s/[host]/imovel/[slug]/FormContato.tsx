"use client";
import { useActionState } from "react";
import { enviarLead } from "./actions";

export default function FormContato({ tenantId, propertyId }: { tenantId: string; propertyId: string }) {
  const [estado, acao, enviando] = useActionState(enviarLead, {});
  if (estado.ok) return <p role="status">Contato enviado. A imobiliária vai retornar em breve.</p>;
  return (
    <form action={acao} className="lead">
      <input type="hidden" name="tenant_id" value={tenantId} />
      <input type="hidden" name="property_id" value={propertyId} />
      <input className="campo" name="nome" placeholder="Seu nome" required />
      <input className="campo" name="telefone" type="tel" placeholder="Telefone" required />
      <input className="campo" name="email" type="email" placeholder="E-mail (opcional)" />
      <textarea className="campo" name="mensagem" rows={3} placeholder="Mensagem" />
      {estado.erro && <p role="alert" style={{ color: "#a32", margin: 0 }}>{estado.erro}</p>}
      <button className="btn" disabled={enviando}>{enviando ? "Enviando…" : "Enviar contato"}</button>
    </form>
  );
}
