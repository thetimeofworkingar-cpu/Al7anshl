"use client";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Ev } from "./EventRow";

export type LiveStats = { memberCount: number; online: number; bots: number; humans: number; voiceUsers: number; channels: number; roles: number; updatedAt: string };
type Ctx = { connected: boolean; live: LiveStats | null; subscribe: (fn: (e: Ev) => void) => () => void };

const LiveCtx = createContext<Ctx>({ connected: false, live: null, subscribe: () => () => {} });

/** اتصال مباشر بالبوت عبر WebSocket — يعيد الاتصال تلقائياً */
export function LiveProvider({ guildId, children }: { guildId: string; children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [live, setLive] = useState<LiveStats | null>(null);
  const subs = useRef(new Set<(e: Ev) => void>());

  useEffect(() => {
    let ws: WebSocket | null = null;
    let stop = false;
    let retry = 1000;
    let timer: ReturnType<typeof setTimeout>;

    async function connect() {
      try {
        const r = await fetch(`/api/guilds/${guildId}/ws-ticket`);
        if (!r.ok) throw new Error();
        const { url, ticket } = (await r.json()) as { url: string; ticket: string };
        if (stop) return;
        ws = new WebSocket(`${url}?ticket=${encodeURIComponent(ticket)}`);
        ws.onopen = () => {
          setConnected(true);
          retry = 1000;
        };
        ws.onmessage = (m) => {
          try {
            const msg = JSON.parse(m.data);
            if (msg.type === "event") subs.current.forEach((fn) => fn(msg.event));
            if (msg.type === "live") setLive(msg.live);
          } catch {}
        };
        ws.onclose = () => {
          setConnected(false);
          if (!stop) timer = setTimeout(connect, (retry = Math.min(retry * 2, 30000)));
        };
      } catch {
        if (!stop) timer = setTimeout(connect, (retry = Math.min(retry * 2, 30000)));
      }
    }
    connect();
    return () => {
      stop = true;
      clearTimeout(timer);
      ws?.close();
    };
  }, [guildId]);

  const subscribe = useCallback((fn: (e: Ev) => void) => {
    subs.current.add(fn);
    return () => void subs.current.delete(fn);
  }, []);

  return <LiveCtx.Provider value={{ connected, live, subscribe }}>{children}</LiveCtx.Provider>;
}

export const useLive = () => useContext(LiveCtx);

/** يستدعي الدالة عند وصول أي حدث جديد */
export function useLiveEvents(fn: (e: Ev) => void) {
  const { subscribe } = useLive();
  const ref = useRef(fn);
  ref.current = fn;
  useEffect(() => subscribe((e) => ref.current(e)), [subscribe]);
}
