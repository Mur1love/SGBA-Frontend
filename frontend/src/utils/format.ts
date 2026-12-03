/**
 * Issue #22 — formatação de dados vindos da API (ISO do back → pt-BR na tela).
 */

/** "2026-03-15" | "2026-03-15T09:12:00" → "15/03/2026".
 *  Datas puras (LocalDate do back) são formatadas SEM conversão de fuso — `new Date("2026-03-15")`
 *  é meia-noite UTC e viraria 14/03 no fuso -03:00 (achado da revisão GPT-6 Luna). */
export function fmtData(iso: string | null | undefined): string {
  if (!iso) return "—";
  const pura = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (pura) return `${pura[3]}/${pura[2]}/${pura[1]}`;
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}

/** ISO com hora → "15/03/2026 · 09:12" */
export function fmtDataHora(iso: string | null | undefined): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "—";
  const hora = d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  return `${fmtData(iso)} · ${hora}`;
}

/** "HH:mm" de hoje, para o chip "Rascunho salvo" */
export function fmtHora(iso: string | null | undefined): string {
  if (!iso) return "";
  return new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
}

/** bytes → "1,2 MB" */
export function fmtBytes(bytes: number | null | undefined): string {
  if (bytes == null) return "—";
  if (bytes < 1024) return `${bytes} B`;
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1).replace(".", ",")} MB`;
}

/** 780 → "R$ 780" */
export function fmtMoeda(valor: number | null | undefined): string {
  if (valor == null) return "—";
  return `R$ ${Number(valor).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}`;
}

/** dias restantes até a data limite (negativo = encerrada) */
export function diasRestantes(iso: string | null | undefined): number {
  if (!iso) return 0;
  const fim = new Date(iso).getTime();
  return Math.ceil((fim - Date.now()) / (1000 * 60 * 60 * 24));
}

/** rótulos pt-BR dos enums do back */
export const LABEL_STATUS_SUBMISSAO: Record<string, string> = {
  RASCUNHO: "Rascunho",
  RECEBIDA: "Recebida",
  EM_ANALISE: "Em análise",
  PENDENTE_DOCUMENTOS: "Pendente de documentos",
  APROVADA: "Aprovada",
  INDEFERIDA: "Indeferida",
};

export const LABEL_CATEGORIA: Record<string, string> = {
  INICIACAO_CIENTIFICA: "Iniciação Científica",
  MONITORIA: "Monitoria",
  EXTENSAO: "Extensão",
  AUXILIO: "Auxílios",
};

export const LABEL_TIPO_DOCUMENTO: Record<string, string> = {
  HISTORICO_ESCOLAR: "Histórico escolar",
  COMPROVANTE_MATRICULA: "Comprovante de matrícula",
  CARTA_INTENCAO: "Carta de intenção",
  OUTRO: "Outro documento",
};

export const LABEL_STATUS_VALIDACAO: Record<string, string> = {
  PENDENTE: "Em validação",
  VALIDO: "Válido",
  VENCIDO: "Vencido",
  INCOMPLETO: "Inválido",
};

/** "2025" → "2025.1"/"2025.2" pelo mês (janela); simples para o select do perfil */
export function periodoDe(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  return `${d.getFullYear()}.${d.getMonth() < 6 ? 1 : 2}`;
}
