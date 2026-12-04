import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Search, X, BookOpen, FileText, Download, Eye } from "lucide-react";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import {
  EstadoCarregando,
  EstadoErro,
  EstadoVazio,
  useRequisicao,
  baixarBlob,
} from "../../api/useApiState";
import { T, Chip, Divider } from "../../components/ui";
import type { Edital, ProgramaCatalogo } from "../../api/types";
import { LABEL_CATEGORIA, fmtData, fmtMoeda, diasRestantes } from "../../utils/format";

const CATEGORIAS: Array<{ key: string; label: string }> = [
  { key: "todos", label: "Todos" },
  { key: "INICIACAO_CIENTIFICA", label: "Iniciação Científica" },
  { key: "MONITORIA", label: "Monitoria" },
  { key: "EXTENSAO", label: "Extensão" },
  { key: "AUXILIO", label: "Auxílios" },
];

/** Chip de status da janela a partir dos dados reais (o mock tinha texto fixo). */
function chipJanela(p: ProgramaCatalogo): { label: string; tone: "success" | "warning" } | null {
  const dias = diasRestantes(p.dataLimite);
  if (dias < 0) return { label: "Janela encerrada", tone: "warning" };
  if (dias <= 3) return { label: `Encerra em ${dias} dia${dias === 1 ? "" : "s"}`, tone: "warning" };
  return { label: "Inscrições abertas", tone: "success" };
}

/** Card de um programa de bolsa (categoria, valor, vagas, prazo) com os botões "Ver edital" e "Candidatar-se". */
function CardPrograma({
  p,
  selecionado,
  onVerEdital,
}: {
  p: ProgramaCatalogo;
  selecionado: boolean;
  onVerEdital: (programaId: number) => void;
}) {
  const nav = useNavigate();
  const janela = chipJanela(p);
  const aberto = (janela?.label ?? "").startsWith("Inscrições");
  return (
    <div className="flex h-fit flex-1 flex-col gap-[12px] rounded-[24px] bg-white p-[16px] shadow-[0px_2px_4px_0px_#0000000A]">
      <div className="flex w-full flex-row items-center justify-between">
        <Chip tone="accent">{LABEL_CATEGORIA[p.categoria] ?? p.categoria}</Chip>
        {janela && <Chip tone={janela.tone}>{janela.label}</Chip>}
      </div>
      <div className="w-full text-[17px] font-semibold text-ink">{p.titulo}</div>
      <div className="w-full text-[13px]/[18px] text-ink-secondary">{p.descricao ?? "—"}</div>
      {/* dados reais: valor · vagas · prazo (o mock tinha a linha "meta" fixa) */}
      <div className="w-full text-[12px] font-medium text-ink-secondary">
        {fmtMoeda(p.valorMensal)}/mês · {p.vagas ?? "—"} vagas · até {fmtData(p.dataLimite)}
      </div>
      <Divider />
      <div className="flex w-full flex-row items-center justify-between">
        {/* "Ver edital" filtra a lista de editais publicados (lá embaixo): estado
            ativo + scroll dão o feedback que faltava (o clique era invisível). */}
        <button
          onClick={() => onVerEdital(p.id)}
          aria-pressed={selecionado}
          title="Filtrar a lista de editais deste programa"
          className={`flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] px-[12px] py-[8px] ${
            selecionado ? "bg-accent-soft" : "hover:bg-soft"
          }`}
        >
          <FileText size={14} color={selecionado ? "#ED3237" : "#333333"} />
          <T s={13} w="medium" tone={selecionado ? "accent" : undefined}>
            {selecionado ? "Editais do programa" : "Ver edital"}
          </T>
        </button>
        <button
          onClick={() => aberto && nav(`/aluno/candidatura/${p.id}`)}
          disabled={!aberto}
          className="flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-accent px-[16px] py-[8px] transition-colors hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-50"
        >
          <T s={14} w="medium" tone="inverse">
            Candidatar-se
          </T>
        </button>
      </div>
    </div>
  );
}

/** Linha de um edital publicado, com botões para baixar ou abrir o PDF. */
function LinhaEdital({
  e,
  programaFiltro,
}: {
  e: Edital;
  programaFiltro: number | null;
}) {
  const [erro, setErro] = useState<string | null>(null);
  /** Baixa o PDF do edital ou o abre numa nova aba, conforme o modo; mostra o erro se falhar. */
  const baixar = async (modo: "download" | "abrir") => {
    try {
      const blob = await api.arquivoEdital(e.id);
      if (modo === "download") {
        baixarBlob(blob, `edital-${e.numeroEdital}-${e.ano}.pdf`);
      } else {
        const url = URL.createObjectURL(blob);
        window.open(url, "_blank");
      }
    } catch (err) {
      setErro(err instanceof ApiError ? err.mensagem : "Falha ao carregar o PDF do edital");
    }
  };
  if (programaFiltro !== null && e.programaId !== programaFiltro) return null;
  return (
    <div
      className="flex w-full flex-row items-center gap-[12px] rounded-[24px] bg-white px-[16px] py-[12px] shadow-[0px_2px_4px_0px_#0000000A]"
      title={erro ?? undefined}
    >
      <FileText size={20} color="#314975" />
      <div className="flex flex-1 flex-col gap-[2px]">
        <T s={14} w="medium">
          Edital Nº {e.numeroEdital}/{e.ano} — {e.programaTitulo}
        </T>
        <T s={12} tone="secondary">
          {e.submissoesAbertas
            ? `Inscrições até ${fmtData(e.dataFimSubmissoes)} · publicado em ${fmtData(e.dataPublicacao)}`
            : `Janela encerrada em ${fmtData(e.dataFimSubmissoes)}`}
        </T>
      </div>
      <button
        onClick={() => void baixar("download")}
        title="Baixar PDF do edital"
        className="flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-[24px] hover:bg-soft"
      >
        <Download size={16} color="#333333" />
      </button>
      <button
        onClick={() => void baixar("abrir")}
        title="Abrir PDF do edital"
        className="flex h-[36px] w-[36px] cursor-pointer items-center justify-center rounded-[24px] hover:bg-soft"
      >
        <Eye size={16} color="#333333" />
      </button>
    </div>
  );
}

/**
 * Tela "Programas de Bolsas": catálogo de programas abertos (GET /api/programas/abertos) com busca e filtro por categoria, mais a lista de editais publicados.
 */
export default function Programas() {
  const nav = useNavigate();
  const [busca, setBusca] = useState("");
  const [cat, setCat] = useState("todos");
  const [programaFiltro, setProgramaFiltro] = useState<number | null>(null);
  const refEditais = useRef<HTMLDivElement>(null);

  const { dados: programas, carregando, erro } = useRequisicao(() => api.listarProgramasAbertos());
  const {
    dados: editaisPage,
    carregando: carregandoEditais,
    erro: erroEditais,
  } = useRequisicao(() => api.listarEditais({ size: 100 }));

  /** Clique no card: filtra a lista de editais do programa (toggle) e rola até ela —
   *  o efeito do clique passa a existir visualmente. */
  const verEdital = (programaId: number) => {
    setProgramaFiltro((atual) => (atual === programaId ? null : programaId));
    requestAnimationFrame(() =>
      refEditais.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
    );
  };

  const lista = (programas ?? []).filter(
    (p) =>
      (cat === "todos" || p.categoria === cat) &&
      ((p.titulo ?? "") + (p.descricao ?? "")).toLowerCase().includes(busca.toLowerCase()),
  );
  const editais = editaisPage?.content ?? [];

  return (
    <div className="flex h-full flex-1 flex-col gap-[28px] overflow-y-auto p-[32px_40px]">
      {/* Header */}
      <div className="flex w-full flex-row items-start justify-between gap-[24px]">
        <div className="flex flex-col gap-[4px]">
          <T s={28} w="semibold">
            Programas de Bolsas
          </T>
          <T s={14} tone="secondary">
            Programas com janela de inscrição aberta
          </T>
        </div>
        <div className="flex flex-col items-end gap-[12px]">
          <div className="flex h-[36px] w-[320px] items-center rounded-[12px] bg-white px-[12px] shadow-[0px_1px_2px_0px_#0000000F]">
            <div className="flex flex-1 items-center gap-[6px]">
              <Search size={16} color="#8A93A8" />
              <input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar programas..."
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
          <div className="flex flex-row items-center gap-[8px]">
            {CATEGORIAS.map((c) => (
              <button key={c.key} onClick={() => setCat(c.key)} className="cursor-pointer">
                <Chip tone={cat === c.key ? "accent" : "soft"}>{c.label}</Chip>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Guia banner */}
      <div className="flex w-full items-center gap-[12px] rounded-[24px] bg-accent-soft px-[16px] py-[14px]">
        <BookOpen size={20} color="#314975" />
        <div className="flex-1 text-[14px] font-medium text-accent">
          Novo por aqui? Consulte o Guia de Candidatura passo a passo antes de se inscrever.
        </div>
        <button
          onClick={() => nav("/aluno/guias")}
          className="flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] px-[12px] py-[8px] hover:bg-[#ED323733]"
        >
          <T s={13} w="medium">
            Abrir guia
          </T>
        </button>
      </div>

      {/* Cards */}
      {carregando ? (
        <EstadoCarregando texto="carregando programas…" />
      ) : erro ? (
        <EstadoErro erro={erro} />
      ) : lista.length === 0 ? (
        <EstadoVazio>Nenhum programa com inscrições abertas no momento.</EstadoVazio>
      ) : (
        <div className="flex w-full flex-col gap-[20px]">
          {Array.from({ length: Math.ceil(lista.length / 3) }, (_, row) => (
            <div key={row} className="flex w-full flex-row items-start gap-[20px]">
              {lista.slice(row * 3, row * 3 + 3).map((p) => (
                <CardPrograma key={p.id} p={p} selecionado={programaFiltro === p.id} onVerEdital={verEdital} />
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Editais publicados (dados reais, com PDF) — alvo do scroll do "Ver edital" */}
      <div ref={refEditais} className="flex w-full flex-col gap-[12px] scroll-mt-[24px]">
        <div className="flex w-full flex-row items-center justify-between">
          <T s={18} w="semibold">
            {programaFiltro !== null ? "Editais do programa selecionado" : "Editais publicados"}
          </T>
          {programaFiltro !== null && (
            <button onClick={() => setProgramaFiltro(null)} className="cursor-pointer">
              <Chip tone="soft">ver todos</Chip>
            </button>
          )}
        </div>
        {carregandoEditais ? (
          <EstadoCarregando texto="carregando editais…" />
        ) : erroEditais ? (
          <EstadoErro erro={erroEditais} />
        ) : editais.length === 0 ? (
          <EstadoVazio>Nenhum edital aberto no momento.</EstadoVazio>
        ) : (
          editais.map((e) => <LinhaEdital key={e.id} e={e} programaFiltro={programaFiltro} />)
        )}
      </div>
    </div>
  );
}
