// صلاحيات لوحة التحكم — يمنحها مالك التطبيق لكل مستخدم يدوياً.
// مشترك بين الواجهة والخادم (لا يعتمد على أي مكتبة).

export const PANEL_PERMS = [
  { key: "dashboard", label: "لوحة التحكم والإحصائيات", desc: "رؤية الأرقام والرسوم البيانية وآخر الأحداث" },
  { key: "members", label: "عرض الأعضاء", desc: "قائمة الأعضاء ومعلومات كل عضو وتاريخ عقوباته" },
  { key: "moderate", label: "معاقبة الأعضاء", desc: "طرد، حظر، فك حظر، إسكات، تغيير الاسم، إعطاء وسحب الرتب" },
  { key: "roles", label: "إدارة الرتب", desc: "إنشاء وحذف وتعديل الرتب وصلاحياتها" },
  { key: "channels", label: "إدارة الرومات", desc: "إنشاء وحذف وتعديل الرومات والتصنيفات" },
  { key: "logs", label: "السجلات والتقارير", desc: "مراجعة كل ما حصل في السيرفر وفي اللوحة" },
  { key: "protection", label: "مركز الحماية", desc: "تشغيل وإيقاف أنظمة الحماية وتعديل العقوبات" },
  { key: "emergency", label: "وضع الطوارئ", desc: "تفعيل الإغلاق الطارئ للسيرفر وإلغاؤه" },
  { key: "settings", label: "إعدادات السيرفر", desc: "قناة التقارير في Discord وإعدادات الإرسال" },
  { key: "applications", label: "مراجعة التقديمات", desc: "قراءة طلبات الانضمام للعصابة وقبولها أو رفضها" },
  { key: "site", label: "تعديل صفحة العصابة", desc: "الشروط والقوانين وأسئلة التقديم وشكل الموقع العام" },
] as const;

export type PanelPerm = (typeof PANEL_PERMS)[number]["key"];
export const ALL_PERMS = PANEL_PERMS.map((p) => p.key) as PanelPerm[];

/** صلاحيات جاهزة لتسريع المنح */
export const PERM_PRESETS: { name: string; perms: PanelPerm[] }[] = [
  { name: "مراجع تقارير", perms: ["dashboard", "members", "logs"] },
  { name: "مراجع تقديمات", perms: ["dashboard", "applications"] },
  { name: "مشرف", perms: ["dashboard", "members", "moderate", "logs", "applications"] },
  { name: "إداري", perms: ["dashboard", "members", "moderate", "roles", "channels", "logs", "protection", "applications", "site"] },
  { name: "كل الصلاحيات", perms: ALL_PERMS },
];

export const isPanelPerm = (k: string): k is PanelPerm => (ALL_PERMS as string[]).includes(k);
