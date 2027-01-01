"use client";
import { useActionState, useState } from "react";
import type { EstadoLink } from "@/app/admin/plataforma/actions";

// Gera o link de primeiro acesso para o organizador copiar e mandar à pessoa (WhatsApp, por exemplo)
export default function LinkDeAcesso({ acao, id, userId }: { acao: (s: EstadoLink, f: FormData) => Promise<EstadoLink>; id: string; userId: string }) {
  const [estado, gerar, gerando] = useActionState(acao, {});
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    if (!estado.link) return;
    try { await navigator.clipboard.writeText(estado.link); setCopiado(true); } catch { setCopiado(false); }
  };
  return (
    <div>
      <form action={gerar}>
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="user_id" value={userId} />
        <button className="btn" disabled={gerando} aria-busy={gerando}>{gerando ? "Gerando…" : estado.link ? "Gerar outro link" : "Gerar link de acesso"}</button>
      </form>
      {estado.erro && <p className="aviso aviso-erro" role="alert">{estado.erro}</p>}
      {estado.link && (
        <div style={{ marginTop: 12 }}>
          <label>Link de acesso
            <input className="campo" readOnly value={estado.link} onFocus={(e) => e.currentTarget.select()} />
          </label>
          <p style={{ marginTop: 8 }}>
            <button type="button" className="btn" onClick={copiar}>{copiado ? "Copiado" : "Copiar link"}</button>
          </p>
          <p className="ajuda" role="status">Mande só para essa pessoa: o link abre a conta dela. Ele vale uma vez e por tempo limitado; se expirar, gere outro.</p>
        </div>
      )}
    </div>
  );
}
