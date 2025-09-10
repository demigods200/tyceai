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

    // tiny .env parser (KEY=VALUE with optional quotes)
    const parseEnv = (text: string) => {
      const out: Record<string, string> = {};
      for (const line of text.split(/\r?\n/)) {
        const s = line.trim();
        if (!s || s.startsWith("#") || !s.includes("=")) continue;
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

    const envPath = resolve(".env.lambda");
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

    const bucketArn = process.env.BUCKET_ARN!;
    const kmsArn = process.env.KMS_ARN!;

    // Subscribe the Python container worker that lives in jobs/
    queue.subscribe({
      handler: "jobs/src/jobs/ingestion_worker.handler",
      runtime: "python3.12",
      python: {
        container: true,
      },
      environment: fileEnv,
      permissions: [
        // S3 bucket-level (listing keys)
        { actions: ["s3:ListBucket"], resources: [bucketArn] },
        // S3 object-level (read/write/delete)
        { actions: ["s3:GetObject", "s3:PutObject", "s3:DeleteObject", "s3:HeadObject"], resources: [`${bucketArn}/*`] },
        // KMS for SSE-KMS encrypted objects
        {
          actions: ["kms:Decrypt", "kms:DescribeKey", "kms:GenerateDataKey"],
          resources: [kmsArn],
          // optional: restrict to S3 usage in this region
          // @ts-ignore
          conditions: { StringEquals: { "kms:ViaService": `s3.${process.env.AWS_REGION}.amazonaws.com` } },
        },
      ],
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
