export interface Env {
  DB: D1Database;
  AI: Ai;
}

export class SessionDurableObject {
  state: DurableObjectState;
  env: Env;

  constructor(state: DurableObjectState, env: Env) {
    this.state = state;
    this.env = env;
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/history") {
      return this.handleHistory();
    }

    if (url.pathname === "/message" && request.method === "POST") {
      return this.handleMessage(request);
    }

    return new Response("Not found", { status: 404 });
  }

  private async handleHistory(): Promise<Response> {
    const sessionId = this.state.id.toString();
    const { results } = await this.env.DB.prepare(
      "SELECT role, content, created_at FROM chat_messages WHERE session_id = ?1 ORDER BY created_at ASC"
    ).bind(sessionId).all();

    return new Response(JSON.stringify(results), {
      headers: { "Content-Type": "application/json" },
    });
  }

  private async handleMessage(request: Request): Promise<Response> {
    const sessionId = this.state.id.toString();
    const body = await request.json().catch(() => null) as { message?: string } | null;

    if (!body || typeof body.message !== "string") {
      return new Response(JSON.stringify({ error: "Invalid payload" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const userMessage = body.message;

    await this.env.DB.prepare(
      "INSERT INTO chat_messages (session_id, role, content) VALUES (?1, 'user', ?2)"
    ).bind(sessionId, userMessage).run();

    const aiResponse = await this.env.AI.run("@cf/meta/llama-2-7b-chat-int8", {
      prompt: `User: ${userMessage}\nAssistant:`,
    }) as { response?: string } | string;

    const assistantText =
      typeof aiResponse === "string"
        ? aiResponse
        : (aiResponse?.response ?? "Sorry, I couldn't respond.");

    await this.env.DB.prepare(
      "INSERT INTO chat_messages (session_id, role, content) VALUES (?1, 'assistant', ?2)"
    ).bind(sessionId, assistantText).run();

    return new Response(JSON.stringify({ reply: assistantText }), {
      headers: { "Content-Type": "application/json" },
    });
  }
}
