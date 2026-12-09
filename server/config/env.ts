import 'dotenv/config';

export const DEFAULT_GEMINI_MODEL = 'gemini-4-hydrogen';

function parsePort(raw: string | undefined): number {
  const num = Number(raw ?? 3000);
  if (!Number.isInteger(num) || num < 1 || num > 65535) {
    throw new Error(`Invalid PORT configuration: "${raw}". Expected an integer between 1 and 65535.`);
  }
  return num;
}

export function getGeminiModel(): string {
  const configured = process.env.GEMINI_MODEL?.trim();
  return configured && configured.length > 0 ? configured : DEFAULT_GEMINI_MODEL;
}

export function getCorsOrigins(): string[] {
  const raw = process.env.CORS_ORIGIN?.trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

export const env = {
  PORT: parsePort(process.env.PORT),
  NODE_ENV: process.env.NODE_ENV ?? 'development',
  GEMINI_API_KEY: process.env.GEMINI_API_KEY ?? '',
  get GEMINI_MODEL(): string {
    return getGeminiModel();
  },
  get CORS_ORIGIN(): string {
    return process.env.CORS_ORIGIN ?? '';
  },
};

export function validateStartupEnv(): { hasGeminiKey: boolean; model: string } {
  const model = getGeminiModel();
  if (!model) {
    throw new Error('GEMINI_MODEL cannot be empty.');
  }

  const key = (process.env.GEMINI_API_KEY || env.GEMINI_API_KEY || '').trim();
  const hasGeminiKey = Boolean(key && key !== 'MY_GEMINI_API_KEY');

  return { hasGeminiKey, model };
}
