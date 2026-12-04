import { useState } from "react";
import { useAuth } from "../context/AuthContext";
import * as api from "../api/endpoints";
import { ApiError } from "../api/client";
import { EstadoCarregando, EstadoErro, useRequisicao } from "../api/useApiState";
import { T, Btn, Divider } from "../components/ui";
import type { AlunoSalvar, Endereco } from "../api/types";

const inputCls =
  "h-[40px] w-full rounded-[12px] bg-white px-[12px] text-[14px] text-ink shadow-[0px_1px_2px_0px_#0000000F] outline-none placeholder:text-[#8A93A8] focus:ring-2 focus:ring-accent/40";

/** Campo de formulário do perfil: rótulo + entrada de texto controlada. */
function Campo({
  label,
  value,
  onChange,
  tipo = "text",
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  tipo?: string;
}) {
  return (
    <div className="flex flex-col gap-[4px]">
      <T s={14} w="medium">
        {label}
      </T>
      <input value={value} type={tipo} onChange={(e) => onChange(e.target.value)} className={inputCls} />
    </div>
  );
}

/** Issue #22 — Perfil real: /api/auth/me (contexto) + /api/alunos/{id} + PUT. */
export default function Perfil() {
  const { user } = useAuth();
  const isAluno = user?.role === "aluno";
  const { dados: aluno, carregando, erro, recarregar } = useRequisicao(
    () => (isAluno && user ? api.detalheAluno(user.id) : Promise.resolve(null)),
    [user?.id, isAluno],
  );
  const [form, setForm] = useState<AlunoSalvar | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [salvo, setSalvo] = useState<string | null>(null);
  const [falha, setFalha] = useState<string | null>(null);

  // o form local sincroniza com a resposta da API sem sobrescrever a digitação
  if (isAluno && aluno && form === null && !carregando) {
    setForm({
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
      endereco: aluno.endereco,
    });
  }

  if (!user) return null;

  const set = <K extends keyof AlunoSalvar>(campo: K, valor: AlunoSalvar[K]) =>
    setForm((f) => (f === null ? f : { ...f, [campo]: valor }));

  /** Atualiza um único campo do endereço no formulário, mantendo os demais. */
  const setEndereco = (campo: keyof Endereco, valor: string) =>
    setForm((f) =>
      f === null
        ? f
        : { ...f, endereco: { ...(f.endereco ?? { logradouro: null, numero: null, complemento: null, bairro: null, cidade: null, uf: null, cep: null }), [campo]: valor || null } },
    );

  /** Salva o perfil do aluno (PUT /api/alunos/{id}) e mostra mensagem de sucesso ou o erro devolvido pela API. */
  const salvar = async () => {
    if (!user || !form) return;
    setSalvando(true);
    setFalha(null);
    setSalvo(null);
    try {
      const atualizado = await api.salvarAluno(user.id, form);
      setForm({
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
        endereco: atualizado.endereco,
      });
      setSalvo("Alterações salvas");
    } catch (e) {
      setFalha(e instanceof ApiError ? e.mensagem : "Falha ao salvar o perfil");
    } finally {
      setSalvando(false);
    }
  };

  return (
    <div className="flex h-full flex-1 flex-col gap-[20px] overflow-y-auto p-[24px_40px]">
      <div className="flex flex-col gap-[4px]">
        <T s={24} w="semibold">
          Meu Perfil
        </T>
        <T s={14} tone="secondary">
          {isAluno
            ? "Mantenha seus dados cadastrais e acadêmicos atualizados (snapshot da candidatura usa estes dados)"
            : "Dados cadastrais vinculados à sessão"}
        </T>
      </div>

      {carregando ? (
        <EstadoCarregando texto="carregando perfil…" />
      ) : erro ? (
        <EstadoErro erro={erro} />
      ) : (
        <div className="flex w-full flex-col gap-[20px] rounded-[24px] bg-white p-[24px] shadow-[0px_2px_4px_0px_#0000000A]">
          <div className="flex flex-row items-center gap-[16px]">
            <div className="flex h-[64px] w-[64px] items-center justify-center rounded-full bg-soft">
              <T s={20} w="semibold">
                {user.initials}
              </T>
            </div>
            <div className="flex flex-col gap-[2px]">
              <T s={18} w="semibold">
                {user.name}
              </T>
              <T s={13} tone="secondary">
                {user.email} · {isAluno ? "Aluno" : "Gerenciador"}
              </T>
            </div>
          </div>
          <Divider />

          {isAluno && form ? (
            <>
              <div className="grid grid-cols-2 gap-[20px]">
                <Campo label="CPF" value={form.cpf ?? ""} onChange={(v) => set("cpf", v || null)} />
                <Campo label="RG" value={form.rg ?? ""} onChange={(v) => set("rg", v || null)} />
                <Campo
                  label="Data de nascimento"
                  value={form.dataNascimento ?? ""}
                  onChange={(v) => set("dataNascimento", v || null)}
                  tipo="date"
                />
                <Campo
                  label="Nacionalidade"
                  value={form.nacionalidade ?? ""}
                  onChange={(v) => set("nacionalidade", v || null)}
                />
                <Campo label="Telefone" value={form.telefone ?? ""} onChange={(v) => set("telefone", v || null)} />
                <Campo
                  label="Matrícula"
                  value={form.matricula ?? ""}
                  onChange={(v) => set("matricula", v || null)}
                />
                <Campo label="Curso" value={form.curso ?? ""} onChange={(v) => set("curso", v || null)} />
                <Campo
                  label="Período atual"
                  value={form.periodoAtual == null ? "" : String(form.periodoAtual)}
                  onChange={(v) => set("periodoAtual", v ? Number(v) : null)}
                  tipo="number"
                />
                <Campo
                  label="CRA"
                  value={form.craAtual == null ? "" : String(form.craAtual)}
                  onChange={(v) => set("craAtual", v ? Number(v) : null)}
                  tipo="number"
                />
                <Campo
                  label="Unidade Acadêmica"
                  value={form.unidadeAcademica ?? ""}
                  onChange={(v) => set("unidadeAcademica", v || null)}
                />
                <Campo
                  label="Semestre de ingresso"
                  value={form.semestreIngresso ?? ""}
                  onChange={(v) => set("semestreIngresso", v || null)}
                />
              </div>
              <T s={14} w="semibold">
                Endereço
              </T>
              <div className="grid grid-cols-2 gap-[20px]">
                <Campo
                  label="Logradouro"
                  value={form.endereco?.logradouro ?? ""}
                  onChange={(v) => setEndereco("logradouro", v)}
                />
                <Campo label="Número" value={form.endereco?.numero ?? ""} onChange={(v) => setEndereco("numero", v)} />
                <Campo label="Bairro" value={form.endereco?.bairro ?? ""} onChange={(v) => setEndereco("bairro", v)} />
                <Campo label="Cidade" value={form.endereco?.cidade ?? ""} onChange={(v) => setEndereco("cidade", v)} />
                <Campo label="UF" value={form.endereco?.uf ?? ""} onChange={(v) => setEndereco("uf", v)} />
                <Campo label="CEP" value={form.endereco?.cep ?? ""} onChange={(v) => setEndereco("cep", v)} />
              </div>
              <div className="flex flex-row items-center justify-end gap-[12px]">
                {salvo && <T s={13} tone="success">{salvo}</T>}
                {falha && <T s={13} tone="danger">{falha}</T>}
                <Btn
                  variant="outline"
                  onClick={() => {
                    setForm(null);
                    recarregar();
                    setSalvo(null);
                    setFalha(null);
                  }}
                >
                  Cancelar
                </Btn>
                <Btn variant="primary" onClick={() => void salvar()} disabled={salvando}>
                  {salvando ? "Salvando…" : "Salvar alterações"}
                </Btn>
              </div>
            </>
          ) : (
            <T s={14} tone="secondary">
              O perfil do gerenciador é mantido pela PROPG — os dados acima vêm da sessão.
            </T>
          )}
        </div>
      )}
    </div>
  );
}
