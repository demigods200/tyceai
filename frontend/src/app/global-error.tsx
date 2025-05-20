"use client";

import * as Sentry from "@sentry/nextjs";
import { useEffect } from "react";

export default function GlobalError({
  error,
}: {
  error: Error & { digest?: string };
}) {
  useEffect(() => {
    Sentry.setTag("global-error", "true");
    Sentry.captureException(error);
  }, [error]);

  return (
    <html>
      <body className="bg-gray-50">
        <main className="flex flex-col items-center justify-center min-h-screen">
          <div className="bg-white shadow-lg rounded-xl p-8 flex flex-col items-center max-w-md w-full">
            <h1 className="text-2xl font-bold mb-2 text-gray-800">Something went wrong</h1>
            <p className="mb-6 text-center text-gray-600">
              Our team has been notified. Please try again if the issue persists.
            </p>
            <button
              className="px-6 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors font-medium"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
