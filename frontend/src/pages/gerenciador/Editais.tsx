import { useState } from "react";
import { FileText, Download, Eye } from "lucide-react";
import { T, Btn, Card, Field } from "../../components/ui";
import { listarEditais, listarProgramas, formularioEdital, arquivoEdital } from "../../api/endpoints";
import { useRequisicao, EstadoCarregando, EstadoErro, EstadoVazio, baixarBlob } from "../../api/useApiState";
import type { Formulario } from "../../api/types";

/**
 * Tela de consulta de editais do gerenciador: lista com filtro por programa, visualização do formulário (perguntas e exigências) e download do PDF.
 */
export default function Editais() {
  const [programa, setPrograma] = useState("");
  const [page, setPage] = useState(0);
  const [formulario, setFormulario] = useState<Formulario | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState("");
  const programas = useRequisicao(async () => {
    const primeira = await listarProgramas({ page: 0, size: 100 });
    const restantes = await Promise.all(Array.from({ length: Math.max(0, primeira.totalPages - 1) }, (_, i) => listarProgramas({ page: i + 1, size: 100 })));
    return [ ...primeira.content, ...restantes.flatMap(p => p.content) ];
  }, []);
  const editais = useRequisicao(() => listarEditais({ programaId: programa ? Number(programa) : undefined, page, size: 10 }), [programa, page]);
  /** Carrega o formulário (perguntas e exigências) do edital escolhido para exibir na tela. */
  async function consultar(id: number) {
    setOcupado(true); setErroAcao(""); setFormulario(null);
    try { setFormulario(await formularioEdital(id)); }
    catch (e) { setErroAcao(e instanceof Error ? e.message : "Não foi possível consultar o formulário."); }
    finally { setOcupado(false); }
  }
  /** Baixa o PDF do edital; mostra o erro se não houver arquivo. */
  async function baixar(id: number) {
    setOcupado(true); setErroAcao("");
    try { baixarBlob(await arquivoEdital(id), `edital-${id}.pdf`); }
    catch (e) { setErroAcao(e instanceof Error ? e.message : "Não foi possível baixar o edital."); }
    finally { setOcupado(false); }
  }
  const dados = editais.dados;
  return (
    <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
      <div className="flex flex-col gap-[4px]">
        <T s={24} w="semibold">Editais</T>
        <T s={14} tone="secondary">Consulta dos arquivos oficiais e formulários dos editais</T>
      </div>
      <div className="max-w-[360px]">
        <Field label="Programa">
          <select className="h-[36px] rounded-[12px] bg-white px-[12px] text-[14px] text-ink" value={programa} disabled={programas.carregando || ocupado} onChange={e => { setPrograma(e.target.value); setPage(0); setFormulario(null); setErroAcao(""); }}>
            <option value="">Todos os programas</option>
            {programas.dados?.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}
          </select>
        </Field>
        {programas.erro && <EstadoErro erro={programas.erro} />}
      </div>
      {erroAcao && <div role="alert"><T tone="danger">{erroAcao}</T></div>}
      {editais.carregando ? <EstadoCarregando /> : editais.erro ? <EstadoErro erro={editais.erro} /> : !dados?.content.length ? <EstadoVazio>Nenhum edital encontrado.</EstadoVazio> : dados.content.map(e => (
        <div key={e.id} className="flex w-full flex-row items-center gap-[12px] rounded-[24px] bg-white px-[16px] py-[12px] shadow-[0px_2px_4px_0px_#0000000A]">
          <FileText size={20} color="#314975" />
          <div className="flex flex-1 flex-col gap-[2px]">
            <T s={14} w="medium">Edital Nº {e.numeroEdital}/{e.ano} — {e.programaTitulo}</T>
            <T s={12} tone="secondary">Publicado em {e.dataPublicacao ? new Date(e.dataPublicacao).toLocaleDateString("pt-BR") : "não informado"} · {e.submissoesAbertas ? "Submissões abertas" : "Submissões fechadas"}</T>
          </div>
          <Btn variant="ghost" disabled={ocupado} onClick={() => void baixar(e.id)} icon={<Download size={16} />}>PDF</Btn>
          <Btn variant="ghost" disabled={ocupado} onClick={() => void consultar(e.id)} icon={<Eye size={16} />}>Formulário</Btn>
        </div>
      ))}
      {dados && !editais.carregando && !editais.erro && <div className="flex items-center justify-between">
        <T s={13} tone="secondary">{dados.totalElements} editais · Página {dados.totalPages ? dados.number + 1 : 0} de {dados.totalPages}</T>
        <div className="flex gap-[8px]">
          <Btn variant="outline" disabled={dados.first || ocupado} onClick={() => { setPage(p => Math.max(0, p - 1)); setFormulario(null); }}>Anterior</Btn>
          <Btn variant="outline" disabled={dados.last || ocupado} onClick={() => { setPage(p => p + 1); setFormulario(null); }}>Próxima</Btn>
        </div>
      </div>}
      {ocupado && <EstadoCarregando />}
      {formulario && <Card className="gap-[12px] rounded-[24px] p-[20px]">
        <div className="flex items-center justify-between"><T s={18} w="semibold">Formulário — {formulario.edital.numeroEdital}/{formulario.edital.ano}</T><Btn variant="outline" onClick={() => setFormulario(null)}>Fechar</Btn></div>
        <T w="semibold">Perguntas</T>
        {!formulario.perguntas.length && <T tone="secondary">Nenhuma pergunta cadastrada.</T>}
        {[...formulario.perguntas].sort((a,b) => (a.ordemExibicao ?? 0) - (b.ordemExibicao ?? 0)).map(p => <div key={p.id} className="rounded-[12px] bg-[#F1F3FA] p-[12px]"><T>{p.enunciado}</T><T s={12} tone="secondary">{p.obrigatoria ? "Obrigatória" : "Opcional"}</T></div>)}
        <T w="semibold">Documentos exigidos</T>
        {!formulario.exigencias.length && <T tone="secondary">Nenhum documento exigido.</T>}
        {formulario.exigencias.map(e => <div key={e.id} className="rounded-[12px] bg-[#F1F3FA] p-[12px]"><T>{e.tipoDocumento.replace(/_/g, " ")}</T><T s={12} tone="secondary">{e.obrigatorio ? "Obrigatório" : "Opcional"}</T></div>)}
      </Card>}
    </div>
  );
}
