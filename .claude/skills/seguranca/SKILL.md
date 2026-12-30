---
name: seguranca
description: Revisão de segurança do Portal Imobiliário (Next.js + Supabase multi-imobiliária na Vercel). Use quando pedirem para verificar vulnerabilidades, revisar segurança, auditar permissões (RLS), checar dependências ou antes de publicar uma mudança grande. Gera um relatório por gravidade e corrige o que for seguro corrigir.
---

# Revisão de segurança

O portal atende várias imobiliárias no mesmo banco. O risco principal é **uma imobiliária ver ou mexer nos dados de outra**, seguido de **visitante anônimo ver o que não devia**, **abuso de formulários públicos** e **tomada de domínio**. Revise nessa ordem.

## Regras da revisão

- Nunca imprima, copie ou grave segredos (`SUPABASE_SERVICE_ROLE_KEY`, `VERCEL_TOKEN`, chaves JWT). Para saber se existem, verifique só o nome da variável.
- Teste ataques apenas no ambiente local da skill `qa-exploratorio` (`run.sh subir`), nunca contra produção. Em produção, só leia (políticas, permissões, avisos do Supabase).
- Migrações em produção: só aditivas ou que mudem permissões sem apagar dados, e sempre compatíveis com o código que já está no ar. O que apaga ou reescreve dados espera o dono do projeto.
- Ajustes de conta (senha, 2FA, proteção de senha vazada no Auth) são recomendações para o dono fazer, não mudanças suas.

## Passos

1. **Avisos do Supabase**: `get_advisors` tipo `security` no projeto. Anote cada aviso com o link de correção.
2. **Políticas e permissões no banco** (leitura):
   - `select * from pg_policies where schemaname in ('public','storage')`
   - permissões de coluna: `information_schema.column_privileges` (quem pode dar `UPDATE` em quê)
   - funções `SECURITY DEFINER`: quem pode executar (`has_function_privilege`) e se a função confere o usuário por dentro
   - buckets: `select id, public, file_size_limit, allowed_mime_types from storage.buckets`
3. **Código do servidor**: leia `middleware.ts`, `lib/admin.ts`, `lib/tenant.ts` e todo arquivo `actions.ts`. Para cada ação, confira:
   - o `tenant_id` vem da sessão ou do domínio, nunca do formulário
   - todo uso do `serviceClient()` filtra pelo tenant da sessão e só roda depois de `exigirAdmin()`/`getContext()`
   - URLs, extensões e tipos de arquivo são calculados no servidor, não aceitos do navegador
   - redirecionamentos usam caminhos fixos (sem redirect aberto)
4. **Formulários públicos** (contato): campo-isca (honeypot), limites de tamanho no código e no banco, imóvel precisa estar publicado.
5. **Domínios**: ninguém pode cadastrar domínio da própria plataforma nem subdomínios dela (ex.: `*.imobtech.site`), porque o DNS curinga faria a verificação passar.
6. **Cabeçalhos HTTP**: `X-Frame-Options`/`frame-ancestors`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `Strict-Transport-Security`. Confira com `curl -sI`.
7. **Dependências**: `npm audit --omit=dev`. Para cada alerta, diga se o código vulnerável roda em produção ou só no build.
8. **Ataques no ambiente local** (com `run.sh subir`), usando a chave anônima e um usuário de outra imobiliária:
   - listar arquivos do bucket como anônimo (`POST /storage/v1/object/list/imoveis`) ou ler `storage.objects`
   - ler leads, imóveis em rascunho ou equipe de outra imobiliária
   - `PATCH /rest/v1/tenants` mudando `ativo` ou `slug`
   - chamar `/rest/v1/rpc/<função>` das funções `SECURITY DEFINER`
   - enviar contato com `tenant_id` de outra imobiliária ou imóvel não publicado
9. **Corrigir** o que for seguro: migração nova em `supabase/migrations/NNNN_*.sql` (aplicar no local, rodar o QA, só depois em produção) e mudanças de código.
10. **Testar de novo**: rode a skill `qa-exploratorio`; acrescente casos para cada falha corrigida, para ela não voltar.

## Relatório

Uma lista por gravidade:

- **Crítica**: vazamento ou alteração de dados entre imobiliárias, segredo exposto.
- **Alta**: anônimo lê dados privados, tomada de domínio, envio de arquivo perigoso.
- **Média**: abuso (spam, arquivos enormes), permissões mais largas do que o necessário.
- **Baixa / informativa**: cabeçalhos, dependências só de build, avisos sem impacto real.

Para cada item: o que é, como alguém exploraria em uma frase, o que foi corrigido (e se já está em produção) ou o que fica para o dono decidir.
