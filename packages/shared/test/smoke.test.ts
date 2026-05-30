import { expect, test } from "vitest";
import { sharedSmoke } from "../src/index";

test("shared smoke test proves the workspace test pipeline works", () => {
  expect(sharedSmoke).toBe("shared-ready");
});
