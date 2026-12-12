/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_CLOUDINARY_CLOUD_NAME?: string;
  readonly VITE_CLOUDINARY_UPLOAD_PRESET?: string;
  readonly VITE_APP_MODE?: 'auto' | 'api' | 'demo';
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
