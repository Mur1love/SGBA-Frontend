/**
 * Issue #21 — cliente HTTP único do front.
 * Regras: BASE fixa em `/api` (o proxy do Vite resolve em dev; o rewrite do
 * Render no deploy), `credentials: "include"` sempre, corpo de erro no
 * formato D2 do back (`{status, erro, mensagem}`) e 401 → `/login`.
 * Nenhuma tela chama `fetch` direto: telas importam de `endpoints.ts`.
 */
import type { ErroApi } from "./types";

const BASE = "/api";

export class ApiError extends Error {
  status: number;
  erro: string;
  mensagem: string;

  constructor(status: number, erro: string, mensagem: string) {
    super(mensagem);
    this.name = "ApiError";
    this.status = status;
    this.erro = erro;
    this.mensagem = mensagem;
  }
}

/** `redirect401: false` só para o bootstrap de sessão (login / me) — o erro volta para a tela. */
export interface Opcoes {
  redirect401?: boolean;
}

const TEXTO_STATUS: Record<number, string> = {
  400: "Requisição inválida",
  401: "Sessão expirada. Faça login novamente.",
  403: "Você não tem permissão para esta ação.",
  404: "Recurso não encontrado.",
  409: "Conflito com o estado atual do recurso.",
  413: "Arquivo muito grande (máximo 5 MB).",
  415: "Tipo de conteúdo não suportado.",
  500: "Erro interno no servidor.",
};

/** Lê o corpo D2 do back; se não vier JSON, monta a mensagem a partir do status. */
async function lerErro(res: Response): Promise<ApiError> {
  let status = res.status;
  let erro = "ERRO_COMUNICACAO";
  let mensagem = TEXTO_STATUS[status] ?? `Erro ${status}`;

  try {
    const corpo = (await res.json()) as Partial<ErroApi>;
    if (typeof corpo.status === "number") status = corpo.status;
    if (typeof corpo.erro === "string" && corpo.erro) erro = corpo.erro;
    if (typeof corpo.mensagem === "string" && corpo.mensagem) mensagem = corpo.mensagem;
  } catch {
    // corpo não-JSON (proxy fora do ar, HTML de erro): mantém a mensagem do status
  }
  return new ApiError(status, erro, mensagem);
}

/**
 * Se a API responder 401 (sessão expirada), manda o navegador para /login; o bootstrap da sessão desliga esse redirecionamento para não entrar em loop.
 */
function tratar401(res: Response, opcoes?: Opcoes): void {
  if (res.status === 401 && opcoes?.redirect401 !== false) {
    // Sessão acabou: uma única redireção — o /login re-renderiza e o bootstrap
    // (`redirect401: false`) não entra em loop.
    window.location.href = "/login";
  }
}

/**
 * Lê a resposta: em caso de erro lança ApiError com o corpo padrão do back; em caso de sucesso devolve o JSON (ou nada, nas respostas sem corpo).
 */
async function parse<T>(res: Response, opcoes?: Opcoes): Promise<T> {
  if (!res.ok) {
    tratar401(res, opcoes);
    throw await lerErro(res);
  }
  // 204/304 e respostas 200 sem corpo (ex.: logout do Spring Security responde
  // 200 vazio): `res.json()` estouraria "Unexpected end of JSON input".
  if (res.status === 204 || res.status === 304) return undefined as T;
  const texto = await res.text();
  if (texto.trim() === "") return undefined as T;
  return JSON.parse(texto) as T;
}

/**
 * Devolve o cabeçalho Content-Type: application/json quando há corpo na requisição; sem corpo, não envia cabeçalho.
 */
function cabeçalhoJson(body: unknown): HeadersInit | undefined {
  return body === undefined ? undefined : { "Content-Type": "application/json" };
}

/** GET com resposta JSON. */
export async function apiGet<T>(path: string, opcoes?: Opcoes): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "GET",
    credentials: "include",
  });
  return parse<T>(res, opcoes);
}

/** POST/PUT/PATCH/DELETE com corpo JSON opcional. */
export async function apiSend<T>(
  method: "POST" | "PUT" | "PATCH" | "DELETE",
  path: string,
  body?: unknown,
  opcoes?: Opcoes,
): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    credentials: "include",
    headers: cabeçalhoJson(body),
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return parse<T>(res, opcoes);
}

/** Multipart — SEM `Content-Type` manual: o browser precisa definir a boundary. */
export async function apiUpload<T>(path: string, form: FormData, opcoes?: Opcoes): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  return parse<T>(res, opcoes);
}

/** Binário (PDF do edital/formulário, documento anexado, CSV). */
export async function apiDownload(path: string, opcoes?: Opcoes): Promise<Blob> {
  const res = await fetch(`${BASE}${path}`, {
    method: "GET",
    credentials: "include",
  });
  if (!res.ok) {
    tratar401(res, opcoes);
    throw await lerErro(res);
  }
  return res.blob();
}

/** Concatena `path` com os parâmetros informados, pulando `undefined`/`null`. */
export function query(params: Record<string, string | number | boolean | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor !== undefined && valor !== null && valor !== "") {
      qs.set(chave, String(valor));
    }
  }
  const texto = qs.toString();
  return texto ? `?${texto}` : "";
}
