import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts" },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  external: ["react", "react-dom", "react/jsx-runtime", "@kuameh/gridworks-core"],
  // Components use hooks: mark the bundle as client code for React Server Components frameworks.
  banner: { js: '"use client";' },
});
