import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // Timbrado (2 imagens de até 1 MB em base64) e importação de modelos (arquivo de até 5 MB)
    serverActions: { bodySizeLimit: "6mb" },
  },
};

export default nextConfig;
