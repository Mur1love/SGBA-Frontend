import { useEffect, useMemo, useState, type ReactNode } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  TriangleAlert,
  Info,
  FileText,
  Eye,
  Upload,
  Pencil,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import * as api from "../../api/endpoints";
import { ApiError } from "../../api/client";
import { EstadoCarregando, EstadoErro, useRequisicao, baixarBlob } from "../../api/useApiState";
import { T, Divider } from "../../components/ui";
import type { AlunoSalvar, Documento, Edital, Endereco, Formulario, SubmissaoDetalhe } from "../../api/types";
import { LABEL_TIPO_DOCUMENTO, fmtBytes, fmtData } from "../../utils/format";

const STEPS = [
  "Dados Pessoais",
  "Dados Acadêmicos",
  "Projeto & Plano de Trabalho",
  "Documentos",
  "Revisão e Envio",
];

const ENDERECO_VAZIO = {
  logradouro: null,
  numero: null,
  complemento: null,
  bairro: null,
  cidade: null,
  uf: null,
  cep: null,
};

/** Indicador de progresso do assistente de candidatura (as 5 etapas, destacando a atual). */
function Stepper({ step }: { step: number }) {
  return (
    <div className="flex w-full flex-col rounded-[24px] bg-white p-[20px_24px] shadow-[0px_2px_4px_0px_#0000000A]">
      <div className="flex w-full flex-row items-center gap-[10px]">
        {STEPS.map((label, i) => {
          const done = i < step;
          const current = i === step;
          return (
            <div key={label} className="contents">
              {i > 0 && (
                <div className={`h-[2px] flex-1 rounded-[1px] ${done ? "bg-success" : "bg-soft"}`} />
              )}
              <div className="flex w-fit flex-row items-center gap-[10px]">
                <div
                  className={`flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full ${
                    done ? "bg-success" : current ? "bg-accent" : "bg-soft"
                  }`}
                >
                  {done ? (
                    <Check size={16} color="#18181B" />
                  ) : (
                    <T s={14} w="medium" tone={current ? "inverse" : "secondary"}>
                      {i + 1}
                    </T>
                  )}
                </div>
                <T
                  s={13}
                  w={current ? "semibold" : "medium"}
                  tone={done ? "success" : current ? "ink" : "secondary"}
                >
                  {label}
                </T>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** Envolve um campo do formulário com rótulo, indicador de obrigatório e dica. */
function Field({
  label,
  hint,
  hintTone = "secondary",
  required,
  children,
}: {
  label: string;
  hint?: string;
  hintTone?: "secondary" | "danger" | "success";
  required?: boolean;
  children: ReactNode;
}) {
  const hintColor =
    hintTone === "danger" ? "text-danger" : hintTone === "success" ? "text-success" : "text-ink-secondary";
  return (
    <div className="flex h-fit flex-1 flex-col gap-[4px]">
      <div className="flex w-fit items-center gap-[3px]">
        <T s={14} w="medium">
          {label}
        </T>
        {required && <T s={14} w="medium" tone="danger">*</T>}
      </div>
      {children}
      {hint && (
        <div className="px-[4px] text-[12px] text-left" style={{ color: hintColor === "text-danger" ? "#EE212E" : hintColor === "text-success" ? "#17C964" : "#5F6C85" }}>
          {hint}
        </div>
      )}
    </div>
  );
}

const inputCls =
  "w-full rounded-[12px] bg-white px-[12px] text-[14px] text-ink shadow-[0px_1px_2px_0px_#0000000F] outline-none placeholder:text-[#8A93A8] focus:ring-2 focus:ring-accent/40";

/** Campo de texto do formulário da candidatura, com destaque de erro. */
function Input({
  value,
  onChange,
  placeholder,
  error,
  tipo = "text",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  error?: boolean;
  tipo?: string;
}) {
  return (
    <input
      value={value}
      type={tipo}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={`${inputCls} h-[40px] ${error ? "border border-danger" : ""}`}
    />
  );
}

/** Caixa de seleção (dropdown) do formulário da candidatura. */
function Select({
  value,
  onChange,
  options,
}: {
  value: string;
  onChange: (v: string) => void;
  options: Array<{ value: string; label: string }>;
}) {
  return (
    <div className="relative flex h-[44px] w-full items-center justify-between rounded-[12px] bg-white px-[12px] shadow-[0px_1px_2px_0px_#0000000F]">
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-full w-full appearance-none bg-transparent text-[14px] text-ink outline-none"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} color="#8A93A8" className="pointer-events-none absolute right-[12px]" />
    </div>
  );
}

/** Caixa de texto de várias linhas do formulário da candidatura. */
function Textarea({
  value,
  onChange,
  placeholder,
  rows = 3,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
}) {
  return (
    <textarea
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      rows={rows}
      className={`${inputCls} resize-none py-[10px]`}
    />
  );
}

/** Aviso destacado com ícone, título e texto, na cor do tom informado. */
function Alert({
  icon,
  tone,
  title,
  body,
}: {
  icon: ReactNode;
  tone: "accent" | "warning" | "danger";
  title: string;
  body: string;
}) {
  const color = tone === "accent" ? "#314975" : tone === "warning" ? "#EE9921" : "#EE212E";
  const bg = tone === "danger" ? "#FDECEC" : "#FFFFFF";
  return (
    <div
      className="flex w-full flex-row items-start gap-[16px] rounded-[24px] p-[12px_16px] shadow-[0px_2px_4px_0px_#0000000A]"
      style={{ background: bg }}
    >
      <div className="flex w-fit shrink-0 items-center justify-center p-[4px]">{icon}</div>
      <div className="flex h-fit flex-1 flex-col">
        <div className="text-[14px]/[24px] font-medium" style={{ color }}>
          {title}
        </div>
        <div className="w-full text-[14px] text-ink-secondary">{body}</div>
      </div>
    </div>
  );
}

/** Linha com caixa de marcar (checkbox) e texto, usada no aceite do termo. */
function CheckRow({
  text,
  checked,
  onChange,
  s = 14,
  w = "medium",
}: {
  text: string;
  checked?: boolean;
  onChange?: (v: boolean) => void;
  s?: number;
  w?: "medium" | "normal";
}) {
  return (
    <label className="flex w-full cursor-pointer flex-row items-start gap-[8px]">
      <input
        type="checkbox"
        checked={checked ?? false}
        onChange={(e) => onChange?.(e.target.checked)}
        className="mt-[2px] h-[16px] w-[16px] shrink-0 rounded-[6px] accent-[#ED3237]"
      />
      <div
        className="flex-1 text-left text-ink"
        style={{ fontSize: s, fontWeight: w === "medium" ? 500 : 400 }}
      >
        {text}
      </div>
    </label>
  );
}

/** Linha de um documento exigido: nome, informações, selo de situação e ações de enviar o arquivo e ver/baixar; para o tipo OUTRO também pede a descrição. */
function DocRow({
  nome,
  info,
  chip,
  chipTone,
  iconColor,
  subindo,
  onEnviar,
  onVer,
  descricao,
  onDescricao,
}: {
  nome: string;
  info: string;
  chip: string;
  chipTone: "success" | "warning" | "soft";
  iconColor: string;
  subindo?: boolean;
  onEnviar?: (arquivo: File, descricao?: string) => void;
  onVer?: () => void;
  descricao?: string;
  onDescricao?: (v: string) => void;
}) {
  const chipCls = chipTone === "success" ? "bg-success" : chipTone === "warning" ? "bg-warning" : "bg-soft";
  return (
    <div className="flex w-full flex-col gap-[8px]">
      <div className="flex w-full flex-row items-center gap-[16px] rounded-[24px] bg-white p-[12px_16px] shadow-[0px_2px_4px_0px_#0000000A]">
        <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[8px] bg-white">
          <FileText size={16} color={iconColor} />
        </div>
        <div className="flex h-fit flex-1 flex-col gap-[2px]">
          <div className="w-full text-[14px] font-medium text-ink">{nome}</div>
          <div className="w-full text-[12px] text-ink-secondary">{info}</div>
        </div>
        <div className="flex w-fit shrink-0 flex-row items-center gap-[8px]">
          <div className={`flex w-fit items-center rounded-[16px] px-[4px] py-[2px] ${chipCls}`}>
            <div className="text-[11px] font-medium whitespace-nowrap text-[#18181B]">{chip}</div>
          </div>
          {onVer && (
            <button
              onClick={onVer}
              title="Baixar documento"
              className="flex h-[30px] w-[30px] cursor-pointer items-center justify-center rounded-[24px] hover:bg-soft"
            >
              <Eye size={14} color="#333333" />
            </button>
          )}
          {onEnviar && (
            <label
              className={`flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] bg-soft px-[12px] py-[8px] hover:bg-[#E0E4F0] ${
                subindo ? "opacity-60" : ""
              }`}
            >
              <Upload size={14} color="#333333" />
              <T s={13} w="medium">
                {subindo ? "Enviando…" : "Enviar arquivo"}
              </T>
              <input
                type="file"
                accept="application/pdf,image/png"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onEnviar(f, descricao);
                  e.target.value = "";
                }}
              />
            </label>
          )}
        </div>
      </div>
      {onEnviar && onDescricao && (
        <Input
          value={descricao ?? ""}
          onChange={onDescricao}
          placeholder="Descreva o documento (obrigatório para o tipo OUTRO)"
        />
      )}
    </div>
  );
}

/** Bloco da etapa de revisão: mostra os dados e arquivos preenchidos de uma etapa, com botão para editar. */
function ReviewSection({
  titulo,
  rows,
  files,
  onEditar,
}: {
  titulo: string;
  rows?: Array<[string, string]>;
  files?: Array<[string, string]>;
  onEditar?: () => void;
}) {
  return (
    <div className="flex w-full flex-col gap-[6px] rounded-[12px] bg-[#EAEDF6] p-[12px]">
      <div className="flex w-full flex-row items-center gap-[8px]">
        <div className="flex-1 text-[13px] font-semibold text-ink">{titulo}</div>
        {onEditar && (
          <button
            onClick={onEditar}
            className="flex h-[32px] cursor-pointer items-center gap-[5px] rounded-[24px] bg-soft px-[12px] py-[8px] hover:bg-[#E0E4F0]"
          >
            <Pencil size={14} color="#333333" />
            <T s={13} w="medium">
              Editar
            </T>
          </button>
        )}
      </div>
      {rows?.map(([k, v]) => (
        <div key={k} className="flex w-full flex-row items-center gap-[12px]">
          <div className="w-[140px] shrink-0 text-[12px] text-ink-secondary">{k}</div>
          <div className="flex-1 text-[13px] text-ink">{v}</div>
        </div>
      ))}
      {files?.map(([k, v]) => (
        <div key={k} className="flex w-full flex-row items-center gap-[12px]">
          <FileText size={14} color="#5F6C85" />
          <div className="flex-1 text-[13px] text-ink">{k}</div>
          <div className="text-[12px] text-ink-secondary">{v}</div>
        </div>
      ))}
    </div>
  );
}

const declarations = [
  "Declaro que os dados pessoais correspondem aos meus documentos oficiais.",
  "Declaro que as informações acadêmicas são verdadeiras.",
  "Declaro que o plano de trabalho será desenvolvido sob a orientação do professor indicado na etapa anterior.",
  "Declaro que os documentos anexados são cópias fiéis dos originais.",
];

const headers = [
  ["1 · Dados Pessoais", "Identificação e contato, exatamente como nos seus documentos oficiais.", "Campos com * são obrigatórios"],
  ["2 · Dados Acadêmicos", "Dados da sua trajetória acadêmica na UPE — alimentam o snapshot da candidatura.", "Campos com * são obrigatórios"],
  ["3 · Projeto & Plano de Trabalho", "Descreva a proposta e escolha o orientador da lista oficial de professores.", "Campos com * são obrigatórios"],
  ["4 · Documentos", "Responda o formulário do edital e anexe os documentos exigidos em PDF (até 5 MB).", "Tipos exigidos pelo edital"],
  ["5 · Revisão e envio", "Revise cada etapa da candidatura antes de enviar.", "Última etapa do formulário"],
];

/**
 * Assistente de candidatura em 5 etapas (dados pessoais, acadêmicos, projeto, documentos e revisão): carrega o perfil e o edital, salva rascunho a qualquer momento, anexa documentos e envia a candidatura, mostrando o protocolo gerado.
 */
export default function Candidatura() {
  const nav = useNavigate();
  const { user } = useAuth();
  const { programaId: programaIdRota } = useParams();
  const [params] = useSearchParams();
  const submissaoParam = params.get("submissao");

  const [carregando, setCarregando] = useState(true);
  const [falhaInicial, setFalhaInicial] = useState<ApiError | null>(null);

  const [step, setStep] = useState(0);
  const [alunoForm, setAlunoForm] = useState<AlunoSalvar | null>(null);
  const [editalId, setEditalId] = useState<number | null>(null);
  const [editaisOpcoes, setEditaisOpcoes] = useState<Edital[]>([]);
  const [submissaoId, setSubmissaoId] = useState<number | null>(null);
  const [draft, setDraft] = useState({ tituloProjeto: "", projetoResumo: "", planoTrabalho: "", orientadorId: "" });
  const [respostas, setRespostas] = useState<Record<number, string>>({});
  // descrições dos documentos do tipo OUTRO, por exigência (não são respostas do edital)
  const [descricoes, setDescricoes] = useState<Record<number, string>>({});
  const [termoAceite, setTermoAceite] = useState(false);
  const [docs, setDocs] = useState<Documento[]>([]);
  const [subindo, setSubindo] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [salvoEm, setSalvoEm] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [protocoloEnviado, setProtocoloEnviado] = useState<string | null>(null);
  const [declaracoesAceitas, setDeclaracoesAceitas] = useState<boolean[]>([false, false, false, false]);

  const {
    dados: formulario,
    carregando: formularioCarregando,
    erro: formularioErro,
  } = useRequisicao(
    () => (editalId ? api.formularioEdital(editalId) : Promise.resolve(null)),
    [editalId],
  );

  const setAluno = <K extends keyof AlunoSalvar>(campo: K, valor: AlunoSalvar[K]) =>
    setAlunoForm((f) => (f === null ? f : { ...f, [campo]: valor }));

  /** Atualiza um único campo do endereço no formulário, mantendo os demais. */
  const setEndereco = (campo: keyof Endereco, valor: string) =>
    setAlunoForm((f) =>
      f === null ? f : { ...f, endereco: { ...(f.endereco ?? ENDERECO_VAZIO), [campo]: valor || null } },
    );

  // ---------- carga inicial: perfil + (retomar submissão | escolher edital do programa) ----------
  useEffect(() => {
    let vivo = true;
    (async () => {
      if (!user) return;
      setCarregando(true);
      try {
        const aluno = await api.detalheAluno(user.id);
        if (!vivo) return;
        setAlunoForm({
          cpf: aluno.cpf ?? "",
          rg: aluno.rg ?? "",
          dataNascimento: aluno.dataNascimento ?? "",
          nacionalidade: aluno.nacionalidade ?? "",
          genero: aluno.genero,
          telefone: aluno.telefone ?? "",
          matricula: aluno.matricula ?? "",
          curso: aluno.curso ?? "",
          periodoAtual: aluno.periodoAtual,
          craAtual: aluno.craAtual,
          unidadeAcademica: aluno.unidadeAcademica ?? "",
          semestreIngresso: aluno.semestreIngresso ?? "",
          endereco: aluno.endereco ?? ENDERECO_VAZIO,
        });

        if (submissaoParam) {
          // retomar candidatura (RF08): carrega a submissão e preenche o wizard
          const s = await api.detalheSubmissao(Number(submissaoParam));
          if (!vivo) return;
          preencherDeSubmissao(s);
          setEditalId(s.edital.id);
          setSubmissaoId(s.id);
          setStep(2);
          setCarregando(false);
          return;
        }

        if (programaIdRota) {
          const page = await api.listarEditais({ programaId: Number(programaIdRota), size: 50 });
          if (!vivo) return;
          // todos os editais do programa entram na escolha; os com janela encerrada
          // ficam rotulados e o back (RN05) rejeita o envio — é o demo do FORA_DO_PRAZO
          const abertos = [...page.content].sort((a, b) => Number(b.submissoesAbertas) - Number(a.submissoesAbertas));
          setEditaisOpcoes(abertos);
          const somenteAbertos = abertos.filter((e) => e.submissoesAbertas);
          if (somenteAbertos.length === 1) setEditalId(somenteAbertos[0].id);
          if (somenteAbertos.length === 0) {
            setErro("Este programa não tem edital com janela de inscrição aberta.");
          }
        }
      } catch (e) {
        if (vivo) setFalhaInicial(e instanceof ApiError ? e : new ApiError(0, "ERRO_REDE", "Falha de rede"));
      } finally {
        if (vivo) setCarregando(false);
      }
    })();
    return () => {
      vivo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, submissaoParam, programaIdRota]);

  /**
   * Ao retomar um rascunho, copia os dados da submissão vinda da API (projeto, orientador, respostas, termo) para o formulário.
   */
  function preencherDeSubmissao(s: SubmissaoDetalhe) {
    setDraft({
      tituloProjeto: s.tituloProjeto ?? "",
      projetoResumo: s.projetoResumo ?? "",
      planoTrabalho: s.planoTrabalho ?? "",
      orientadorId: s.orientador ? String(s.orientador.id) : "",
    });
    const map: Record<number, string> = {};
    for (const r of s.respostas) map[r.perguntaId] = r.respostaTexto ?? "";
    setRespostas(map);
    setTermoAceite(s.termoAceite);
  }

  // documentos da submissão (quando ela existe)
  useEffect(() => {
    let vivo = true;
    if (!submissaoId) {
      setDocs([]);
      return;
    }
    api
      .listarDocumentosSubmissao(submissaoId)
      .then((d) => vivo && setDocs(d))
      .catch((e) => console.warn("Falha ao listar documentos da submissão", e));
    return () => {
      vivo = false;
    };
  }, [submissaoId]);

  const professores = useRequisicao(() => api.listarProfessores(), []);  const opcoesOrientador = useMemo(
    () => [
      { value: "", label: "Selecione o orientador" },
      ...(professores.dados ?? []).map((p) => ({ value: String(p.id), label: `${p.nome} (${p.email})` })),
    ],
    [professores.dados],
  );

  // ---------- ações ----------
  /** Revisão GPT-6 Luna: campos marcados como * precisam bloquear o avanço/envio. */
  function camposFaltantesEtapa(step: number): string[] {
    const f = alunoForm;
    if (!f) return ["dados do perfil não carregados"];
    if (step === 0) {
      const e = f.endereco ?? ENDERECO_VAZIO;
      const campos: Array<[string, unknown]> = [
        ["CPF", f.cpf], ["RG", f.rg], ["Data de nascimento", f.dataNascimento],
        ["Nacionalidade", f.nacionalidade], ["Telefone", f.telefone],
        ["Logradouro", e.logradouro], ["Número", e.numero], ["Bairro", e.bairro],
        ["Cidade", e.cidade], ["UF", e.uf], ["CEP", e.cep],
      ];
      return campos.filter(([, v]) => v == null || String(v).trim() === "").map(([k]) => k);
    }
    if (step === 1) {
      const campos: Array<[string, unknown]> = [
        ["Matrícula", f.matricula], ["Curso", f.curso], ["Período atual", f.periodoAtual],
        ["Semestre de ingresso", f.semestreIngresso], ["CRA", f.craAtual],
        ["Unidade Acadêmica", f.unidadeAcademica],
      ];
      return campos.filter(([, v]) => v == null || String(v).trim() === "").map(([k]) => k);
    }
    if (step === 2) {
      const campos: Array<[string, unknown]> = [
        ["Orientador", draft.orientadorId], ["Título do projeto", draft.tituloProjeto.trim()],
        ["Resumo do projeto", draft.projetoResumo.trim()], ["Plano de trabalho", draft.planoTrabalho.trim()],
      ];
      return campos.filter(([, v]) => v == null || String(v).trim() === "").map(([k]) => k);
    }
    // etapa 4 (perguntas/exigências) fica para o BACK validar — RN12 devolve
    // ENVIO_INCOMPLETO listando cada pendência, e o critério de aceite exige
    // exatamente essa mensagem na tela (D2: o front repete, não inventa).
    return [];
  }

  /** Salva os dados do perfil do aluno (PUT /api/alunos/{id}) antes de avançar; devolve true se deu certo. */
  async function salvarPerfil(): Promise<boolean> {
    if (!user || !alunoForm) return false;
    setSalvando(true);
    setErro(null);
    try {
      const atualizado = await api.salvarAluno(user.id, alunoForm);
      setAlunoForm({
        ...alunoForm,
        cpf: atualizado.cpf ?? "",
        rg: atualizado.rg ?? "",
        dataNascimento: atualizado.dataNascimento ?? "",
        nacionalidade: atualizado.nacionalidade ?? "",
        genero: atualizado.genero,
        telefone: atualizado.telefone ?? "",
        matricula: atualizado.matricula ?? "",
        curso: atualizado.curso ?? "",
        periodoAtual: atualizado.periodoAtual,
        craAtual: atualizado.craAtual,
        unidadeAcademica: atualizado.unidadeAcademica ?? "",
        semestreIngresso: atualizado.semestreIngresso ?? "",
        endereco: atualizado.endereco ?? alunoForm.endereco,
      });
      setSalvoEm(new Date().toISOString());
      return true;
    } catch (e) {
      setErro(e instanceof ApiError ? e.mensagem : "Falha ao salvar seus dados");
      return false;
    } finally {
      setSalvando(false);
    }
  }

  /** RF08 — persiste o estado atual do rascunho (cria na primeira vez). Retorna o id da submissão. */
  async function salvarRascunho(): Promise<number | null> {
    if (!editalId) {
      setErro("Escolha um edital com janela aberta antes de salvar o rascunho.");
      return null;
    }
    setSalvando(true);
    setErro(null);
    const corpoRespostas = Object.entries(respostas).map(([perguntaId, texto]) => ({
      perguntaId: Number(perguntaId),
      respostaTexto: texto,
    }));
    try {
      if (submissaoId === null) {
        const criada = await api.criarRascunho({
          editalId,
          tituloProjeto: draft.tituloProjeto.trim() || "Rascunho de candidatura",
          projetoResumo: draft.projetoResumo || null,
          planoTrabalho: draft.planoTrabalho || null,
          orientadorId: draft.orientadorId ? Number(draft.orientadorId) : null,
        });
        setSubmissaoId(criada.id);
        setSalvoEm(new Date().toISOString());
        return criada.id;
      }
      await api.salvarRascunho(submissaoId, {
        tituloProjeto: draft.tituloProjeto || null,
        projetoResumo: draft.projetoResumo || null,
        planoTrabalho: draft.planoTrabalho || null,
        orientadorId: draft.orientadorId ? Number(draft.orientadorId) : null,
        respostas: corpoRespostas,
        termoAceite,
      });
      setSalvoEm(new Date().toISOString());
      return submissaoId;
    } catch (e) {
      setErro(e instanceof ApiError ? e.mensagem : "Falha ao salvar o rascunho");
      return null;
    } finally {
      setSalvando(false);
    }
  }

  /**
   * Envia a candidatura (POST /enviar): exige o aceite do termo, salva o rascunho e mostra o protocolo ou o erro do back (ex.: ENVIO_INCOMPLETO, FORA_DO_PRAZO).
   */
  async function enviar(): Promise<void> {
    if (!termoAceite) {
      setErro("Aceite os termos na etapa de revisão antes de enviar.");
      return;
    }
    if (!declaracoesAceitas[0] || !declaracoesAceitas[1]) {
      setErro("Confirme as declarações finais (verdade das informações e autorização LGPD) antes de enviar.");
      return;
    }
    // valida as etapas de dados (1–3) antes do envio; as pendências de RN12
    // (termo, perguntas, anexos) são validadas pelo back, que devolve
    // ENVIO_INCOMPLETO com a lista exata — e é essa mensagem que a tela exibe
    for (let s = 0; s <= 2; s++) {
      const faltando = camposFaltantesEtapa(s);
      if (faltando.length > 0) {
        setErro(`Campos obrigatórios pendentes (etapa ${s + 1}): ${faltando.join(" · ")}`);
        return;
      }
    }
    // persiste o estado final (respostas + termo) antes do envio; cria o rascunho se não existir
    const sid = submissaoId ?? (await salvarRascunho());
    if (!sid) return;
    setSalvando(true);
    setErro(null);
    try {
      await api.salvarRascunho(sid, {
        tituloProjeto: draft.tituloProjeto || null,
        projetoResumo: draft.projetoResumo || null,
        planoTrabalho: draft.planoTrabalho || null,
        orientadorId: draft.orientadorId ? Number(draft.orientadorId) : null,
        respostas: Object.entries(respostas).map(([perguntaId, texto]) => ({
          perguntaId: Number(perguntaId),
          respostaTexto: texto,
        })),
        termoAceite,
      });
      const enviada = await api.enviarSubmissao(sid);
      setProtocoloEnviado(enviada.protocolo);
    } catch (e) {
      // RN05/RN12/RN11 do back: ENVIO_INCOMPLETO diz exatamente o que falta
      setErro(e instanceof ApiError ? e.mensagem : "Falha ao enviar a candidatura");
    } finally {
      setSalvando(false);
    }
  }

  /**
   * Anexa um documento à candidatura (upload multipart); cria o rascunho antes se ainda não existir e atualiza a lista de anexos.
   */
  async function anexar(tipoDocumento: string, arquivo: File, descricaoPersonalizada?: string) {
    // o rascunho precisa existir antes do upload (RN11 exige submissão)
    const sid = submissaoId ?? (await salvarRascunho());
    if (!sid) return;
    setSubindo(true);
    setErro(null);
    try {
      await api.anexarDocumento(
        sid,
        arquivo,
        tipoDocumento as Documento["tipoDocumento"],
        descricaoPersonalizada || undefined,
      );
      const d = await api.listarDocumentosSubmissao(sid);
      setDocs(d);
      setSalvoEm(new Date().toISOString());
    } catch (e) {
      // RN11: ARQUIVO_INVALIDO / ARQUIVO_MUITO_GRANDE chegam com a mensagem do back
      setErro(e instanceof ApiError ? e.mensagem : "Falha no upload do documento");
    } finally {
      setSubindo(false);
    }
  }

  /** Baixa um documento anexado e salva no computador do usuário. */
  function baixarDoc(docId: number, nome: string) {
    void (async () => {
      try {
        const blob = await api.downloadDocumento(docId);
        baixarBlob(blob, nome);
      } catch (e) {
        setErro(e instanceof ApiError ? e.mensagem : "Falha ao baixar o documento");
      }
    })();
  }

  /** Baixa o formulário de inscrição em PDF da submissão atual (só existe depois de haver submissão). */
  function baixarFormularioPdf() {
    if (submissaoId == null) return; // sem submissão ainda não há formulário
    void (async () => {
      try {
        const blob = await api.formularioPdf(submissaoId);
        baixarBlob(blob, `formulario-${protocoloEnviado ?? "rascunho"}.pdf`);
      } catch (e) {
        setErro(e instanceof ApiError ? e.mensagem : "Falha ao gerar o PDF");
      }
    })();
  }

  /**
   * Avança para a próxima etapa: confere os campos obrigatórios da etapa atual e, quando preciso, salva o perfil ou o rascunho antes.
   */
  const continuar = async () => {
    setErro(null);
    const faltando = camposFaltantesEtapa(step);
    if (faltando.length > 0) {
      setErro(`Campos obrigatórios pendentes: ${faltando.join(" · ")}`);
      return;
    }
    // a declaração da etapa é pré-requisito para avançar (o CheckRow é parte da etapa)
    if (step <= 3 && !declaracoesAceitas[step]) {
      setErro("Confirme a declaração desta etapa para continuar.");
      return;
    }
    if (step === 0 || step === 1) {
      const ok = await salvarPerfil();
      if (ok) setStep(step + 1);
      return;
    }
    if (step === 2 || step === 3) {
      const sid = await salvarRascunho();
      if (sid !== null) setStep(step + 1);
      return;
    }
  };

  const last = step === STEPS.length - 1;
  const editalSelecionado = editaisOpcoes.find((e) => e.id === editalId) ?? null;
  const editalFixo = formulario?.edital ?? editalSelecionado;
  const craAbaixo = alunoForm?.craAtual != null && alunoForm.craAtual < 7;

  /** Trocar o edital é livre até o 1º rascunho: o POST fixa o editalId e o PUT
   *  do back não muda edital — depois disso o seletor vira chip travado.
   *  Respostas/descrições pertencem ao formulário do edital: limpar ao trocar. */
  const mudarEdital = (v: string) => {
    setRespostas({});
    setDescricoes({});
    setErro(null);
    setEditalId(v === "" ? null : Number(v));
  };

  // ---------- conteúdo das etapas ----------
  const content: ReactNode[] = [
    // 1 · Dados Pessoais (GET/PUT /api/alunos/{id})
    alunoForm && (
      <>
        <Alert
          icon={<Info size={16} color="#314975" />}
          tone="accent"
          title="Dados da sua conta SGBA"
          body="O nome e o e-mail vêm do login institucional. Os demais campos compõem o snapshot da candidatura (RN09)."
        />
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Nome completo">
            <Input value={user?.name ?? ""} onChange={() => {}} />
          </Field>
          <Field label="E-mail institucional">
            <Input value={user?.email ?? ""} onChange={() => {}} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="CPF" required hint="11 dígitos ou 000.000.000-00.">
            <Input value={alunoForm.cpf ?? ""} onChange={(v) => setAluno("cpf", v || null)} />
          </Field>
          <Field label="RG" required hint="Sem pontos ou traços.">
            <Input value={alunoForm.rg ?? ""} onChange={(v) => setAluno("rg", v || null)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Data de nascimento" required>
            <Input
              value={alunoForm.dataNascimento ?? ""}
              onChange={(v) => setAluno("dataNascimento", v || null)}
              tipo="date"
            />
          </Field>
          <Field label="Nacionalidade" required>
            <Input value={alunoForm.nacionalidade ?? ""} onChange={(v) => setAluno("nacionalidade", v || null)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Gênero">
            <Select
              value={alunoForm.genero ?? ""}
              onChange={(v) => setAluno("genero", (v || null) as AlunoSalvar["genero"])}
              options={[
                { value: "", label: "Prefiro não informar" },
                { value: "FEMININO", label: "Feminino" },
                { value: "MASCULINO", label: "Masculino" },
                { value: "OUTRO", label: "Outro" },
              ]}
            />
          </Field>
          <Field label="Telefone / WhatsApp" required hint="Inclua o DDD.">
            <Input value={alunoForm.telefone ?? ""} onChange={(v) => setAluno("telefone", v || null)} />
          </Field>
        </div>
        <T s={14} w="semibold">
          Endereço
        </T>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Logradouro" required>
            <Input value={alunoForm.endereco?.logradouro ?? ""} onChange={(v) => setEndereco("logradouro", v)} />
          </Field>
          <Field label="Número" required>
            <Input value={alunoForm.endereco?.numero ?? ""} onChange={(v) => setEndereco("numero", v)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Complemento">
            <Input value={alunoForm.endereco?.complemento ?? ""} onChange={(v) => setEndereco("complemento", v)} />
          </Field>
          <Field label="Bairro" required>
            <Input value={alunoForm.endereco?.bairro ?? ""} onChange={(v) => setEndereco("bairro", v)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Cidade" required>
            <Input value={alunoForm.endereco?.cidade ?? ""} onChange={(v) => setEndereco("cidade", v)} />
          </Field>
          <Field label="UF" required>
            <Input value={alunoForm.endereco?.uf ?? ""} onChange={(v) => setEndereco("uf", v.toUpperCase().slice(0, 2))} />
          </Field>
          <Field label="CEP" required>
            <Input value={alunoForm.endereco?.cep ?? ""} onChange={(v) => setEndereco("cep", v)} />
          </Field>
        </div>
      </>
    ),
    // 2 · Dados Acadêmicos (mesmo PUT — snapshot RN09)
    alunoForm && (
      <>
        {craAbaixo && (
          <Alert
            icon={<TriangleAlert size={16} color="#EE9921" />}
            tone="warning"
            title="CRA abaixo do mínimo exigido"
            body={`Seu CRA é ${alunoForm.craAtual} e o mínimo exigido é 7,0. A candidatura não é bloqueada, mas a comissão pode indeferir com base no edital.`}
          />
        )}
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Matrícula" required hint="Número do seu registro acadêmico.">
            <Input value={alunoForm.matricula ?? ""} onChange={(v) => setAluno("matricula", v || null)} />
          </Field>
          <Field label="Curso" required>
            <Input value={alunoForm.curso ?? ""} onChange={(v) => setAluno("curso", v || null)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field label="Período atual" required hint="Período letivo em andamento (ex.: 5).">
            <Input
              value={alunoForm.periodoAtual == null ? "" : String(alunoForm.periodoAtual)}
              onChange={(v) => setAluno("periodoAtual", v ? Number(v) : null)}
              tipo="number"
            />
          </Field>
          <Field label="Semestre de ingresso" required hint="Ex.: 2023.1">
            <Input value={alunoForm.semestreIngresso ?? ""} onChange={(v) => setAluno("semestreIngresso", v || null)} />
          </Field>
        </div>
        <div className="flex w-full flex-row items-start gap-[20px]">
          <Field
            label="CRA / Coeficiente de Rendimento"
            required
            hint={craAbaixo ? `CRA abaixo do mínimo exigido (7,0) — a comissão pode indeferir.` : "Mínimo exigido: 7.0"}
            hintTone={craAbaixo ? "danger" : "success"}
          >
            <div className="flex h-[44px] w-full items-center justify-between rounded-[12px] bg-white px-[12px] shadow-[0px_1px_2px_0px_#0000000F]">
              <input
                value={alunoForm.craAtual == null ? "" : String(alunoForm.craAtual)}
                onChange={(e) => setAluno("craAtual", e.target.value ? Number(e.target.value) : null)}
                className="h-full flex-1 bg-transparent text-[14px] text-ink outline-none"
              />
              {alunoForm.craAtual != null &&
                (alunoForm.craAtual >= 7 ? <Check size={16} color="#17C964" /> : <TriangleAlert size={16} color="#EE9921" />)}
            </div>
          </Field>
          <Field label="Unidade Acadêmica" required>
            <Input value={alunoForm.unidadeAcademica ?? ""} onChange={(v) => setAluno("unidadeAcademica", v || null)} />
          </Field>
        </div>
      </>
    ),
    // 3 · Projeto & Plano (orientadores reais RN10 · POST/PUT /api/submissoes)
    (
      <>
        <Alert
          icon={<TriangleAlert size={16} color="#EE9921" />}
          tone="warning"
          title="Atenção"
          body="O plano de trabalho final em PDF, assinado pelo orientador, será anexado na etapa de Documentos."
        />
        {editalId === null && !submissaoParam && (
          <Alert
            icon={<TriangleAlert size={16} color="#EE9921" />}
            tone="warning"
            title="Escolha um edital para continuar"
            body={
              editaisOpcoes.length === 0
                ? "Nenhum edital deste programa está com inscrições abertas — acompanhe o catálogo para as próximas janelas."
                : "Selecione um dos editais abertos no topo da página para preencher a candidatura."
            }
          />
        )}
        <Field label="Orientador" required hint="Lista oficial de professores do SGBA (RN10).">
          <Select value={draft.orientadorId} onChange={(v) => setDraft((d) => ({ ...d, orientadorId: v }))} options={opcoesOrientador} />
        </Field>
        <Field label="Título do projeto" required hint="Máximo de 200 caracteres.">
          <Textarea
            value={draft.tituloProjeto}
            onChange={(v) => setDraft((d) => ({ ...d, tituloProjeto: v }))}
            placeholder="Título da proposta"
            rows={2}
          />
        </Field>
        <Field label="Resumo do projeto" required hint="Máximo de 5.000 caracteres.">
          <Textarea
            value={draft.projetoResumo}
            onChange={(v) => setDraft((d) => ({ ...d, projetoResumo: v }))}
            placeholder="Descreva o problema, objetivos e resultado esperado"
          />
        </Field>
        <Field label="Plano de trabalho" required hint="Máximo de 5.000 caracteres.">
          <Textarea
            value={draft.planoTrabalho}
            onChange={(v) => setDraft((d) => ({ ...d, planoTrabalho: v }))}
            placeholder="Etapas, metodologia e cronograma"
          />
        </Field>
      </>
    ),
    // 4 · Documentos (perguntas + exigências do edital · upload multipart RN11)
    (
      <>
        {editalId !== null && formularioCarregando && (
          <EstadoCarregando texto="carregando o formulário do edital…" />
        )}
        {editalId !== null && formularioErro && (
          <Alert
            icon={<TriangleAlert size={16} color="#EE9921" />}
            tone="warning"
            title="Formulário do edital indisponível"
            body={`${formularioErro.mensagem} — o back valida a completude no envio (RN12); anexe o que for possível ou escolha outro edital.`}
          />
        )}
        {professores.erro && (
          <Alert
            icon={<TriangleAlert size={16} color="#EE9921" />}
            tone="warning"
            title="Lista de orientadores indisponível"
            body={`${professores.erro.mensagem} — recarregue a página para tentar de novo.`}
          />
        )}
        {formulario && formulario.perguntas.length > 0 && (
          <>
            <Alert
              icon={<Info size={16} color="#314975" />}
              tone="accent"
              title={`Formulário do edital — ${formulario.perguntas.length} pergunta(s)`}
              body="As respostas são salvas no rascunho e revisadas pela comissão."
            />
            {formulario.perguntas.map((p) => (
              <Field key={p.id} label={p.enunciado} required={!!p.obrigatoria}>
                <Textarea
                  value={respostas[p.id] ?? ""}
                  onChange={(v) => setRespostas((r) => ({ ...r, [p.id]: v }))}
                  placeholder="Sua resposta"
                  rows={2}
                />
              </Field>
            ))}
          </>
        )}
        {formulario && (
          <>
            <T s={14} w="semibold">
              Documentos exigidos pelo edital
            </T>
            {formulario.exigencias.length === 0 && (
              <T s={13} tone="secondary">
                Este edital não exige documentos específicos — use "Enviar outro documento" se quiser anexar algo.
              </T>
            )}
            {formulario.exigencias.map((ex) => {
              const doc = docs.find((d) => d.tipoDocumento === ex.tipoDocumento && (ex.tipoDocumento !== "OUTRO" || d.descricaoPersonalizada));
              return (
                <DocRow
                  key={ex.id}
                  nome={LABEL_TIPO_DOCUMENTO[ex.tipoDocumento] ?? ex.tipoDocumento}
                  info={
                    doc
                      ? `Enviado · ${doc.nomeOriginal} · ${fmtBytes(doc.tamanhoBytes)}`
                      : `${ex.obrigatorio ? "Obrigatório" : "Opcional"} · PDF · máx. 5 MB`
                  }
                  chip={doc ? "Enviado" : ex.obrigatorio ? "Pendente" : "Opcional"}
                  chipTone={doc ? "success" : ex.obrigatorio ? "warning" : "soft"}
                  iconColor={doc ? "#17C964" : "#EE9921"}
                  subindo={subindo}
                  onEnviar={(arquivo, descricao) =>
                    void anexar(ex.tipoDocumento, arquivo, ex.tipoDocumento === "OUTRO" ? descricao : undefined)
                  }
                  onVer={doc ? () => baixarDoc(doc.id, doc.nomeOriginal) : undefined}
                  descricao={descricoes[ex.id] ?? ""}
                  onDescricao={
                    ex.tipoDocumento === "OUTRO" ? (v) => setDescricoes((d) => ({ ...d, [ex.id]: v })) : undefined
                  }
                />
              );
            })}
            <DocRow
              nome="Enviar outro documento"
              info="Envio opcional · ex.: carta de apresentação do orientador"
              chip="Opcional"
              chipTone="soft"
              iconColor="#5F6C85"
              subindo={subindo}
              onEnviar={(arquivo, descricao) => void anexar("OUTRO", arquivo, descricao)}
              descricao={descricoes[-1] ?? ""}
              onDescricao={(v) => setDescricoes((d) => ({ ...d, [-1]: v }))}
            />
          </>
        )}
      </>
    ),
    // 5 · Revisão e Envio (POST /{id}/enviar → protocolo RN02)
    (
      <>
        <ReviewSection
          titulo="Dados Pessoais"
          onEditar={() => setStep(0)}
          rows={[
            ["Nome · E-mail", `${user?.name ?? "—"} · ${user?.email ?? "—"}`],
            ["CPF · RG", `${alunoForm?.cpf ?? "—"} · ${alunoForm?.rg ?? "—"}`],
            ["Telefone", alunoForm?.telefone ?? "—"],
            [
              "Endereço",
              alunoForm?.endereco
                ? `${alunoForm.endereco.logradouro ?? "—"}, ${alunoForm.endereco.numero ?? "—"} — ${alunoForm.endereco.bairro ?? "—"}, ${alunoForm.endereco.cidade ?? "—"}/${alunoForm.endereco.uf ?? "—"}`
                : "—",
            ],
          ]}
        />
        <ReviewSection
          titulo="Dados Acadêmicos"
          onEditar={() => setStep(1)}
          rows={[
            ["Matrícula · Curso", `${alunoForm?.matricula ?? "—"} · ${alunoForm?.curso ?? "—"}`],
            ["Período · CRA", `${alunoForm?.periodoAtual ?? "—"} · CRA ${alunoForm?.craAtual ?? "—"}`],
            ["Unidade Acadêmica", alunoForm?.unidadeAcademica ?? "—"],
          ]}
        />
        <ReviewSection
          titulo="Projeto & Plano de Trabalho"
          onEditar={() => setStep(2)}
          rows={[
            ["Título do projeto", draft.tituloProjeto || "—"],
            ["Resumo", draft.projetoResumo || "—"],
            ["Plano de trabalho", draft.planoTrabalho || "—"],
            [
              "Orientador",
              (professores.dados ?? []).find((p) => String(p.id) === draft.orientadorId)?.nome ?? "—",
            ],
          ]}
        />
        {formulario && formulario.perguntas.length > 0 && (
          <ReviewSection
            titulo="Respostas ao edital"
            onEditar={() => setStep(3)}
            rows={formulario.perguntas.map((p) => [p.enunciado, respostas[p.id] || "—"] as [string, string])}
          />
        )}
        <ReviewSection
          titulo="Documentos"
          onEditar={() => setStep(3)}
          files={
            docs.length === 0
              ? [["Nenhum documento anexado ainda", "—"]]
              : docs.map((d) => [d.nomeOriginal, fmtBytes(d.tamanhoBytes)] as [string, string])
          }
        />
        <div className="flex w-full flex-col gap-[12px]">
          <CheckRow
            text="Declaro que as informações prestadas são verdadeiras e correspondem aos documentos anexados."
            checked={declaracoesAceitas[0]}
            onChange={(v) => setDeclaracoesAceitas((a) => [v, a[1], a[2], a[3]])}
            s={13}
            w="normal"
          />
          <CheckRow
            text="Autorizo o tratamento dos meus dados pessoais para fins deste processo seletivo (LGPD · Lei 13.709/2018)."
            checked={declaracoesAceitas[1]}
            onChange={(v) => setDeclaracoesAceitas((a) => [a[0], v, a[2], a[3]])}
            s={13}
            w="normal"
          />
          <CheckRow
            text="Li e concordo integralmente com o edital desta candidatura e seus anexos (termo de aceite da inscrição)."
            checked={termoAceite}
            onChange={setTermoAceite}
            s={13}
            w="normal"
          />
        </div>
        <Alert
          icon={<Info size={16} color="#314975" />}
          tone="accent"
          title="Pronto para envio"
          body="Ao enviar, o SGBA valida a janela e a completude (RN05/RN12), gera o Formulário de Inscrição em PDF e a candidatura recebe o protocolo."
        />
      </>
    ),
  ];

  if (carregando) {
    return (
      <div className="flex h-full flex-1 flex-col gap-[24px] overflow-y-auto p-[36px_40px]">
        <EstadoCarregando texto="preparando sua candidatura…" />
      </div>
    );
  }
  if (falhaInicial) {
    return (
      <div className="flex h-full flex-1 flex-col gap-[24px] overflow-y-auto p-[36px_40px]">
        <EstadoErro erro={falhaInicial} />
      </div>
    );
  }

  const tituloPrograma =
    formulario?.edital.programaTitulo ?? editalSelecionado?.programaTitulo ?? "Candidatura";

  return (
    <div className="flex h-full flex-1 flex-col gap-[24px] overflow-y-auto p-[36px_40px]">
      {/* Header */}
      <div className="flex w-full flex-row items-center justify-between">
        <div className="flex flex-col gap-[4px]">
          <T s={26} w="semibold">
            Candidatura — {tituloPrograma}
          </T>
          <T s={14} tone="secondary">
            {formulario
              ? `Edital Nº ${formulario.edital.numeroEdital}/${formulario.edital.ano} · ${tituloPrograma} · UPE`
              : "Selecione o edital para começar"}
          </T>
        </div>
        <div className="flex items-center gap-[8px]">
          {/* O seletor fica visível até o 1º rascunho; depois o edital é fixo no
              back (RN08: a submissão nasce atada ao edital), então vira chip. */}
          {submissaoId === null && editaisOpcoes.length > 0 && (
            <div className="w-[360px]">
              <Select
                value={editalId == null ? "" : String(editalId)}
                onChange={mudarEdital}
                options={[
                  { value: "", label: "Selecione o edital" },
                  ...editaisOpcoes.map((e) => ({
                    value: String(e.id),
                    label: e.submissoesAbertas
                      ? `Edital Nº ${e.numeroEdital}/${e.ano} — até ${fmtData(e.dataFimSubmissoes)}`
                      : `Edital Nº ${e.numeroEdital}/${e.ano} — janela encerrada (${fmtData(e.dataFimSubmissoes)})`,
                  })),
                ]}
              />
            </div>
          )}
          {submissaoId !== null && editalFixo && (
            <div
              className="flex items-center gap-[6px] rounded-[16px] bg-[#F1F3FA] px-[10px] py-[4px]"
              title="O rascunho já está vinculado a este edital — para outro edital, inicie uma nova candidatura."
            >
              <FileText size={13} color="#314975" />
              <T s={12} w="medium" tone="ink">
                Edital Nº {editalFixo.numeroEdital}/{editalFixo.ano}
              </T>
            </div>
          )}
          {submissaoId !== null && (
            <div className="flex items-center gap-[4px] rounded-[16px] bg-[#17C96426] px-[8px] py-[2px]">
              <Check size={12} color="#17C964" />
              <T s={12} w="medium" tone="success">
                {salvoEm ? `Rascunho salvo ${new Date(salvoEm).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : "Rascunho existente"}
              </T>
            </div>
          )}
        </div>
      </div>

      <Stepper step={step} />

      {/* sucesso do envio */}
      {protocoloEnviado ? (
        <div className="flex w-full flex-col items-center gap-[16px] rounded-[24px] bg-white p-[40px] shadow-[0px_2px_4px_0px_#0000000A]">
          <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-success">
            <Check size={28} color="#18181B" />
          </div>
          <T s={22} w="semibold">
            Candidatura enviada!
          </T>
          <T s={15} tone="secondary">
            Protocolo da sua inscrição:
          </T>
          <div className="rounded-[16px] bg-[#F1F3FA] px-[24px] py-[12px] font-mono text-[22px] font-semibold text-navy">
            {protocoloEnviado}
          </div>
          <T s={13} tone="secondary">
            Acompanhe o andamento e a linha do tempo em "Minhas Submissões".
          </T>
          <div className="flex flex-row gap-[12px]">
            <button
              onClick={baixarFormularioPdf}
              className="flex h-[40px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-soft px-[16px] hover:bg-[#E0E4F0]"
            >
              <Download size={16} color="#333333" />
              <T s={14} w="medium">
                Baixar formulário PDF
              </T>
            </button>
            <button
              onClick={() => nav("/aluno/submissoes")}
              className="flex h-[40px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-accent px-[16px] hover:bg-accent-hover"
            >
              <T s={14} w="medium" tone="inverse">
                Ver minhas submissões
              </T>
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Content */}
          <div className="flex w-full flex-col gap-[24px] rounded-[24px] bg-white p-[30px_32px] shadow-[0px_2px_4px_0px_#0000000A]">
            <div className="flex w-full flex-row items-center justify-between">
              <div className="flex flex-col gap-[4px]">
                <T s={18} w="semibold">
                  {headers[step][0]}
                </T>
                <T s={13} tone="secondary">
                  {headers[step][1]}
                </T>
              </div>
              <T s={12} tone="tertiary">
                {headers[step][2]}
              </T>
            </div>
            <Divider />
            {erro && (
              <Alert
                icon={<TriangleAlert size={16} color="#EE212E" />}
                tone="danger"
                title="Não foi possível concluir"
                body={erro}
              />
            )}
            {editaisOpcoes.length === 0 && !submissaoParam && (
              <Alert
                icon={<TriangleAlert size={16} color="#EE9921" />}
                tone="warning"
                title="Janela encerrada"
                body="Nenhum edital deste programa está com inscrições abertas — acompanhe o catálogo para as próximas janelas."
              />
            )}
            <div className="flex w-full flex-col gap-[26px]">{content[step]}</div>
            <Divider />
            {step < 4 && (
              <CheckRow
                text={declarations[step]}
                checked={declaracoesAceitas[step]}
                onChange={(v) => setDeclaracoesAceitas((a) => a.map((x, i) => (i === step ? v : x)))}
              />
            )}
          </div>

          {/* Footer bar */}
          <div className="flex w-full flex-row items-center justify-between rounded-[24px] bg-[#F1F3FA] p-[14px_20px]">
            <button
              onClick={() => (step === 0 ? nav("/aluno/programas") : setStep(step - 1))}
              className="flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] px-[16px] py-[8px] hover:bg-[#E0E4F0]"
            >
              <ChevronLeft size={16} color="#333333" />
              <T s={14} w="medium">
                Voltar
              </T>
            </button>
            <div className="flex flex-row items-center gap-[12px]">
              {/* revisão GPT-6 Luna: rascunho disponível desde a etapa 1 — etapas 0/1
                  salvam o perfil E criam o rascunho (RF08) */}
              {editalId !== null && (
                <button
                  onClick={() => void (async () => {
                    setErro(null);
                    const okPerfil = step < 2 ? await salvarPerfil() : true;
                    if (!okPerfil) return;
                    await salvarRascunho();
                  })()}
                  disabled={salvando}
                  className="flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-soft px-[16px] py-[8px] hover:bg-[#E0E4F0] disabled:opacity-60"
                >
                  <Download size={16} color="#333333" />
                  <T s={14} w="medium">
                    {salvando ? "Salvando…" : "Salvar rascunho"}
                  </T>
                </button>
              )}
              {step === 4 && submissaoId !== null && (
                <button
                  onClick={baixarFormularioPdf}
                  className="flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-soft px-[16px] py-[8px] hover:bg-[#E0E4F0]"
                >
                  <FileText size={16} color="#333333" />
                  <T s={14} w="medium">
                    Baixar PDF parcial
                  </T>
                </button>
              )}
              <button
                onClick={() => (last ? void enviar() : void continuar())}
                disabled={salvando}
                className="flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] bg-accent px-[16px] py-[8px] transition-colors hover:bg-accent-hover disabled:opacity-60"
              >
                {last ? <Check size={16} color="#FCFCFC" /> : <ChevronRight size={16} color="#FCFCFC" />}
                <T s={14} w="medium" tone="inverse">
                  {salvando ? "Processando…" : last ? "Enviar candidatura" : "Salvar e continuar"}
                </T>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
