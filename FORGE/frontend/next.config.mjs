/** @type {import('next').NextConfig} */
const configuredApiOrigin = process.env.NEXT_PUBLIC_API_URL;

if (process.env.NODE_ENV === "production" && !configuredApiOrigin) {
  throw new Error("NEXT_PUBLIC_API_URL must be set to the deployed backend origin.");
}

const apiOrigin = (configuredApiOrigin || "http://127.0.0.1:8000").replace(/\/+$/, "");

const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: "/api/enquiries/:path*",
        destination: `${apiOrigin}/api/enquiries/:path*`,
      },
    ];
  },
};

export default nextConfig;
