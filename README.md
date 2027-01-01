# Portal Imobiliário

Plataforma multi-tenant: imobiliárias anunciam imóveis para venda e locação, cada uma no seu próprio domínio.

## Como funciona
- `middleware.ts` lê o `Host`. Hosts em `PLATFORM_HOSTS` mostram a plataforma; qualquer outro é reescrito para `/s/[host]/...`.
- `lib/tenant.ts` busca o tenant em `tenant_domains`. Todas as consultas filtram por `tenant_id` e as tabelas têm RLS.
- `app/s/[host]` = site público da imobiliária (listagem, filtros, página do imóvel, leads). `app/admin` = painel (a construir).

## Rodando
1. Crie um projeto no Supabase e rode, no SQL Editor, `migrations/0001_init.sql`, `0002_storage.sql`, `0003_dominios_equipe.sql`, `0004_fotos_mesmo_tenant.sql`, `0005_correcoes_qa.sql`, `0006_seguranca.sql`, `0007_perfil_gerente.sql`, `0008_perfis_permissoes.sql`, `0009_ordem_fotos.sql`, `0010_comodidades_iptu.sql`, `0011_plataforma_administra.sql` e `seed.sql`, nessa ordem (a 0007 roda sozinha, antes da 0008).
2. `cp .env.example .env.local` e preencha URL e anon key.
3. `npm install && npm run dev`
4. Abra `http://acme.localhost:3000` (tenant de demonstração). `http://localhost:3000` é a plataforma.
5. Painel: crie um usuário em Supabase > Authentication e vincule-o à imobiliária de demonstração:
   ```sql
   insert into memberships (user_id, tenant_id, papel)
   select u.id, t.id, 'admin' from auth.users u, tenants t
   where u.email = 'SEU@EMAIL' and t.slug = 'acme';
   ```
   Depois entre em `http://localhost:3000/admin`.
6. Administrador da plataforma (quem cadastra imobiliárias em `/admin/plataforma`):
   ```sql
   insert into platform_admins (user_id) select id from auth.users where email = 'SEU@EMAIL';
   ```

## Perfis
- **Administrador da plataforma** (`platform_admins`): em `/admin/plataforma` cadastra, edita e desativa imobiliárias e é o único que cadastra, edita, desativa e remove os usuários de cada uma (administrador, gerente e corretor). Ao entrar no `/admin`, vai direto para essa área, mesmo que tenha vínculo com alguma imobiliária. Em cada imobiliária, **Imóveis e painel** abre o painel dela (imóveis, contatos, marca, domínios e perfis), com o topo "Plataforma › nome"; no banco ele vale como administrador de qualquer imobiliária (migração 0011). Cada imobiliária nova ganha o subdomínio `slug.<domínio da plataforma>`; sem `VERCEL_TOKEN`, adicione esse subdomínio no projeto da Vercel (ou um domínio curinga `*.imobtech.site`).
- **Administrador da imobiliária:** tudo na própria imobiliária, inclusive Marca, Domínios e Perfis. Em Equipe só vê quem está cadastrado.
- **Gerente** e **Corretor:** o que cada um pode fazer é configurado em **Perfis** (tabela `role_permissions`). Padrão: gerente vê e edita tudo; corretor cadastra e edita só os imóveis em que é responsável, publica, e vê só os contatos desses imóveis.
- As regras valem no banco (RLS, gatilho `properties_regras_perfil` e políticas do Storage), não só nas telas. Membro inativo ou de imobiliária desativada não entra no painel.

## Painel (`/admin`)
- **Imóveis e contatos:** conforme o perfil (ver acima). As fotos são reduzidas no navegador (1600 px, WebP) e enviadas direto ao Storage. Salve o imóvel antes de adicionar fotos.
- **Marca, Domínios e Equipe:** só administradores (Equipe é só leitura). Configure `SUPABASE_SERVICE_ROLE_KEY` (somente servidor) para verificar domínios e gerenciar os usuários.
- **Convites:** o convite por e-mail volta para `/auth/callback`, que aceita tanto o link padrão do Supabase quanto o template personalizado
  (`{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=invite`). No Supabase Auth, coloque `https://www.imobtech.site/auth/callback`
  e `https://www.imobtech.site/auth/confirm` em Redirect URLs e defina o Site URL como o domínio da plataforma.
  O SMTP padrão do Supabase só entrega para e-mails da equipe do projeto e poucas mensagens por hora: em produção, configure um SMTP próprio
  (Authentication > Emails > SMTP Settings).
  Se o e-mail não chegar, o organizador abre o usuário (convite pendente) e usa **Gerar link de acesso** para mandar o link por outro meio.
  Links com `token_hash` passam por `/auth/entrar`, que só valida quando a pessoa toca em Continuar (pré-visualizações de link não gastam o link).
  Quem aceita o convite cai em `/admin/conta` para criar a senha (o organizador da plataforma, em `/admin/plataforma/conta`).
  "Esqueci minha senha" (`/admin/recuperar`) envia um link que também leva a `/admin/conta`.

## Domínios
Cada domínio é cadastrado no painel, aponta por CNAME (ou A, para domínio raiz) e só resolve o site depois de verificado por DNS. O domínio **principal** é usado nos links canônicos e no sitemap. Se o cliente usa Cloudflare com proxy, o CNAME não aparece na verificação: use “somente DNS” até verificar.
Com `VERCEL_TOKEN` e `VERCEL_PROJECT_ID`, o domínio também é cadastrado e removido automaticamente no projeto da Vercel.

## SEO
Cada domínio serve o próprio `/sitemap.xml` e `/robots.txt`, com canonical e Open Graph, e dados estruturados (JSON-LD): `RealEstateAgent` no site e `RealEstateListing` em cada imóvel. Valide páginas de imóvel no Teste de Resultados Ricos do Google.

## Domínio próprio em produção (Vercel)
1. Adicione o domínio do cliente ao projeto (Vercel Domains API) e registre em `tenant_domains`.
2. O cliente aponta um CNAME para `cname.vercel-dns.com` (ou A para o IP indicado). O SSL é emitido automaticamente.
3. Marque `verificado = true` após a verificação.

## QA
Roteiro exploratório de ponta a ponta e ambiente local em `.claude/skills/qa-exploratorio/`. `run.sh perfis` roda só os testes de perfis, equipe e plataforma (sem navegador).

## Próximos passos
1. Redirecionar domínios não principais (ex.: www) para o principal.
2. Páginas de listagem por bairro/cidade (SEO local) e paginação.
3. Reordenar fotos, importação via XML/CRMs e cobrança (Asaas/Stripe).
