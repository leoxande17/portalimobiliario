"use client";
import { useFormStatus } from "react-dom";

// Botão de envio que mostra o andamento e evita clique duplo.
// Com name/value (vários botões no mesmo formulário), só o botão tocado mostra "Salvando…".
export default function BotaoEnviar({ children, enviando = "Salvando…", className = "btn", name, value }: {
  children: React.ReactNode; enviando?: string; className?: string; name?: string; value?: string;
}) {
  const { pending, data } = useFormStatus();
  const esteBotao = pending && (!name || !data || data.get(name) === value);
  return <button className={className} disabled={pending} aria-busy={esteBotao} name={name} value={value}>{esteBotao ? enviando : children}</button>;
}
