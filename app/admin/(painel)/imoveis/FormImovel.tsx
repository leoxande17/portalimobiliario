import { salvarImovel } from "./actions";
import BotaoEnviar from "@/lib/BotaoEnviar";
import { finalidadeLabel, statusLabel, tipoLabel } from "@/lib/format";

type Imovel = Record<string, string | number | null | undefined>;

export default function FormImovel({ imovel }: { imovel?: Imovel }) {
  const v = (k: string) => (imovel?.[k] ?? "") as string | number;
  const opts = (name: string, mapa: Record<string, string>, padrao?: string) => (
    <select className="campo" name={name} defaultValue={String(v(name) || padrao || Object.keys(mapa)[0])}>
      {Object.entries(mapa).map(([valor, nome]) => <option key={valor} value={valor}>{nome}</option>)}
    </select>
  );
  const obrig = <span className="obrig" aria-hidden="true"> *</span>;
  return (
    <form action={salvarImovel} className="form-imovel">
      {imovel?.id && <input type="hidden" name="id" value={String(imovel.id)} />}
      <label className="full">Título{obrig}<input className="campo" name="titulo" defaultValue={v("titulo")} required maxLength={120} placeholder="Ex.: Apartamento 2 quartos no Centro" /></label>
      <label className="full">Descrição<textarea className="campo" name="descricao" rows={5} defaultValue={v("descricao")} placeholder="Destaques do imóvel, condições, proximidades…" /></label>
      <label>Finalidade{opts("finalidade", finalidadeLabel)}</label>
      <label>Tipo{opts("tipo", tipoLabel)}</label>
      <label>Situação{opts("status", statusLabel)}<span className="ajuda">Só imóveis publicados aparecem no site.</span></label>
      <label>Preço (R$){obrig}<input className="campo" name="preco" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("preco")} required /><span className="ajuda">Na locação, o valor mensal.</span></label>
      <label>Condomínio (R$)<input className="campo" name="condominio" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("condominio")} /></label>
      <label>IPTU (R$)<input className="campo" name="iptu" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("iptu")} /></label>
      <label>Quartos<input className="campo" name="quartos" type="number" min={0} inputMode="numeric" defaultValue={v("quartos")} /></label>
      <label>Banheiros<input className="campo" name="banheiros" type="number" min={0} inputMode="numeric" defaultValue={v("banheiros")} /></label>
      <label>Vagas<input className="campo" name="vagas" type="number" min={0} inputMode="numeric" defaultValue={v("vagas")} /></label>
      <label>Área (m²)<input className="campo" name="area_m2" type="number" step="any" min={0} inputMode="decimal" defaultValue={v("area_m2")} /></label>
      <label>CEP<input className="campo" name="cep" inputMode="numeric" maxLength={9} placeholder="00000-000" defaultValue={v("cep")} /></label>
      <label className="full">Endereço<input className="campo" name="endereco" defaultValue={v("endereco")} placeholder="Rua e número (aparece no anúncio)" /></label>
      <label>Bairro<input className="campo" name="bairro" defaultValue={v("bairro")} /></label>
      <label>Cidade<input className="campo" name="cidade" defaultValue={v("cidade")} /></label>
      <label>UF<input className="campo" name="uf" maxLength={2} placeholder="PR" defaultValue={v("uf")} style={{ textTransform: "uppercase" }} /></label>
      <div className="full"><BotaoEnviar>Salvar imóvel</BotaoEnviar> <span className="ajuda" style={{ display: "inline" }}><span className="obrig">*</span> obrigatório</span></div>
    </form>
  );
}
