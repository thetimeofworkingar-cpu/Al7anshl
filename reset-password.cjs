// تصفير كلمة مرور اللوحة — يعمل فقط من الجهاز اللي عليه البرنامج.
// بعد التشغيل: ادخل للوحة بحسابك (المالك) وعيّن كلمة مرور جديدة.
require("dotenv").config();
const { PrismaClient } = require("@prisma/client");

(async () => {
  const db = new PrismaClient();
  const r = await db.appSetting.deleteMany({ where: { key: "panel_password" } });
  // إخراج الجميع من اللوحة حتى يدخلوا بكلمة المرور الجديدة
  await db.session.updateMany({ data: { unlocked: false, failedAttempts: 0, lockedUntil: null } });
  await db.$disconnect();
  console.log(r.count ? "OK - Password has been reset." : "OK - No password was set.");
  console.log("Open NEXUS ADMIN, log in with the owner Discord account, and set a new password.");
})().catch((e) => {
  console.error("ERROR:", e.message);
  process.exit(1);
});
