import { defineConfig } from "tsup";

export default defineConfig({
  entry: { index: "src/index.ts", xlsx: "src/xlsx.ts", upload: "src/upload.ts" },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  splitting: true,
  treeshake: true,
  target: "es2022",
  platform: "neutral",
});
