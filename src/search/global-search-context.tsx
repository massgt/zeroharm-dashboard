import { createContext, useContext, useState } from "react";
import type { ReactNode } from "react";

type GlobalSearchState = {
  query: string;
  setQuery: (value: string) => void;
};

const GlobalSearchContext = createContext<GlobalSearchState | null>(null);

export function GlobalSearchProvider({ children }: { children: ReactNode }) {
  const [query, setQuery] = useState("");
  return (
    <GlobalSearchContext.Provider value={{ query, setQuery }}>
      {children}
    </GlobalSearchContext.Provider>
  );
}

export function useGlobalSearch() {
  const context = useContext(GlobalSearchContext);
  if (!context) throw new Error("useGlobalSearch must be used inside GlobalSearchProvider");
  return context;
}
