/**
 * Issue #21 — funções tipadas por domínio, uma por rota do back.
 * Esta é a API pública do front: as telas (Issues #22 e #23) importam daqui
 * e NÃO chamam `fetch` direto. Rota nova = função nova aqui.
 */
import { apiGet, apiSend, apiUpload, apiDownload, query } from "./client";
import type {
  Aluno,
  AlunoSalvar,
  Decisao,
  Documento,
  Edital,
  EventoHistorico,
  Formulario,
  Notificacao,
  Page,
  Programa,
  ProgramaCatalogo,
  ProgramaUpsert,
  RascunhoCriar,
  RascunhoSalvar,
  StatusSubmissao,
  StatusValidacao,
  SubmissaoDetalhe,
  SubmissaoEnviada,
  SubmissaoResumo,
  TipoDocumento,
  Usuario,
} from "./types";

// ---------------------------------- auth ----------------------------------

/** POST /api/auth/login — 200 com o usuário; 401 `CREDENCIAIS_INVALIDAS` propagado para a tela. */
export function login(email: string, senha: string): Promise<Usuario> {
  return apiSend<Usuario>("POST", "/auth/login", { email, senha }, { redirect401: false });
}

/** POST /api/auth/logout — invalida a sessão (filtro do Spring Security). */
export function logout(): Promise<void> {
  return apiSend<void>("POST", "/auth/logout");
}

/** GET /api/auth/me — bootstrap; 401 significa "deslogado", sem redirecionar. */
export function eu(): Promise<Usuario> {
  return apiGet<Usuario>("/auth/me", { redirect401: false });
}

// --------------------------------- aluno ----------------------------------

/** GET /api/alunos/{usuarioId} — perfil do aluno (wizard etapas 1–2 e Perfil). */
export function detalheAluno(usuarioId: number): Promise<Aluno> {
  return apiGet<Aluno>(`/alunos/${usuarioId}`);
}

/** PUT /api/alunos/{usuarioId} — salva o perfil (snapshot RN09 no envio usa estes dados). */
export function salvarAluno(usuarioId: number, dados: AlunoSalvar): Promise<Aluno> {
  return apiSend<Aluno>("PUT", `/alunos/${usuarioId}`, dados);
}

// -------------------------------- programas --------------------------------

/** GET /api/programas/abertos — catálogo do aluno (só janela aberta). */
export function listarProgramasAbertos(): Promise<ProgramaCatalogo[]> {
  return apiGet<ProgramaCatalogo[]>("/programas/abertos");
}

/** GET /api/programas?categoria=&q=&status=&page=&size=&sort= — gerência do gerenciador. */
export function listarProgramas(filtros: {
  categoria?: string;
  q?: string;
  status?: string;
  page?: number;
  size?: number;
  sort?: string;
}): Promise<Page<Programa>> {
  return apiGet<Page<Programa>>(`/programas${query(filtros)}`);
}

/** POST /api/programas — cadastro (201 + Location). */
export function criarPrograma(dados: ProgramaUpsert): Promise<Programa> {
  return apiSend<Programa>("POST", "/programas", dados);
}

/** PUT /api/programas/{id} — edição completa (datas de janela obrigatórias). */
export function salvarPrograma(id: number, dados: ProgramaUpsert): Promise<Programa> {
  return apiSend<Programa>("PUT", `/programas/${id}`, dados);
}

/** POST /api/programas/{id}/encerrar — 409 `PROGRAMA_JA_ENCERRADO` se já encerrado. */
export function encerrarPrograma(id: number): Promise<Programa> {
  return apiSend<Programa>("POST", `/programas/${id}/encerrar`);
}

// --------------------------------- editais ---------------------------------

/** GET /api/editais?programaId=&page=&size= — lista (Page do Spring). */
export function listarEditais(filtros: {
  programaId?: number;
  page?: number;
  size?: number;
}): Promise<Page<Edital>> {
  return apiGet<Page<Edital>>(`/editais${query(filtros)}`);
}

/** GET /api/editais/{id} — ficha do edital. */
export function detalheEdital(id: number): Promise<Edital> {
  return apiGet<Edital>(`/editais/${id}`);
}

/** GET /api/editais/{id}/formulario — perguntas + exigências (etapa 4 do wizard, Avaliar). */
export function formularioEdital(id: number): Promise<Formulario> {
  return apiGet<Formulario>(`/editais/${id}/formulario`);
}

/** GET /api/editais/{id}/arquivo — PDF do edital. */
export function arquivoEdital(id: number): Promise<Blob> {
  return apiDownload(`/editais/${id}/arquivo`);
}

// ------------------------------- submissões --------------------------------

/** POST /api/submissoes — cria rascunho (RN08 duplicata → 409). */
export function criarRascunho(dados: RascunhoCriar): Promise<SubmissaoDetalhe> {
  return apiSend<SubmissaoDetalhe>("POST", "/submissoes", dados);
}

/** PUT /api/submissoes/{id} — salva rascunho (RF08), respostas e termo de aceite. */
export function salvarRascunho(id: number, dados: RascunhoSalvar): Promise<SubmissaoDetalhe> {
  return apiSend<SubmissaoDetalhe>("PUT", `/submissoes/${id}`, dados);
}

/** POST /api/submissoes/{id}/enviar — RN05/RN12; 200 com o protocolo RN02. */
export function enviarSubmissao(id: number): Promise<SubmissaoEnviada> {
  return apiSend<SubmissaoEnviada>("POST", `/submissoes/${id}/enviar`);
}

/** GET /api/submissoes/{id} — dono OU gerenciador (RN06). */
export function detalheSubmissao(id: number): Promise<SubmissaoDetalhe> {
  return apiGet<SubmissaoDetalhe>(`/submissoes/${id}`);
}

/** GET /api/submissoes/minhas — do aluno autenticado. */
export function listarSubmissoesMinhas(): Promise<SubmissaoResumo[]> {
  return apiGet<SubmissaoResumo[]>("/submissoes/minhas");
}

/** GET /api/submissoes/{id}/historico — timeline RF12. */
export function historicoSubmissao(id: number): Promise<EventoHistorico[]> {
  return apiGet<EventoHistorico[]>(`/submissoes/${id}/historico`);
}

/** GET /api/submissoes/{id}/documentos — metadados dos anexos (RF15). */
export function listarDocumentosSubmissao(id: number): Promise<Documento[]> {
  return apiGet<Documento[]>(`/submissoes/${id}/documentos`);
}

/** POST /api/submissoes/{id}/documentos — multipart (RN11: OUTRO → descrição). */
export function anexarDocumento(
  submissaoId: number,
  arquivo: File,
  tipoDocumento: TipoDocumento,
  descricaoPersonalizada?: string,
): Promise<Documento> {
  const form = new FormData();
  form.append("arquivo", arquivo);
  form.append("tipoDocumento", tipoDocumento);
  if (descricaoPersonalizada !== undefined) {
    form.append("descricaoPersonalizada", descricaoPersonalizada);
  }
  return apiUpload<Documento>(`/submissoes/${submissaoId}/documentos`, form);
}

/** GET /api/submissoes/{id}/formulario-pdf — PDF gerado em runtime (Issue #19). */
export function formularioPdf(id: number): Promise<Blob> {
  return apiDownload(`/submissoes/${id}/formulario-pdf`);
}

// ------------------------------- notificações ------------------------------

/** GET /api/notificacoes?somenteNaoLidas= — RF11/RF17. */
export function listarNotificacoes(somenteNaoLidas?: boolean): Promise<Notificacao[]> {
  return apiGet<Notificacao[]>(`/notificacoes${query({ somenteNaoLidas })}`);
}

/** PATCH /api/notificacoes/{id}/lida — idempotente, 200 com o body atualizado. */
export function marcarNotificacaoLida(id: number): Promise<Notificacao> {
  return apiSend<Notificacao>("PATCH", `/notificacoes/${id}/lida`);
}

// -------------------------------- gerenciador ------------------------------

/** GET /api/gerenciador/submissoes?status=&editalId=&programaId=&page=&size=&sort= — RF14. */
export function painelSubmissoes(filtros: {
  status?: StatusSubmissao;
  editalId?: number;
  programaId?: number;
  page?: number;
  size?: number;
  sort?: string;
}): Promise<Page<SubmissaoResumo>> {
  return apiGet<Page<SubmissaoResumo>>(`/gerenciador/submissoes${query(filtros)}`);
}

/** PATCH /api/submissoes/{id}/status — RF16/RN04; 409 `TRANSICAO_INVALIDA` se ilegal. */
export function alterarStatus(id: number, decisao: Decisao): Promise<SubmissaoDetalhe> {
  return apiSend<SubmissaoDetalhe>("PATCH", `/submissoes/${id}/status`, decisao);
}

/** PATCH /api/documentos/{id}/status — RF15; observação obrigatória em INCOMPLETO/VENCIDO. */
export function validarDocumento(
  id: number,
  statusValidacao: StatusValidacao,
  observacaoValidacao?: string,
): Promise<Documento> {
  return apiSend<Documento>("PATCH", `/documentos/${id}/status`, {
    statusValidacao,
    observacaoValidacao,
  });
}

/** GET /api/documentos/{id}/download — PDF original do anexo. */
export function downloadDocumento(id: number): Promise<Blob> {
  return apiDownload(`/documentos/${id}/download`);
}

/** GET /api/gerenciador/submissoes/exportar-csv — RF18 (Issue #20 do back), mesmos filtros do painel. */
export function exportarCsv(filtros: {
  status?: StatusSubmissao;
  editalId?: number;
  programaId?: number;
  q?: string;
}): Promise<Blob> {
  return apiDownload(`/gerenciador/submissoes/exportar-csv${query(filtros)}`);
}

// ------------------------------- professores -------------------------------

/** GET /api/usuarios?funcao=PROFESSOR — lista de orientadores (RN10). */
export function listarProfessores(): Promise<
  Array<{ id: number; nome: string; email: string }>
> {
  return apiGet<Array<{ id: number; nome: string; email: string }>>(
    `/usuarios${query({ funcao: "PROFESSOR" })}`,
  );
}
