import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // O timbrado (até 2 imagens de 1 MB, em base64) vai junto no formulário de configuração
    serverActions: { bodySizeLimit: "4mb" },
  },
};

export default nextConfig;
