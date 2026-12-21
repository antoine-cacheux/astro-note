// react-dom n'est utilisé que pour la page de l'éditeur : son seul point d'entrée, typé ici.
declare module 'react-dom/client' {
  import type { ReactNode } from 'react';
  export function createRoot(container: Element): { render(children: ReactNode): void };
}
