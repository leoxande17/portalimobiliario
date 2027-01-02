"use client";
import { useFormStatus } from "react-dom";

// Botão de envio que mostra o andamento e evita clique duplo.
// Com name/value (vários botões no mesmo formulário), só o botão tocado mostra "Salvando…".
// Nem todo navegador manda qual botão foi tocado; por isso o clique também grava o valor
// no campo oculto de mesmo nome do formulário (se houver), e é esse campo que o servidor lê.
export default function BotaoEnviar({ children, enviando = "Salvando…", className = "btn", name, value, ...resto }: {
  children: React.ReactNode; enviando?: string; className?: string; name?: string; value?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "children" | "className" | "name" | "value" | "onClick" | "disabled" | "type">) {
  const { pending, data } = useFormStatus();
  const esteBotao = pending && (!name || !data || data.get(name) === value);
  return (
    <button {...resto} type="submit" className={className} disabled={pending} aria-busy={esteBotao} name={name} value={value}
      onClick={(e) => {
        if (!name || value == null) return;
        const campo = e.currentTarget.form?.querySelector<HTMLInputElement>(`input[type="hidden"][name="${name}"]`);
        if (campo) campo.value = value;
      }}>
      {esteBotao ? enviando : children}
    </button>
  );
}
