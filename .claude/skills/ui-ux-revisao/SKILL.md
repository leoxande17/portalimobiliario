---
name: ui-ux-revisao
description: Revisão de UI/UX do Portal Imobiliário (site público de cada imobiliária e painel /admin), com foco em deixar as telas mais claras e amigáveis para visitantes, corretores e administradores. Use sempre que pedirem para revisar a interface, melhorar a usabilidade, deixar o app "mais amigável", conferir acessibilidade, revisar uma tela nova ou avaliar a experiência no celular, mesmo sem citar "UI/UX".
---

# Revisão de UI/UX

Revisar com os olhos de três pessoas: **o visitante** que procura um imóvel no celular, **o corretor** que cadastra imóveis e responde contatos, e **o administrador** da imobiliária que cuida de marca, domínios e equipe. Nenhum deles é técnico.

## Passos
1. Ler as telas em `app/s/[host]` (site público) e `app/admin` (painel), mais `app/globals.css` e os componentes em `lib/`.
2. Quando houver ambiente rodando (ver skill `qa-exploratorio`), abrir cada tela em 1280 px e em 375 px e fazer as tarefas principais de cada pessoa:
   - visitante: filtrar, abrir um imóvel, ver fotos e características, chamar no WhatsApp, mandar contato;
   - corretor: entrar, cadastrar imóvel, enviar fotos, publicar, ver e responder um contato;
   - administrador: mudar marca, cadastrar domínio, convidar alguém, recuperar a própria senha.
3. Classificar cada problema pelo checklist abaixo, com prioridade **alta** (impede ou confunde a tarefa), **média** (atrasa ou gera dúvida) ou **baixa** (acabamento).
4. Corrigir primeiro as altas e médias. Manter o visual simples já existente: variáveis de `globals.css`, classes em vez de estilos inline novos, sem biblioteca de UI.
5. Rodar `npx tsc --noEmit` e a skill `qa-exploratorio`. Todo comportamento novo que o roteiro não cobre vira um `@caso` em `exploratorio.py`.

## Checklist
**Clareza**
- Nada de valores internos na tela: `locacao`, `rascunho`, `comercial` aparecem como "Locação", "Rascunho", "Comercial" (usar `lib/format.ts`).
- Todo campo tem rótulo visível ou `aria-label`; placeholder não substitui rótulo.
- Plural e unidades corretos ("1 quarto", "2 quartos", "68 m²", "R$ 4.800/mês").
- O imóvel mostra tudo o que foi cadastrado: quartos, banheiros, vagas, área, condomínio, IPTU, comodidades, endereço.
- Valor que se repete diz o período: condomínio "/mês", IPTU "/mês" ou "/ano" conforme o cadastro, aluguel "/mês".

**Retorno ao usuário**
- Todo botão que envia formulário mostra que está trabalhando ("Salvando…") e não aceita clique duplo.
- Sucesso e erro aparecem no topo, com cor e texto, e dizem o que fazer a seguir.
- Ação destrutiva pede confirmação; ação reversível não precisa.
- Estados vazios explicam o próximo passo ("Nenhum contato ainda. Eles aparecem aqui quando alguém usa o formulário do site.").

**Navegação**
- O item de menu da tela atual fica destacado.
- Sempre existe caminho de volta (ex.: "← Voltar aos imóveis").
- Página não encontrada oferece o caminho de volta, com a marca da imobiliária.
- Quem esquece a senha consegue recuperá-la sozinho.

**Conversão (site público)**
- WhatsApp, telefone e e-mail da imobiliária ficam fáceis de achar (rodapé e página do imóvel).
- O formulário de contato já vem com uma mensagem sugerida sobre o imóvel.
- A listagem diz quantos imóveis achou e permite limpar os filtros.
- O filtro de comodidades só oferece o que algum imóvel publicado tem (nada de filtro que sempre volta vazio).
- Imóvel sem foto mostra um espaço reservado, não um bloco vazio.

**Produtividade (painel)**
- Contatos têm telefone clicável, link de WhatsApp e e-mail clicável.
- A lista de imóveis mostra a situação com destaque e leva ao anúncio publicado.
- A primeira foto é identificada como capa.
- Campo que só vale para alguns tipos (ex.: condomínio para apartamento, sala comercial ou condomínio fechado) aparece conforme a escolha, mas nunca esconde um valor já cadastrado.
- Listas longas de opções (comodidades) ficam agrupadas, com caixas de pelo menos 40 px de altura.
- Capa e ordem das fotos se mudam no painel com botões que funcionam no celular e no teclado (arrastar é só um atalho), e a mudança é salva com aviso.
- No site, as fotos abrem num carrossel com a capa primeiro, miniaturas logo abaixo, setas, contador, teclado e deslizar no celular.

**Acessibilidade e celular**
- Contraste mínimo 4.5:1 no texto; foco visível em todos os controles.
- Alvos de toque com pelo menos 40 px de altura.
- Sem rolagem horizontal em 375 px (o QA já mede isso).
- Imagens informativas com `alt`; decorativas com `alt=""`.

## Relatório
Lista curta por tela: problema, quem é afetado, prioridade, correção feita ou pendente. Separar o que foi visto rodando do que foi só lido no código.
