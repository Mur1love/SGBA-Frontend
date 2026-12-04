import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Download, Search, ClipboardCheck, ChevronLeft, ChevronRight } from "lucide-react";
import { T, Btn, StatusChip, Card, Field } from "../../components/ui";
import { painelSubmissoes, listarProgramas, listarEditais, exportarCsv } from "../../api/endpoints";
import { useRequisicao, EstadoCarregando, EstadoErro, EstadoVazio, baixarBlob } from "../../api/useApiState";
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

/**
 * Painel do gerenciador (RF14): lista paginada de submissões com filtros de status, programa e edital, busca por protocolo na página atual, indicadores e exportação em CSV.
 */
export default function GerSubmissoes() {
  const nav = useNavigate();
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState<StatusSubmissao | "">("");
  const [programa, setPrograma] = useState("");
  const [edital, setEdital] = useState("");
  const [page, setPage] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [erroExportacao, setErroExportacao] = useState<ApiError | null>(null);
  const filtros = { status: status || undefined, programaId: programa ? Number(programa) : undefined, editalId: edital ? Number(edital) : undefined };
  const programas = useRequisicao(todosProgramas);
  const editais = useRequisicao(() => todosEditais(filtros.programaId), [programa]);
  const painel = useRequisicao(() => painelSubmissoes({ ...filtros, page, size: 10 }), [status, programa, edital, page]);
  const dados = painel.dados;
  const lista = (dados?.content ?? []).filter(s => (s.protocolo ?? "").toLowerCase().includes(busca.trim().toLowerCase()));
  const kpis = [
    { label: "Total recebidas", value: lista.filter(s => s.status !== "RASCUNHO").length },
    { label: "Em análise", value: lista.filter(s => s.status === "EM_ANALISE").length },
    { label: "Aprovadas", value: lista.filter(s => s.status === "APROVADA").length },
    { label: "Indeferidas", value: lista.filter(s => s.status === "INDEFERIDA").length },
  ];
  /** Baixa o CSV das submissões com os filtros atuais (status, programa e edital); mostra o erro se falhar. */
  async function exportar() {
    setExportando(true);
    setErroExportacao(null);
    try {
      baixarBlob(await exportarCsv(filtros), "submissoes.csv");
    } catch (e) {
      setErroExportacao(e instanceof ApiError ? e : new ApiError(0, "ERRO_REDE", "Não foi possível exportar o CSV."));
    } finally { setExportando(false); }
  }
  return (
    <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
      <div className="flex items-center justify-between gap-[12px]">
        <div className="flex flex-col gap-[4px]">
          <T s={24} w="semibold">Submissões Recebidas</T>
          <T s={14} tone="secondary">Avalie os formulários, atualize status e responda os alunos</T>
        </div>
        <Btn variant="outline" disabled={exportando} onClick={() => void exportar()} icon={<Download size={16} />}>{exportando ? "Exportando…" : "Exportar CSV"}</Btn>
      </div>
      {erroExportacao && <EstadoErro erro={erroExportacao} />}
      <div className="grid grid-cols-4 gap-[12px]">
        {kpis.map(k => <Card key={k.label} className="gap-[8px] rounded-[24px] p-[16px]"><T s={12} w="medium" tone="secondary">{k.label}</T><T s={28} w="semibold">{painel.carregando || painel.erro ? "—" : k.value}</T></Card>)}
      </div>
      <T s={12} tone="secondary">Indicadores referentes às submissões exibidas nesta página.</T>
      <div className="grid grid-cols-2 gap-[8px] xl:grid-cols-4">
        <Field label="Programa"><select className={selectClass} value={programa} disabled={programas.carregando || !!programas.erro} onChange={e => { setPrograma(e.target.value); setEdital(""); setPage(0); }}><option value="">Todos os programas</option>{programas.dados?.map(p => <option key={p.id} value={p.id}>{p.titulo}</option>)}</select></Field>
        <Field label="Edital"><select className={selectClass} value={edital} disabled={editais.carregando || !!editais.erro} onChange={e => { setEdital(e.target.value); setPage(0); }}><option value="">Todos os editais</option>{editais.dados?.map(e => <option key={e.id} value={e.id}>{e.numeroEdital}/{e.ano} — {e.programaTitulo}</option>)}</select></Field>
        <Field label="Status"><select className={selectClass} value={status} onChange={e => { setStatus(e.target.value as StatusSubmissao | ""); setPage(0); }}><option value="">Todos os status</option>{STATUS.map(s => <option key={s.value} value={s.value}>{s.label}</option>)}</select></Field>
        <Field label="Busca nesta página"><div className="flex h-[36px] items-center gap-[6px] rounded-[12px] bg-white px-[12px]"><Search size={16} color="#8A93A8" /><input className="w-full bg-transparent text-[14px] outline-none" placeholder="Protocolo" value={busca} onChange={e => setBusca(e.target.value)} /></div></Field>
      </div>
      <T s={12} tone="secondary">Busca por protocolo apenas na página atual. Busca por nome depende do backend. O CSV usa os filtros de status, programa e edital (a busca local não se aplica).</T>
      {programas.erro && <EstadoErro erro={programas.erro} />}
      {editais.erro && <EstadoErro erro={editais.erro} />}
      {painel.carregando ? <EstadoCarregando /> : painel.erro ? <><EstadoErro erro={painel.erro} /><Btn variant="outline" onClick={painel.recarregar}>Tentar novamente</Btn></> : <>
        {lista.length === 0 ? <EstadoVazio>Nenhuma submissão encontrada.</EstadoVazio> : <div className="overflow-x-auto rounded-[16px] bg-[#F1F3FA] p-[4px]">
          <table className="w-full border-separate border-spacing-[2px] text-left text-[13px] text-ink">
            <thead className="text-[11px] text-ink-secondary"><tr>{["Protocolo", "Projeto", "Programa / Edital", "Enviada", "Status", "Ação"].map(t => <th key={t} className="px-[12px] py-[10px] font-medium">{t}</th>)}</tr></thead>
            <tbody>{lista.map(s => <tr key={s.id} className="cursor-pointer" onClick={() => nav(`/gerenciador/avaliar/${s.id}`)}>
              <td className="rounded-l-[8px] bg-white p-[12px] font-mono">{s.protocolo ?? "—"}</td>
              <td className="bg-white p-[12px]">{s.tituloProjeto ?? "—"}</td>
              <td className="bg-white p-[12px]">{s.programaTitulo ?? "—"}<T s={11} tone="secondary">{s.editalTitulo ?? "—"}</T></td>
              <td className="bg-white p-[12px]">{s.dataEnvio ? new Date(s.dataEnvio).toLocaleDateString("pt-BR") : "—"}</td>
              <td className="bg-white p-[12px]"><StatusChip status={s.status} /></td>
              <td className="rounded-r-[8px] bg-white p-[12px]"><button className="flex items-center gap-[5px] rounded-[24px] px-[12px] py-[8px] hover:bg-soft" onClick={e => { e.stopPropagation(); nav(`/gerenciador/avaliar/${s.id}`); }}><ClipboardCheck size={14} />{["APROVADA", "INDEFERIDA", "RASCUNHO"].includes(s.status) ? "Ver" : "Avaliar"}</button></td>
            </tr>)}</tbody>
          </table>
        </div>}
        <div className="flex items-center justify-between gap-[8px]">
          <T s={13} tone="secondary">{dados?.totalElements ?? 0} submissões nos filtros · {lista.length} exibidas nesta página</T>
          <div className="flex items-center gap-[6px]"><Btn variant="ghost" disabled={!dados || dados.first} onClick={() => setPage(p => Math.max(0, p - 1))} icon={<ChevronLeft size={16} />}>Anterior</Btn><T s={13}>Página {dados?.totalPages ? dados.number + 1 : 0} de {dados?.totalPages ?? 0}</T><Btn variant="ghost" disabled={!dados || dados.last} onClick={() => setPage(p => p + 1)}>Próxima <ChevronRight size={16} /></Btn></div>
        </div>
      </>}
    </div>
  );
}
