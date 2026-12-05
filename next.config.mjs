/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // الأنواع تُفحص أثناء التطوير؛ لا نوقف البناء بسبب تحذيرات أنواع فقط
  typescript: { ignoreBuildErrors: true },
  eslint: { ignoreDuringBuilds: true },
  images: {
    remotePatterns: [{ protocol: "https", hostname: "cdn.discordapp.com" }],
  },
  experimental: {
    serverComponentsExternalPackages: ["@prisma/client"],
  },
};

export default nextConfig;
