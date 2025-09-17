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

    const envPath = resolve(".env");
    const fileEnv = existsSync(envPath)
      ? parseEnv(readFileSync(envPath, "utf8"))
      : {};

    // Optional DLQ (recommended)
    const dlq = new sst.aws.Queue("IngestionDLQ");

    // Main queue
    const queue = new sst.aws.Queue("IngestionQueue", {
      dlq: dlq.arn,
      visibilityTimeout: "8 hours",
    });

    // const kmsArn = process.env.KMS_ARN!;
    const buckets = ["dev", "prod"].includes($app.stage)
      ? [sst.aws.Bucket.get("Files", `tyce-${$app.stage}`)]
      : [];

    // Subscribe the Python container worker that lives in jobs/
    queue.subscribe({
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
      // permissions: [
      //   // KMS for SSE-KMS encrypted objects
      //   {
      //     actions: ["kms:Decrypt", "kms:DescribeKey", "kms:GenerateDataKey"],
      //     resources: [kmsArn],
      //   },
      // ],
      timeout: "15 minutes",
      memory: "1024 MB",
      storage: "1 GB",
    });

    return {
      queueUrl: queue.url,
      dlqUrl: dlq.url,
    };
  },
});
