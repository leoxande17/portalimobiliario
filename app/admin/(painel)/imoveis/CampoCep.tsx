"use client";
import { useRef, useState } from "react";
import { buscarCep, soDigitos } from "@/lib/mapa";
import { cepFormatado } from "@/lib/format";

// CEP que preenche rua, bairro, cidade e UF do formulário (ViaCEP, com a BrasilAPI de reserva).
// Os outros campos continuam editáveis; sem JavaScript, o CEP é só um campo de texto.
// Avisa o mapa com o evento "cep-preenchido" no formulário, para ele localizar o imóvel.
export default function CampoCep({ valorInicial }: { valorInicial: string | number }) {
  const ref = useRef<HTMLInputElement>(null);
  const [valor, setValor] = useState(cepFormatado(String(valorInicial ?? "")));
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro" | "info"; texto: string } | null>(null);
  const ultimo = useRef(soDigitos(String(valorInicial ?? "")));
  const pedido = useRef(0);

  async function consultar(v: string) {
    const d = soDigitos(v);
    if (d.length !== 8 || d === ultimo.current) return;
    ultimo.current = d;
    const meu = ++pedido.current;
    setAviso({ tipo: "info", texto: "Buscando o endereço do CEP…" });
    const e = await buscarCep(d);
    if (meu !== pedido.current) return; // chegou outro CEP no meio do caminho
    const form = ref.current?.closest("form");
    if (!form) return;
    if (!e) {
      ultimo.current = "";
      setAviso({ tipo: "erro", texto: "Não encontrei esse CEP. Confira os números ou preencha o endereço à mão." });
      return;
    }
    const campo = (n: string) => form.elements.namedItem(n) as HTMLInputElement | null;
    const preencher = (n: string, x: string) => {
      const c = campo(n);
      if (!c) return;
      c.value = x;
      c.dispatchEvent(new Event("input", { bubbles: true }));
      c.dispatchEvent(new Event("change", { bubbles: true }));
    };
    preencher("cidade", e.cidade);
    preencher("uf", e.uf);
    if (e.bairro) preencher("bairro", e.bairro);
    const rua = campo("endereco");
    if (e.logradouro && rua) {
      // Mantém o número se a rua já era essa
      if (!rua.value.trim().toLowerCase().startsWith(e.logradouro.toLowerCase())) preencher("endereco", `${e.logradouro}, `);
      rua.focus();
      rua.setSelectionRange(rua.value.length, rua.value.length);
      setAviso({ tipo: "ok", texto: `Endereço preenchido: ${[e.logradouro, e.bairro, `${e.cidade}/${e.uf}`].filter(Boolean).join(", ")}. Complete com o número.` });
    } else {
      setAviso({ tipo: "ok", texto: `Esse CEP vale para ${e.cidade}/${e.uf} inteira: preencha a rua${e.bairro ? "" : " e o bairro"} à mão.` });
      (e.bairro ? rua : campo("bairro"))?.focus();
    }
    form.dispatchEvent(new CustomEvent("cep-preenchido", { detail: { temRua: !!e.logradouro } }));
  }

  return (
    <label>CEP
      <input ref={ref} className="campo" name="cep" inputMode="numeric" autoComplete="postal-code" maxLength={9} placeholder="00000-000"
        value={valor}
        onChange={(ev) => {
          const d = soDigitos(ev.target.value).slice(0, 8);
          const f = d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d;
          setValor(f);
          if (d.length === 8) consultar(d);
          else if (aviso?.tipo !== "info") setAviso(null);
        }}
        onBlur={() => consultar(valor)}
        aria-describedby="cep-aviso" />
      <span id="cep-aviso" className={`ajuda${aviso?.tipo === "erro" ? " ajuda-erro" : ""}`} role="status" aria-live="polite">
        {aviso?.texto ?? "Digite o CEP para preencher o endereço."}
      </span>
    </label>
  );
}
