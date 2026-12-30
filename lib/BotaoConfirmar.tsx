"use client";
import { useState } from "react";

// Primeiro clique arma; o segundo envia o formulário
export default function BotaoConfirmar({ rotulo }: { rotulo: string }) {
  const [armado, setArmado] = useState(false);
  const estilo = { background: "none", border: 0, cursor: "pointer", color: "#a32" };
  if (!armado) return <button type="button" key="a" className="meta" style={estilo} onClick={() => setArmado(true)}>{rotulo}</button>;
  return (
    <span>
      <button type="submit" key="b" className="meta" style={{ ...estilo, fontWeight: 700 }}>Confirmar</button>{" "}
      <button type="button" className="meta" style={{ ...estilo, color: "inherit" }} onClick={() => setArmado(false)}>Cancelar</button>
    </span>
  );
}
