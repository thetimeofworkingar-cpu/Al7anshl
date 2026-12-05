// عامل خدمة بسيط لتمكين تثبيت NEXUS ADMIN كتطبيق. لا يخزن أي بيانات — كل شيء مباشر من الخادم.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", () => {});
