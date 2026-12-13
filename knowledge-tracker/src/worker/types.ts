// Derives base Cloudflare bindings from Wrangler-generated `worker-configuration.d.ts` (`Env`)
export interface WorkerEnv
  extends Omit<Env, 'ASSETS' | 'APP_NAME' | 'TUTOR_PROVIDER' | 'DEFAULT_AI_MODEL'> {
  ASSETS?: Fetcher;
  APP_NAME?: string;
  TUTOR_PROVIDER?: string;
  DEFAULT_AI_MODEL?: string;
  GEMINI_API_KEY?: string;
  OPENAI_API_KEY?: string;
}
