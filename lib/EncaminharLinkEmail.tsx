"use client";
import { useEffect } from "react";

// Se um link de convite ou de senha cair na página inicial com os dados depois do # (link padrão do Supabase),
// segue para /auth/callback, que abre a sessão. O # não chega ao servidor, por isso isto roda no navegador.
export default function EncaminharLinkEmail() {
  useEffect(() => {
    const h = window.location.hash;
    if (/[#&](access_token|error_code|error)=/.test(h)) window.location.replace(`/auth/callback${h}`);
  }, []);
  return null;
}
