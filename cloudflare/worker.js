import { DurableObject } from "cloudflare:workers";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "no-store",
};

function jsonResponse(body, status = 200) {
  return Response.json(body, { status, headers: corsHeaders });
}

export class WrappedUseCounter extends DurableObject {
  async fetch(request) {
    if (request.method === "GET") {
      const count = await this.ctx.storage.get("count") ?? 0;
      return jsonResponse({ count });
    }

    if (request.method === "POST") {
      const current = await this.ctx.storage.get("count") ?? 0;
      const count = current + 1;
      await this.ctx.storage.put("count", count);
      return jsonResponse({ count });
    }

    return jsonResponse({ error: "Method not allowed." }, 405);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname !== "/count") return jsonResponse({ error: "Not found." }, 404);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: corsHeaders });
    if (request.method !== "GET" && request.method !== "POST") {
      return jsonResponse({ error: "Method not allowed." }, 405);
    }

    const id = env.WRAPPED_COUNTER.idFromName("all-completed-wraps");
    const counter = env.WRAPPED_COUNTER.get(id);
    return counter.fetch(new Request("https://counter.internal/count", { method: request.method }));
  },
};
