import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // links públicos de arquero: sin caché ni referrer (el token va en la URL) y fuera de los buscadores
      {
        source: "/arquero/:path*",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/clips/real/arg-benin/07_h2_tiro_libre_gol_3_0_70.mp4",
        destination: "/clips/real/arg-benin/07_h2_penal_gol_3_0_70.mp4",
        permanent: true,
      },
      {
        source: "/clips/real/arg-benin/08_h2_tiro_libre_gol_3_0_repeticion.mp4",
        destination: "/clips/real/arg-benin/08_h2_penal_gol_3_0_repeticion.mp4",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
