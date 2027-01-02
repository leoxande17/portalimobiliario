"""Perfis, equipe e plataforma: testes sem navegador (HTTP + banco). Requer o ambiente do run.sh no ar.

Entra como cada perfil com o cookie de sessão do Supabase e envia os formulários do painel
como um navegador sem JavaScript (campo $ACTION_ID_*). As regras de RLS são conferidas no banco
como o papel `authenticated`, do mesmo jeito que a API do Supabase faz.
"""
import base64, json, os, subprocess, sys
import requests
from bs4 import BeautifulSoup

APP = os.getenv("QA_URL", "http://localhost:3000")
API = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "http://localhost:54321")
ANON = os.environ["NEXT_PUBLIC_SUPABASE_ANON_KEY"]
SERVICE = os.environ["SUPABASE_SERVICE_ROLE_KEY"]
DB = os.getenv("QA_PSQL", "psql -h /tmp -p 5433 -U postgres").split()
HOST = APP.split("//", 1)[1]
res = []


def sql(q):
    return subprocess.run(DB + ["-qAtc", q], capture_output=True, text=True).stdout.strip()


def como(uid, q):
    """Roda q como usuário autenticado; devolve (saída, erro)."""
    script = (f"begin; set local role authenticated; select set_config('request.jwt.claims', '{{\"sub\":\"{uid}\",\"role\":\"authenticated\"}}', true) \\g /dev/null\n"
              f"select set_config('request.jwt.claim.sub', '{uid}', true) \\g /dev/null\n{q}\nrollback;")
    r = subprocess.run(DB + ["-qAt"], input=script, capture_output=True, text=True)
    return r.stdout.strip(), (r.stderr.strip() if "ERROR" in r.stderr else "")


def linhas(uid, q):  # conta linhas afetadas por um update/insert/delete
    out, err = como(uid, f"with x as ({q} returning 1) select count(*) from x;")
    return err or out


def caso(nome):
    def deco(fn):
        try:
            fn(); res.append(("OK", nome, ""))
        except Exception as e:
            res.append(("FALHA", nome, str(e).split("\n")[0][:170]))
        return fn
    return deco


def criar_usuario(email):
    requests.post(f"{API}/auth/v1/admin/users", json={"email": email, "password": "senha1234", "email_confirm": True},
                  headers={"Authorization": f"Bearer {SERVICE}", "apikey": SERVICE}, proxies={"http": None, "https": None})
    return sql(f"select id from auth.users where email='{email}'")


class Sessao:
    def __init__(self, email):
        r = requests.post(f"{API}/auth/v1/token?grant_type=password", json={"email": email, "password": "senha1234"},
                          headers={"apikey": ANON}, proxies={"http": None, "https": None})
        r.raise_for_status()
        valor = "base64-" + base64.urlsafe_b64encode(json.dumps(r.json()).encode()).decode().rstrip("=")
        self.s = requests.Session(); self.s.trust_env = False
        nome = "sb-" + API.split("//", 1)[1].split(":")[0].split(".")[0] + "-auth-token"
        partes = [valor[i:i + 3180] for i in range(0, len(valor), 3180)]
        for i, p in enumerate(partes):
            self.s.cookies.set(nome if len(partes) == 1 else f"{nome}.{i}", p)

    def get(self, path, host=HOST):
        return self.s.get(APP + path, headers={"Host": host}, allow_redirects=False)

    def texto(self, path):
        return BeautifulSoup(self.get(path).text, "html.parser").get_text(" ", strip=True)

    def enviar(self, path, quem, campos, tirar=()):
        """quem: texto que aparece no formulário (o primeiro é o Sair do topo)."""
        soup = BeautifulSoup(self.get(path).text, "html.parser")
        form = next(f for f in soup.find_all("form") if quem in f.get_text(" ", strip=True))
        dados = {}
        for i in form.find_all(["input", "select", "textarea"]):
            n = i.get("name")
            if not n or i.get("disabled") is not None: continue
            if i.name == "input" and i.get("type") in ("checkbox", "radio") and i.get("checked") is None: continue
            if i.name == "select":
                o = i.find("option", selected=True) or i.find("option"); dados[n] = o.get("value", o.text) if o else ""
            elif i.name == "input" and i.get("type") == "checkbox" and n in dados:
                # várias caixas com o mesmo nome (ex.: comodidades) viram uma lista
                dados[n] = (dados[n] if isinstance(dados[n], list) else [dados[n]]) + [i.get("value", "on")]
            else:
                dados[n] = i.get("value", "on" if i.get("type") == "checkbox" else "")
        for t in tirar: dados.pop(t, None)
        dados.update(campos)
        partes = [(k, (None, x)) for k, v in dados.items() for x in (v if isinstance(v, list) else [v])]
        return self.s.post(APP + path, files=partes, headers={"Host": HOST}, allow_redirects=False)


# --- dados: uma imobiliária extra e um usuário por perfil ---
T = sql("select id from tenants where slug='acme'")
OUTRA = sql("insert into tenants(nome,slug) values ('Outra QA','outra-qa') returning id").splitlines()[0]
U = {k: criar_usuario(f"{k}@perfis.test") for k in ("gerente", "corretor1", "corretor2", "outra", "plat", "inativo")}
ADM = sql("select id from auth.users where email='admin@acme.test'")
sql(f"""insert into memberships(user_id,tenant_id,papel,nome) values
 ('{U['gerente']}','{T}','gerente','Gerente QA'), ('{U['corretor1']}','{T}','corretor','Corretor Um'),
 ('{U['corretor2']}','{T}','corretor','Corretor Dois'), ('{U['outra']}','{OUTRA}','admin','Admin Outra');
 insert into memberships(user_id,tenant_id,papel,ativo) values ('{U['inativo']}','{T}','corretor',false);
 insert into platform_admins values ('{U['plat']}');
 update properties set responsavel_id='{U['corretor1']}' where tenant_id='{T}';
 insert into properties(id,tenant_id,slug,titulo,tipo,finalidade,preco,responsavel_id) values
  ('22222222-2222-2222-2222-222222222222','{T}','do-c2','Rascunho do Corretor Dois','apartamento','venda',1,'{U['corretor2']}');
 insert into leads(tenant_id,property_id,nome) values ('{T}','22222222-2222-2222-2222-222222222222','Contato do Dois');""")
P1 = sql(f"select id from properties where responsavel_id='{U['corretor1']}' order by slug limit 1")
P2 = "22222222-2222-2222-2222-222222222222"


@caso("perfis/banco: corretor vê só os próprios imóveis e contatos")
def _():
    out, _ = como(U["corretor2"], f"select count(*) from properties where tenant_id='{T}' and status<>'publicado'; select count(*) from leads;")
    assert out.split() == ["1", "1"], f"corretor 2 vê rascunhos/contatos: {out.split()}"
    out, _ = como(U["corretor1"], f"select count(*) from properties where id='{P2}'; select count(*) from leads where nome='Contato do Dois';")
    assert out.split() == ["0", "0"], "corretor 1 vê o rascunho ou o contato do corretor 2"


@caso("perfis/banco: gerente vê e atribui tudo; administrador idem")
def _():
    for u in (U["gerente"], ADM):
        out, _ = como(u, f"select count(*) from properties where id='{P2}'; select count(*) from leads where nome='Contato do Dois';")
        assert out.split() == ["1", "1"], f"{u} não vê tudo"
    assert linhas(U["gerente"], f"update properties set responsavel_id='{U['corretor2']}' where id='{P1}'") == "1"


@caso("perfis/banco: corretor não edita nem exclui imóvel de colega, nem troca o responsável")
def _():
    assert linhas(U["corretor2"], f"update properties set titulo='x' where id='{P1}'") == "0", "editou imóvel do colega"
    assert linhas(U["corretor1"], f"delete from properties where id='{P1}'") == "0", "excluiu sem permissão"
    assert "responsável" in linhas(U["corretor1"], f"update properties set responsavel_id='{U['corretor2']}' where id='{P1}'")
    assert "row-level security" in linhas(U["corretor1"], f"insert into properties(tenant_id,slug,titulo,tipo,finalidade,preco,responsavel_id) values ('{T}','x1','x','apartamento','venda',1,'{U['corretor2']}')")
    assert linhas(U["corretor1"], f"insert into properties(tenant_id,slug,titulo,tipo,finalidade,preco,responsavel_id) values ('{T}','x2','x','apartamento','venda',1,'{U['corretor1']}')") == "1"


@caso("perfis/banco: outra imobiliária e membro inativo não alcançam nada")
def _():
    for u in (U["outra"], U["inativo"]):
        assert linhas(u, f"update properties set titulo='x' where id='{P1}'") == "0"
        out, _ = como(u, f"select count(*) from leads where tenant_id='{T}'; select count(*) from corretores_do_tenant('{T}');")
        assert out.split() == ["0", "0"], f"{u} alcançou dados da Acme"


@caso("perfis/banco: ninguém se promove (papel, plataforma, permissões)")
def _():
    assert linhas(U["corretor1"], f"update memberships set papel='admin' where user_id='{U['corretor1']}'") == "0"
    assert "row-level security" in linhas(U["corretor1"], f"insert into platform_admins values ('{U['corretor1']}')")
    for u in (U["corretor1"], U["gerente"], U["outra"]):
        assert "row-level security" in linhas(u, f"insert into role_permissions values ('{T}','corretor','imoveis_excluir',true)"), f"{u} mudou permissões"
    assert "permission denied" in como(U["corretor1"], f"select * from equipe_do_tenant('{T}');")[1]


@caso("perfis/banco: fotos e logo seguem o perfil")
def _():
    def pode(u, nome): return como(u, f"select pode_gravar_arquivo('{nome}');")[0]
    assert pode(U["corretor1"], f"{T}/{P1}/a.jpg") == "t" and pode(U["corretor2"], f"{T}/{P1}/a.jpg") == "f"
    assert pode(U["corretor1"], f"{T}/marca/a.png") == "f" and pode(ADM, f"{T}/marca/a.png") == "t"
    assert pode(U["outra"], f"{T}/{P1}/a.jpg") == "f" and pode(ADM, f"{T}/../{P1}/a.jpg") == "f"


@caso("perfis/banco: ordem e capa das fotos seguem o perfil")
def _():
    ids = sql(f"""insert into property_images(property_id,tenant_id,url,ordem) values
      ('{P1}','{T}','https://x.test/a.webp',0), ('{P1}','{T}','https://x.test/b.webp',1) returning id""").splitlines()
    ids = [i for i in ids if len(i) == 36]
    nova = "array['" + "','".join(reversed(ids)) + "']::uuid[]"
    ordem = f"select string_agg(id::text, ',' order by ordem) from property_images where property_id='{P1}'"
    out, err = como(U["corretor1"], f"select reordenar_fotos('{P1}', {nova}) \\g /dev/null\n{ordem};")
    assert not err and out == ",".join(reversed(ids)), f"responsável não reordenou: {err or out}"
    for u in (U["corretor2"], U["outra"], U["inativo"]):
        assert "sem permissão" in como(u, f"select reordenar_fotos('{P1}', {nova});")[1], f"{u} reordenou fotos alheias"
    assert "mudou" in como(ADM, f"select reordenar_fotos('{P1}', array['{ids[0]}','{ids[0]}']::uuid[]);")[1], "aceitou lista com foto repetida"
    assert "mudou" in como(ADM, f"select reordenar_fotos('{P1}', array['{ids[0]}']::uuid[]);")[1], "aceitou lista incompleta"
    r = requests.post(f"{API}/rest/v1/rpc/reordenar_fotos", headers={"apikey": ANON, "Authorization": f"Bearer {ANON}"},
                      json={"pid": P1, "ids": ids}, proxies={"http": None, "https": None})
    assert r.status_code in (401, 403, 404), f"anônimo chamou reordenar_fotos ({r.status_code})"
    sql(f"delete from property_images where property_id='{P1}'")


@caso("segurança: visitante não chama as funções novas")
def _():
    for f in ("tem_permissao", "minhas_permissoes", "corretores_do_tenant", "pode_editar_imovel", "is_platform_admin"):
        r = requests.post(f"{API}/rest/v1/rpc/{f}", headers={"apikey": ANON, "Authorization": f"Bearer {ANON}"}, json={},
                          proxies={"http": None, "https": None})
        assert r.status_code in (401, 403, 404), f"{f} respondeu {r.status_code} para anônimo"


adm, ger, c1, c2, plat = (Sessao(e) for e in ("admin@acme.test", "gerente@perfis.test", "corretor1@perfis.test", "corretor2@perfis.test", "plat@perfis.test"))


@caso("plataforma: cadastra imobiliária com subdomínio e administrador convidado")
def _():
    r = plat.enviar("/admin/plataforma", "Cadastrar imobiliária", {"nome": "Casa Nova QA", "email": "dono@perfis.test", "nome_admin": "Dono QA"})
    assert "ok=criada" in r.headers.get("location", ""), r.headers.get("location")
    assert sql("select count(*) from tenant_domains d join tenants t on t.id=d.tenant_id where t.slug='casa-nova-qa' and d.principal and d.verificado") == "1"
    assert sql("select papel||'/'||nome from memberships m join auth.users u on u.id=m.user_id where u.email='dono@perfis.test'") == "admin/Dono QA"
    site = HOST.replace("localhost", "casa-nova-qa.localhost")
    assert requests.get(APP + "/", headers={"Host": site}, proxies={"http": None, "https": None}).status_code == 200, "site novo não abriu"


@caso("plataforma: endereço repetido ou reservado é recusado com aviso")
def _():
    assert "erro=existe" in plat.enviar("/admin/plataforma", "Cadastrar imobiliária", {"nome": "X", "slug": "casa-nova-qa"}).headers["location"]
    assert "erro=slug" in plat.enviar("/admin/plataforma", "Cadastrar imobiliária", {"nome": "X", "slug": "admin"}).headers["location"]
    assert "Escolha outro" in plat.texto("/admin/plataforma?erro=existe")


@caso("plataforma: desativar tira o site do ar")
def _():
    tid = sql("select id from tenants where slug='casa-nova-qa'")
    plat.enviar(f"/admin/plataforma/{tid}", "Situação", {"ativo": "nao"})
    site = HOST.replace("localhost", "casa-nova-qa.localhost")
    assert requests.get(APP + "/", headers={"Host": site}, proxies={"http": None, "https": None}).status_code == 404


@caso("plataforma: só o administrador da plataforma entra e chama as ações")
def _():
    for s in (adm, ger, c1):
        assert "erro=permissao" in s.get("/admin/plataforma").headers.get("location", "")
    soup = BeautifulSoup(plat.get("/admin/plataforma").text, "html.parser")
    form = next(f for f in soup.find_all("form") if "Cadastrar imobiliária" in f.get_text())
    dados = {i["name"]: i.get("value", "") for i in form.find_all("input") if i.get("name")}
    dados.update({"nome": "Invasora", "slug": "invasora"})
    c2.s.post(APP + "/admin/plataforma", files={k: (None, v) for k, v in dados.items()}, headers={"Host": HOST}, allow_redirects=False)
    assert sql("select count(*) from tenants where slug='invasora'") == "0", "corretor criou imobiliária"


@caso("plataforma: organizador cadastra, edita, desativa e remove usuário de uma imobiliária")
def _():
    r = plat.enviar(f"/admin/plataforma/{T}", "Cadastrar usuário", {"email": "novo@perfis.test", "nome": "Novo QA", "papel": "corretor", "telefone": "43999990000", "creci": "12345-F"})
    assert "ok=convidado" in r.headers.get("location", ""), r.headers.get("location")
    uid = sql("select id from auth.users where email='novo@perfis.test'")
    assert sql(f"select nome||'/'||telefone||'/'||creci||'/'||papel||'/'||ativo from memberships where user_id='{uid}' and tenant_id='{T}'") == "Novo QA/43999990000/12345-F/corretor/true"
    assert "Usuário cadastrado" in plat.texto(r.headers["location"])
    r = plat.enviar(f"/admin/plataforma/{T}/usuario/{uid}", "Salvar", {"papel": "gerente", "ativo": "nao", "creci": "999-J"})
    assert "ok=atualizado" in r.headers.get("location", "") and sql(f"select papel||'/'||ativo||'/'||creci from memberships where user_id='{uid}'") == "gerente/false/999-J"
    assert "Inativo" in plat.texto(f"/admin/plataforma/{T}")
    # o organizador também muda o administrador da imobiliária
    plat.enviar(f"/admin/plataforma/{T}/usuario/{ADM}", "Salvar", {"nome": "Admin Acme"})
    assert sql(f"select nome||'/'||papel||'/'||ativo from memberships where user_id='{ADM}'") == "Admin Acme/admin/true"
    sql(f"update properties set responsavel_id='{uid}' where id='{P2}'")
    r = plat.enviar(f"/admin/plataforma/{T}", "Remover", {"user_id": uid})
    assert "ok=removido" in r.headers.get("location", "") and sql(f"select count(*) from memberships where user_id='{uid}'") == "0"
    assert sql(f"select coalesce(responsavel_id::text,'nulo') from properties where id='{P2}'") == "nulo", "imóvel ficou com responsável removido"
    sql(f"update properties set responsavel_id='{U['corretor2']}' where id='{P2}'")


@caso("plataforma: e-mail de outra imobiliária e usuário de outra imobiliária pela URL são recusados")
def _():
    r = plat.enviar(f"/admin/plataforma/{T}", "Cadastrar usuário", {"email": "outra@perfis.test"})
    assert "erro=outra" in r.headers.get("location", "") and sql(f"select count(*) from memberships where user_id='{U['outra']}'") == "1"
    assert plat.get(f"/admin/plataforma/{T}/usuario/{U['outra']}").status_code == 404
    r = plat.enviar(f"/admin/plataforma/{T}/usuario/{U['corretor1']}", "Salvar", {"id": OUTRA})
    assert "erro=salvar" in r.headers.get("location", ""), "editou usando a imobiliária errada"


@caso("equipe: administrador da imobiliária só vê a equipe, sem cadastrar, editar nem remover")
def _():
    html = BeautifulSoup(adm.get("/admin/equipe").text, "html.parser"); t = html.get_text(" ", strip=True)
    assert "Corretor Um" in t and "organizador da plataforma" in t
    textos = [f.get_text(" ", strip=True) for f in html.find_all("form")]
    assert textos == ["Sair"], f"equipe ainda tem formulários: {textos}"
    assert adm.get(f"/admin/equipe/{U['corretor1']}").status_code == 404, "tela de editar membro ainda existe"
    # um administrador que reenvie o formulário da plataforma é barrado antes de gravar
    soup = BeautifulSoup(plat.get(f"/admin/plataforma/{T}").text, "html.parser")
    form = next(f for f in soup.find_all("form") if "Cadastrar usuário" in f.get_text())
    dados = {i["name"]: i.get("value", "") for i in form.find_all(["input", "select"]) if i.get("name")}
    dados.update({"email": "intruso@perfis.test", "papel": "admin"})
    for s in (adm, ger):
        r = s.s.post(APP + f"/admin/plataforma/{T}", files={k: (None, v) for k, v in dados.items()}, headers={"Host": HOST}, allow_redirects=False)
        assert "erro=permissao" in r.headers.get("location", ""), f"{r.status_code} {r.headers.get('location')}"
    assert sql("select count(*) from auth.users where email='intruso@perfis.test'") == "0", "administrador da imobiliária criou usuário"


@caso("plataforma: organizador cai direto na plataforma, mesmo com vínculo a uma imobiliária")
def _():
    sql(f"insert into memberships(user_id,tenant_id,papel) values ('{U['plat']}','{OUTRA}','admin')")
    try:
        for path in ("/admin", "/admin/imoveis/novo", "/admin/equipe", "/admin/conta"):
            assert plat.get(path).headers.get("location", "").endswith("/admin/plataforma"), f"{path} não levou à plataforma"
        t = plat.texto("/admin/plataforma"); assert "Meu painel" not in t and "Conta" in t
        assert "Nova senha" in plat.texto("/admin/plataforma/conta")
        assert "erro=permissao" in adm.get("/admin/plataforma/conta").headers.get("location", "")
    finally:
        sql(f"delete from memberships where user_id='{U['plat']}'")


@caso("plataforma: organizador abre o painel de uma imobiliária, cadastra imóvel e vê contatos")
def _():
    r = plat.enviar(f"/admin/plataforma/{T}", "Imóveis e painel", {})
    assert r.headers.get("location", "").endswith("/admin"), r.headers.get("location")
    html = BeautifulSoup(plat.get("/admin").text, "html.parser"); topo = html.select_one("header").get_text(" ", strip=True)
    assert "Plataforma" in topo and "Acme" in topo and "Usuários" in topo and "Equipe" not in topo, f"topo: {topo}"
    assert "Rascunho do Corretor Dois" in html.get_text(" ", strip=True), "não vê os imóveis da imobiliária"
    r = plat.enviar("/admin/imoveis/novo", "Salvar imóvel", {"titulo": "Imóvel do organizador", "preco": "350000", "status": "publicado"})
    assert "/admin/imoveis/" in r.headers.get("location", ""), f"não salvou: {r.status_code} {r.headers.get('location')}"
    assert sql(f"select tenant_id||'/'||status||'/'||coalesce(responsavel_id::text,'nulo') from properties where titulo='Imóvel do organizador'") == f"{T}/publicado/nulo"
    r = plat.enviar(f"/admin/imoveis/{P2}", "Salvar imóvel", {"titulo": "Editado pelo organizador"})
    assert "ok=1" in r.headers.get("location", "") and sql(f"select titulo from properties where id='{P2}'") == "Editado pelo organizador"
    assert "Contato do Dois" in plat.texto("/admin/leads"), "não vê os contatos"
    assert plat.get("/admin/equipe").headers.get("location", "").endswith(f"/admin/plataforma/{T}")
    assert plat.get("/admin/conta").headers.get("location", "").endswith("/admin/plataforma/conta")
    # trocar de imobiliária
    plat.enviar(f"/admin/plataforma/{OUTRA}", "Imóveis e painel", {})
    assert "Outra QA" in BeautifulSoup(plat.get("/admin").text, "html.parser").select_one("header").get_text(" ")
    sql(f"update properties set titulo='Rascunho do Corretor Dois' where id='{P2}'")


@caso("plataforma: atalhos da tela inicial cadastram imóvel e usuário escolhendo a imobiliária")
def _():
    r = plat.enviar("/admin/plataforma", "Cadastrar imóvel", {"id": OUTRA})
    assert r.headers.get("location", "").endswith("/admin/imoveis/novo"), r.headers.get("location")
    r = plat.enviar("/admin/imoveis/novo", "Salvar imóvel", {"titulo": "Imóvel na Outra", "preco": "1000"})
    assert "/admin/imoveis/" in r.headers.get("location", ""), r.headers.get("location")
    assert sql("select tenant_id from properties where titulo='Imóvel na Outra'") == OUTRA, "imóvel foi para a imobiliária errada"
    assert "erro=escolha" in plat.enviar("/admin/plataforma", "Cadastrar imóvel", {"id": ""}).headers.get("location", "")
    r = plat.enviar("/admin/plataforma", "Cadastrar usuário", {"id": OUTRA, "email": "gerente.outra@perfis.test", "nome": "Gerente Outra", "papel": "gerente"})
    assert r.headers.get("location", "").endswith(f"/admin/plataforma/{OUTRA}?ok=convidado"), r.headers.get("location")
    assert sql("select m.tenant_id||'/'||m.papel from memberships m join auth.users u on u.id=m.user_id where u.email='gerente.outra@perfis.test'") == f"{OUTRA}/gerente"


@caso("plataforma/banco: organizador age como administrador de qualquer imobiliária; os outros não")
def _():
    for t in (T, OUTRA):
        out, _ = como(U["plat"], f"select is_member('{t}'), is_admin('{t}'), tem_permissao('{t}','imoveis_excluir');")
        assert out == "t|t|t", f"plataforma em {t}: {out}"
    assert como(U["plat"], "select is_member('00000000-0000-0000-0000-000000000000');")[0] == "f", "vale para imobiliária inexistente"
    assert linhas(U["plat"], f"update properties set titulo=titulo where id='{P1}'") == "1"
    assert linhas(U["plat"], f"update tenants set nome=nome where id='{OUTRA}'") == "1"
    assert como(U["plat"], f"select pode_gravar_arquivo('{T}/marca/a.png'), pode_gravar_arquivo('{T}/{P1}/a.jpg');")[0] == "t|t"
    # ninguém mais ganhou nada: administrador da Outra continua sem alcançar a Acme
    assert como(U["outra"], f"select is_member('{T}'), tem_permissao('{T}','imoveis_ver_todos');")[0] == "f|f"
    assert linhas(U["outra"], f"update properties set titulo='x' where id='{P1}'") == "0"
    assert "row-level security" in linhas(U["plat"], f"insert into memberships(user_id,tenant_id,papel) values ('{U['plat']}','{T}','admin')"), "organizador grava vínculos direto pelo banco"


@caso("equipe: membro inativo não entra no painel")
def _():
    assert "erro=inativo" in Sessao("inativo@perfis.test").get("/admin").headers.get("location", "")


@caso("perfis: tirar 'publicar' do corretor vale na tela e no banco")
def _():
    r = adm.enviar("/admin/perfis", "Permissão", {}, tirar=("corretor:imoveis_publicar",))
    assert "ok=" in r.headers.get("location", ""), f"salvar perfis: {r.status_code} {r.headers.get('location')}"
    assert "salvas" in adm.texto(r.headers["location"]).lower(), "sem aviso de salvo"
    tela = BeautifulSoup(c1.get("/admin/imoveis/novo").text, "html.parser")
    assert not tela.find("button", {"value": "publicar"}) and "Seu perfil não publica" in tela.get_text(" "), "corretor ainda vê o botão Publicar"
    r = c2.enviar(f"/admin/imoveis/{P2}", "Título", {"acao": "publicar"})
    assert "erro=permissao" in r.headers.get("location", ""), f"botão publicar sem permissão: {r.headers.get('location')}"
    r = c2.enviar(f"/admin/imoveis/{P2}", "Título", {"status": "publicado"})
    assert "erro=permissao" in r.headers.get("location", ""), f"publicar sem permissão: {r.headers.get('location')}"
    assert sql(f"select status from properties where id='{P2}'") == "rascunho", "publicou sem permissão"
    adm.enviar("/admin/perfis", "Voltar ao padrão", {})
    assert sql(f"select count(*) from role_permissions where tenant_id='{T}' and permitido <> permissao_padrao(papel, permissao)") == "0", "não voltou ao padrão"


@caso("imóveis: corretor não abre nem edita imóvel de colega pela URL ou pelo formulário")
def _():
    p = sql(f"select id from properties where responsavel_id='{U['corretor1']}' limit 1")
    assert c2.get(f"/admin/imoveis/{p}").status_code == 404
    antes = sql(f"select titulo from properties where id='{p}'")
    r = c2.enviar(f"/admin/imoveis/{P2}", "Título", {"id": p, "titulo": "INVADIDO"})
    assert "erro=permissao" in r.headers["location"] and sql(f"select titulo from properties where id='{p}'") == antes
    assert "Excluir" not in c1.get(f"/admin/imoveis/{p}").text, "corretor vê Excluir sem permissão"


@caso("imóveis: gerente vê a coluna Responsável com o nome do corretor")
def _():
    t = ger.texto("/admin"); assert "Responsável" in t and "Corretor Dois" in t


def acao(nome):
    """Id da server action no build (o painel a chama por JavaScript, não por formulário)."""
    import glob, re
    pasta = os.path.join(os.getenv("QA_DIR", "/tmp/qa-portal"), "app/.next/static")
    for f in glob.glob(f"{pasta}/**/*.js", recursive=True):
        m = re.search(r'\("([0-9a-f]{40,})",[^)]{0,80}"' + nome + r'"\)', open(f, encoding="utf-8", errors="ignore").read())
        if m: return m.group(1)
    raise AssertionError(f"ação {nome} não encontrada no build")


def fotos_de(pid):
    return sql(f"select string_agg(id::text, ',' order by ordem) from property_images where property_id='{pid}'").split(",")


@caso("fotos: painel mostra capa, setas e 'Usar como capa'; a ação grava a ordem e segue o perfil")
def _():
    ids = [i for i in sql(f"""insert into property_images(property_id,tenant_id,url,ordem) values
      ('{P1}','{T}','https://x.test/1.webp',0), ('{P1}','{T}','https://x.test/2.webp',1), ('{P1}','{T}','https://x.test/3.webp',2) returning id""").splitlines() if len(i) == 36]
    try:
        html = BeautifulSoup(c1.get(f"/admin/imoveis/{P1}").text, "html.parser")
        cards = html.select("[data-foto]")
        assert [c["data-foto"] for c in cards] == ids, "painel fora da ordem do banco"
        assert cards[0].select_one(".selo").get_text(strip=True) == "Capa" and not cards[0].find("button", string="Usar como capa")
        assert all(c.find("button", string="Usar como capa") for c in cards[1:]), "falta 'Usar como capa'"
        assert html.find("button", attrs={"aria-label": "Mover foto 1 para antes"}).has_attr("disabled")
        aid = acao("ordenarFotos")
        def chamar(ses, ordem):
            return ses.s.post(APP + f"/admin/imoveis/{P1}", data=json.dumps([P1, ordem]),
                              headers={"Host": HOST, "Next-Action": aid, "Content-Type": "text/plain;charset=UTF-8", "Accept": "text/x-component"})
        nova = [ids[2], ids[0], ids[1]]
        r = chamar(c1, nova); assert r.status_code == 200 and '"ok":true' in r.text, f"responsável não salvou: {r.status_code} {r.text[-120:]}"
        assert fotos_de(P1) == nova, "banco não gravou a nova ordem"
        assert BeautifulSoup(c1.get(f"/admin/imoveis/{P1}").text, "html.parser").select("[data-foto]")[0]["data-foto"] == ids[2], "capa não mudou no painel"
        r = chamar(c2, ids); assert '"permissao"' in r.text and fotos_de(P1) == nova, "corretor 2 reordenou fotos do colega"
        r = chamar(c1, [ids[0], ids[1]]); assert '"mudou"' in r.text and fotos_de(P1) == nova, "aceitou lista incompleta"
        r = chamar(adm, ids); assert '"ok":true' in r.text and fotos_de(P1) == ids, "administrador não reordenou"
    finally:
        sql(f"delete from property_images where property_id='{P1}'")


@caso("público: carrossel com a capa na foto grande e miniaturas na ordem escolhida")
def _():
    slug, pid = sql("select slug||' '||id from properties where status='publicado' order by slug limit 1").split()
    tid = sql(f"select tenant_id from properties where id='{pid}'")
    sql(f"""insert into property_images(property_id,tenant_id,url,ordem) values
      ('{pid}','{tid}','https://x.test/b.webp',1), ('{pid}','{tid}','https://x.test/a.webp',0), ('{pid}','{tid}','https://x.test/c.webp',2)""")
    try:
        dom = sql(f"select domain from tenant_domains where tenant_id='{tid}' and principal")
        html = BeautifulSoup(requests.get(APP + f"/imovel/{slug}", headers={"Host": dom}, proxies={"http": None, "https": None}).text, "html.parser")
        grande = html.select_one(".carrossel-palco img"); assert grande and grande["src"].endswith("/a.webp"), "foto grande não é a capa"
        minis = [i["src"].rsplit("/", 1)[1] for i in html.select(".carrossel-mini img")]
        assert minis == ["a.webp", "b.webp", "c.webp"], f"miniaturas fora de ordem: {minis}"
        assert html.select_one(".carrossel-mini")["aria-current"] == "true"
        assert html.find("button", attrs={"aria-label": "Próxima foto"}) and "1 / 3" in html.select_one(".carrossel-contador").get_text()
        og = html.find("meta", property="og:image"); assert og and og["content"].endswith("/a.webp"), "og:image não é a capa"
    finally:
        sql(f"delete from property_images where property_id='{pid}'")


# --- comodidades, condomínio e IPTU ---
SITE_HOST = sql(f"select domain from tenant_domains where tenant_id='{T}' and principal")


def site(path):
    return BeautifulSoup(requests.get(APP + path, headers={"Host": SITE_HOST}, proxies={"http": None, "https": None}).text, "html.parser")


@caso("comodidades: painel grava comodidades, condomínio e IPTU por mês e mostra o que foi salvo")
def _():
    r = c1.enviar(f"/admin/imoveis/{P1}", "Salvar imóvel", {"tipo": "apartamento", "condominio": "650", "iptu": "95,50", "iptu_periodo": "mensal",
                                                            "comodidades": ["piscina", "elevador", "playground", "invasao"]})
    assert "ok=1" in r.headers.get("location", ""), f"não salvou: {r.status_code} {r.headers.get('location')}"
    assert sql(f"select comodidades::text||'|'||condominio||'|'||iptu||'|'||iptu_periodo from properties where id='{P1}'") == "{piscina,playground,elevador}|650.00|95.50|mensal", \
        "banco não gravou (ou guardou chave desconhecida)"
    html = BeautifulSoup(c1.get(f"/admin/imoveis/{P1}").text, "html.parser")
    marcadas = sorted(i["value"] for i in html.select("input[name=comodidades][checked]"))
    assert marcadas == ["elevador", "piscina", "playground"], f"tela marca {marcadas}"
    assert html.select_one("select[name=iptu_periodo] option[selected]")["value"] == "mensal", "período do IPTU não ficou selecionado"
    assert html.find("legend", string="Comodidades") and html.find("h3", string="Lazer"), "faltam o grupo e os títulos"
    # desmarcar tudo também grava
    c1.enviar(f"/admin/imoveis/{P1}", "Salvar imóvel", {}, tirar=("comodidades",))
    assert sql(f"select comodidades::text from properties where id='{P1}'") == "{}", "desmarcar não limpou"


@caso("comodidades: condomínio aparece para apartamento e condomínio fechado, fica oculto para casa sem valor")
def _():
    def oculto(pid):
        return BeautifulSoup(adm.get(f"/admin/imoveis/{pid}").text, "html.parser").find("input", {"name": "condominio"}).find_parent("label").has_attr("hidden")
    sql(f"update properties set tipo='casa', condominio=null, comodidades='{{}}' where id='{P2}'"); assert oculto(P2), "casa sem condomínio mostra o campo"
    sql(f"update properties set comodidades='{{condominio_fechado}}' where id='{P2}'"); assert not oculto(P2), "condomínio fechado esconde o campo"
    sql(f"update properties set comodidades='{{}}', condominio=300 where id='{P2}'"); assert not oculto(P2), "esconde um valor já cadastrado"
    sql(f"update properties set tipo='apartamento', condominio=null where id='{P2}'"); assert not oculto(P2), "apartamento esconde o campo"


@caso("comodidades/banco: corretor não muda as de colega; formato e período inválidos são recusados")
def _():
    assert linhas(U["corretor2"], f"update properties set comodidades='{{sauna}}' where id='{P1}'") == "0", "corretor 2 mudou comodidades do colega"
    assert "properties_comodidades_formato" in como(ADM, f"update properties set comodidades='{{\"drop table\"}}' where id='{P1}';")[1]
    assert "iptu_periodo" in como(ADM, f"update properties set iptu_periodo='semestral' where id='{P1}';")[1]


@caso("público: anúncio mostra comodidades agrupadas e custos com /mês e /ano")
def _():
    slug = sql(f"select slug from properties where id='{P1}'")
    sql(f"update properties set status='publicado', condominio=480, iptu=1200, iptu_periodo='anual', comodidades='{{varanda,piscina,elevador}}' where id='{P1}'")
    html = site(f"/imovel/{slug}"); t = html.get_text(" ", strip=True).replace("\xa0", " ")
    assert "Condomínio R$ 480/mês · IPTU R$ 1.200/ano" in t, "custos sem período"
    sec = html.select_one("section.comodidades"); assert sec, "sem seção de comodidades"
    grupos = {h.get_text(strip=True): [li.get_text(strip=True) for li in h.find_next("ul").find_all("li")] for h in sec.find_all("h3")}
    assert grupos == {"No imóvel": ["Varanda ou sacada"], "Lazer": ["Piscina"], "Condomínio e segurança": ["Elevador"]}, f"grupos: {grupos}"
    ld = [json.loads(x.string) for x in html.find_all("script", type="application/ld+json")]
    anuncio = next(d for d in ld if d.get("@type") == "RealEstateListing")
    assert [a["name"] for a in anuncio["about"].get("amenityFeature", [])] == ["Varanda ou sacada", "Piscina", "Elevador"], "dados estruturados sem comodidades"


@caso("público: filtro de comodidades acha só quem tem todas e só oferece as usadas")
def _():
    outro = sql(f"select id from properties where tenant_id='{T}' and status='publicado' and id<>'{P1}' order by slug limit 1")
    sql(f"update properties set comodidades='{{piscina}}', condominio=null, iptu=null where id='{outro}'")
    html = site("/?comodidade=piscina&comodidade=elevador"); t = html.get_text(" ", strip=True)
    assert "1 imóvel encontrado" in t and "Limpar filtros" in t, "filtro com duas comodidades não achou 1"
    assert html.select_one(".item .meta") and "Cond. R$ 480/mês" in html.select_one(".grade").get_text(" ").replace("\xa0", " "), "card sem condomínio"
    assert "2 imóveis encontrados" in site("/?comodidade=piscina").get_text(" ", strip=True), "filtro com uma comodidade"
    oferecidas = [i["value"] for i in site("/").select("details.filtro-comodidades input[name=comodidade]")]
    assert oferecidas == ["varanda", "piscina", "elevador"], f"oferece {oferecidas}"
    assert site("/?comodidade=invasao").select_one(".resumo") is not None, "chave desconhecida quebrou a página"


# --- publicar, CEP e mapa ---
@caso("publicar: botões publicam, salvam sem mudar a situação e arquivam; rascunho mostra 'Publicar agora'")
def _():
    sql(f"update properties set status='rascunho' where id='{P2}'")
    tela = BeautifulSoup(c2.get(f"/admin/imoveis/{P2}").text, "html.parser")
    assert tela.find("button", {"value": "publicar"}) and "Publicar agora" in tela.get_text(" "), "rascunho sem botão de publicar"
    assert not tela.find("select", {"name": "status"}), "voltou o seletor de situação"
    padrao = tela.select_one("form.form-imovel button")
    assert padrao and padrao.get("value") == "rascunho", f"Enter publicaria: primeiro botão é {padrao and padrao.get('value')}"
    assert tela.select_one('form.form-imovel input[type="hidden"][name="acao"]'), "sem o campo oculto que os botões preenchem"
    # navegador que não manda o botão tocado: só o campo oculto, já preenchido pelo clique, diz "publicar"
    r = c2.enviar(f"/admin/imoveis/{P2}", "Salvar imóvel", {"acao": "publicar"})
    assert "situacao=publicado" in r.headers.get("location", ""), r.headers.get("location")
    assert sql(f"select status from properties where id='{P2}'") == "publicado"
    assert "já aparece no site" in c2.texto(r.headers["location"]), "sem aviso de publicado"
    c2.enviar(f"/admin/imoveis/{P2}", "Salvar imóvel", {"acao": "salvar", "titulo": "Publicado e editado"})
    assert sql(f"select status||'|'||titulo from properties where id='{P2}'") == "publicado|Publicado e editado", "salvar mudou a situação"
    c2.enviar(f"/admin/imoveis/{P2}", "Salvar imóvel", {"acao": "arquivar"})
    assert sql(f"select status from properties where id='{P2}'") == "arquivado"
    r = c2.enviar(f"/admin/imoveis/{P2}", "Publicar agora", {"acao": "publicar"})
    assert "situacao=publicado" in r.headers.get("location", "") and sql(f"select status||'|'||titulo from properties where id='{P2}'") == "publicado|Publicado e editado", \
        "Publicar agora mexeu em outros campos ou não publicou"
    r = plat.enviar("/admin/imoveis/novo", "Salvar imóvel", {"titulo": "Novo publicado QA", "preco": "1", "acao": "publicar"})
    assert sql("select status from properties where titulo='Novo publicado QA'") == "publicado", "organizador não publicou pelo botão"
    sql(f"update properties set status='rascunho', titulo='Rascunho do Corretor Dois' where id='{P2}'")


@caso("mapa/CEP: grava CEP só com dígitos, ponto e modo; recusa coordenada inválida; banco barra lixo")
def _():
    r = c1.enviar(f"/admin/imoveis/{P1}", "Salvar imóvel", {"cep": "86010-001", "endereco": "Rua Sergipe, 500, ", "mapa": "exato", "lat": "-23.3105", "lng": "-51.1628"})
    assert "ok=1" in r.headers.get("location", ""), r.headers.get("location")
    assert sql(f"select cep||'|'||endereco||'|'||mapa||'|'||lat||'|'||lng from properties where id='{P1}'") == "86010001|Rua Sergipe, 500|exato|-23.3105|-51.1628"
    html = BeautifulSoup(c1.get(f"/admin/imoveis/{P1}").text, "html.parser")
    assert html.select_one("input[name=cep]")["value"] == "86010-001", "CEP sem máscara na tela"
    assert html.select_one("input[name=mapa][value=exato]").has_attr("checked") and html.select_one("input[name=lat]")["value"].startswith("-23.31")
    c1.enviar(f"/admin/imoveis/{P1}", "Salvar imóvel", {"mapa": "hackeado", "lat": "999", "lng": "-51.1"})
    assert sql(f"select mapa||'|'||coalesce(lat::text,'nulo') from properties where id='{P1}'") == "oculto|nulo", "aceitou modo ou ponto inválido"
    assert "properties_mapa_check" in como(ADM, f"update properties set mapa='x' where id='{P1}';")[1]
    assert "properties_coordenadas_check" in como(ADM, f"update properties set lat=10, lng=null where id='{P1}';")[1]


@caso("público: mapa exato tem marcador e 'Como chegar'; aproximado esconde rua e marcador; oculto não mostra")
def _():
    slug = sql(f"select slug from properties where id='{P1}'")
    sql(f"update properties set status='publicado', endereco='Rua Sergipe, 500', mapa='exato', lat=-23.3105, lng=-51.1628 where id='{P1}'")
    html = site(f"/imovel/{slug}"); fr = html.select_one(".mapa-estatico")
    assert fr and fr.select_one(".mapa-pino") and len(fr.select("img")) >= 9 and "tile.openstreetmap.org/16/" in str(fr) \
        and "mlat=-23.310500" in str(html) and "Como chegar" in html.get_text(" "), "mapa exato incompleto"
    assert "Rua Sergipe, 500" in html.get_text(" ")
    sql(f"update properties set mapa='aproximado' where id='{P1}'")
    html = site(f"/imovel/{slug}"); fr = html.select_one(".mapa-estatico"); t = html.get_text(" ")
    assert fr and fr.select_one(".mapa-regiao") and not fr.select_one(".mapa-pino") and "-23.3105" not in str(html) and "Rua Sergipe" not in t, "região aproximada revela o ponto ou a rua"
    sql(f"update properties set mapa='oculto' where id='{P1}'")
    assert not site(f"/imovel/{slug}").select_one(".mapa-anuncio"), "mapa oculto aparece"


for s, n, d in res: print(f"{s:5} {n}" + (f"  -> {d}" if d else ""))
falhas = sum(s != "OK" for s, *_ in res); print(f"\n{len(res)-falhas}/{len(res)} passaram"); sys.exit(1 if falhas else 0)
