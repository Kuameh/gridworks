import { defineConfig } from "vitest/config";

// Core and the repo checks run in Node; the React package and any future component package with
// `.test.tsx` files run in jsdom.
export default defineConfig({
  test: {
    projects: [
      {
        test: {
          name: "node",
          environment: "node",
          include: ["packages/*/test/**/*.test.ts", "test/**/*.test.ts"],
          exclude: ["**/node_modules/**", "packages/react/**"],
        },
      },
      {
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["packages/*/test/**/*.test.tsx"],
          setupFiles: ["./test/setup-dom.ts"],
        },
      },
    ],
  },
});
