"use client";
import { useEffect, useRef, useState } from "react";
import { temCondominio } from "@/lib/comodidades";

// Campo de condomínio: aparece para apartamento, sala comercial ou quando "Condomínio fechado" está marcado.
// Se já tiver valor, continua visível (para não sumir com um dado cadastrado).
// Sem JavaScript, vale o que o servidor calculou ao abrir a tela.
export default function CampoCondominio({ valorInicial, visivelInicial }: { valorInicial: string | number; visivelInicial: boolean }) {
  const ref = useRef<HTMLLabelElement>(null);
  const [visivel, setVisivel] = useState(visivelInicial);

  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const atualizar = () => {
      const tipo = (form.elements.namedItem("tipo") as HTMLSelectElement | null)?.value;
      const fechado = form.querySelector<HTMLInputElement>('input[name="comodidades"][value="condominio_fechado"]')?.checked;
      const valor = (form.elements.namedItem("condominio") as HTMLInputElement | null)?.value;
      setVisivel(temCondominio(tipo, fechado ? ["condominio_fechado"] : []) || !!valor);
    };
    form.addEventListener("change", atualizar);
    return () => form.removeEventListener("change", atualizar);
  }, []);

  return (
    <label ref={ref} hidden={!visivel}>Condomínio (R$ por mês)
      <input className="campo" name="condominio" type="number" step="any" min={0} inputMode="decimal" defaultValue={valorInicial} />
      <span className="ajuda">Para apartamento, sala comercial ou imóvel em condomínio fechado.</span>
    </label>
  );
}
