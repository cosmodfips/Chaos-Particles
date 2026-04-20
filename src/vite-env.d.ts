/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_CLOUD_ASR_WS_ENDPOINT: string;
  readonly VITE_CLOUD_ASR_API_KEY: string;
  readonly VITE_CLOUD_ASR_MODEL: string;
  // 更多环境变量...
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
