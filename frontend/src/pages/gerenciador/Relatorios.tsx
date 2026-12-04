import { useState } from "react";
import { Download, BarChart3 } from "lucide-react";
import { T, Btn, Card, Field } from "../../components/ui";
import { listarProgramas, listarEditais, exportarCsv } from "../../api/endpoints";
import { useRequisicao, EstadoErro, baixarBlob } from "../../api/useApiState";
import { ApiError } from "../../api/client";
import type { StatusSubmissao } from "../../api/types";

const STATUS: { value: StatusSubmissao; label: string }[] = [
  { value: "RECEBIDA", label: "Recebida" },
  { value: "EM_ANALISE", label: "Em análise" },
  { value: "PENDENTE_DOCUMENTOS", label: "Pendente de documentos" },
  { value: "APROVADA", label: "Aprovada" },
  { value: "INDEFERIDA", label: "Indeferida" },
  { value: "RASCUNHO", label: "Rascunho" },
];
const selectClass = "h-[36px] w-full rounded-[12px] bg-white px-[12px] text-[14px] text-ink shadow-[0px_1px_2px_0px_#0000000F] outline-none";

/** Carrega todos os programas, percorrendo as páginas da API (100 por vez), para preencher o filtro. */
async function todosProgramas() {
  const primeira = await listarProgramas({ page: 0, size: 100 });
  const itens = [...primeira.content];
  for (let page = 1; page < primeira.totalPages; page++) {
    itens.push(...(await listarProgramas({ page, size: 100 })).content);
  }
  return itens;
}
/**
 * Carrega todos os editais (do programa informado, se houver), percorrendo as páginas da API, para preencher o filtro.
 */
async function todosEditais(programaId?: number) {
  const primeira = await listarEditais({ programaId, page: 0, size: 100 });
  const itens = [...primeira.content];
  for (let page = 1; page < primeira.totalPages; page++) {
    itens.push(...(await listarEditais({ programaId, page, size: 100 })).content);
  }
  return itens;
}

/** Tela de relatórios: escolhe filtros de status, programa e edital e exporta as submissões em CSV. */
export default function Relatorios() {
  const [status, setStatus] = useState<StatusSubmissao | "">("");
  const [programa, setPrograma] = useState("");
  const [edital, setEdital] = useState("");
  const [exportando, setExportando] = useState(false);
  const [erro, setErro] = useState<ApiError | null>(null);
  const programaId = programa ? Number(programa) : undefined;
  const programas = useRequisicao(todosProgramas);
  const editais = useRequisicao(() => todosEditais(programaId), [programa]);
  /** Baixa o CSV de submissões (GET /exportar-csv) com os filtros escolhidos; mostra o erro se falhar. */
  async function exportar() {
    setExportando(true);
    setErro(null);
    try {
      const blob = await exportarCsv({ status: status || undefined, programaId, editalId: edital ? Number(edital) : undefined });
      baixarBlob(blob, "submissoes.csv");
    } catch (e) {
      setErro(e instanceof ApiError ? e : new ApiError(0, "ERRO_REDE", "Não foi possível exportar o CSV."));
    } finally { setExportando(false); }
  }
  return (
    <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
      <div className="flex flex-col gap-[4px]">
        <T s={24} w="semibold">Relatórios</T>
        <T s={14} tone="secondary">Exportação de dados das seleções</T>
      </div>
      <Card className="w-full gap-[16px] rounded-[24px] p-[24px]">
        <div className="flex items-center gap-[10px]">
          <BarChart3 size={20} color="#314975" />
          <T s={18} w="semibold">Exportar submissões (CSV)</T>
        </div>
        <T s={13} tone="secondary">Selecione os filtros desejados. Sem filtros, serão exportadas todas as submissões disponibilizadas pela API.</T>
        <div className="grid grid-cols-1 gap-[12px] lg:grid-cols-3">
          <Field label="Programa"><select className={selectClass} value={programa} disabled={exportando || programas.carregando || !!programas.erro} onChange={e => { setPrograma(e.target.value); setEdital(""); }}><option value="">Todos os programas</option>{programas.dados?.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select></Field>
          <Field label="Edital"><select className={selectClass} value={edital} disabled={exportando || editais.carregando || !!editais.erro} onChange={e => setEdital(e.target.value)}><option value="">Todos os editais</option>{editais.dados?.filter(e => !programaId || e.programaId === programaId).map(e => <option key={e.id} value={e.id}>{e.numeroEdital}/{e.ano} — {e.programaTitulo}</option>)}</select></Field>
          <Field label="Status"><select className={selectClass} value={status} disabled={exportando} onChange={e => setStatus(e.target.value as StatusSubmissao | "")}><option value="">Todos os status</option>{STATUS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
        </div>
        {programas.erro && <><EstadoErro erro={programas.erro} /><Btn variant="outline" onClick={programas.recarregar}>Recarregar programas</Btn></>}
        {editais.erro && <><EstadoErro erro={editais.erro} /><Btn variant="outline" onClick={editais.recarregar}>Recarregar editais</Btn></>}
        {erro && <EstadoErro erro={erro} />}
        <div className="flex flex-wrap gap-[12px]">
          <Btn variant="primary" disabled={exportando} onClick={() => void exportar()} icon={<Download size={16} color="#FCFCFC" />}>{exportando ? "Exportando…" : "Exportar CSV"}</Btn>
          <Btn variant="outline" disabled={exportando} onClick={() => { setStatus(""); setPrograma(""); setEdital(""); setErro(null); }}>Limpar filtros</Btn>
        </div>
      </Card>
    </div>
  );
}
