/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_USAGE_COUNTER_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
