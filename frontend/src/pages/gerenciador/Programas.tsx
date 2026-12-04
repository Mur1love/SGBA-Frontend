import { useState } from "react";
import { Plus, Pencil, Search } from "lucide-react";
import { T, Chip, Btn, Card, Field, Input } from "../../components/ui";
import { listarProgramas, criarPrograma, salvarPrograma, encerrarPrograma } from "../../api/endpoints";
import { useRequisicao, EstadoCarregando, EstadoErro, EstadoVazio } from "../../api/useApiState";
import { ApiError } from "../../api/client";
import type { Programa, ProgramaUpsert, CategoriaPrograma, StatusPrograma } from "../../api/types";

const categorias: Record<CategoriaPrograma, string> = { INICIACAO_CIENTIFICA: "Iniciação científica", MONITORIA: "Monitoria", EXTENSAO: "Extensão", AUXILIO: "Auxílio" };
const estados: Record<StatusPrograma, { label: string; tone: "success" | "warning" | "soft" }> = { ABERTO: { label: "Aberto", tone: "success" }, EM_BREVE: { label: "Em breve", tone: "warning" }, ENCERRADO: { label: "Encerrado", tone: "soft" } };
const selectClass = "h-[40px] w-full rounded-[12px] bg-white px-[12px] text-[14px] text-ink border border-line outline-none";
const vazio = { titulo: "", categoria: "INICIACAO_CIENTIFICA" as CategoriaPrograma, descricao: "", valorMensal: "", vagas: "", periodoLetivo: "", dataAbertura: "", dataLimite: "", status: "EM_BREVE" as StatusPrograma };
/** Transforma um erro em texto para a tela: "status CÓDIGO: mensagem" para erros da API, ou um aviso genérico. */
function mensagem(e: unknown) { return e instanceof ApiError ? `${e.status} ${e.erro}: ${e.mensagem}` : "Falha de comunicação com o servidor."; }
/** Formata uma data/hora ISO no padrão brasileiro, ou "—" quando vazia. */
function data(v: string | null) { return v ? new Date(v).toLocaleString("pt-BR") : "—"; }

/**
 * Tela de gestão de programas do gerenciador: lista com busca e filtros, cadastro, edição e encerramento de programas.
 */
export default function GerProgramas() {
  const [busca, setBusca] = useState("");
  const [q, setQ] = useState("");
  const [categoria, setCategoria] = useState("");
  const [status, setStatus] = useState("");
  const [page, setPage] = useState(0);
  const [editando, setEditando] = useState<number | null>(null);
  const [aberto, setAberto] = useState(false);
  const [form, setForm] = useState(vazio);
  const [ocupado, setOcupado] = useState(false);
  const [erroAcao, setErroAcao] = useState("");
  const [sucesso, setSucesso] = useState("");
  const lista = useRequisicao(() => listarProgramas({ q, categoria: categoria || undefined, status: status || undefined, page, size: 10 }), [q, categoria, status, page]);
  /** Atualiza um único campo do formulário de programa. */
  function campo<K extends keyof typeof vazio>(k: K, v: (typeof vazio)[K]) { setForm(f => ({ ...f, [k]: v })); }
  /** Abre o formulário de programa: vazio para novo cadastro, ou preenchido com os dados do programa a editar. */
  function abrir(p?: Programa) {
    setEditando(p?.id ?? null);
    setForm(p ? { titulo: p.titulo, categoria: p.categoria, descricao: p.descricao ?? "", valorMensal: p.valorMensal?.toString() ?? "", vagas: p.vagas?.toString() ?? "", periodoLetivo: p.periodoLetivo ?? "", dataAbertura: p.dataAbertura?.slice(0, 19) ?? "", dataLimite: p.dataLimite?.slice(0, 19) ?? "", status: p.status } : { ...vazio });
    setErroAcao(""); setSucesso(""); setAberto(true);
  }
  /**
   * Valida os campos (obrigatórios, valor e vagas) e cria ou atualiza o programa na API, mostrando sucesso ou o erro do back.
   */
  async function salvar() {
    setErroAcao(""); setSucesso("");
    if (!form.titulo.trim() || !form.periodoLetivo.trim() || !form.dataAbertura || !form.dataLimite || !form.valorMensal.trim() || !form.vagas.trim()) { setErroAcao("Preencha todos os campos obrigatórios."); return; }
    const valor = Number(form.valorMensal), vagas = Number(form.vagas);
    if (!Number.isFinite(valor) || valor < 0 || !Number.isInteger(vagas) || vagas < 0 || vagas > 32767) { setErroAcao("Informe valor mensal e número de vagas válidos."); return; }
    if (new Date(form.dataLimite) <= new Date(form.dataAbertura)) { setErroAcao("A data limite deve ser posterior à abertura."); return; }
    const dados: ProgramaUpsert = { ...form, titulo: form.titulo.trim(), periodoLetivo: form.periodoLetivo.trim(), descricao: form.descricao.trim() || null, valorMensal: valor, vagas };
    setOcupado(true);
    try {
      if (editando === null) await criarPrograma(dados); else await salvarPrograma(editando, dados);
      setSucesso(editando === null ? "Programa cadastrado." : "Programa atualizado."); setAberto(false); lista.recarregar();
    } catch (e) { setErroAcao(mensagem(e)); } finally { setOcupado(false); }
  }
  /** Pede confirmação e encerra o programa na API, atualizando a lista. */
  async function encerrar(p: Programa) {
    if (!window.confirm(`Encerrar o programa ${p.titulo}?`)) return;
    setErroAcao(""); setSucesso(""); setOcupado(true);
    try { await encerrarPrograma(p.id); setSucesso("Programa encerrado."); lista.recarregar(); }
    catch (e) { setErroAcao(mensagem(e)); } finally { setOcupado(false); }
  }
  return <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
    <div className="flex items-center justify-between"><div><T s={24} w="semibold">Programas &amp; Editais</T><T tone="secondary">Cadastre, edite e gerencie os programas de bolsas e auxílios</T></div><Btn disabled={ocupado} icon={<Plus size={16}/>} onClick={() => abrir()}>Novo programa</Btn></div>
    {erroAcao && <T tone="danger">{erroAcao}</T>}{sucesso && <T tone="success">{sucesso}</T>}
    {aberto && <Card className="gap-[12px] rounded-[24px] p-[20px]">
      <T s={18} w="semibold">{editando === null ? "Novo programa" : "Editar programa"}</T>
      <form className="grid grid-cols-2 gap-[12px]" onSubmit={e => { e.preventDefault(); if (!ocupado) void salvar(); }}>
        <Field label="Título *"><input required maxLength={150} className={selectClass} value={form.titulo} onChange={e => campo("titulo", e.target.value)}/></Field>
        <Field label="Categoria *"><select className={selectClass} value={form.categoria} onChange={e => campo("categoria", e.target.value as CategoriaPrograma)}>{Object.entries(categorias).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select></Field>
        <div className="col-span-2"><Field label="Descrição"><textarea className="w-full rounded-[12px] border border-line p-[12px] text-ink" rows={3} value={form.descricao} onChange={e => campo("descricao", e.target.value)}/></Field></div>
        <Field label="Valor mensal (R$) *"><input required type="number" min="0" step="0.01" className={selectClass} value={form.valorMensal} onChange={e => campo("valorMensal", e.target.value)}/></Field>
        <Field label="Vagas *"><input required type="number" min="0" max="32767" className={selectClass} value={form.vagas} onChange={e => campo("vagas", e.target.value)}/></Field>
        <Field label="Período letivo *"><input required maxLength={10} className={selectClass} value={form.periodoLetivo} onChange={e => campo("periodoLetivo", e.target.value)}/></Field>
        <Field label="Status *"><select className={selectClass} value={form.status} onChange={e => campo("status", e.target.value as StatusPrograma)}>{Object.entries(estados).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
        <Field label="Data de abertura *"><input required type="datetime-local" step="1" className={selectClass} value={form.dataAbertura} onChange={e => campo("dataAbertura", e.target.value)}/></Field>
        <Field label="Data limite *"><input required type="datetime-local" step="1" className={selectClass} value={form.dataLimite} onChange={e => campo("dataLimite", e.target.value)}/></Field>
        <div className="col-span-2 flex justify-end gap-[8px]"><button type="button" disabled={ocupado} className="rounded-[24px] border border-line px-[16px]" onClick={() => {setAberto(false);setErroAcao("");}}>Cancelar</button><button disabled={ocupado} type="submit" className="rounded-[24px] bg-accent px-[16px] py-[8px] text-white disabled:opacity-50">{ocupado ? "Salvando…" : "Salvar"}</button></div>
      </form>
    </Card>}
    <div className="flex flex-wrap items-end gap-[8px]">
      <form className="flex items-center gap-[8px]" onSubmit={e => { e.preventDefault(); setPage(0); setQ(busca.trim()); }}><Search size={16}/><Input placeholder="Buscar programa..." value={busca} onChange={setBusca}/><button className="rounded-[24px] border border-line px-[16px] py-[8px]" type="submit">Buscar</button></form>
      <select aria-label="Categoria" className={selectClass + " !w-auto"} value={categoria} onChange={e => {setCategoria(e.target.value);setPage(0);}}><option value="">Todas as categorias</option>{Object.entries(categorias).map(([k,v]) => <option key={k} value={k}>{v}</option>)}</select>
      <select aria-label="Status" className={selectClass + " !w-auto"} value={status} onChange={e => {setStatus(e.target.value);setPage(0);}}><option value="">Todos os status</option>{Object.entries(estados).map(([k,v]) => <option key={k} value={k}>{v.label}</option>)}</select>
      <Btn variant="ghost" onClick={() => {setBusca("");setQ("");setCategoria("");setStatus("");setPage(0);}}>Limpar</Btn>
    </div>
    {lista.carregando ? <EstadoCarregando/> : lista.erro ? <EstadoErro erro={lista.erro}/> : !lista.dados?.content.length ? <EstadoVazio>Nenhum programa encontrado.</EstadoVazio> : <div className="overflow-x-auto rounded-[16px] bg-[#F1F3FA] p-[4px]"><table className="w-full border-separate border-spacing-[2px] text-left text-[13px]"><thead className="text-ink-secondary"><tr>{["Programa","Categoria","Valor · Vagas","Período letivo","Data limite","Status","Ações"].map(t => <th key={t} className="p-[12px] font-medium">{t}</th>)}</tr></thead><tbody>{lista.dados.content.map(p => <tr key={p.id} className="bg-white"><td className="p-[12px] font-medium">{p.titulo}</td><td className="p-[12px]"><Chip tone="soft">{categorias[p.categoria]}</Chip></td><td className="p-[12px]">{p.valorMensal == null ? "—" : p.valorMensal.toLocaleString("pt-BR",{style:"currency",currency:"BRL"})} · {p.vagas ?? "—"}</td><td className="p-[12px]">{p.periodoLetivo ?? "—"}</td><td className="p-[12px]">{data(p.dataLimite)}</td><td className="p-[12px]"><Chip tone={estados[p.status].tone}>{estados[p.status].label}</Chip></td><td className="p-[8px]"><div className="flex gap-[4px]"><Btn variant="ghost" disabled={ocupado} onClick={() => abrir(p)} icon={<Pencil size={14}/>}>Editar</Btn><Btn variant="outline" disabled={ocupado || p.status === "ENCERRADO"} onClick={() => void encerrar(p)}>Encerrar</Btn></div></td></tr>)}</tbody></table></div>}
    {lista.dados && !lista.carregando && !lista.erro && <div className="flex items-center justify-between"><T tone="secondary">{lista.dados.totalElements} programas · Página {lista.dados.totalPages ? lista.dados.number + 1 : 0} de {lista.dados.totalPages}</T><div className="flex gap-[8px]"><Btn variant="outline" disabled={lista.dados.first} onClick={() => setPage(p => Math.max(0,p-1))}>Anterior</Btn><Btn variant="outline" disabled={lista.dados.last} onClick={() => setPage(p => p+1)}>Próxima</Btn></div></div>}
    <Card className="gap-[8px] rounded-[24px] p-[20px]"><T s={15} w="semibold">Editais vinculados</T><T tone="secondary">Consulte os editais e seus arquivos na tela Editais.</T><a className="w-fit text-accent underline" href="/gerenciador/editais">Consultar editais</a></Card>
  </div>;
}
