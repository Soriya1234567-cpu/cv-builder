export interface ApiEnvConfig {
  nodeEnv: string;
  port: number;
  webUrl: string;
  adminUrl: string;
  apiUrl: string;
  sessionCookieName: string;
  sessionTtlDays: number;
  emailProvider: string;
  emailFrom: string;
  emailApiKey: string;
  googleClientId: string;
  googleClientSecret: string;
}

/** Reads runtime environment configuration with safe development defaults. */
export function getApiEnv(): ApiEnvConfig {
  const port = Number(process.env.API_PORT ?? process.env.PORT ?? 4000);
  const sessionTtlDays = Number(process.env.SESSION_TTL_DAYS ?? 30);

  return {
    nodeEnv: process.env.NODE_ENV ?? 'development',
    port: Number.isFinite(port) && port > 0 ? port : 4000,
    webUrl: process.env.WEB_URL ?? 'http://localhost:3000',
    adminUrl: process.env.ADMIN_URL ?? 'http://localhost:3001',
    apiUrl: process.env.API_URL ?? 'http://localhost:4000',
    sessionCookieName: 'cvb_session',
    sessionTtlDays: Number.isFinite(sessionTtlDays) && sessionTtlDays > 0 ? sessionTtlDays : 30,
    emailProvider: process.env.EMAIL_PROVIDER ?? 'resend',
    emailFrom: process.env.EMAIL_FROM ?? 'no-reply@example.com',
    emailApiKey: process.env.EMAIL_API_KEY ?? '',
    googleClientId: process.env.GOOGLE_CLIENT_ID ?? '',
    googleClientSecret: process.env.GOOGLE_CLIENT_SECRET ?? '',
  };
}
