import { salvarImovel } from "./actions";

type Imovel = Record<string, string | number | null | undefined>;

export default function FormImovel({ imovel }: { imovel?: Imovel }) {
  const v = (k: string) => (imovel?.[k] ?? "") as string | number;
  const opts = (name: string, valores: string[]) => (
    <select className="campo" name={name} defaultValue={String(v(name) || valores[0])}>
      {valores.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
  return (
    <form action={salvarImovel} className="form-imovel">
      {imovel?.id && <input type="hidden" name="id" value={String(imovel.id)} />}
      <label className="full">Título<input className="campo" name="titulo" defaultValue={v("titulo")} required /></label>
      <label className="full">Descrição<textarea className="campo" name="descricao" rows={5} defaultValue={v("descricao")} /></label>
      <label>Finalidade{opts("finalidade", ["venda", "locacao"])}</label>
      <label>Tipo{opts("tipo", ["apartamento", "casa", "terreno", "comercial", "rural"])}</label>
      <label>Situação{opts("status", ["rascunho", "publicado", "arquivado"])}</label>
      <label>Preço (R$)<input className="campo" name="preco" type="number" step="any" min={0} defaultValue={v("preco")} required /></label>
      <label>Condomínio (R$)<input className="campo" name="condominio" type="number" step="any" min={0} defaultValue={v("condominio")} /></label>
      <label>IPTU (R$)<input className="campo" name="iptu" type="number" step="any" min={0} defaultValue={v("iptu")} /></label>
      <label>Quartos<input className="campo" name="quartos" type="number" min={0} defaultValue={v("quartos")} /></label>
      <label>Banheiros<input className="campo" name="banheiros" type="number" min={0} defaultValue={v("banheiros")} /></label>
      <label>Vagas<input className="campo" name="vagas" type="number" min={0} defaultValue={v("vagas")} /></label>
      <label>Área (m²)<input className="campo" name="area_m2" type="number" step="any" min={0} defaultValue={v("area_m2")} /></label>
      <label>CEP<input className="campo" name="cep" defaultValue={v("cep")} /></label>
      <label className="full">Endereço<input className="campo" name="endereco" defaultValue={v("endereco")} /></label>
      <label>Bairro<input className="campo" name="bairro" defaultValue={v("bairro")} /></label>
      <label>Cidade<input className="campo" name="cidade" defaultValue={v("cidade")} /></label>
      <label>UF<input className="campo" name="uf" maxLength={2} defaultValue={v("uf")} /></label>
      <div className="full"><button className="btn">Salvar imóvel</button></div>
    </form>
  );
}
