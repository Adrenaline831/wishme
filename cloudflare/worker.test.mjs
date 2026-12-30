import test from "node:test";
import assert from "node:assert/strict";
import { inWindow, shuffledOrder } from "./worker.mjs";

test("Kazakhstan delivery window", () => {
  const utc = (h, m) => Date.UTC(2026, 0, 1, h, m) / 1000;
  assert.equal(inWindow(utc(2, 29)), false);
  assert.equal(inWindow(utc(2, 30)), true);
  assert.equal(inWindow(utc(18, 59)), true);
  assert.equal(inWindow(utc(19, 0)), false);
});

test("each note appears exactly once", () => {
  const order = shuffledOrder();
  assert.equal(order.length, 55);
  assert.equal(new Set(order).size, 55);
});

