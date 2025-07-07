import * as Sentry from '@sentry/react-router';

Sentry.init({
  dsn: import.meta.env.VITE_SENTRY_DSN,
  environment: import.meta.env.VITE_ENVIRONMENT,
  tracesSampleRate: 1.0, // Capture 100% of the transactions
  sendDefaultPii: true,
  _experiments: {
    enableLogs: true
  },
  integrations: [
    Sentry.consoleLoggingIntegration({ levels: ["log", "error", "warn"] }),
  ],
});
