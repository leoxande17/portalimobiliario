"""Teste exploratório de ponta a ponta. Requer o app em :3000 e um Supabase (local) com o seed aplicado."""
import os, re, time, quopri, subprocess, sys
from playwright.sync_api import sync_playwright

ADMIN = os.getenv("QA_URL", "http://localhost:3000")
SITE = os.getenv("QA_SITE_URL", "http://acme.localhost:3000")
EMAIL, SENHA = os.getenv("QA_EMAIL", "admin@acme.test"), os.getenv("QA_SENHA", "senha1234")
DB = os.getenv("QA_PSQL", "psql -h /tmp -p 5433 -U postgres")
res = []

def sql(q): return subprocess.run(DB.split() + ["-Atc", q], capture_output=True, text=True).stdout.strip()
def sql_erro(q):  # devolve a mensagem de erro do banco ("" se o comando passou)
    r = subprocess.run(DB.split() + ["-Atc", q], capture_output=True, text=True); return r.stderr.strip() if (r.returncode or "ERROR" in r.stderr) else ""
ANON = os.getenv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "")
API = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321")

def caso(nome):
    def deco(fn):
        try:
            fn(); res.append(("OK", nome, ""))
        except Exception as e:
            res.append(("FALHA", nome, str(e).split("\n")[0][:170]))
        return fn
    return deco

def espera(pg): pg.wait_for_load_state("networkidle"); time.sleep(0.6)
def tem(pg, texto): assert texto.lower() in pg.inner_text("body").lower(), f"não apareceu: {texto!r} (url {pg.url.split('3000')[-1]})"

open("/tmp/foto.svg", "w").write('<svg xmlns="http://www.w3.org/2000/svg"/>')
with open("/tmp/quebrada.jpg", "wb") as f: f.write(b"isto nao e uma imagem")

with sync_playwright() as p:
    # QA_CHROMIUM: binário próprio quando o Playwright não consegue baixar o Chromium (ex.: rede restrita)
    exe = os.getenv("QA_CHROMIUM")
    br = p.chromium.launch(executable_path=exe, args=["--no-sandbox", "--no-zygote", "--disable-gpu"]) if exe else p.chromium.launch()
    ctx = br.new_context(viewport={"width": 1280, "height": 900}); ctx.set_default_timeout(6000)
    pg = ctx.new_page(); erros_js = []
    pg.on("pageerror", lambda e: erros_js.append(str(e)[:150]))
    # fotos de teste geradas pelo próprio navegador
    pg.set_content('<body style="margin:0;background:linear-gradient(red,blue);width:2400px;height:1600px">')
    pg.set_viewport_size({"width": 2400, "height": 1600}); pg.screenshot(path="/tmp/foto1.png"); pg.screenshot(path="/tmp/foto2.png")
    pg.set_viewport_size({"width": 1280, "height": 900})
    # logo de ~1,5 MB (dentro do limite de 2 MB anunciado na tela)
    open("/tmp/logo_grande.png", "wb").write(open("/tmp/foto1.png", "rb").read() + b"\0" * 1_500_000)

    @caso("público: listagem por domínio")
    def _(): pg.goto(SITE); tem(pg, "Acme Imóveis"); assert pg.locator(".item").count() >= 2, "menos de 2 imóveis"
    @caso("público: filtros finalidade/quartos/bairro/preço")
    def _():
        pg.goto(SITE + "/?finalidade=locacao&quartos=3&bairro=palhano&max=5000"); assert pg.locator(".item").count() == 1
    @caso("público: menu Comprar/Alugar sincroniza o filtro")
    def _():
        pg.goto(SITE); pg.get_by_role("link", name="Alugar").click(); espera(pg)
        v = pg.locator("select[name=finalidade]").input_value(); assert v == "locacao", f"select mostra {v!r} após clicar Alugar"
    @caso("público: lead grava e confirma ao visitante")
    def _():
        pg.goto(SITE + "/imovel/apto-centro-2q"); pg.fill("input[name=nome]", "Maria QA"); pg.fill("input[name=telefone]", "43988887777")
        pg.get_by_role("button", name="Enviar contato").click(); espera(pg)
        assert sql("select count(*) from leads where nome='Maria QA'") == "1", "lead não gravado"
        tem(pg, "enviado")
    @caso("segurança: contato com campo-isca não é gravado")
    def _():
        pg.goto(SITE + "/imovel/apto-centro-2q"); pg.fill("input[name=nome]", "Robo QA"); pg.fill("input[name=telefone]", "43911112222")
        pg.evaluate("document.querySelector('input[name=site]').value='http://spam.example'")
        pg.get_by_role("button", name="Enviar contato").click(); espera(pg); tem(pg, "enviado")
        assert sql("select count(*) from leads where nome='Robo QA'") == "0", "lead de robô foi gravado"
    @caso("segurança: contato vai para a imobiliária do site, mesmo trocando o formulário")
    def _():
        pg.goto(SITE + "/imovel/apto-centro-2q"); pg.fill("input[name=nome]", "Troca QA"); pg.fill("input[name=telefone]", "43933334444")
        pg.evaluate("document.querySelector('input[name=tenant_id]').value='00000000-0000-0000-0000-000000000001'")
        pg.get_by_role("button", name="Enviar contato").click(); espera(pg)
        assert sql("select t.slug from leads l join tenants t on t.id=l.tenant_id where l.nome='Troca QA'") == "acme", "lead foi para outro lugar"
    @caso("segurança: banco recusa contato para imóvel não publicado e textos enormes")
    def _():
        rasc = sql("insert into properties(tenant_id,titulo,slug,finalidade,tipo,preco,status) select id,'Rascunho QA','rascunho-qa','venda','casa',1,'rascunho' from tenants where slug='acme' returning id").split()[0]
        base = "set role anon; insert into leads(tenant_id,property_id,nome,telefone) select id, {p}, {n}, '43999990000' from tenants where slug='acme'"
        assert "row-level security" in sql_erro(base.format(p=f"'{rasc}'", n="'X'")), "aceitou lead de rascunho"
        assert "leads_nome_tam" in sql_erro(base.format(p="null", n="repeat('a',500)")), "aceitou nome enorme"
        sql("delete from properties where slug='rascunho-qa'")
    @caso("público: imóvel inexistente, sitemap e robots")
    def _():
        assert pg.goto(SITE + "/imovel/nao-existe").status == 404
        assert "apto-centro-2q" in pg.request.get("http://localhost:3000/sitemap.xml", headers={"Host": "acme.localhost:3000"}).text()
        assert "Sitemap:" in pg.request.get("http://localhost:3000/robots.txt", headers={"Host": "acme.localhost:3000"}).text()

    @caso("público: imóvel mostra características e caminho de volta")
    def _():
        pg.goto(SITE + "/imovel/apto-centro-2q"); assert pg.locator(".caracteristicas li").count() >= 3, "características não aparecem"
        tem(pg, "68 m²"); pg.get_by_role("link", name="Ver todos os imóveis").click(); espera(pg); assert pg.locator(".item").count() >= 2
    @caso("público: página não encontrada em português, com a marca e caminho de volta")
    def _():
        pg.goto(SITE + "/imovel/nao-existe"); tem(pg, "Página não encontrada"); tem(pg, "Acme")
        assert pg.get_by_role("link", name="Ver todos os imóveis").count() == 1
    @caso("público: listagem informa quantos imóveis achou e limpa filtros")
    def _():
        pg.goto(SITE + "/?tipo=casa"); tem(pg, "1 imóvel encontrado"); pg.get_by_role("link", name="Limpar filtros").click(); espera(pg); tem(pg, "imóveis encontrados")

    @caso("login: senha errada mostra aviso")
    def _():
        pg.goto(ADMIN + "/admin/login"); pg.fill("input[name=email]", EMAIL); pg.fill("input[name=senha]", "errada123")
        pg.get_by_role("button", name="Entrar").click(); espera(pg); tem(pg, "incorretos")
    @caso("login: senha correta")
    def _():
        pg.fill("input[name=email]", EMAIL); pg.fill("input[name=senha]", SENHA); pg.get_by_role("button", name="Entrar").click()
        pg.wait_for_url(re.compile(r"/admin$")); tem(pg, "Imóveis")

    estado = {}
    @caso("imóvel: cadastrar")
    def _():
        pg.goto(ADMIN + "/admin/imoveis/novo"); pg.fill("input[name=titulo]", "Sala QA"); pg.select_option("select[name=tipo]", "comercial")
        pg.fill("input[name=preco]", "250000.50"); pg.fill("input[name=bairro]", "Centro")
        assert pg.locator("select[name=status]").count() == 0, "voltou o seletor escondido de situação"
        pg.get_by_role("button", name="Publicar no site").click(); pg.wait_for_url(re.compile(r"/imoveis/[0-9a-f-]{36}")); estado["url"] = pg.url.split("?")[0]
        tem(pg, "publicado"); assert sql("select status from properties where titulo='Sala QA'") == "publicado"
    @caso("imóvel: condomínio aparece e some conforme o tipo e 'Condomínio fechado'; comodidades gravam")
    def _():
        pg.goto(estado["url"]); cond = pg.locator("input[name=condominio]")
        assert cond.is_visible(), "sala comercial deveria mostrar condomínio"
        pg.select_option("select[name=tipo]", "casa"); assert not cond.is_visible(), "casa sem valor mostra condomínio"
        pg.get_by_label("Condomínio fechado", exact=True).check(); assert cond.is_visible(), "condomínio fechado não mostra o campo"
        pg.get_by_label("Condomínio fechado", exact=True).uncheck(); pg.select_option("select[name=tipo]", "apartamento"); assert cond.is_visible()
        pg.get_by_label("Piscina", exact=True).check(); pg.get_by_label("Elevador").check(); cond.fill("520")
        pg.select_option("select[name=iptu_periodo]", "mensal"); pg.fill("input[name=iptu]", "80")
        pg.get_by_role("button", name="Salvar imóvel").click(); espera(pg); time.sleep(1)
        assert sql("select comodidades::text||condominio||iptu_periodo from properties where titulo='Sala QA'") == "{piscina,elevador}520.00mensal", "não gravou"
        assert pg.get_by_label("Piscina", exact=True).is_checked(), "tela não mostra a comodidade salva"
        sql("update properties set tipo='comercial', comodidades='{}' where titulo='Sala QA'")
    @caso("imóvel: CEP preenche rua, bairro, cidade e UF; mapa localiza e grava o ponto")
    def _():
        def via(route):
            route.fulfill(json={"cep": "86010-001", "logradouro": "Rua Sergipe", "bairro": "Centro", "localidade": "Londrina", "uf": "PR"})
        pg.route("https://viacep.com.br/**", via)
        pg.route("https://nominatim.openstreetmap.org/**", lambda r: r.fulfill(json=[{"lat": "-23.3105", "lon": "-51.1628"}]))
        pg.route("https://tile.openstreetmap.org/**", lambda r: r.fulfill(status=204))
        try:
            pg.goto(estado["url"]); pg.get_by_label("Mostrar o ponto exato").check()
            pg.fill("input[name=endereco]", ""); pg.fill("input[name=cep]", "86010001")
            pg.wait_for_function("document.querySelector('input[name=cidade]').value === 'Londrina'", timeout=5000)
            assert pg.locator("input[name=cep]").input_value() == "86010-001", "CEP sem máscara"
            assert pg.locator("input[name=endereco]").input_value().startswith("Rua Sergipe"), "rua não veio"
            assert pg.locator("input[name=uf]").input_value() == "PR" and pg.locator("input[name=bairro]").input_value() == "Centro"
            pg.wait_for_function("document.querySelector('input[name=lat]').value !== ''", timeout=5000)
            pg.locator("input[name=endereco]").fill("Rua Sergipe, 500")
            pg.get_by_role("button", name="Salvar imóvel").click(); espera(pg); time.sleep(1)
            assert sql("select cep||'|'||endereco||'|'||mapa||'|'||round(lat::numeric,3) from properties where titulo='Sala QA'") == "86010001|Rua Sergipe, 500|exato|-23.311", "não gravou CEP/mapa"
            pg.goto(SITE + "/imovel/" + sql("select slug from properties where titulo='Sala QA'"))
            assert "marker=" in (pg.locator(".mapa-anuncio iframe").get_attribute("src") or ""), "anúncio sem mapa com marcador"
        finally:
            pg.unroute("https://viacep.com.br/**"); pg.unroute("https://nominatim.openstreetmap.org/**"); pg.unroute("https://tile.openstreetmap.org/**")
    @caso("público: filtro de comodidades no celular abre e não cria rolagem lateral")
    def _():
        pg.set_viewport_size({"width": 375, "height": 800}); pg.goto(SITE)
        pg.locator("details.filtro-comodidades summary").click(); pg.get_by_label("Piscina", exact=True).check()
        pg.get_by_role("button", name="Buscar").click(); espera(pg)
        assert "comodidade=piscina" in pg.url and pg.locator(".item").count() >= 1, "filtro não aplicou"
        assert pg.evaluate("document.documentElement.scrollWidth <= innerWidth"), "rolagem horizontal"
        pg.set_viewport_size({"width": 1280, "height": 900})
    @caso("imóvel: editar mantém os valores escolhidos na tela")
    def _():
        pg.goto(estado["url"]); pg.select_option("select[name=finalidade]", "locacao"); pg.fill("input[name=titulo]", "Sala QA 2")
        pg.get_by_role("button", name="Salvar imóvel").click(); espera(pg); time.sleep(1)
        assert sql("select finalidade from properties where titulo='Sala QA 2'") == "locacao", "não gravou"
        v = pg.locator("select[name=finalidade]").input_value(), pg.locator("input[name=titulo]").input_value()
        assert v == ("locacao", "Sala QA 2"), f"tela mostra {v} depois de salvar"
    @caso("imóvel: erro do banco é avisado (valor fora do limite)")
    def _():
        pg.goto(estado["url"]); pg.fill("input[name=condominio]", "999999999999"); pg.get_by_role("button", name="Salvar imóvel").click(); espera(pg)
        tem(pg, "não foi possível")
    @caso("fotos: enviar duas com compressão")
    def _():
        pg.goto(estado["url"]); pg.locator("input[type=file]").set_input_files(["/tmp/foto1.png", "/tmp/foto2.png"])
        pg.wait_for_function("document.querySelectorAll('input[name=image_id]').length==2", timeout=12000)
        assert sql("select count(*) from property_images i join properties p on p.id=property_id where titulo like 'Sala QA%'") == "2"
    @caso("fotos: arquivo inválido gera aviso, sem travar")
    def _():
        pg.goto(estado["url"]); pg.locator("input[type=file]").set_input_files("/tmp/quebrada.jpg"); espera(pg); tem(pg, "falharam")
        assert pg.locator("input[type=file]").is_enabled()
    # ordem das fotos: a de menor "ordem" é a capa
    def ordem_banco(): return sql("select string_agg(i.id::text, ',' order by i.ordem) from property_images i join properties p on p.id=property_id where p.titulo like 'Sala QA%'").split(",")
    def ordem_tela(): return pg.eval_on_selector_all("input[name=image_id]", "els => els.map(e => e.value)")
    @caso("fotos: mais uma enviada vai para o fim, sem repetir posição")
    def _():
        pg.goto(estado["url"]); pg.locator("input[type=file]").set_input_files("/tmp/foto1.png")
        pg.wait_for_function("document.querySelectorAll('input[name=image_id]').length==3", timeout=12000)
        pos = sql("select string_agg(i.ordem::text, ',' order by i.ordem) from property_images i join properties p on p.id=property_id where p.titulo like 'Sala QA%'")
        assert pos == "0,1,2", f"posições no banco: {pos}"
    @caso("fotos: 'Usar como capa' troca a capa na tela e no banco, e vale depois de recarregar")
    def _():
        pg.goto(estado["url"]); espera(pg); antes = ordem_tela(); assert len(antes) >= 3, "precisa de 3 fotos"
        pg.locator(f'[data-foto="{antes[2]}"]').get_by_role("button", name="Usar como capa").click()
        pg.get_by_text("agora é a capa").wait_for(); time.sleep(0.5)
        assert ordem_banco()[0] == antes[2], "o banco não gravou a nova capa"
        pg.reload(); espera(pg); assert ordem_tela()[0] == antes[2], "a capa voltou depois de recarregar"
        assert pg.locator(f'[data-foto="{antes[2]}"] .selo').inner_text().strip() == "Capa", "selo Capa não acompanhou a foto"
        assert pg.locator(f'[data-foto="{antes[2]}"]').get_by_role("button", name="Usar como capa").count() == 0
    @caso("fotos: setas mudam a ordem e o foco segue a foto (teclado)")
    def _():
        pg.goto(estado["url"]); espera(pg); antes = ordem_tela()
        pg.get_by_role("button", name="Mover foto 1 para depois").focus(); pg.keyboard.press("Enter")
        pg.get_by_text("posição 2 de").wait_for(); time.sleep(0.5)
        esperado = [antes[1], antes[0]] + antes[2:]
        assert ordem_tela() == esperado and ordem_banco() == esperado, f"ordem errada: {ordem_banco()}"
        foco = pg.evaluate("document.activeElement.closest('[data-foto]')?.dataset.foto")
        assert foco == antes[0], "o foco não ficou na foto movida"
        assert pg.get_by_role("button", name="Mover foto 1 para antes").is_disabled()
    @caso("fotos: arrastar muda a ordem (computador)")
    def _():
        pg.goto(estado["url"]); espera(pg); antes = ordem_tela()
        pg.locator(f'[data-foto="{antes[2]}"]').drag_to(pg.locator(f'[data-foto="{antes[0]}"]'))
        pg.get_by_text("agora é a capa").wait_for(); time.sleep(0.5)
        assert ordem_banco() == [antes[2], antes[0], antes[1]], f"ordem depois de arrastar: {ordem_banco()}"
    @caso("fotos: painel e site usam a mesma capa")
    def _():
        capa = sql("select i.url from property_images i join properties p on p.id=property_id where p.titulo like 'Sala QA%' order by i.ordem limit 1")
        pg.goto(ADMIN + "/admin"); espera(pg)
        assert pg.locator("tr", has_text="Sala QA").locator("img.miniatura").get_attribute("src") == capa, "miniatura da lista não é a capa"
        slug = sql("select slug from properties where titulo like 'Sala QA%'"); pg.goto(f"{SITE}/imovel/{slug}"); espera(pg)
        assert pg.locator(".carrossel-palco img").get_attribute("src") == capa, "o carrossel não abre na capa"
    @caso("público: carrossel com miniaturas, setas, teclado e contador")
    def _():
        slug = sql("select slug from properties where titulo like 'Sala QA%'"); pg.goto(f"{SITE}/imovel/{slug}"); espera(pg)
        urls = sql("select string_agg(i.url, ' ' order by i.ordem) from property_images i join properties p on p.id=property_id where p.titulo like 'Sala QA%'").split()
        mini = pg.locator(".carrossel-mini"); assert mini.count() == len(urls), f"{mini.count()} miniaturas para {len(urls)} fotos"
        assert pg.locator(".carrossel-mini img").first.get_attribute("src") == urls[0]
        assert mini.nth(0).get_attribute("aria-current") == "true"
        pg.get_by_role("button", name="Próxima foto").click()
        assert pg.locator(".carrossel-palco img").get_attribute("src") == urls[1] and "2 /" in pg.locator(".carrossel-contador").inner_text()
        assert mini.nth(1).get_attribute("aria-current") == "true", "miniatura da foto atual não destacada"
        mini.nth(len(urls) - 1).click(); assert pg.locator(".carrossel-palco img").get_attribute("src") == urls[-1]
        pg.keyboard.press("ArrowRight"); assert pg.locator(".carrossel-palco img").get_attribute("src") == urls[0], "seta do teclado não volta ao início"
        pg.keyboard.press("ArrowLeft"); assert pg.locator(".carrossel-palco img").get_attribute("src") == urls[-1]
        assert pg.evaluate("document.querySelector('.carrossel-palco img').naturalWidth > 0"), "foto grande não carregou"
    @caso("público: carrossel no celular (375 px): deslizar troca a foto, sem rolagem lateral")
    def _():
        slug = sql("select slug from properties where titulo like 'Sala QA%'")
        m = br.new_context(viewport={"width": 375, "height": 800}, has_touch=True, is_mobile=True); mp = m.new_page()
        mp.goto(f"{SITE}/imovel/{slug}"); espera(mp)
        primeira = mp.locator(".carrossel-palco img").get_attribute("src")
        mp.evaluate("""() => { const el = document.querySelector('.carrossel-palco');
          const t = (x) => [new Touch({identifier: 1, target: el, clientX: x, clientY: 200})];
          el.dispatchEvent(new TouchEvent('touchstart', {touches: t(300), changedTouches: t(300), bubbles: true}));
          el.dispatchEvent(new TouchEvent('touchend', {touches: [], changedTouches: t(120), bubbles: true})); }""")
        time.sleep(0.3)
        assert mp.locator(".carrossel-palco img").get_attribute("src") != primeira, "deslizar não trocou a foto"
        assert "2 /" in mp.locator(".carrossel-contador").inner_text()
        assert mp.evaluate("document.documentElement.scrollWidth <= window.innerWidth"), "rolagem lateral em 375 px"
        alturas = mp.eval_on_selector_all(".carrossel-seta, .carrossel-mini", "els => els.map(e => e.getBoundingClientRect().height)")
        assert min(alturas) >= 40, f"alvo de toque menor que 40 px: {min(alturas)}"
        m.close()
    @caso("fotos: remover pede confirmação e remove uma")
    def _():
        pg.goto(estado["url"]); n = pg.locator("input[name=image_id]").count(); assert n, "sem fotos"
        pg.get_by_role("button", name="Remover foto").first.click(); time.sleep(0.5)
        assert pg.locator("input[name=image_id]").count() == n, "removeu sem confirmar"
        pg.get_by_role("button", name="Confirmar").first.click(); espera(pg); assert pg.locator("input[name=image_id]").count() == n - 1
    @caso("fotos: aparecem no site público")
    def _():
        slug = sql("select slug from properties where titulo like 'Sala QA%'"); pg.goto(f"{SITE}/imovel/{slug}"); espera(pg)
        assert pg.evaluate("[...document.querySelectorAll('.carrossel img')].some(i=>i.naturalWidth>0)"), "nenhuma foto carregada"
    @caso("imóvel: excluir pede confirmação")
    def _():
        pg.goto(estado["url"]); pg.get_by_text("Excluir este imóvel").click(); time.sleep(1)
        assert sql("select count(*) from properties where titulo like 'Sala QA%'") == "1", "excluiu sem pedir confirmação"
        pg.get_by_role("button", name=re.compile("Confirmar")).click(); pg.wait_for_url(re.compile(r"/admin(\?ok=excluido)?$")); tem(pg, "excluído")
        assert sql("select count(*) from properties where titulo like 'Sala QA%'") == "0"
    @caso("contatos: lead aparece no painel")
    def _(): pg.goto(ADMIN + "/admin/leads"); tem(pg, "Maria QA")

    @caso("contatos: telefone e WhatsApp clicáveis")
    def _():
        pg.goto(ADMIN + "/admin/leads"); assert pg.locator("a[href^='tel:']").count() >= 1, "telefone não é link"
        assert pg.locator("a[href*='wa.me/5543988887777']").count() >= 1, "sem link de WhatsApp"
    @caso("marca: salvar e a tela mostrar o novo valor")
    def _():
        pg.goto(ADMIN + "/admin/marca"); pg.fill("input[name=nome]", "Acme QA"); pg.fill("input[name=cor_primaria]", "#aa2233")
        pg.fill("input[name=whatsapp]", "(43) 99999-0000"); pg.get_by_role("button", name="Salvar marca").click(); espera(pg); tem(pg, "salvas")
        assert sql("select nome||cor_primaria||whatsapp from tenants where slug='acme'") == "Acme QA#aa22335543999990000"
        v = pg.locator("input[name=nome]").input_value(), pg.locator("input[name=cor_primaria]").input_value()
        assert v == ("Acme QA", "#aa2233"), f"tela mostra {v}"
    @caso("marca: logo de 1,5 MB (tela promete até 2 MB)")
    def _():
        pg.goto(ADMIN + "/admin/marca"); pg.locator("input[name=logo]").set_input_files("/tmp/logo_grande.png")
        pg.get_by_role("button", name="Salvar marca").click(); espera(pg); time.sleep(1); tem(pg, "salvas")
        assert sql("select logo_url is not null from tenants where slug='acme'") == "t"
    @caso("marca: WhatsApp do site leva código do país")
    def _():
        pg.goto(SITE + "/imovel/apto-centro-2q"); h = pg.get_by_role("link", name="Chamar no WhatsApp").get_attribute("href")
        assert "wa.me/5543999990000" in h, f"link: {h.split('?')[0]}"

    @caso("domínios: inválido, novo, duplicado, verificar sem DNS, remover")
    def _():
        def add(d): pg.goto(ADMIN + "/admin/dominios"); pg.fill("input[name=dominio]", d); pg.get_by_role("button", name="Adicionar domínio").click(); espera(pg)
        add("abc"); tem(pg, "inválido"); add("https://www.qa-teste.invalid/x"); tem(pg, "cadastrado")
        add("www.qa-teste.invalid"); tem(pg, "já está cadastrado")
        pg.get_by_role("button", name="Verificar").click(); espera(pg); tem(pg, "DNS ainda não")
        pg.locator("tr", has_text="qa-teste").get_by_role("button", name="Remover").click(); espera(pg)
        conf = pg.get_by_role("button", name=re.compile("Confirmar"))
        if conf.count(): conf.click(); espera(pg)
        assert sql("select count(*) from tenant_domains where domain like '%qa-teste%'") == "0"

    @caso("segurança: domínios da plataforma não podem ser cadastrados")
    def _():
        for d in ("qualquer.localhost", "localhost"):
            pg.goto(ADMIN + "/admin/dominios"); pg.fill("input[name=dominio]", d); pg.get_by_role("button", name="Adicionar domínio").click(); espera(pg); tem(pg, "inválido")
        assert sql("select count(*) from tenant_domains where domain='qualquer.localhost'") == "0"
    @caso("segurança: administrador não muda status nem endereço da imobiliária pela API")
    def _():
        uid = sql(f"select id from auth.users where email='{EMAIL}'")
        claims = '{"sub":"%s","role":"authenticated"}' % uid
        pre = f"set role authenticated; select set_config('request.jwt.claim.sub','{uid}',false), set_config('request.jwt.claims','{claims}',false);"
        assert "permission denied" in sql_erro(pre + " update tenants set ativo=false where slug='acme'"), "conseguiu desativar"
        assert "permission denied" in sql_erro(pre + " update tenants set slug='outro' where slug='acme'"), "conseguiu trocar o slug"
        assert sql_erro(pre + " update tenants set nome=nome where slug='acme'") == "", "não consegue mais editar a marca"
        assert "property_images_url_http" in sql_erro(pre + " insert into property_images(property_id,tenant_id,url,ordem) select id,tenant_id,'javascript:alert(1)',99 from properties where slug='apto-centro-2q'"), "aceitou endereço de foto perigoso"
    @caso("plataforma: organizador cadastra corretor, que aceita o e-mail e cria a senha")
    def _():
        import requests
        chave = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
        requests.post(f"{API}/auth/v1/admin/users", json={"email": "plat@acme.test", "password": SENHA, "email_confirm": True},
                      headers={"Authorization": f"Bearer {chave}", "apikey": chave}, proxies={"http": None, "https": None})
        sql("insert into platform_admins select id from auth.users where email='plat@acme.test' on conflict do nothing")
        cp = br.new_context(); cp.set_default_timeout(6000); p = cp.new_page(); estado["plat"] = p
        p.goto(ADMIN + "/admin/login"); p.fill("input[name=email]", "plat@acme.test"); p.fill("input[name=senha]", SENHA)
        p.get_by_role("button", name="Entrar").click(); p.wait_for_url(re.compile(r"/admin/plataforma")); espera(p)
        p.get_by_role("link", name=re.compile("Acme")).first.click(); espera(p)
        open(os.getenv("QA_DIR", "/tmp/qa-portal") + "/mail.txt", "w").close()
        p.fill("input[name=email]", "corretor@acme.test"); p.fill("input[name=nome]", "Corretor QA")
        p.get_by_role("button", name="Cadastrar usuário").click(); espera(p); tem(p, "Usuário cadastrado")
        corpo = quopri.decodestring(open(os.getenv("QA_DIR", "/tmp/qa-portal") + "/mail.txt", "rb").read()).decode("utf-8", "ignore")
        link = re.search(r'href="([^"]+/auth/confirm[^"]+)"', corpo).group(1).replace("&amp;", "&")
        c2 = br.new_context(); c2.set_default_timeout(6000); q = c2.new_page(); estado["c2"] = q
        q.goto(link); espera(q); tem(q, "Defina a sua senha"); q.fill("input[name=senha]", "curta123456"); q.get_by_role("button", name="Salvar senha").click(); espera(q); tem(q, "Senha atualizada")
    @caso("equipe: administrador da imobiliária vê a equipe, sem botão de convidar")
    def _():
        pg.goto(ADMIN + "/admin/equipe"); espera(pg); tem(pg, "Corretor QA"); tem(pg, "organizador da plataforma")
        assert pg.get_by_role("button", name=re.compile("Convidar|Remover|Cadastrar")).count() == 0, "equipe ainda deixa mexer nos usuários"
    @caso("permissões: corretor não vê nem abre telas de admin")
    def _():
        q = estado["c2"]; q.goto(ADMIN + "/admin"); assert q.get_by_role("link", name="Marca").count() == 0
        q.goto(ADMIN + "/admin/marca"); espera(q); tem(q, "permissão")
    @caso("plataforma: remover usuário revoga o acesso")
    def _():
        p = estado["plat"]; p.locator("tr", has_text="corretor@").get_by_role("button", name="Remover").click()
        conf = p.get_by_role("button", name=re.compile("Confirmar"))
        if conf.count(): conf.click(); espera(p)
        tem(p, "Acesso removido")
        q = estado["c2"]; q.goto(ADMIN + "/admin"); espera(q); tem(q, "não está vinculado")
    @caso("celular: sem rolagem horizontal")
    def _():
        pg.set_viewport_size({"width": 375, "height": 800}); ruins = []
        for u in [SITE, SITE + "/imovel/apto-centro-2q", ADMIN + "/admin", ADMIN + "/admin/leads", ADMIN + "/admin/equipe", ADMIN + "/admin/marca"]:
            pg.goto(u); w = pg.evaluate("document.documentElement.scrollWidth")
            if w > 376: ruins.append(f"{u.split('3000')[-1] or '/'}={w}px")
        pg.set_viewport_size({"width": 1280, "height": 900}); assert not ruins, ", ".join(ruins)
    @caso("sair encerra a sessão")
    def _():
        pg.goto(ADMIN + "/admin"); pg.get_by_role("button", name="Sair").click(); espera(pg); pg.goto(ADMIN + "/admin"); assert "/login" in pg.url
    @caso("login: esqueci a senha envia link e permite criar nova senha")
    def _():
        caixa = os.getenv("QA_DIR", "/tmp/qa-portal") + "/mail.txt"; open(caixa, "w").close()
        c3 = br.new_context(); c3.set_default_timeout(6000); r = c3.new_page()
        r.goto(ADMIN + "/admin/login"); r.get_by_role("link", name="Esqueci minha senha").click(); espera(r)
        r.fill("input[name=email]", EMAIL); r.get_by_role("button", name="Enviar link").click(); espera(r); tem(r, "enviamos um link")
        time.sleep(1.5); corpo = quopri.decodestring(open(caixa, "rb").read()).decode("utf-8", "ignore")
        link = re.search(r'href="([^"]+)"', corpo).group(1).replace("&amp;", "&")
        r.goto(link); espera(r); tem(r, "Defina a sua senha"); r.fill("input[name=senha]", "novaSenha987"); r.get_by_role("button", name="Salvar senha").click(); espera(r); tem(r, "Senha atualizada")
        c4 = br.new_context(); t = c4.new_page(); t.goto(ADMIN + "/admin/login"); t.fill("input[name=email]", EMAIL); t.fill("input[name=senha]", "novaSenha987")
        t.get_by_role("button", name="Entrar").click(); t.wait_for_url(re.compile(r"/admin$"), timeout=8000); c3.close(); c4.close()
    @caso("recuperar senha não revela se o e-mail existe")
    def _():
        c5 = br.new_context(); r = c5.new_page(); r.goto(ADMIN + "/admin/recuperar"); r.fill("input[name=email]", "ninguem@nao.existe")
        r.get_by_role("button", name="Enviar link").click(); espera(r); tem(r, "Se este e-mail tiver acesso"); c5.close()
    @caso("segurança: cabeçalhos de proteção no painel e no site")
    def _():
        host_site = SITE.split("//", 1)[1].split("/")[0]
        for url, extra in ((ADMIN + "/admin/login", {}), (ADMIN + "/", {"Host": host_site})):
            h = pg.request.get(url, headers=extra).headers
            assert h.get("x-frame-options") == "DENY", f"{url}: sem X-Frame-Options"
            assert h.get("x-content-type-options") == "nosniff" and "x-powered-by" not in h, f"{url}: cabeçalhos faltando"
    @caso("segurança: visitante não lista arquivos nem chama funções internas")
    def _():
        assert sql("set role anon; select count(*) from storage.objects").splitlines()[-1] == "0", "anônimo enxerga a lista de arquivos"
        for f in ("is_member", "is_admin", "equipe_do_tenant", "admin_user_id_by_email"):
            r = pg.request.post(f"{API}/rest/v1/rpc/{f}", headers={"apikey": ANON, "Authorization": f"Bearer {ANON}", "Content-Type": "application/json"}, data='{"t":"00000000-0000-0000-0000-000000000000","e":"x"}')
            assert r.status in (401, 403, 404), f"{f} respondeu {r.status} para anônimo"
    res.append(("OK" if not erros_js else "FALHA", "sem exceções de JavaScript", "; ".join(erros_js[:3])))
    br.close()

for s, n, d in res: print(f"{s:5} {n}" + (f"  -> {d}" if d else ""))
falhas = sum(s != "OK" for s, *_ in res); print(f"\n{len(res)-falhas}/{len(res)} passaram"); sys.exit(1 if falhas else 0)
