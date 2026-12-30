"use client";
import { useFormStatus } from "react-dom";

// Botão de envio que mostra o andamento e evita clique duplo
export default function BotaoEnviar({ children, enviando = "Salvando…", className = "btn" }: { children: React.ReactNode; enviando?: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button className={className} disabled={pending} aria-busy={pending}>{pending ? enviando : children}</button>;
}
