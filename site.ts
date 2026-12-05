import "server-only";
import type { GangSite } from "@prisma/client";
import { db } from "./db";
import { cleanQuestions, DEFAULT_ACCEPT, DEFAULT_CONDITIONS, DEFAULT_QUESTIONS, DEFAULT_REJECT, DEFAULT_RULES, type Question } from "@/core/site";

export type SiteConfig = Omit<GangSite, "questions" | "updatedAt"> & { questions: Question[] };

export function defaultSite(guildId: string): SiteConfig {
  return {
    guildId,
    enabled: false,
    name: "عصابة الحنشل",
    tagline: "الولاء، القوة، والهيبة",
    about: "",
    bannerUrl: null,
    accent: "220 38 38",
    accent2: "234 179 8",
    inviteUrl: null,
    rules: DEFAULT_RULES,
    conditions: DEFAULT_CONDITIONS,
    questions: DEFAULT_QUESTIONS,
    open: true,
    requireMember: true,
    cooldownDays: 3,
    acceptRoleId: null,
    notifyChannelId: null,
    acceptMessage: DEFAULT_ACCEPT,
    rejectMessage: DEFAULT_REJECT,
  };
}

const toConfig = (row: GangSite): SiteConfig => {
  const { updatedAt: _u, ...rest } = row;
  return {
    ...rest,
    questions: cleanQuestions(row.questions),
    acceptMessage: row.acceptMessage || DEFAULT_ACCEPT,
    rejectMessage: row.rejectMessage || DEFAULT_REJECT,
  };
};

export async function getSite(guildId: string): Promise<SiteConfig & { exists: boolean }> {
  const row = await db.gangSite.findUnique({ where: { guildId } });
  return row ? { ...toConfig(row), exists: true } : { ...defaultSite(guildId), exists: false };
}

/** الموقع المفعّل حالياً (موقع واحد فقط يكون عاماً) */
export async function getPublicSite(): Promise<SiteConfig | null> {
  const row = await db.gangSite.findFirst({ where: { enabled: true }, orderBy: { updatedAt: "desc" } });
  return row ? toConfig(row) : null;
}

/** ما يُعرض للزوار فقط — بدون أي إعدادات داخلية */
export function publicView(s: SiteConfig) {
  return {
    guildId: s.guildId,
    name: s.name,
    tagline: s.tagline,
    about: s.about,
    bannerUrl: s.bannerUrl,
    accent: s.accent,
    accent2: s.accent2,
    inviteUrl: s.inviteUrl,
    rules: s.rules,
    conditions: s.conditions,
    questions: s.questions,
    open: s.open,
  };
}
export type PublicSite = ReturnType<typeof publicView>;
