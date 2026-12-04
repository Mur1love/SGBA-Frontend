import { useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, FileText, Send } from "lucide-react";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { EstadoCarregando, EstadoErro, EstadoVazio, useRequisicao, baixarBlob } from "../../api/useApiState";
import { T, Btn, Card, StatusChip, Field } from "../../components/ui";
import type { Documento, StatusSubmissao, StatusValidacao } from "../../api/types";
import { fmtDataHora } from "../../utils/format";

const campo = "w-full rounded-[12px] border border-line bg-white p-[10px] text-[14px] text-ink";
const decisoes: StatusSubmissao[] = ["EM_ANALISE", "PENDENTE_DOCUMENTOS", "APROVADA", "INDEFERIDA"];
const labels: Record<string, string> = { EM_ANALISE: "Em análise", PENDENTE_DOCUMENTOS: "Pendente de documentos", APROVADA: "Aprovada", INDEFERIDA: "Indeferida" };
const validacoes: StatusValidacao[] = ["PENDENTE", "VALIDO", "VENCIDO", "INCOMPLETO"];
/**
 * Transforma um erro em texto para a tela: "CÓDIGO: mensagem" para erros da API, ou um aviso genérico para falhas de comunicação.
 */
function mensagem(e: unknown) { return e instanceof ApiError ? `${e.erro}: ${e.mensagem}` : "Falha na comunicação com o servidor."; }

/** Card de um documento da submissão: baixar o arquivo e validar (válido, incompleto, vencido) com observação. */
function DocumentoCard({ doc, atualizar }: { doc: Documento; atualizar: () => void }) {
  const [status, setStatus] = useState(doc.statusValidacao);
  const [obs, setObs] = useState(doc.observacaoValidacao ?? "");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  /** Executa uma ação do card, controlando o estado de "ocupado" e exibindo o erro, se houver. */
  async function executar(acao: () => Promise<void>) {
    setOcupado(true); setErro("");
    try { await acao(); } catch (e) { setErro(mensagem(e)); } finally { setOcupado(false); }
  }
  return <div className="flex flex-col gap-[8px] rounded-[12px] bg-[#F1F3FA] p-[12px]">
    <div className="flex items-center gap-[12px]"><FileText size={18} /><div className="flex-1"><T w="medium">{doc.nomeOriginal}</T><T s={12} tone="secondary">{doc.descricaoPersonalizada ?? doc.tipoDocumento} · {doc.statusValidacao}</T></div>
      <Btn variant="outline" disabled={ocupado} icon={<Download size={16} />} onClick={() => void executar(async () => baixarBlob(await api.downloadDocumento(doc.id), doc.nomeOriginal))}>Baixar</Btn></div>
    <Field label="Validação"><select className={campo} value={status} onChange={e => setStatus(e.target.value as StatusValidacao)}>{validacoes.map(v => <option key={v}>{v}</option>)}</select></Field>
    <Field label={status === "VENCIDO" || status === "INCOMPLETO" ? "Observação obrigatória" : "Observação"}><textarea className={campo} value={obs} onChange={e => setObs(e.target.value)} /></Field>
    {erro && <T tone="danger">{erro}</T>}
    <Btn disabled={ocupado} onClick={() => void executar(async () => { await api.validarDocumento(doc.id, status, obs.trim() || undefined); atualizar(); })}>Salvar validação</Btn>
  </div>;
}

/**
 * Ficha de avaliação de uma submissão: dados do envio, documentos, histórico e a decisão (mudar status com motivo).
 */
function Ficha({ id }: { id: number }) {
  const nav = useNavigate();
  const detalhe = useRequisicao(() => api.detalheSubmissao(id), [id]);
  const documentos = useRequisicao(() => api.listarDocumentosSubmissao(id), [id]);
  const historico = useRequisicao(() => api.historicoSubmissao(id), [id]);
  const [status, setStatus] = useState<StatusSubmissao>("EM_ANALISE");
  const [motivo, setMotivo] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const [sucesso, setSucesso] = useState("");
  /**
   * Executa uma ação da ficha, controlando o estado de "ocupado", limpando mensagens e exibindo o erro, se houver.
   */
  async function executar(acao: () => Promise<void>) {
    setOcupado(true); setErro(""); setSucesso("");
    try { await acao(); } catch (e) { setErro(mensagem(e)); } finally { setOcupado(false); }
  }
  const sub = detalhe.dados;
  return <div className="flex h-full flex-1 flex-col gap-[16px] overflow-y-auto p-[24px_40px]">
    <Btn variant="ghost" className="w-fit" icon={<ArrowLeft size={14} />} onClick={() => nav("/gerenciador/submissoes")}>Voltar para Submissões</Btn>
    {detalhe.carregando ? <EstadoCarregando /> : detalhe.erro ? <EstadoErro erro={detalhe.erro} /> : sub && <>
      <div className="flex items-center justify-between"><div><T s={24} w="semibold">Avaliar Submissão {sub.protocolo ?? `#${id}`}</T><T tone="secondary">{sub.edital.programaTitulo} · {sub.dataEnvio ? fmtDataHora(sub.dataEnvio) : "Não enviada"}</T></div><StatusChip status={sub.status} /></div>
      <div className="flex items-start gap-[16px]">
        <div className="flex min-w-0 flex-1 flex-col gap-[16px]">
          <Card className="gap-[12px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Ficha do aluno — dados no envio</T><div className="grid grid-cols-2 gap-[8px]">{[["Curso", sub.cursoMomento], ["Período", sub.periodoMomento], ["CRA", sub.craMomento], ["Unidade", sub.unidadeMomento]].map(([k,v]) => <div key={k} className="rounded-[12px] bg-[#F1F3FA] p-[12px]"><T s={12} tone="secondary">{k}</T><T w="medium">{v ?? "Não informado"}</T></div>)}</div><T s={13} tone="secondary">Dados atuais e identificação do aluno não disponibilizados pela API de submissões.</T></Card>
          <Card className="gap-[12px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Formulário de inscrição</T>{[["Título", sub.tituloProjeto], ["Resumo", sub.projetoResumo], ["Plano de trabalho", sub.planoTrabalho], ["Orientador", sub.orientador?.nome], ["Termo de aceite", sub.termoAceite ? "Aceito" : "Não aceito"]].map(([k,v]) => <div key={k} className="rounded-[12px] bg-[#F1F3FA] p-[12px]"><T s={12} tone="secondary">{k}</T><T>{v ?? "Não informado"}</T></div>)}
            {sub.respostas.map(r => <div key={r.perguntaId} className="rounded-[12px] bg-[#F1F3FA] p-[12px]"><T w="medium">{r.enunciado}</T><T>{r.respostaTexto ?? "Sem resposta"}</T></div>)}
            <Btn variant="outline" disabled={ocupado || !sub.dataEnvio} icon={<Download size={16} />} onClick={() => void executar(async () => baixarBlob(await api.formularioPdf(id), `formulario-${sub.protocolo ?? id}.pdf`))}>Baixar formulário PDF</Btn>
          </Card>
          <Card className="gap-[12px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Documentos anexados</T>{documentos.carregando ? <EstadoCarregando /> : documentos.erro ? <EstadoErro erro={documentos.erro} /> : documentos.dados?.length ? documentos.dados.map(doc => <DocumentoCard key={`${doc.id}-${doc.statusValidacao}-${doc.observacaoValidacao}`} doc={doc} atualizar={documentos.recarregar} />) : <EstadoVazio>Nenhum documento anexado.</EstadoVazio>}</Card>
        </div>
        <div className="flex w-[380px] shrink-0 flex-col gap-[16px]">
          <Card className="gap-[12px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Decisão</T><Field label="Novo status"><select className={campo} value={status} onChange={e => setStatus(e.target.value as StatusSubmissao)}>{decisoes.map(s => <option key={s} value={s}>{labels[s]}</option>)}</select></Field><Field label={status === "INDEFERIDA" || status === "PENDENTE_DOCUMENTOS" ? "Motivo obrigatório" : "Motivo"}><textarea rows={3} className={campo} value={motivo} onChange={e => setMotivo(e.target.value)} /></Field><T s={13} tone="secondary">A notificação ao aluno é gerada pelo backend ao alterar o status.</T>{erro && <T tone="danger">{erro}</T>}{sucesso && <T tone="success">{sucesso}</T>}<Btn disabled={ocupado} icon={<Send size={16} />} onClick={() => void executar(async () => { await api.alterarStatus(id, { novoStatus: status, motivo: motivo.trim() || undefined }); setMotivo(""); setSucesso("Decisão publicada com sucesso."); detalhe.recarregar(); historico.recarregar(); })}>Publicar decisão</Btn></Card>
          <Card className="gap-[12px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Histórico de status</T>{historico.carregando ? <EstadoCarregando /> : historico.erro ? <EstadoErro erro={historico.erro} /> : historico.dados?.length ? historico.dados.map(h => <div key={h.id} className="flex flex-col gap-[4px] border-b border-line pb-[8px]"><StatusChip status={h.statusNovo} /><T s={12} tone="secondary">{fmtDataHora(h.dataHora)} · {h.usuarioNome}</T>{h.observacao && <T s={13}>{h.observacao}</T>}</div>) : <EstadoVazio>Sem eventos registrados.</EstadoVazio>}</Card>
        </div>
      </div>
    </>}
  </div>;
}

/** Tela "Avaliar": lê o id da URL, rejeita ids inválidos e exibe a ficha de avaliação da submissão. */
export default function Avaliar() {
  const { id } = useParams();
  const numero = Number(id);
  if (!Number.isSafeInteger(numero) || numero <= 0) return <T tone="danger">Submissão inválida.</T>;
  return <Ficha key={numero} id={numero} />;
}
