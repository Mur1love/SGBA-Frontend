/**
 * Issue #21 — sessão real.
 * `login(email, senha)` → POST /api/auth/login; o usuário fica em estado
 * (o cookie de sessão é do navegador — nada de storage). Bootstrap no mount
 * com GET /api/auth/me: 200 → logado (F5 mantém a sessão), 401 → deslogado.
 * `user.funcao` vem do back; o `Role` local (usado pelo NAV do Layout) é derivado.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import * as endpoints from "../api/endpoints";
import { ApiError } from "../api/client";
import type { Role, Usuario } from "../api/types";

export type { Role } from "../api/types";

/** O `User` que as telas já consumiam (`initials` é derivado do nome). */
export interface User {
  id: number;
  name: string;
  role: Role;
  email: string;
  initials: string;
  funcao: Usuario["funcao"];
}

/** Converte a função do back (ALUNO/PROFESSOR/GERENCIADOR) no papel usado pelo front: "gerenciador" ou "aluno". */
export function papelDe(funcao: Usuario["funcao"]): Role {
  return funcao === "GERENCIADOR" ? "gerenciador" : "aluno";
}

/** Gera as iniciais (até 2 letras) do nome, usadas no avatar da sidebar. */
function iniciaisDe(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  const letras = partes.slice(0, 2).map((p) => p[0]?.toUpperCase() ?? "");
  return (letras.join("") || "??").slice(0, 2);
}

/** Converte o usuário devolvido pela API no formato usado pelas telas (nome, papel, e-mail, iniciais). */
function usuarioDoBack(u: Usuario): User {
  return {
    id: u.id,
    name: u.nome,
    role: papelDe(u.funcao),
    email: u.email,
    initials: iniciaisDe(u.nome),
    funcao: u.funcao,
  };
}

interface AuthCtx {
  user: User | null;
  /** true enquanto o bootstrap (`/api/auth/me`) decide a sessão — evita piscar o login. */
  loading: boolean;
  /** Propaga a mensagem do back (`CREDENCIAIS_INVALIDAS`) para a tela de login. */
  login: (email: string, senha: string) => Promise<User>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({
  user: null,
  loading: true,
  login: async () => {
    throw new ApiError(0, "NAO_INICIALIZADO", "AuthProvider não montado");
  },
  logout: async () => {},
});

/**
 * Provedor de autenticação: ao abrir o app consulta /api/auth/me para recuperar a sessão (F5 mantém o login) e expõe usuário, login e logout para toda a aplicação.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let vivo = true;
    endpoints
      .eu()
      .then((u) => {
        if (vivo) {
          setUser(usuarioDoBack(u));
          setLoading(false);
        }
      })
      .catch(() => {
        if (vivo) {
          setUser(null);
          setLoading(false);
        }
      });
    return () => {
      vivo = false;
    };
  }, []);

  const login = async (email: string, senha: string): Promise<User> => {
    const u = await endpoints.login(email, senha);
    const userLocal = usuarioDoBack(u);
    setUser(userLocal);
    return userLocal;
  };

  const logout = async (): Promise<void> => {
    try {
      await endpoints.logout();
    } finally {
      setUser(null);
    }
  };

  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}

/** Hook para acessar o usuário logado e as ações de login/logout a partir de qualquer componente. */
export function useAuth() {
  return useContext(Ctx);
}
