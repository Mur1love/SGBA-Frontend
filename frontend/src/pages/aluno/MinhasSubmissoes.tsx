import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Search, X, Plus, FileText, Eye, CircleAlert, Upload, Bell, Check } from "lucide-react";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import {
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  useRequisicao,
  baixarBlob,
} from "../../api/useApiState";
import { T } from "../../components/ui";
import type { Documento, Notificacao, SubmissaoResumo } from "../../api/types";
import { LABEL_STATUS_SUBMISSAO, fmtData, fmtDataHora } from "../../utils/format";

const FILTERS = [
  { key: "todas", label: "Todas", bg: "#EBEDF5", fg: "#333333" },
  { key: "RASCUNHO", label: "Rascunhos", bg: "#EBEDF5", fg: "#5F6C85" },
  { key: "EM_ANALISE", label: "Em análise", bg: "#31497526", fg: "#314975" },
  { key: "PENDENTE_DOCUMENTOS", label: "Pendentes", bg: "#EE992126", fg: "#B9700C" },
  { key: "APROVADA", label: "Aprovadas", bg: "#17C96426", fg: "#17C964" },
  { key: "INDEFERIDA", label: "Indeferidas", bg: "#EE212E26", fg: "#D31822" },
];

const STATUS_PILL: Record<string, { bg: string; fg: string }> = {
  RASCUNHO: { bg: "#EBEDF5", fg: "#5F6C85" },
  RECEBIDA: { bg: "#31497526", fg: "#314975" },
  EM_ANALISE: { bg: "#31497526", fg: "#314975" },
  PENDENTE_DOCUMENTOS: { bg: "#EE992126", fg: "#B9700C" },
  APROVADA: { bg: "#17C96426", fg: "#17C964" },
  INDEFERIDA: { bg: "#EE212E26", fg: "#D31822" },
};

/** Selo colorido com o status da submissão, usado nas abas e nos cards. */
function Pill({ status }: { status: string }) {
  const p = STATUS_PILL[status] ?? STATUS_PILL.RASCUNHO;
  return (
    <div className="flex items-center rounded-[16px] px-[4px] py-[2px]" style={{ background: p.bg }}>
      <div className="text-[11px] font-medium whitespace-nowrap" style={{ color: p.fg }}>
        {LABEL_STATUS_SUBMISSAO[status] ?? status}
      </div>
    </div>
  );
}

/** Bolinha da linha do tempo, colorida conforme o status (verde aprovada, vermelha indeferida, etc.). */
function TimelineDot({ status }: { status: string }) {
  const cor =
    status === "APROVADA"
      ? "#17C964"
      : status === "INDEFERIDA"
        ? "#EE212E"
        : status === "PENDENTE_DOCUMENTOS"
          ? "#EE9921"
          : "#314975";
  return (
    <div className="flex w-[16px] shrink-0 flex-col items-center">
      <div className="h-[10px] w-[10px] shrink-0 rounded-full" style={{ background: cor }} />
    </div>
  );
}

/** Detalhe: ficha + timeline real (GET /{id} + GET /{id}/historico) + anexos. */
function DetailPanel({
  id,
  onRetomar,
}: {
  id: number;
  onRetomar: (submissaoId: number) => void;
}) {
  const { dados: detalhe, carregando, erro, recarregar } = useRequisicao(() => api.detalheSubmissao(id), [id]);
  const {
    dados: historico,
    carregando: historicoCarregando,
    erro: historicoErro,
  } = useRequisicao(() => api.historicoSubmissao(id), [id]);
  const { dados: docs, recarregar: recarregarDocs } = useRequisicao(
    () => api.listarDocumentosSubmissao(id),
    [id],
  );
  const [falha, setFalha] = useState<string | null>(null);
  const [subindo, setSubindo] = useState<number | null>(null);

  /** Reenvia o documento apontado como pendente (RF13) e recarrega o detalhe da submissão. */
  const reenviarDocumento = async (docId: number, arquivo: File) => {
    if (!detalhe) return;
    setSubindo(docId);
    setFalha(null);
    try {
      // o tipo do documento reenviado é o mesmo do anexo problemático (RN03)
      const doc = (docs ?? []).find((d) => d.id === docId);
      await api.anexarDocumento(id, arquivo, doc?.tipoDocumento ?? "HISTORICO_ESCOLAR", doc?.descricaoPersonalizada ?? undefined);
      recarregarDocs();
      recarregar();
    } catch (e) {
      setFalha(e instanceof ApiError ? e.mensagem : "Falha no envio do arquivo");
    } finally {
      setSubindo(null);
    }
  };

  /** Baixa o formulário em PDF da submissão aberta. */
  const baixarPdf = async () => {
    try {
      const blob = await api.formularioPdf(id);
      baixarBlob(blob, `formulario-${detalhe?.protocolo ?? id}.pdf`);
    } catch (e) {
      setFalha(e instanceof ApiError ? e.mensagem : "Falha ao gerar o PDF");
    }
  };

  if (carregando) return <EstadoCarregando texto="carregando detalhe…" />;
  if (erro) return <EstadoErro erro={erro} />;
  if (!detalhe) return null;
  const pendentes = (docs ?? []).filter((d) => d.statusValidacao === "INCOMPLETO" || d.statusValidacao === "VENCIDO");

  return (
    <div className="flex w-full flex-row items-start gap-[16px]">
      <div className="flex h-fit flex-1 flex-col gap-[16px] rounded-[24px] bg-white p-[20px]">
        <div className="flex w-full flex-row items-center justify-between">
          <div className="flex flex-col gap-[2px]">
            <T s={15} w="semibold">
              Andamento — {detalhe.edital.programaTitulo} {detalhe.protocolo ? `· ${detalhe.protocolo}` : "(rascunho)"}
            </T>
            <T s={12} tone="secondary">
              {detalhe.orientador ? `Orientador: ${detalhe.orientador.nome} · ` : ""}
              {detalhe.qtdDocumentos ?? 0} documento(s)
            </T>
          </div>
          <div className="flex items-center gap-[8px]">
            <Pill status={detalhe.status} />
            {detalhe.status === "RASCUNHO" && (
              <button
                onClick={() => onRetomar(detalhe.id)}
                className="flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] bg-accent px-[12px] py-[8px] hover:bg-accent-hover"
              >
                <T s={13} w="medium" tone="inverse">
                  Continuar candidatura
                </T>
              </button>
            )}
            {detalhe.status === "PENDENTE_DOCUMENTOS" && (
              <T s={12} w="medium" tone="warning">
                Envie o documento apontado abaixo
              </T>
            )}
            <button
              onClick={() => void baixarPdf()}
              title="Baixar formulário em PDF"
              className="flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] bg-soft px-[12px] py-[8px] hover:bg-[#E0E4F0]"
            >
              <FileText size={14} color="#333333" />
              <T s={13} w="medium">
                Formulário PDF
              </T>
            </button>
          </div>
        </div>

        {falha && (
          <div className="rounded-[12px] bg-[#FDECEC] px-[12px] py-[8px]">
            <T s={13} tone="danger">
              {falha}
            </T>
          </div>
        )}

        {/* pendências RF13 — a observação da validação vem do back */}
        {pendentes.map((d) => (
          <PendenciaRow
            key={d.id}
            doc={d}
            subindo={subindo === d.id}
            onEnviar={(arquivo) => void reenviarDocumento(d.id, arquivo)}
          />
        ))}

        <div className="flex w-full flex-col">
          {historicoCarregando && <EstadoCarregando texto="carregando a linha do tempo…" />}
          {historicoErro && !historicoCarregando && <EstadoErro erro={historicoErro} />}
          {!historicoCarregando &&
            !historicoErro &&
            (historico ?? []).map((ev) => (
            <div key={ev.id} className="flex w-full flex-row items-start gap-[12px]">
              <TimelineDot status={ev.statusNovo} />
              <div className="flex h-fit flex-1 flex-col gap-[4px] pb-[20px]">
                <div className="flex w-fit flex-row items-center gap-[8px]">
                  <T s={13} w="medium">
                    {LABEL_STATUS_SUBMISSAO[ev.statusNovo] ?? ev.statusNovo}
                  </T>
                  <T s={11} tone="secondary">
                    {fmtDataHora(ev.dataHora)} · {ev.usuarioNome}
                  </T>
                </div>
                {ev.observacao && <div className="w-full text-[12px]/[17px] text-ink-secondary">{ev.observacao}</div>}
              </div>
            </div>
          ))}
          {!historicoCarregando && !historicoErro && historico && historico.length === 0 && (
            <T s={13} tone="secondary">
              Nenhum evento registrado ainda.
            </T>
          )}
        </div>

        {/* anexos existentes */}
        {(docs ?? []).filter((d) => !pendentes.some((p) => p.id === d.id)).length > 0 && (
          <div className="flex w-full flex-col gap-[6px] rounded-[12px] bg-[#EAEDF6] p-[12px]">
            <T s={13} w="semibold">
              Documentos enviados
            </T>
            {(docs ?? [])
              .filter((d) => !pendentes.some((p) => p.id === d.id))
              .map((d) => (
                <div key={d.id} className="flex w-full flex-row items-center gap-[8px]">
                  <FileText size={14} color="#5F6C85" />
                  <T s={13} className="flex-1">
                    {d.nomeOriginal}
                  </T>
                  <T s={12} tone="secondary">
                    {d.statusValidacao === "VALIDO" ? "válido" : "em validação"}
                  </T>
                </div>
              ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Linha de um documento com pendência: mostra o motivo informado pelo gerenciador e permite reenviar o arquivo. */
function PendenciaRow({
  doc,
  subindo,
  onEnviar,
}: {
  doc: Documento;
  subindo: boolean;
  onEnviar: (arquivo: File) => void;
}) {
  return (
    <div className="flex w-full flex-row items-center gap-[12px] rounded-[16px] bg-[#FDF6E9] p-[12px_16px]">
      <CircleAlert size={18} color="#EE9921" className="shrink-0" />
      <div className="flex flex-1 flex-col gap-[2px]">
        <T s={13} w="medium">
          {doc.nomeOriginal}
        </T>
        {doc.observacaoValidacao && (
          <T s={12} lh="17px" tone="secondary">
            {doc.observacaoValidacao}
          </T>
        )}
      </div>
      <label
        className={`flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] bg-warning px-[12px] py-[8px] hover:bg-[#D98410] ${
          subindo ? "opacity-60" : ""
        }`}
      >
        <Upload size={14} color="#18181B" />
        <T s={13} w="medium" tone="dark">
          {subindo ? "Enviando…" : "Reenviar documento"}
        </T>
        <input
          type="file"
          accept="application/pdf"
          className="sr-only"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) onEnviar(f);
            e.target.value = "";
          }}
        />
      </label>
    </div>
  );
}

/** Sino de notificações (RF11/RF17): badge = não lidas; clique marca como lida. */
function SinoNotificacoes({
  notificacoes,
  onLida,
  onAbrir,
}: {
  notificacoes: Notificacao[];
  onLida: (n: Notificacao) => void;
  onAbrir: () => void;
}) {
  const naoLidas = notificacoes.filter((n) => !n.lida);
  return (
    <div className="relative">
      <button
        onClick={onAbrir}
        title="Notificações"
        className="relative flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-[24px] bg-white shadow-[0px_1px_2px_0px_#0000000F] hover:bg-soft"
      >
        <Bell size={16} color="#333333" />
        {naoLidas.length > 0 && (
          <div className="absolute -right-[4px] -top-[4px] flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-accent px-[4px]">
            <div className="text-[10px] font-semibold text-[#FCFCFC]">{naoLidas.length}</div>
          </div>
        )}
      </button>
    </div>
  );
}

/**
 * Tela "Minhas Submissões": lista as candidaturas do aluno com abas por status, busca, notificações (sino) e o detalhe com linha do tempo, documentos e pendências.
 */
export default function MinhasSubmissoes() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [filtro, setFiltro] = useState("todas");
  const [busca, setBusca] = useState("");
  const [sel, setSel] = useState<number | null>(Number(params.get("submissao")) || null);
  const [sinoAberto, setSinoAberto] = useState(false);

  const { dados: minhas, carregando, erro, recarregar } = useRequisicao(() => api.listarSubmissoesMinhas());
  // RF11 — o badge conta as NÃO lidas (endpoint com ?somenteNaoLidas=true);
  // o painel do sino mostra todas (as lidas vêm esmaecidas)
  const { dados: naoLidas, recarregar: recarregarNaoLidas } = useRequisicao(() =>
    api.listarNotificacoes(true),
  );
  const { dados: notificacoes, recarregar: recarregarNotificacoes } = useRequisicao(() =>
    api.listarNotificacoes(false),
  );

  const lista = (minhas ?? []).filter(
    (s: SubmissaoResumo) =>
      (filtro === "todas" || s.status === filtro) &&
      ((s.programaTitulo ?? "") + (s.protocolo ?? "")).toLowerCase().includes(busca.toLowerCase()),
  );
  const counts: Record<string, number> = {
    todas: (minhas ?? []).length,
    ...Object.fromEntries(FILTERS.slice(1).map((f) => [f.key, (minhas ?? []).filter((s) => s.status === f.key).length])),
  };

  /** Marca a notificação como lida e atualiza a lista e o contador de não lidas. */
  const marcarLida = async (n: Notificacao) => {
    try {
      await api.marcarNotificacaoLida(n.id);
      recarregarNotificacoes();
      recarregarNaoLidas();
      if (n.submissaoId) {
        setSel(n.submissaoId);
        setSinoAberto(false);
      }
    } catch {
      // badge continua; a próxima leitura tenta de novo
    }
  };

  return (
    <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
      {/* Header */}
      <div className="flex w-full flex-row items-center justify-between">
        <div className="flex flex-col gap-[4px]">
          <T s={24} w="semibold">
            Minhas Submissões
          </T>
          <T s={14} tone="secondary">
            Acompanhe o andamento das suas candidaturas a bolsas e auxílios
          </T>
        </div>
        <div className="relative flex flex-row items-center gap-[8px]">
          <div className="flex h-[36px] w-[280px] items-center rounded-[12px] bg-white px-[12px] shadow-[0px_1px_2px_0px_#0000000F]">
            <div className="flex flex-1 items-center gap-[6px]">
              <Search size={16} color="#8A93A8" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por programa ou protocolo..."
                className="w-full bg-transparent text-[14px] text-ink outline-none placeholder:text-[#8A93A8]"
              />
            </div>
            {busca && (
              <button
                onClick={() => setBusca("")}
                className="flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[12px] bg-soft"
              >
                <X size={16} color="#5F6C85" />
              </button>
            )}
          </div>
          <SinoNotificacoes
            notificacoes={naoLidas ?? []}
            onLida={(n) => void marcarLida(n)}
            onAbrir={() => setSinoAberto((v) => !v)}
          />
          <button
            onClick={() => nav("/aluno/programas")}
            title="Nova candidatura"
            className="flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-[24px] bg-white shadow-[0px_1px_2px_0px_#0000000F] hover:bg-soft"
          >
            <Plus size={16} color="#333333" />
          </button>
          {sinoAberto && (
            <div className="absolute right-[48px] top-[44px] z-10 flex max-h-[320px] w-[380px] flex-col gap-[8px] overflow-y-auto rounded-[16px] border border-line bg-white p-[12px] shadow-[0px_4px_16px_0px_#00000022]">
              <T s={13} w="semibold">
                Notificações
              </T>
              {(notificacoes ?? []).length === 0 && (
                <T s={13} tone="secondary">
                  Nenhuma notificação.
                </T>
              )}
              {(notificacoes ?? []).map((n) => (
                <button
                  key={n.id}
                  onClick={() => void marcarLida(n)}
                  className={`flex w-full cursor-pointer flex-col items-start gap-[2px] rounded-[12px] p-[8px] text-left hover:bg-soft ${
                    n.lida ? "opacity-60" : ""
                  }`}
                >
                  <div className="flex w-full items-center gap-[6px]">
                    {!n.lida && <div className="h-[6px] w-[6px] shrink-0 rounded-full bg-accent" />}
                    <T s={12} lh="17px" className="flex-1">
                      {n.mensagem}
                    </T>
                    {n.lida && <Check size={12} color="#17C964" />}
                  </div>
                  <T s={11} tone="secondary">
                    {fmtDataHora(n.criadoEm)}
                    {n.submissaoId ? " · clique para abrir a candidatura" : ""}
                  </T>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Filter chips */}
      <div className="flex w-fit flex-row items-center gap-[8px]">
        {FILTERS.map((f) => (
          <button key={f.key} onClick={() => setFiltro(f.key)} className="cursor-pointer">
            <div
              className="flex w-fit items-center rounded-[16px] px-[8px] py-[2px]"
              style={{ background: filtro === f.key ? f.bg : "#EBEDF5" }}
            >
              <div
                className="text-[12px] font-medium whitespace-nowrap"
                style={{ color: filtro === f.key ? f.fg : "#333333" }}
              >
                {f.label} ({counts[f.key] ?? 0})
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Table */}
      {carregando ? (
        <EstadoCarregando texto="carregando submissões…" />
      ) : erro ? (
        <EstadoErro erro={erro} />
      ) : lista.length === 0 ? (
        <EstadoVazio>
          {filtro === "todas" ? "Você ainda não tem candidaturas — comece pelo catálogo de programas." : "Nenhuma submissão neste filtro."}
        </EstadoVazio>
      ) : (
        <div className="flex w-full flex-col gap-[2px] rounded-[16px] bg-[#F1F3FA] p-[4px]">
          <div className="flex h-[33px] w-full shrink-0 flex-row items-center gap-[2px]">
            <div className="flex h-full flex-1 items-center px-[16px] py-[10px]">
              <T s={11} w="medium" tone="secondary" className="tracking-[0.5px]">
                Programa
              </T>
            </div>
            {[
              ["Protocolo", 120],
              ["Enviada", 100],
              ["Status", 180],
              ["Documentos", 110],
              ["Ação", 180],
            ].map(([label, w]) => (
              <div key={label as string} className="flex h-full shrink-0 items-center px-[16px] py-[10px]" style={{ width: w as number }}>
                <T s={11} w="medium" tone="secondary" className="tracking-[0.5px]">
                  {label}
                </T>
              </div>
            ))}
          </div>
          {lista.map((s) => {
            return (
              <div key={s.id} className="flex h-[58px] w-full shrink-0 flex-row items-center gap-[2px]">
                <button
                  onClick={() => setSel(s.id)}
                  className={`flex h-full flex-1 cursor-pointer flex-col items-start gap-[2px] bg-white px-[16px] py-[12px] text-left ${
                    sel === s.id ? "rounded-[8px] ring-1 ring-accent/50" : "rounded-l-[8px]"
                  }`}
                >
                  <T s={14} w="medium">
                    {s.programaTitulo}
                  </T>
                  <T s={12} tone="secondary">
                    Edital {s.editalTitulo}
                  </T>
                </button>
                <div className="flex h-full w-[120px] shrink-0 items-center bg-white px-[16px] py-[12px]">
                  <div className="font-mono text-[13px] text-ink-secondary">{s.protocolo ?? "—"}</div>
                </div>
                <div className="flex h-full w-[100px] shrink-0 items-center bg-white px-[16px] py-[12px]">
                  <T s={13} tone="secondary">
                    {fmtData(s.dataEnvio)}
                  </T>
                </div>
                <div className="flex h-full w-[180px] shrink-0 items-center bg-white px-[16px] py-[12px]">
                  <Pill status={s.status} />
                </div>
                <div className="flex h-full w-[110px] shrink-0 items-center gap-[6px] bg-white px-[16px] py-[12px]">
                  <FileText size={16} color="#5F6C85" />
                  <T s={12} tone="secondary">
                    {s.qtdDocumentos ?? 0} {(s.qtdDocumentos ?? 0) === 1 ? "PDF" : "PDFs"}
                  </T>
                </div>
                <div className="flex h-full w-[180px] shrink-0 items-center rounded-r-[8px] bg-white px-[16px] py-[12px]">
                  <button
                    onClick={() =>
                      s.status === "RASCUNHO"
                        ? nav(`/aluno/candidatura?submissao=${s.id}`)
                        : setSel(s.id)
                    }
                    className="flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] px-[12px] py-[8px] hover:bg-soft"
                  >
                    {s.status === "PENDENTE_DOCUMENTOS" ? (
                      <CircleAlert size={14} color="#333333" />
                    ) : s.status === "RASCUNHO" ? (
                      <Upload size={14} color="#333333" />
                    ) : (
                      <Eye size={14} color="#333333" />
                    )}
                    <T s={13} w="medium">
                      {s.status === "PENDENTE_DOCUMENTOS"
                        ? "Resolver pendência"
                        : s.status === "RASCUNHO"
                          ? "Continuar rascunho"
                          : "Ver detalhes"}
                    </T>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail — `key={sel}` remonta o painel e descarta respostas atrasadas de outra submissão */}
      {sel !== null && (minhas ?? []).some((s) => s.id === sel) && (
        <DetailPanel
          key={sel}
          id={sel}
          onRetomar={(id) => nav(`/aluno/candidatura?submissao=${id}`)}
        />
      )}
    </div>
  );
}
