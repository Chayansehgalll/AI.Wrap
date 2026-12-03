const counterUrl = import.meta.env.VITE_USAGE_COUNTER_URL?.trim().replace(/\/+$/, "") ?? "";

export const usageCounterConfigured = counterUrl.length > 0;

async function requestCount(method: "GET" | "POST"): Promise<number> {
  if (!counterUrl) throw new Error("The shared usage counter is not configured.");

  const response = await fetch(`${counterUrl}/count`, {
    method,
    headers: { Accept: "application/json" },
    cache: "no-store",
    credentials: "omit",
  });
  if (!response.ok) throw new Error(`The shared usage counter returned HTTP ${response.status}.`);

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The shared usage counter returned invalid JSON.");
  }
  if (!payload || typeof payload !== "object" || !("count" in payload)) {
    throw new Error("The shared usage counter returned an invalid response.");
  }

  const count = payload.count;
  if (typeof count !== "number" || !Number.isSafeInteger(count) || count < 0) {
    throw new Error("The shared usage counter returned an invalid count.");
  }
  return count;
}

export function getWrappedCount(): Promise<number> {
  return requestCount("GET");
}

export function recordWrappedCount(): Promise<number> {
  return requestCount("POST");
}
