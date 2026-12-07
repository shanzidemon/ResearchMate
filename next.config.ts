import type { NextConfig } from "next";
const tailnetIP = process.env.LOCAL_TAILSCALE_IP;
const config: NextConfig = {
  poweredByHeader: false,
  devIndicators: false,
  allowedDevOrigins: tailnetIP ? [tailnetIP] : [],
};
export default config;
