import { logEvent } from "@/lib/logger";

export type BackgroundJobStatus = "pending" | "processing" | "completed" | "failed";

export interface BackgroundJobRecord<TPayload = unknown> {
  id: string;
  type: string;
  dedupeKey?: string;
  payload: TPayload;
  status: BackgroundJobStatus;
  attempts: number;
  maxAttempts: number;
  lastError?: string;
  createdAt: string;
  completedAt?: string;
}

export class BackgroundJobQueue {
  private readonly jobs = new Map<string, BackgroundJobRecord>();
  private readonly dedupeIndex = new Map<string, string>();

  enqueue<TPayload>(params: {
    type: string;
    payload: TPayload;
    dedupeKey?: string;
    maxAttempts?: number;
  }): { job: BackgroundJobRecord<TPayload>; duplicate: boolean } {
    if (params.dedupeKey && this.dedupeIndex.has(params.dedupeKey)) {
      const existingId = this.dedupeIndex.get(params.dedupeKey)!;
      const existing = this.jobs.get(existingId) as BackgroundJobRecord<TPayload> | undefined;
      if (existing && existing.status !== "failed") {
        return { job: existing, duplicate: true };
      }
    }

    const job: BackgroundJobRecord<TPayload> = {
      id: `job_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      type: params.type,
      dedupeKey: params.dedupeKey,
      payload: params.payload,
      status: "pending",
      attempts: 0,
      maxAttempts: params.maxAttempts ?? 3,
      createdAt: new Date().toISOString()
    };

    this.jobs.set(job.id, job);
    if (params.dedupeKey) {
      this.dedupeIndex.set(params.dedupeKey, job.id);
    }

    return { job, duplicate: false };
  }

  async run<TPayload>(
    jobId: string,
    worker: (payload: TPayload) => Promise<void>
  ): Promise<BackgroundJobRecord<TPayload>> {
    const job = this.jobs.get(jobId) as BackgroundJobRecord<TPayload> | undefined;
    if (!job) throw new Error(`Job ${jobId} not found.`);

    while (job.attempts < job.maxAttempts) {
      job.attempts += 1;
      job.status = "processing";
      try {
        await worker(job.payload);
        job.status = "completed";
        job.lastError = undefined;
        job.completedAt = new Date().toISOString();
        return job;
      } catch (err) {
        job.lastError = err instanceof Error ? err.message : "Job failed";
        logEvent("warn", "background_job_retry", {
          jobId: job.id,
          type: job.type,
          attempt: job.attempts,
          maxAttempts: job.maxAttempts
        });
      }
    }

    job.status = "failed";
    logEvent("error", "background_job_failed", {
      jobId: job.id,
      type: job.type,
      error: job.lastError
    });
    return job;
  }

  getJob(id: string): BackgroundJobRecord | undefined {
    return this.jobs.get(id);
  }
}

export const sharedJobQueue = new BackgroundJobQueue();
