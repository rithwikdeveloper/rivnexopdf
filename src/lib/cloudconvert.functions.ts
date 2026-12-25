import { createServerFn } from "@tanstack/react-start";

type CloudConvertData = {
  fileName: string;
  fileBase64: string;
  operation: "convert" | "pdf/encrypt" | "pdf/decrypt";
  outputFormat?: string;
  options?: Record<string, string | boolean>;
};

type CloudConvertTask = {
  id: string;
  operation: string;
  status?: string;
  result?: {
    form?: { url: string; parameters: Record<string, string> };
    files?: Array<{ filename?: string; url: string }>;
  };
  message?: string;
};

function apiKey() {
  const key = process.env["CLOUDCONVERT_API_KEY"];
  if (!key) throw new Error("CloudConvert is not configured on the server.");
  return key;
}

async function cloudConvertFetch(path: string, init?: RequestInit) {
  const response = await fetch(`https://api.cloudconvert.com/v2${path}`, {
    ...init,
    headers: {
      Authorization: `Bearer ${apiKey()}`,
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  const body = await response.json().catch(() => null) as { data?: unknown; message?: string; errors?: unknown } | null;
  if (!response.ok) throw new Error(body?.message || `CloudConvert request failed (${response.status}).`);
  return body?.data;
}

export const cloudConvertFile = createServerFn({ method: "POST" })
  .inputValidator((data: CloudConvertData) => data)
  .handler(async ({ data }) => {
    if (!data.fileName || !data.fileBase64) throw new Error("Choose a file first.");
    if (data.fileBase64.length > 75_000_000) throw new Error("Keep files under 50 MB for online conversion.");

    const processTask = {
      operation: data.operation,
      input: "upload-file",
      ...(data.outputFormat ? { output_format: data.outputFormat } : {}),
      ...(data.options ?? {}),
    };
    const job = await cloudConvertFetch("/jobs", {
      method: "POST",
      body: JSON.stringify({
        tasks: {
          "upload-file": { operation: "import/upload" },
          "process-file": processTask,
          "export-file": { operation: "export/url", input: "process-file" },
        },
      }),
    }) as { id: string; tasks: CloudConvertTask[] } | undefined;
    if (!job?.id) throw new Error("CloudConvert did not create a job.");

    const uploadTask = job.tasks.find((task) => task.operation === "import/upload");
    const form = uploadTask?.result?.form;
    if (!form) throw new Error("CloudConvert did not provide an upload form.");

    const uploadForm = new FormData();
    for (const [key, value] of Object.entries(form.parameters)) uploadForm.append(key, value);
    uploadForm.append("file", new Blob([Buffer.from(data.fileBase64, "base64")]), data.fileName);
    const uploadResponse = await fetch(form.url, { method: "POST", body: uploadForm });
    if (!uploadResponse.ok) throw new Error("CloudConvert could not upload the file.");

    let completedJob: { status: string; tasks: CloudConvertTask[] } | undefined;
    for (let attempt = 0; attempt < 90; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 2000));
      completedJob = await cloudConvertFetch(`/jobs/${job.id}`) as { status: string; tasks: CloudConvertTask[] };
      if (completedJob.status === "finished") break;
      if (["error", "failed", "canceled"].includes(completedJob.status)) {
        const failedTask = completedJob.tasks.find((task) => task.status === "error");
        throw new Error(failedTask?.message || "CloudConvert could not process this file.");
      }
    }
    if (!completedJob || completedJob.status !== "finished") throw new Error("CloudConvert took too long to finish.");

    const outputTask = completedJob.tasks.find((task) => task.operation === "export/url");
    const outputFile = outputTask?.result?.files?.[0];
    if (!outputFile?.url) throw new Error("CloudConvert did not return an output file.");
    const outputResponse = await fetch(outputFile.url);
    if (!outputResponse.ok) throw new Error("The converted file could not be downloaded.");
    const outputBytes = Buffer.from(await outputResponse.arrayBuffer());
    return {
      name: outputFile.filename || `converted.${data.outputFormat || "pdf"}`,
      contentBase64: outputBytes.toString("base64"),
    };
  });
