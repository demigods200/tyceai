/// <reference path="./.sst/platform/config.d.ts" />

export default $config({
  app() {
    return {
      name: "tyce",
      home: "aws",
      region: "ca-central-1",
    };
  },
  async run() {
    const { readFileSync, existsSync } = await import("node:fs");
    const { resolve } = await import("node:path");

    // .env parser (KEY=VALUE with optional quotes)
    const parseEnv = (text: string) => {
      const out: Record<string, string> = {};
      for (const line of text.split(/\r?\n/)) {
        const s = line.trim();
        if (!s || s.startsWith("#") || !s.includes("=") || s.startsWith("AWS_"))
          continue;
        const i = s.indexOf("=");
        const k = s.slice(0, i).trim();
        let v = s.slice(i + 1).trim();
        if (
          (v.startsWith('"') && v.endsWith('"')) ||
          (v.startsWith("'") && v.endsWith("'"))
        )
          v = v.slice(1, -1);
        out[k] = v.replace(/\\n/g, "\n");
      }
      return out;
    };

    // Try to load stage-specific .env file first, then fall back to .env
    const envPath = [
      resolve(`.env.lambda.${$app.stage}`),
      resolve(".env"),
    ].find((path) => existsSync(path));

    const fileEnv = envPath ? parseEnv(readFileSync(envPath, "utf8")) : {};

    // Optional DLQ (recommended)
    const dlq = new sst.aws.Queue("IngestionDLQ");

    // Main queue
    const queue = new sst.aws.Queue("IngestionQueue", {
      dlq: {
        queue: dlq.arn,
        retry: 2,
      },
      visibilityTimeout: "20 minutes",
    });

    const buckets = ["dev", "prod"].includes($app.stage)
      ? [sst.aws.Bucket.get("Files", `tyce-${$app.stage}`)]
      : [];

    // Subscribe the Python container worker that lives in jobs/
    queue.subscribe(
      {
        handler: "jobs/src/jobs/ingestion_worker.handler",
        runtime: "python3.12",
        python: {
          container: true,
        },
        environment: {
          ...fileEnv,
          PYTHONPYCACHEPREFIX: ".pyc",
        },
        link: buckets,
        timeout: "15 minutes",
        memory: "3000 MB", // Docling requires at least 2GB of memory
        storage: "8 GB",
        versioning: true,  // Required for provisioned concurrency
        concurrency: {
          provisioned: 2,
          reserved: 40
        },
      },
      {
        batch: {
          partialResponses: true,
          size: 1,
        },
      }
    );

    return {
      queueUrl: queue.url,
      dlqUrl: dlq.url,
    };
  },
});
