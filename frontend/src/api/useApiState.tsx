/**
 * Issue #21 — estado de carregamento/erro para as telas que consomem a API.
 * Sem biblioteca de state-management: `useState` + `useEffect` bastam.
 * As telas de #22/#23 usam `useRequisicao` para carregar listas e os
 * componentes de estado (visual derivado de `components/ui.tsx`).
 */
import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { T } from "../components/ui";
import { ApiError } from "./client";

export interface EstadoRequisicao {
  carregando: boolean;
  erro: ApiError | null;
}

/**
 * Executa uma requisição no mount (com `reload()` para refetch) e expõe
 * carregando/erro. `dependencias` re-executa quando muda (ex.: `id` de rota).
 */
export function useRequisicao<T>(
  buscar: () => Promise<T>,
  dependencias: ReadonlyArray<unknown> = [],
) {
  const [dados, setDados] = useState<T | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState<ApiError | null>(null);
  // referência viva da função para o reload não precisar dela nas dependências
  const buscarRef = useRef(buscar);
  buscarRef.current = buscar;

  const carregar = useCallback(() => {
    setCarregando(true);
    setErro(null);
    buscarRef
      .current()
      .then((resultado) => {
        setDados(resultado);
        setCarregando(false);
      })
      .catch((e: unknown) => {
        // 401 com redireção para /login já tratou a navegação — sem erro na tela
        if (e instanceof ApiError && e.status === 401) return;
        setErro(e instanceof ApiError ? e : new ApiError(0, "ERRO_REDE", "Falha de rede"));
        setCarregando(false);
      });
  }, []);

  useEffect(() => {
    carregar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, dependencias);

  return { dados, carregando, erro, recarregar: carregar };
}

/** "carregando…" — visual discreto, coerente com os cards do protótipo. */
export function EstadoCarregando({ texto = "carregando…" }: { texto?: string }) {
  return (
    <div className="flex w-full items-center justify-center py-[48px]">
      <T s={14} tone="secondary">
        {texto}
      </T>
    </div>
  );
}

/** Erro com a mensagem do back (D2) — nunca tela branca. */
export function EstadoErro({ erro }: { erro: ApiError | null }) {
  return (
    <div className="flex w-full flex-col items-center justify-center gap-[8px] rounded-[16px] border border-line bg-white py-[40px] shadow-[0px_2px_4px_0px_#0000000A]">
      <T s={14} w="medium" tone="ink">
        {erro?.mensagem ?? "Não foi possível carregar os dados."}
      </T>
      {erro?.status ? (
        <T s={12} tone="secondary">
          erro {erro.status} · {erro.erro}
        </T>
      ) : null}
    </div>
  );
}

/** Estado vazio de listas — o mock nunca teve esse estado e é aqui que a demo quebra. */
export function EstadoVazio({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full items-center justify-center rounded-[16px] border border-line bg-white py-[40px] shadow-[0px_2px_4px_0px_#0000000A]">
      <T s={14} tone="secondary">
        {children}
      </T>
    </div>
  );
}

/** Gera o download de um Blob devolvido por `apiDownload` (a.download). */
export function baixarBlob(blob: Blob, nomeArquivo: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nomeArquivo;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
