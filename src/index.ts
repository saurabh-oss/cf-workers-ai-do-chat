import { SessionDurableObject } from "./session-do";

export { SessionDurableObject };

export interface Env {
  SESSION_DO: DurableObjectNamespace<SessionDurableObject>;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/chat") {
      const sessionId = url.searchParams.get("session") ?? crypto.randomUUID();
      const id = env.SESSION_DO.idFromName(sessionId);
      const stub = env.SESSION_DO.get(id);

      if (request.method === "GET") {
        const historyResp = await stub.fetch("https://do.internal/history");
        return new Response(historyResp.body, {
          status: 200,
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": sessionId,
          },
        });
      }

      if (request.method === "POST") {
        const doResp = await stub.fetch("https://do.internal/message", {
          method: "POST",
          body: await request.text(),
          headers: { "Content-Type": "application/json" },
        });

        return new Response(doResp.body, {
          status: doResp.status,
          headers: {
            "Content-Type": "application/json",
            "X-Session-Id": sessionId,
          },
        });
      }
    }

    return new Response("Not found", { status: 404 });
  },
};
