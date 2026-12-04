import { Outlet, useNavigate, useLocation } from "react-router-dom";
import {
  GraduationCap,
  ClipboardList,
  FolderOpen,
  User,
  ChevronsUpDown,
  LayoutDashboard,
  FileClock,
  Award,
  FileText,
  BarChart3,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { T } from "./ui";

const NAV = {
  aluno: [
    { to: "/aluno/programas", label: "Programas de Bolsas", icon: GraduationCap },
    { to: "/aluno/submissoes", label: "Minhas Submissões", icon: ClipboardList },
    { to: "/aluno/guias", label: "Editais & Guias", icon: FolderOpen },
    { to: "/aluno/perfil", label: "Meu Perfil", icon: User },
  ],
  gerenciador: [
    { to: "/gerenciador/painel", label: "Painel", icon: LayoutDashboard },
    { to: "/gerenciador/submissoes", label: "Submissões", icon: FileClock },
    { to: "/gerenciador/programas", label: "Programas", icon: Award },
    { to: "/gerenciador/editais", label: "Editais", icon: FileText },
    { to: "/gerenciador/relatorios", label: "Relatórios", icon: BarChart3 },
    { to: "/gerenciador/perfil", label: "Meu Perfil", icon: User },
  ],
};

export default function Layout() {
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const { pathname } = useLocation();
  if (!user) return null;
  const items = NAV[user.role];

  return (
    <div className="flex h-screen w-full flex-row overflow-hidden bg-canvas">
      {/* Issue #40 — sidebar azul marinho UPE Garanhuns; título + subtítulo no topo,
          logo completa em faixa branca no rodapé */}
      <div className="flex h-full w-[300px] shrink-0 flex-col gap-[4px] bg-navy p-[24px_16px]">
        <div className="flex h-[44px] w-full shrink-0 flex-col justify-center gap-[2px] px-[8px]">
          <T s={20} w="semibold" tone="inverse">
            SGBA
          </T>
          <T s={11} tone="inverse" className="opacity-60">
            Universidade de Pernambuco
          </T>
        </div>
        <div className="h-[20px] w-full shrink-0" />
        <div className="flex w-full flex-row items-center px-[8px] py-[6px]">
          <T s={12} w="medium" tone="inverse" className="opacity-60">
            {user.role === "aluno" ? "PRINCIPAL" : "GERENCIAMENTO"}
          </T>
        </div>
        {items.map(({ to, label, icon: Icon }) => {
          const base = "/" + to.split("/").slice(1, 3).join("/");
          const active = pathname === to || pathname.startsWith(base + "/");
          return (
            <button
              key={to}
              onClick={() => nav(to)}
              className={`flex h-[36px] w-full shrink-0 cursor-pointer flex-row items-center gap-[12px] rounded-[16px] px-[8px] py-[6px] text-left transition-colors ${
                active ? "bg-white" : "hover:bg-white/10"
              }`}
            >
              <Icon size={16} color={active ? "#314975" : "#FCFCFCCC"} />
              <T s={14} tone={active ? "ink" : "inverse"}>
                {label}
              </T>
            </button>
          );
        })}
        <div className="flex w-full flex-col items-center px-[4px] py-0">
          <div className="h-[1px] w-full shrink-0 bg-white/15" />
        </div>
        <div className="w-full flex-1" />
        <div className="flex w-full flex-col items-center px-[4px] py-0">
          <div className="h-[1px] w-full shrink-0 bg-white/15" />
        </div>
        <button
          onClick={logout}
          className="flex w-full shrink-0 cursor-pointer flex-row items-center gap-[10px] pt-[12px] pr-[8px] pb-[0px] pl-[8px] text-left"
        >
          <div className="flex h-[32px] w-[32px] shrink-0 items-center justify-center rounded-full bg-white/15">
            <T s={12} w="medium" tone="inverse">
              {user.initials}
            </T>
          </div>
          <div className="flex h-fit flex-1 flex-col gap-[1px]">
            <T s={13} w="medium" tone="inverse">
              {user.name}
            </T>
            <T s={12} tone="inverse" className="opacity-60">
              {user.role === "aluno" ? "Aluno" : "Gerenciador"}
            </T>
          </div>
          <ChevronsUpDown size={16} color="#FCFCFC99" />
        </button>
        {/* Issue #40 — logo completa no rodapé da sidebar: faixa branca encostada na
            borda inferior (o texto do lockup é navy e sumiria sobre o fundo azul-marinho).
            Sidebar com 300px para o lockup oficial caber legível (proporção ~12:1). */}
        <div className="mx-[-16px] mb-[-24px] mt-[12px] flex w-[calc(100%+32px)] shrink-0 items-center justify-center bg-white px-[12px] py-[11px]">
          <img
            src="/logo-upe-garanhuns.png"
            alt="UPE · Campus Garanhuns"
            className="h-[56px] w-auto"
          />
        </div>
      </div>
      <Outlet />
    </div>
  );
}
