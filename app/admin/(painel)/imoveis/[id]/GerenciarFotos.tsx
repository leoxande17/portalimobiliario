"use client";
import { useRef, useState } from "react";
import { ordenarFotos, removerFoto } from "../actions";
import BotaoConfirmar from "@/lib/BotaoConfirmar";

type Foto = { id: string; url: string };

const mensagens = {
  permissao: "Seu perfil não permite mudar as fotos deste imóvel.",
  mudou: "As fotos mudaram em outra aba. Recarregue a página e tente de novo.",
  falha: "Não foi possível salvar a ordem. Tente de novo.",
};

// A primeira foto da lista é a capa. Cada mudança é salva na hora.
export default function GerenciarFotos({ propertyId, fotos: iniciais }: { propertyId: string; fotos: Foto[] }) {
  const [fotos, setFotos] = useState(iniciais);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "erro" | "info"; texto: string } | null>(null);
  const [arrastando, setArrastando] = useState<number | null>(null);
  const [alvo, setAlvo] = useState<number | null>(null);
  const salva = useRef(iniciais);
  const fila = useRef(Promise.resolve());
  const versao = useRef(0);

  function aplicar(nova: Foto[], texto: string, focoId?: string) {
    setFotos(nova);
    setAviso({ tipo: "info", texto: "Salvando…" });
    const minha = ++versao.current;
    // Uma gravação de cada vez, na ordem dos cliques; a última sempre vence
    fila.current = fila.current.then(async () => {
      const r = await ordenarFotos(propertyId, nova.map((f) => f.id)).catch(() => ({ ok: false as const, erro: "falha" as const }));
      if (r.ok) {
        salva.current = nova;
        if (minha === versao.current) setAviso({ tipo: "ok", texto });
      } else if (minha === versao.current) {
        setFotos(salva.current);
        setAviso({ tipo: "erro", texto: mensagens[r.erro] });
      }
    });
    // O foco acompanha a foto movida, para quem usa teclado continuar de onde estava
    if (focoId) requestAnimationFrame(() => document.querySelector<HTMLButtonElement>(`[data-foto="${focoId}"] .foto-card-acoes button:not([disabled])`)?.focus());
  }

  function mover(de: number, para: number, focoId?: string) {
    if (para < 0 || para >= fotos.length || de === para) return;
    const nova = [...fotos];
    const [f] = nova.splice(de, 1);
    nova.splice(para, 0, f);
    const texto = para === 0 ? `A foto ${de + 1} agora é a capa.` : `Foto movida para a posição ${para + 1} de ${fotos.length}. Ordem salva.`;
    aplicar(nova, texto, focoId);
  }

  if (!fotos.length) return <p className="meta">Nenhuma foto enviada. A primeira foto vira a capa do anúncio.</p>;

  return (
    <>
      <p className="ajuda" style={{ marginBottom: 12 }}>
        A primeira foto é a capa. Use <b>Usar como capa</b> ou as setas para mudar a ordem; no computador, também dá para arrastar. As mudanças são salvas na hora.
      </p>
      <p className={`aviso-fotos${aviso ? ` aviso-fotos-${aviso.tipo}` : ""}`} role="status" aria-live="polite">{aviso?.texto ?? ""}</p>
      <ol className="grade-fotos" aria-label="Fotos do imóvel, na ordem do anúncio">
        {fotos.map((f, i) => (
          <li
            key={f.id}
            data-foto={f.id}
            className={`foto-card${arrastando === i ? " arrastando" : ""}${alvo === i && arrastando !== i ? " alvo" : ""}`}
            draggable
            onDragStart={(e) => { setArrastando(i); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", f.id); }}
            onDragOver={(e) => { if (arrastando === null) return; e.preventDefault(); if (alvo !== i) setAlvo(i); }}
            onDrop={(e) => { e.preventDefault(); if (arrastando !== null) mover(arrastando, i); setArrastando(null); setAlvo(null); }}
            onDragEnd={() => { setArrastando(null); setAlvo(null); }}
          >
            <div className="foto-card-img">
              <img src={f.url} alt={`Foto ${i + 1}${i === 0 ? " (capa)" : ""}`} draggable={false} />
              <span className={`selo${i === 0 ? " selo-capa" : ""}`}>{i === 0 ? "Capa" : `${i + 1}º`}</span>
            </div>
            <div className="foto-card-acoes">
              <button type="button" className="btn-icone" aria-label={`Mover foto ${i + 1} para antes`} title="Mover para antes" disabled={i === 0} onClick={() => mover(i, i - 1, f.id)}>←</button>
              <button type="button" className="btn-icone" aria-label={`Mover foto ${i + 1} para depois`} title="Mover para depois" disabled={i === fotos.length - 1} onClick={() => mover(i, i + 1, f.id)}>→</button>
              {i > 0 && <button type="button" className="btn btn-sec btn-peq" onClick={() => mover(i, 0, f.id)}>Usar como capa</button>}
            </div>
            <form action={removerFoto} className="foto-card-remover">
              <input type="hidden" name="image_id" value={f.id} />
              <BotaoConfirmar rotulo="Remover foto" />
            </form>
          </li>
        ))}
      </ol>
    </>
  );
}
