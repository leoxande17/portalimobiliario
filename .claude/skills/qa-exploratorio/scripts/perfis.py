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
            else:
                dados[n] = i.get("value", "on" if i.get("type") == "checkbox" else "")
        for t in tirar: dados.pop(t, None)
        dados.update(campos)
        return self.s.post(APP + path, files={k: (None, v) for k, v in dados.items()}, headers={"Host": HOST}, allow_redirects=False)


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


@caso("equipe: convidar com nome, telefone e CRECI; editar perfil e situação")
def _():
    r = adm.enviar("/admin/equipe", "Convidar", {"email": "novo@perfis.test", "nome": "Novo QA", "papel": "corretor", "telefone": "43999990000", "creci": "12345-F"})
    assert "ok=convidado" in r.headers["location"]
    uid = sql("select id from auth.users where email='novo@perfis.test'")
    assert sql(f"select nome||'/'||telefone||'/'||creci||'/'||ativo from memberships where user_id='{uid}'") == "Novo QA/43999990000/12345-F/true"
    r = adm.enviar(f"/admin/equipe/{uid}", "Salvar", {"papel": "gerente", "ativo": "nao"})
    assert sql(f"select papel||'/'||ativo from memberships where user_id='{uid}'") == "gerente/false"
    assert "Inativo" in adm.texto("/admin/equipe")


@caso("equipe: administrador não se rebaixa nem se desativa")
def _():
    r = adm.enviar(f"/admin/equipe/{ADM}", "Salvar", {"papel": "corretor", "ativo": "nao"})
    assert "erro=voce" in r.headers["location"] and sql(f"select papel||'/'||ativo from memberships where user_id='{ADM}'") == "admin/true"


@caso("equipe: membro inativo não entra no painel")
def _():
    assert "erro=inativo" in Sessao("inativo@perfis.test").get("/admin").headers.get("location", "")


@caso("perfis: tirar 'publicar' do corretor vale na tela e no banco")
def _():
    r = adm.enviar("/admin/perfis", "Permissão", {}, tirar=("corretor:imoveis_publicar",))
    assert "ok=" in r.headers.get("location", ""), f"salvar perfis: {r.status_code} {r.headers.get('location')}"
    assert "salvas" in adm.texto(r.headers["location"]).lower(), "sem aviso de salvo"
    op = BeautifulSoup(c1.get("/admin/imoveis/novo").text, "html.parser").find("option", {"value": "publicado"})
    assert op is not None and op.get("disabled") is not None, "corretor ainda pode escolher Publicado"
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


for s, n, d in res: print(f"{s:5} {n}" + (f"  -> {d}" if d else ""))
falhas = sum(s != "OK" for s, *_ in res); print(f"\n{len(res)-falhas}/{len(res)} passaram"); sys.exit(1 if falhas else 0)
