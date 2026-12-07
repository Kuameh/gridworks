import { render, screen } from "@testing-library/react";
import axe from "axe-core";
import { describe, expect, it } from "vitest";
import { __Name__ } from "../src";

describe("__Name__", () => {
  it("renders with its accessible name and no axe violations", async () => {
    const { container } = render(<__Name__ label="Example">Hello</__Name__>);
    expect(screen.getByRole("region", { name: "Example" })).toHaveTextContent("Hello");
    const results = await axe.run(container, { rules: { "color-contrast": { enabled: false } } });
    expect(results.violations.map((v) => v.id)).toEqual([]);
  });
});
