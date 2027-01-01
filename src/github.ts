import { execFileSync } from 'node:child_process';

export const REPO = process.env.REPO ?? 'fullstack-school/pull-request-target';

export type Run = {
  id: number;
  path: string;
  event: string;
  status: string;
  conclusion: string | null;
  created_at: string;
  html_url: string;
};

export function gh(args: string[], input?: unknown): string {
  for (let attempt = 1; ; attempt++) {
    try {
      return execFileSync('gh', args, {
        encoding: 'utf8',
        input: input === undefined ? undefined : JSON.stringify(input),
        stdio: ['pipe', 'pipe', 'pipe'],
        timeout: 20_000,
      });
    } catch (error) {
      if (attempt === 3 || !/timeout|ETIMEDOUT|reset/i.test(String(error))) throw error;
    }
  }
}

export const api = <T>(path: string, method = 'GET', body?: unknown): T => {
  const out = gh(
    ['api', '-X', method, `repos/${REPO}/${path}`, ...(body === undefined ? [] : ['--input', '-'])],
    body,
  );
  return (out ? JSON.parse(out) : undefined) as T;
};

/** The error a blocked run shows on its page. The jobs, logs and check-runs APIs return nothing for it. */
export async function blockedMessage(run: Run): Promise<string | null> {
  if (run.conclusion !== 'startup_failure') return null;
  const html = await (await fetch(run.html_url, { signal: AbortSignal.timeout(20_000) })).text();
  const text = html
    .replace(/<script[\s\S]*?<\/script>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replaceAll('&#39;', "'")
    .replace(/\s+/g, ' ');
  return (
    /(GitHub restricts `pull_request_target`.*?Actions policy\.|Event '\w+' is not allowed to trigger.*?\.yml'\.)/.exec(
      text,
    )?.[1] ?? null
  );
}
