/**
 * Issue #21 — tipos compartilhados das telas.
 * O back-end é a fonte da verdade: os campos espelham os DTOs em
 * `sgba-backend/src/main/java/br/edu/upe/sgba/dto/`. Só entram os campos
 * que as telas usam — não é um espelho dos 30+ DTOs do back.
 */

export type Funcao = "ALUNO" | "PROFESSOR" | "GERENCIADOR";

/** Papel local (o NAV do Layout é indexado por ele) — derivado de `funcao` do back. */
export type Role = "aluno" | "gerenciador";

export type StatusSubmissao =
  | "RASCUNHO"
  | "RECEBIDA"
  | "EM_ANALISE"
  | "PENDENTE_DOCUMENTOS"
  | "APROVADA"
  | "INDEFERIDA";

export type StatusValidacao = "PENDENTE" | "VALIDO" | "VENCIDO" | "INCOMPLETO";

export type TipoDocumento =
  | "HISTORICO_ESCOLAR"
  | "COMPROVANTE_MATRICULA"
  | "CARTA_INTENCAO"
  | "OUTRO";

export type CategoriaPrograma =
  | "INICIACAO_CIENTIFICA"
  | "MONITORIA"
  | "EXTENSAO"
  | "AUXILIO";

export type StatusPrograma = "ABERTO" | "EM_BREVE" | "ENCERRADO";

export type Genero = "FEMININO" | "MASCULINO" | "OUTRO";

// ---------------------------------- auth ----------------------------------

/** `AuthResponse` (login e /me). Nunca expõe a senha. */
export interface Usuario {
  id: number;
  nome: string;
  email: string;
  funcao: Funcao;
}

// -------------------------------- programas --------------------------------

/** `ProgramaCatalogoResponse` (catálogo público — GET /programas/abertos). */
export interface ProgramaCatalogo {
  id: number;
  titulo: string;
  categoria: CategoriaPrograma;
  descricao: string | null;
  valorMensal: number | null;
  vagas: number | null;
  periodoLetivo: string | null;
  dataAbertura: string | null;
  dataLimite: string | null;
}

/** `ProgramaResponse` (gerência — GET/POST/PUT /programas). */
export interface Programa {
  id: number;
  titulo: string;
  categoria: CategoriaPrograma;
  descricao: string | null;
  valorMensal: number | null;
  vagas: number | null;
  periodoLetivo: string | null;
  dataAbertura: string | null;
  dataLimite: string | null;
  status: StatusPrograma;
}

/** `ProgramaUpsertRequest` — todas as datas de janela são obrigatórias no back. */
export interface ProgramaUpsert {
  titulo: string;
  categoria: CategoriaPrograma;
  descricao: string | null;
  valorMensal: number;
  vagas: number;
  periodoLetivo: string;
  dataAbertura: string;
  dataLimite: string;
  status: StatusPrograma;
}

// --------------------------------- editais ---------------------------------

/** `EditalResponse`. */
export interface Edital {
  id: number;
  programaId: number;
  programaTitulo: string;
  numeroEdital: string;
  ano: number;
  dataPublicacao: string | null;
  dataInicioSubmissoes: string | null;
  dataFimSubmissoes: string | null;
  submissoesAbertas: boolean;
  caminhoArquivoPdf: string | null;
}

/** `PerguntaResponse`. */
export interface Pergunta {
  id: number;
  enunciado: string;
  obrigatoria: boolean | null;
  ordemExibicao: number | null;
}

/** `ExigenciaResponse`. */
export interface Exigencia {
  id: number;
  tipoDocumento: TipoDocumento;
  obrigatorio: boolean;
}

/** `EditalComFormularioResponse` — perguntas + exigências do edital. */
export interface Formulario {
  edital: Edital;
  perguntas: Pergunta[];
  exigencias: Exigencia[];
}

// ------------------------------- submissões --------------------------------

/** `SubmissaoDetalheResponse.EditalResumoResposta`. */
export interface EditalResumo {
  id: number;
  numeroEdital: string;
  ano: number;
  dataInicioSubmissoes: string | null;
  dataFimSubmissoes: string | null;
  programaTitulo: string;
}

/** `SubmissaoDetalheResponse.OrientadorResumoResposta`. */
export interface OrientadorResumo {
  id: number;
  nome: string;
}

/** `SubmissaoDetalheResponse.RespostaView`. */
export interface RespostaView {
  perguntaId: number;
  enunciado: string;
  obrigatoria: boolean | null;
  respostaTexto: string | null;
}

/** `SubmissaoDetalheResponse` — ficha completa (aluno no wizard, gerenciador em Avaliar). */
export interface SubmissaoDetalhe {
  id: number;
  protocolo: string | null;
  status: StatusSubmissao;
  tituloProjeto: string | null;
  projetoResumo: string | null;
  planoTrabalho: string | null;
  termoAceite: boolean;
  dataEnvio: string | null;
  criadoEm: string | null;
  edital: EditalResumo;
  orientador: OrientadorResumo | null;
  respostas: RespostaView[];
  qtdDocumentos: number | null;
  cursoMomento: string | null;
  periodoMomento: number | null;
  craMomento: number | null;
  unidadeMomento: string | null;
}

/** `SubmissaoEnviadaResponse` — resposta do `POST /{id}/enviar` (protocolo RN02). */
export interface SubmissaoEnviada {
  id: number;
  protocolo: string;
  status: StatusSubmissao;
  dataEnvio: string | null;
}

/** `SubmissaoPainelResponse` — linha do painel do gerenciador e de "minhas". */
export interface SubmissaoResumo {
  id: number;
  protocolo: string | null;
  status: StatusSubmissao;
  tituloProjeto: string | null;
  dataEnvio: string | null;
  editalId: number;
  editalTitulo: string;
  programaTitulo: string;
  qtdDocumentos: number | null;
}

/** `HistoricoResponse` — timeline (RF12). */
export interface EventoHistorico {
  id: number;
  statusAnterior: StatusSubmissao | null;
  statusNovo: StatusSubmissao;
  observacao: string | null;
  dataHora: string;
  usuarioNome: string;
}

/** `RespostaUpsertRequest` — upsert por perguntaId. */
export interface RespostaUpsert {
  perguntaId: number;
  respostaTexto: string;
}

/** `SubmissaoRascunhoRequest` (POST /submissoes). */
export interface RascunhoCriar {
  editalId: number;
  tituloProjeto: string;
  projetoResumo: string | null;
  planoTrabalho: string | null;
  orientadorId: number | null;
}

/** `SubmissaoUpdateRequest` (PUT /submissoes/{id}) — o corpo da tela pode mandar só o que tem. */
export interface RascunhoSalvar {
  tituloProjeto?: string | null;
  projetoResumo?: string | null;
  planoTrabalho?: string | null;
  orientadorId?: number | null;
  respostas?: RespostaUpsert[];
  termoAceite?: boolean | null;
}

// -------------------------------- documentos -------------------------------

/** `DocumentoResponse`. */
export interface Documento {
  id: number;
  tipoDocumento: TipoDocumento;
  descricaoPersonalizada: string | null;
  nomeOriginal: string;
  tamanhoBytes: number | null;
  mimeType: string | null;
  statusValidacao: StatusValidacao;
  observacaoValidacao: string | null;
  submissaoId: number;
}

// ------------------------------- notificações ------------------------------

/** `NotificacaoResponse`. */
export interface Notificacao {
  id: number;
  mensagem: string;
  criadoEm: string;
  lida: boolean;
  submissaoId: number | null;
}

// --------------------------------- alunos ----------------------------------

/** `EnderecoDto`. */
export interface Endereco {
  logradouro: string | null;
  numero: string | null;
  complemento: string | null;
  bairro: string | null;
  cidade: string | null;
  uf: string | null;
  cep: string | null;
}

/** `AlunoResponse` (GET /alunos/{usuarioId}). */
export interface Aluno {
  usuarioId: number;
  cpf: string | null;
  rg: string | null;
  dataNascimento: string | null;
  nacionalidade: string | null;
  genero: Genero | null;
  telefone: string | null;
  matricula: string | null;
  curso: string | null;
  periodoAtual: number | null;
  craAtual: number | null;
  unidadeAcademica: string | null;
  semestreIngresso: string | null;
  endereco: Endereco | null;
}

/** `AlunoUpsertRequest` no PUT — o `usuario` é ignorado pelo back (só POST cria). */
export interface AlunoSalvar {
  cpf: string | null;
  rg: string | null;
  dataNascimento: string | null;
  nacionalidade: string | null;
  genero: Genero | null;
  telefone: string | null;
  matricula: string | null;
  curso: string | null;
  periodoAtual: number | null;
  craAtual: number | null;
  unidadeAcademica: string | null;
  semestreIngresso: string | null;
  endereco: Endereco | null;
}

// -------------------------------- gerenciador ------------------------------

/** `ProfessorResponse` (GET /usuarios?funcao=PROFESSOR). */
export interface Professor {
  id: number;
  nome: string;
  email: string;
}

/** `DecisaoRequest` — motivo obrigatório em PENDENTE_DOCUMENTOS/INDEFERIDA (RN04). */
export interface Decisao {
  novoStatus: StatusSubmissao;
  motivo?: string | null;
}

// --------------------------------- página ----------------------------------

/** Fatia de `Page` do Spring que as telas usam. */
export interface Page<T> {
  content: T[];
  totalPages: number;
  totalElements: number;
  number: number;
  size: number;
  first: boolean;
  last: boolean;
}

// ----------------------------------- erro ----------------------------------

/** Corpo de erro D2 do back (Issue 15) — `ApiError` repete a mensagem dele. */
export interface ErroApi {
  status: number;
  erro: string;
  mensagem: string;
}
