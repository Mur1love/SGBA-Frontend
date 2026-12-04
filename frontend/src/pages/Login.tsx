import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  Send,
  FileText,
  Activity,
  LifeBuoy,
  Eye,
  EyeOff,
  LogIn,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { ApiError } from "../api/client";
import { T } from "../components/ui";

/**
 * Tela de login: envia e-mail e senha à API e, se der certo, redireciona para a tela inicial do papel do usuário; mostra a mensagem de erro do back quando falha.
 */
export default function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [showSenha, setShowSenha] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  /** Faz o login: envia e-mail e senha à API e redireciona para a tela inicial do papel devolvido pelo back
   *  (não há seletor de papel); em caso de erro, mostra a mensagem enviada pelo back. */
  const enter = async () => {
    if (enviando) return;
    setErro(null);
    setEnviando(true);
    try {
      const user = await login(email.trim(), senha);
      nav(user.role === "aluno" ? "/aluno/programas" : "/gerenciador/painel");
    } catch (e) {
      // a mensagem do back no formato D2 ("E-mail ou senha inválidos")
      setErro(e instanceof ApiError ? e.mensagem : "Não foi possível entrar. Tente novamente.");
      setEnviando(false);
    }
  };

  return (
    <div className="flex h-screen w-full flex-row overflow-hidden bg-canvas">
      {/* Branding Panel */}
      <div className="relative flex h-full w-[600px] shrink-0 flex-col justify-between overflow-hidden bg-gradient-to-b from-[#F1F3FA] via-[#F3F4F9] to-white p-[56px] pb-[44px]">
        <div className="absolute top-[-200px] left-[280px] h-[560px] w-[560px] rounded-full opacity-30 [background-image:radial-gradient(ellipse_50%_50%_at_50%_50%,_#314975_0%,_#FFFFFF00_100%)]" />
        <div className="absolute top-[600px] left-[-220px] h-[520px] w-[520px] rounded-full opacity-25 [background-image:radial-gradient(ellipse_50%_50%_at_50%_50%,_#ED3237_0%,_#FFFFFF00_100%)]" />
        <div className="absolute top-[660px] left-[400px] h-[340px] w-[340px] rounded-full outline-[1.5px] outline-[#ED323733]" />

        <div className="relative z-[3] flex flex-row items-center gap-[12px]">
          {/* Issue #40 — logo oficial UPE Campus Garanhuns */}
          <img
            src="/logo-upe-garanhuns.png"
            alt="UPE · Campus Garanhuns"
            className="h-[88px] w-auto shrink-0"
          />
        </div>

        <div className="relative z-[4] flex w-full flex-col gap-[24px]">
          <div className="flex h-fit w-fit items-center rounded-[16px] bg-accent-soft px-[8px] py-[2px]">
            <T s={12} w="medium" tone="accent">
              Sistema Oficial de Gestão
            </T>
          </div>
          <T s={76} w="bold" className="tracking-[1px]">
            SGBA
          </T>
          <T s={16} tone="secondary" lh="24px">
            Bolsas e Auxílios · Universidade de Pernambuco
          </T>
          <div className="flex w-full flex-col gap-[18px] pt-[8px]">
            {[
              { icon: Send, text: "Candidate-se a programas de bolsa" },
              { icon: FileText, text: "Preencha e gere o formulário em PDF automaticamente" },
              { icon: Activity, text: "Acompanhe o status das suas submissões" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex w-full flex-row items-start gap-[14px]">
                <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[12px] bg-accent-soft">
                  <Icon size={18} color="#ED3237" />
                </div>
                <div className="flex-1 text-[15px]/[22px] text-ink">{text}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-[5] flex flex-row items-center gap-[10px]">
          <div className="h-[2px] w-[28px] shrink-0 rounded-[1px] bg-accent" />
          <T s={12} tone="secondary">
            Acesso com conta institucional UPE
          </T>
        </div>
      </div>

      {/* Login Panel */}
      <div className="flex h-full flex-1 flex-col bg-canvas">
        <div className="flex w-full flex-row items-center justify-end px-[28px] pt-[20px]">
          <button className="flex h-[38px] cursor-pointer items-center gap-[8px] rounded-[24px] px-[16px] py-[8px] hover:bg-soft">
            <LifeBuoy size={16} color="#333333" />
            <T s={14} w="medium">
              Suporte
            </T>
          </button>
        </div>

        <div className="flex w-full flex-1 flex-col items-center justify-center px-[40px] py-[24px]">
          <div className="flex w-[440px] shrink-0 flex-col gap-[18px] rounded-[24px] border border-line bg-white px-[28px] pt-[28px] pb-[24px] shadow-[0px_2px_4px_0px_#0000000A]">
            <div className="flex w-full flex-col gap-[6px]">
              <T s={20} w="semibold">
                Acessar o SGBA
              </T>
              <T s={13} tone="secondary" lh="19px">
                Entre com sua conta institucional para continuar.
              </T>
            </div>

            {/* Issue #21 — o papel vem da `funcao` do back; o seletor de papel foi removido */}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void enter();
              }}
              className="flex w-full flex-col gap-[12px]"
            >
              <div className="flex w-full flex-col gap-[4px]">
                <T s={14} w="medium">
                  E-mail institucional
                </T>
                <input
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nome.sobrenome@upe.br"
                  autoComplete="username"
                  className="h-[40px] w-full rounded-[12px] bg-white px-[12px] text-[14px] text-ink shadow-[0px_1px_2px_0px_#0000000F] outline-none placeholder:text-[#8A93A8] focus:ring-2 focus:ring-accent/40"
                />
                <div className="px-[4px]">
                  <T s={12} tone="secondary">
                    Use seu endereço institucional @upe.br
                  </T>
                </div>
              </div>
              <div className="flex w-full flex-col gap-[4px]">
                <T s={14} w="medium">
                  Senha
                </T>
                <div className="flex h-[40px] w-full items-center justify-between rounded-[12px] bg-white px-[12px] shadow-[0px_1px_2px_0px_#0000000A] focus-within:ring-2 focus-within:ring-accent/40">
                  <input
                    type={showSenha ? "text" : "password"}
                    value={senha}
                    onChange={(e) => setSenha(e.target.value)}
                    placeholder="••••••••"
                    autoComplete="current-password"
                    className="h-full flex-1 bg-transparent text-[14px] text-ink outline-none placeholder:text-[#8A93A8]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSenha((v) => !v)}
                    aria-label={showSenha ? "Ocultar senha" : "Mostrar senha"}
                    title={showSenha ? "Ocultar senha" : "Mostrar senha"}
                    className="flex h-[28px] w-[28px] shrink-0 cursor-pointer items-center justify-center rounded-[8px] hover:bg-soft"
                  >
                    {showSenha ? <EyeOff size={18} color="#333333" /> : <Eye size={18} color="#8A93A8" />}
                  </button>
                </div>
                <div className="px-[4px]">
                  <T s={12} tone="secondary">
                    Credenciais de desenvolvimento no README.
                  </T>
                </div>
              </div>

              <div className="flex w-full flex-row items-center justify-between">
              <label className="flex cursor-pointer flex-row items-center gap-[8px]">
                <input type="checkbox" className="h-[16px] w-[16px] rounded-[6px] border border-line accent-[#ED3237]" />
                <T s={14} w="medium">
                  Lembrar-me
                </T>
              </label>
              <button type="button" className="cursor-pointer">
                <T s={14} w="medium" tone="accent">
                  Esqueci minha senha
                </T>
              </button>
            </div>

            {erro && (
              <div className="rounded-[12px] bg-[#FDECEC] px-[12px] py-[8px]">
                <T s={13} tone="danger" lh="18px">
                  {erro}
                </T>
              </div>
            )}

            {/* Issue: o botão vive DENTRO do form (type=submit) — com dois campos
                bloqueantes (email+senha) e nenhum submit-button, o browser não
                faz submissão implícita no Enter (spec HTML). */}
            <button
              type="submit"
              disabled={enviando}
              className={`flex h-[44px] w-full shrink-0 flex-row items-center justify-center gap-[8px] rounded-[24px] bg-accent transition-colors hover:bg-accent-hover ${
                enviando ? "cursor-wait opacity-70" : "cursor-pointer"
              }`}
            >
              <LogIn size={18} color="#FCFCFC" />
              <T s={15} w="medium" tone="inverse">
                {enviando ? "Entrando…" : "Entrar"}
              </T>
            </button>
          </form>
          </div>
        </div>

        <div className="flex w-full flex-col items-center pb-[26px]">
          <T s={12} tone="tertiary">
            © 2025 UPE · PROPG
          </T>
        </div>
      </div>
    </div>
  );
}
