---
name: qa-exploratorio
description: QA exploratório de ponta a ponta do Portal Imobiliário (site por domínio, painel, fotos, marca, domínios, equipe) num Supabase local com navegador real. Use sempre que pedirem para testar, fazer QA, validar antes de publicar, investigar um erro relatado ou conferir uma correção, mesmo sem citar "QA".
---

# QA exploratório

Testar contra um ambiente local, nunca contra produção: o roteiro apaga e recria dados.

## Passos
1. `bash scripts/setup.sh` (uma vez; Linux como root, com Node 22, Python com Playwright/Chromium). Sobe Postgres, aplica **todas** as migrations e o seed, PostgREST, Auth, Storage simulado e compila o app.
2. `bash scripts/run.sh` roda o roteiro `scripts/exploratorio.py` e mostra OK/FALHA por caso.
3. Para cada falha, decidir a origem antes de mexer: aplicação, roteiro desatualizado ou simulador. Ver `$QA_DIR/next.log` e `$QA_DIR/gw.log` (padrão `/tmp/qa-portal`).
4. Corrigir, rodar `bash scripts/setup.sh build` (e `setup.sh` completo se mudou o banco) e repetir até passar tudo.
5. Explorar além do roteiro: entradas vazias e enormes, voltar/recarregar, tela de 375 px, outro papel (corretor), outra imobiliária. Todo erro novo vira um `@caso` no roteiro.

## O que observar
- A tela confirma o sucesso e explica o erro? Gravar no banco não basta.
- Depois de salvar, os campos mostram o valor novo?
- Ação destrutiva pede confirmação?
- Toda migration nova: consultar pela API, não só pelo SQL. Uma segunda chave estrangeira entre duas tabelas quebra o `select` aninhado (PGRST201).
- RLS: anônimo não vê rascunhos; uma imobiliária não alcança dados de outra.

## Fora do alcance local
DNS real, certificado SSL, entrega de e-mail, Google Fonts (se bloqueado) e o Storage real do Supabase. Conferir em produção, sem apagar dados.

## Relatório
Para cada erro: o que o usuário vê, causa, correção e se foi reverificado. Separar o que não foi testado.
