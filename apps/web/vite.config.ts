import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // Llegeix el .env de l'arrel del repo. Només s'exposen al navegador les variables
  // VITE_* i MAPBOX_* (la clau de Mapbox és pública); les de Gemini i ElevenLabs no.
  envDir: "../..",
  envPrefix: ["VITE_", "MAPBOX_"],
  server: {
    host: true, // accessible des dels mòbils de la mateixa xarxa (mode jurat)
    // PORT_API permet provar contra un altre servidor (per defecte, el 8787).
    proxy: { "/api": `http://localhost:${process.env.PORT_API || 8787}` },
  },
});
