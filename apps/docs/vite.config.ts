import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const src = (p: string) => fileURLToPath(new URL(`../../packages/${p}`, import.meta.url));

// The docs read the packages' sources, so a change shows up without rebuilding them.
export default defineConfig({
  base: "/gridworks/",
  plugins: [react()],
  resolve: {
    alias: [
      { find: /^@kuameh\/gridworks-core\/upload$/, replacement: src("core/src/upload.ts") },
      { find: /^@kuameh\/gridworks-core\/xlsx$/, replacement: src("core/src/xlsx.ts") },
      { find: /^@kuameh\/gridworks-core$/, replacement: src("core/src/index.ts") },
      { find: /^@kuameh\/gridworks-react\/styles\.css$/, replacement: src("react/src/styles.css") },
      { find: /^@kuameh\/gridworks-react$/, replacement: src("react/src/index.ts") },
    ],
  },
  build: { outDir: "dist", sourcemap: true },
});
