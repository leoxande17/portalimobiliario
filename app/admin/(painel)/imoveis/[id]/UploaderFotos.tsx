"use client";
import { useState } from "react";
import { createClient } from "@/lib/supabase/browser";
import { comprimir } from "@/lib/imagem";
import { registrarFotos } from "../actions";

export default function UploaderFotos({ tenantId, propertyId }: { tenantId: string; propertyId: string }) {
  const [status, setStatus] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function aoEscolher(e: React.ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const arquivos = Array.from(input.files ?? []);
    if (!arquivos.length) return;
    setOcupado(true);
    const sb = createClient();
    const enviadas: { path: string; url: string }[] = [];
    let falhas = 0;

    for (const [i, arq] of arquivos.entries()) {
      setStatus(`Enviando foto ${i + 1} de ${arquivos.length}…`);
      try {
        const { blob, ext } = await comprimir(arq);
        const path = `${tenantId}/${propertyId}/${crypto.randomUUID()}.${ext}`;
        const { error } = await sb.storage.from("imoveis").upload(path, blob, { contentType: blob.type });
        if (error) throw error;
        enviadas.push({ path, url: sb.storage.from("imoveis").getPublicUrl(path).data.publicUrl });
      } catch { falhas++; }
    }

    if (enviadas.length) await registrarFotos(propertyId, enviadas);
    setStatus(falhas ? `${enviadas.length} enviadas. ${falhas} falharam: confira o formato do arquivo.` : `${enviadas.length} fotos enviadas.`);
    input.value = "";
    setOcupado(false);
  }

  return (
    <div>
      <input className="campo" type="file" accept="image/*" multiple disabled={ocupado} onChange={aoEscolher} aria-label="Adicionar fotos" />
      <p className="meta" role="status">{status || "As fotos são reduzidas automaticamente antes do envio."}</p>
    </div>
  );
}
