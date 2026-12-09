import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const backendTarget =
  process.env.BACKEND_URL ||
  `http://127.0.0.1:${process.env.BACKEND_PORT || "8000"}`;

const proxyPaths = [
  "/api",
  "/workflow-state",
  "/workflow",
  "/webhook",
  "/consent",
  "/appointments",
  "/paper-form",
  "/conflicts",
  "/reset",
  "/ministries",
];

const proxyConfig = Object.fromEntries(
  proxyPaths.map((prefix) => [
    prefix,
    {
      target: backendTarget,
      changeOrigin: true,
    },
  ])
);

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: "127.0.0.1",
    port: 3000,
    proxy: proxyConfig,
  },
  preview: {
    host: "127.0.0.1",
    port: 3000,
    proxy: proxyConfig,
  },
});
