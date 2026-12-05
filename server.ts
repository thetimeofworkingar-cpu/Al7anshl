import http from "node:http";
import { WebSocketServer, type WebSocket } from "ws";
import type { EventLog } from "@prisma/client";
import { verifyTicket } from "../src/lib/ticket";

type Handlers = {
  onEvent: (ev: EventLog) => void;
  onConfig: (guildId: string) => void;
  health: () => Record<string, unknown>;
  voice: (guildId: string) => unknown;
  roleCount: (guildId: string, roleId: string) => number | null;
};

const rooms = new Map<string, Set<WebSocket>>();

export function broadcast(guildId: string, msg: unknown) {
  const set = rooms.get(guildId);
  if (!set?.size) return;
  const data = JSON.stringify(msg);
  for (const ws of set) if (ws.readyState === ws.OPEN) ws.send(data);
}

const authorized = (req: http.IncomingMessage) => {
  const s = process.env.INTERNAL_SECRET;
  return !!s && req.headers["x-internal-secret"] === s;
};

export function startServer(h: Handlers) {
  const port = Number(process.env.BOT_WS_PORT ?? 4001);

  const server = http.createServer((req, res) => {
    const send = (code: number, body: unknown) => {
      res.writeHead(code, { "Content-Type": "application/json" });
      res.end(JSON.stringify(body));
    };
    if (!req.url?.startsWith("/internal/")) return send(404, { error: "not found" });
    if (!authorized(req)) return send(401, { error: "unauthorized" });

    if (req.method === "GET" && req.url === "/internal/health") return send(200, h.health());
    if (req.method === "GET" && req.url.startsWith("/internal/rolecount?")) {
      const sp = new URL(req.url, "http://x").searchParams;
      return send(200, { count: h.roleCount(sp.get("guildId") ?? "", sp.get("roleId") ?? "") });
    }
    if (req.method === "GET" && req.url.startsWith("/internal/voice?")) {
      const gid = new URL(req.url, "http://x").searchParams.get("guildId") ?? "";
      return send(200, { voice: h.voice(gid) });
    }

    if (req.method === "POST" && req.url === "/internal/notify") {
      let raw = "";
      req.on("data", (c) => {
        raw += c;
        if (raw.length > 1_000_000) req.destroy();
      });
      req.on("end", () => {
        try {
          const msg = JSON.parse(raw) as { type: string; event?: EventLog; guildId?: string };
          if (msg.type === "event" && msg.event) h.onEvent({ ...msg.event, createdAt: new Date(msg.event.createdAt) });
          if (msg.type === "config" && msg.guildId) h.onConfig(msg.guildId);
          send(200, { ok: true });
        } catch {
          send(400, { error: "bad json" });
        }
      });
      return;
    }
    send(404, { error: "not found" });
  });

  // البث المباشر: اللوحة تتصل بتذكرة موقّعة صالحة لدقيقة واحدة
  const wss = new WebSocketServer({ server, maxPayload: 4096 });
  wss.on("connection", (ws, req) => {
    const ticket = new URL(req.url ?? "/", "http://x").searchParams.get("ticket") ?? "";
    let t: ReturnType<typeof verifyTicket> = null;
    try {
      t = verifyTicket(ticket);
    } catch (e) {
      console.error("[ws]", (e as Error).message);
    }
    if (!t) return ws.close(4001, "invalid ticket");
    const set = rooms.get(t.guildId) ?? new Set<WebSocket>();
    set.add(ws);
    rooms.set(t.guildId, set);
    (ws as WebSocket & { alive?: boolean }).alive = true;
    ws.on("pong", () => ((ws as WebSocket & { alive?: boolean }).alive = true));
    ws.on("close", () => set.delete(ws));
    ws.send(JSON.stringify({ type: "hello" }));
  });
  setInterval(() => {
    for (const ws of wss.clients as Set<WebSocket & { alive?: boolean }>) {
      if (ws.alive === false) {
        ws.terminate();
        continue;
      }
      ws.alive = false;
      ws.ping();
    }
  }, 30_000);

  server.listen(port, () => console.log(`[server] البث المباشر يعمل على المنفذ ${port}`));
}
