import { Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import Programas from "./pages/aluno/Programas";
import Candidatura from "./pages/aluno/Candidatura";
import MinhasSubmissoes from "./pages/aluno/MinhasSubmissoes";
import Perfil from "./pages/Perfil";
import Guias from "./pages/aluno/Guias";
import GerSubmissoes from "./pages/gerenciador/Submissoes";
import Avaliar from "./pages/gerenciador/Avaliar";
import GerProgramas from "./pages/gerenciador/Programas";
import GerEditais from "./pages/gerenciador/Editais";
import Relatorios from "./pages/gerenciador/Relatorios";
import { EstadoCarregando } from "./api/useApiState";
import { T } from "./components/ui";

/** Issue #21 — o protótipo não tem telas de professor (decisão anotada na issue:
 * "mostrar em breve", sem criar tela nova). O papel vem do login real. */
function ProfessorEmBreve() {
  const { user, logout } = useAuth();
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-[8px] bg-canvas">
      <T s={20} w="semibold">
        Área do professor
      </T>
      <T s={14} tone="secondary">
        Em breve — este protótipo cobre os fluxos de aluno e gerenciador.
      </T>
      {/* sugestão da revisão do PR #2: professor preso na sessão não podia sair */}
      {user && (
        <button
          onClick={() => void logout()}
          className="mt-[12px] flex h-[36px] cursor-pointer items-center gap-[8px] rounded-[24px] border border-line bg-white px-[16px] text-[14px] font-medium text-ink shadow-[0px_1px_2px_0px_#0000000A] hover:bg-soft"
        >
          Sair ({user.email})
        </button>
      )}
    </div>
  );
}

/**
 * Guarda de rota: só deixa passar quem está logado e tem o papel exigido (aluno ou gerenciador). Sem sessão vai para /login; professor vê a página "em breve"; papel errado volta para a Home.
 */
function RequireRole({ role, children }: { role: "aluno" | "gerenciador"; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <EstadoCarregando texto="verificando sessão…" />;
  if (!user) return <Navigate to="/login" replace />;
  // professor não tem telas no protótipo: bloqueia antes das rotas de aluno (evita 403 da API)
  if (user.funcao === "PROFESSOR") return <ProfessorEmBreve />;
  if (user.role !== role)
    return <Navigate to={user.role === "aluno" ? "/aluno/programas" : "/gerenciador/painel"} replace />;
  return <>{children}</>;
}

/**
 * Rota inicial "/": redireciona para o login se não houver sessão, ou para a primeira tela do papel do usuário (aluno → programas, gerenciador → painel).
 */
function Home() {
  const { user, loading } = useAuth();
  if (loading) return <EstadoCarregando texto="verificando sessão…" />;
  if (!user) return <Navigate to="/login" replace />;
  if (user.funcao === "PROFESSOR") return <ProfessorEmBreve />;
  return <Navigate to={user.role === "aluno" ? "/aluno/programas" : "/gerenciador/painel"} replace />;
}

/**
 * Componente raiz: envolve tudo no provedor de autenticação e declara as rotas da aplicação (login, telas do aluno e telas do gerenciador).
 */
export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Home />} />
        <Route
          element={
            <RequireRole role="aluno">
              <Layout />
            </RequireRole>
          }
        >
          <Route path="/aluno/programas" element={<Programas />} />
          <Route path="/aluno/candidatura" element={<Candidatura />} />
          <Route path="/aluno/candidatura/:programaId" element={<Candidatura />} />
          <Route path="/aluno/submissoes" element={<MinhasSubmissoes />} />
          <Route path="/aluno/guias" element={<Guias />} />
          <Route path="/aluno/perfil" element={<Perfil />} />
        </Route>
        <Route
          element={
            <RequireRole role="gerenciador">
              <Layout />
            </RequireRole>
          }
        >
          <Route path="/gerenciador/painel" element={<GerSubmissoes />} />
          <Route path="/gerenciador/submissoes" element={<GerSubmissoes />} />
          <Route path="/gerenciador/avaliar/:id" element={<Avaliar />} />
          <Route path="/gerenciador/programas" element={<GerProgramas />} />
          <Route path="/gerenciador/editais" element={<GerEditais />} />
          <Route path="/gerenciador/relatorios" element={<Relatorios />} />
          <Route path="/gerenciador/perfil" element={<Perfil />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AuthProvider>
  );
}
