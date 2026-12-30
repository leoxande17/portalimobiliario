// Mensagem de retorno no topo da tela: verde para sucesso, vermelha para erro
export default function Aviso({ tipo, children }: { tipo: "ok" | "erro"; children: React.ReactNode }) {
  if (!children) return null;
  return <p className={`aviso aviso-${tipo}`} role={tipo === "erro" ? "alert" : "status"}>{children}</p>;
}
