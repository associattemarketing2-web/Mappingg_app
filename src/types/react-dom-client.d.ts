// react-dom is installed (for the "dom" Jest project) without @types/react-dom.
// Only the hook tests use it, and only createRoot; the app itself never imports react-dom.
declare module 'react-dom/client' {
  import type { ReactNode } from 'react';

  export interface Root {
    render(node: ReactNode): void;
    unmount(): void;
  }
  export function createRoot(container: Element): Root;
}
