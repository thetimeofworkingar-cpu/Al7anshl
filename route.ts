import { NextResponse } from "next/server";
import { apiGuard, handle } from "@/lib/auth";
import { signTicket } from "@/lib/ticket";

type Ctx = { params: { guildId: string } };

/** تذكرة صالحة لدقيقة واحدة للاتصال بالبث المباشر من البوت */
export const GET = handle<Ctx>(async (_req, { params }) => {
  const { session } = await apiGuard(params.guildId);
  return NextResponse.json({
    url: process.env.NEXT_PUBLIC_BOT_WS_URL ?? "ws://localhost:4001",
    ticket: signTicket(params.guildId, session.userId),
  });
});
