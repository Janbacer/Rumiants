import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    host: true, // accessible des dels mòbils de la mateixa xarxa (mode jurat)
    proxy: { "/api": "http://localhost:8787" },
  },
});
