"use client";
import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/browser";

// Volta dos links de e-mail do Supabase. Aceita os dois formatos:
// - ?token_hash=...&type=... (template personalizado) → segue para /auth/entrar
// - ?code=... (redefinição de senha com PKCE) → segue para /auth/confirm
// - #access_token=...&refresh_token=... (link padrão do Supabase) → abre a sessão aqui no navegador
export default function Callback() {
  const [erro, setErro] = useState(false);
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const h = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    if (q.get("token_hash") && q.get("type")) {
      window.location.replace(`/auth/entrar?${new URLSearchParams({ token_hash: q.get("token_hash")!, type: q.get("type")! })}`);
      return;
    }
    if (q.get("code")) { window.location.replace(`/auth/confirm?code=${encodeURIComponent(q.get("code")!)}`); return; }
    const access_token = h.get("access_token");
    const refresh_token = h.get("refresh_token");
    if (!access_token || !refresh_token) { window.location.replace("/admin/login?erro=convite"); return; }
    const supabase = createClient();
    (async () => {
      const { error } = await supabase.auth.setSession({ access_token, refresh_token });
      if (error) { window.location.replace("/admin/login?erro=convite"); return; }
      const { data: plataforma } = await supabase.rpc("is_platform_admin");
      window.location.replace(plataforma === true ? "/admin/plataforma/conta?definir=1" : "/admin/conta?definir=1");
    })().catch(() => setErro(true));
  }, []);
  return (
    <main className="wrap" style={{ padding: "96px 20px", maxWidth: 560 }}>
      {erro
        ? <p role="alert">Não foi possível abrir o link. <a href="/admin/login">Ir para o login</a></p>
        : <p role="status">Abrindo seu acesso…</p>}
    </main>
  );
}
