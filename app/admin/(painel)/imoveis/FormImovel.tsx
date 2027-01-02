import { salvarImovel } from "./actions";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { finalidadeLabel, tipoLabel } from "@/lib/format";
import { gruposComodidades, temCondominio } from "@/lib/comodidades";
import { mapaValido } from "@/lib/mapa";
import CampoCondominio from "./CampoCondominio";
import CampoCep from "./CampoCep";
import CampoMapa from "./CampoMapa";

type Imovel = Record<string, string | number | string[] | null | undefined>;
export type OpcaoEquipe = { user_id: string; nome: string };

// equipe: lista para escolher o corretor responsável (só para quem pode atribuir)
export default function FormImovel({ imovel, equipe, podePublicar = true, responsavelPadrao }: {
  imovel?: Imovel; equipe?: OpcaoEquipe[]; podePublicar?: boolean; responsavelPadrao?: string;
}) {
  const situacao = String(imovel?.status ?? "rascunho");
  const jaPublicado = situacao === "publicado";
  const coord = (k: string) => { const x = imovel?.[k]; return typeof x === "number" ? x : x == null || x === "" ? null : Number(x); };
  const v = (k: string) => (imovel?.[k] ?? "") as string | number;
  const opts = (name: string, mapa: Record<string, string>, padrao?: string) => (
    <select className="campo" name={name} defaultValue={String(v(name) || padrao || Object.keys(mapa)[0])}>
      {Object.entries(mapa).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
    </select>
  );
  const salvas = imovel?.comodidades;
  const comodidades: string[] = Array.isArray(salvas) ? salvas : [];
  const obrig = <span className="obrig" aria-hidden="true"> *</span>;
  return (
    <form action={salvarImovel} className="form-imovel">
      {imovel?.id && <input type="hidden" name="id" value={String(imovel.id)} />}
      {/* Enter num campo usa o primeiro botão do formulário: este só salva, nunca publica nem tira do site */}
      {/* Campo que os botões preenchem ao serem tocados: é ele que diz ao servidor se é para publicar */}
      <input type="hidden" name="acao" defaultValue="" />
      <BotaoEnviar name="acao" value={jaPublicado || situacao === "arquivado" ? "salvar" : "rascunho"} className="botao-padrao" tabIndex={-1} aria-hidden="true">Salvar</BotaoEnviar>
      <label className="full">Título{obrig}<input className="campo" name="titulo" defaultValue={v("titulo")} required maxLength={120} placeholder="Ex.: Apartamento 2 quartos no Centro" /></label>
      <label className="full">Descrição<textarea className="campo" name="descricao" rows={5} defaultValue={v("descricao")} placeholder="Destaques do imóvel, condições, proximidades…" /></label>
      <label>Finalidade{opts("finalidade", finalidadeLabel)}</label>
      <label>Tipo{opts("tipo", tipoLabel)}</label>
      {equipe && (
        <label>Corretor responsável
          <select className="campo" name="responsavel_id" defaultValue={String(imovel ? (imovel.responsavel_id ?? "") : (responsavelPadrao ?? ""))}>
            <option value="">Sem responsável (da imobiliária)</option>
            {equipe.map((m) => <option key={m.user_id} value={m.user_id}>{m.nome}</option>)}
          </select>
        </label>
      )}
      <label>Preço (R$){obrig}<input className="campo" name="preco" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("preco")} required /><span className="ajuda">Na locação, o valor mensal.</span></label>
      <CampoCondominio valorInicial={v("condominio")} visivelInicial={!imovel || temCondominio(String(v("tipo")), comodidades) || v("condominio") !== ""} />
      <label>IPTU (R$)<input className="campo" name="iptu" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("iptu")} /></label>
      <label>O valor do IPTU é
        <select className="campo" name="iptu_periodo" defaultValue={String(v("iptu_periodo") || "anual")}>
          <option value="anual">Por ano (total do carnê)</option>
          <option value="mensal">Por mês</option>
        </select>
      </label>
      <label>Quartos<input className="campo" name="quartos" type="number" min={0} inputMode="numeric" defaultValue={v("quartos")} /></label>
      <label>Banheiros<input className="campo" name="banheiros" type="number" min={0} inputMode="numeric" defaultValue={v("banheiros")} /></label>
      <label>Vagas<input className="campo" name="vagas" type="number" min={0} inputMode="numeric" defaultValue={v("vagas")} /></label>
      <label>Área (m²)<input className="campo" name="area_m2" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("area_m2")} /></label>
      <CampoCep valorInicial={v("cep")} />
      <label className="full">Endereço<input className="campo" name="endereco" defaultValue={v("endereco")} placeholder="Rua e número (aparece no anúncio)" /></label>
      <label>Bairro<input className="campo" name="bairro" defaultValue={v("bairro")} /></label>
      <label>Cidade<input className="campo" name="cidade" defaultValue={v("cidade")} /></label>
      <label>UF<input className="campo" name="uf" maxLength={2} placeholder="PR" defaultValue={v("uf")} style={{ textTransform: "uppercase" }} /></label>
      <CampoMapa modoInicial={mapaValido(imovel?.mapa)} latInicial={coord("lat")} lngInicial={coord("lng")} />
      <fieldset className="full comodidades-form">
        <legend>Comodidades</legend>
        <p className="ajuda">Marque o que o imóvel e o condomínio oferecem. Aparece no anúncio e nos filtros do site.</p>
        {gruposComodidades.map((g) => (
          <div key={g.grupo} role="group" aria-label={g.grupo}>
            <h3>{g.grupo}</h3>
            <div className="opcoes">
              {Object.entries(g.itens).map(([valor, nome]) => (
                <label key={valor} className="opcao">
                  <input type="checkbox" name="comodidades" value={valor} defaultChecked={comodidades.includes(valor)} /> {nome}
                </label>
              ))}
            </div>
          </div>
        ))}
      </fieldset>
      <div className="full acoes-imovel">
        <p className="situacao-atual">
          Situação: <span className={`selo selo-${situacao}`}>{situacao === "publicado" ? "Publicado" : situacao === "arquivado" ? "Arquivado" : "Rascunho"}</span>{" "}
          {jaPublicado ? "Aparece no site." : podePublicar ? "Não aparece no site até você publicar." : "Seu perfil não publica: peça a um gerente ou administrador."}
        </p>
        <div className="botoes">
          {jaPublicado ? (
            <>
              <BotaoEnviar name="acao" value="salvar">Salvar imóvel</BotaoEnviar>
              <BotaoEnviar name="acao" value="arquivar" className="btn btn-sec" enviando="Tirando do site…">Tirar do site (arquivar)</BotaoEnviar>
            </>
          ) : (
            <>
              {podePublicar && <BotaoEnviar name="acao" value="publicar" enviando="Publicando…">Publicar no site</BotaoEnviar>}
              <BotaoEnviar name="acao" value={situacao === "arquivado" ? "salvar" : "rascunho"} className={podePublicar ? "btn btn-sec" : "btn"}>
                {situacao === "arquivado" ? "Salvar (continua arquivado)" : "Salvar como rascunho"}
              </BotaoEnviar>
            </>
          )}
        </div>
        <span className="ajuda"><span className="obrig">*</span> obrigatório</span>
      </div>
    </form>
  );
}
