import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gói sẵn server tối giản + đúng những dependency thật sự dùng vào .next/standalone.
  // Nhờ vậy image production không cần node_modules (vài trăm MB) — chỉ ~150MB.
  output: "standalone",
};

export default nextConfig;
