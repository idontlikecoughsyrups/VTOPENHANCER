/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_VTOP_EXTENSION_ID?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
