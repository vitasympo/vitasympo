import test from "node:test";
import assert from "node:assert/strict";
import { plegarLineaIcs } from "../scripts/lib/ics.mjs";

test("las líneas del calendario miden 75 bytes como máximo y no pierden texto", () => {
  for (const l of ["SUMMARY:corto", "SUMMARY:" + "ó".repeat(200), "SUMMARY:" + "a".repeat(67), "SUMMARY:" + "a🫀ñ".repeat(60)]) {
    const p = plegarLineaIcs(l);
    for (const x of p.split("\r\n")) {
      assert.ok(Buffer.byteLength(x) <= 75);
      assert.ok(!x.includes("\ufffd"));
    }
    assert.equal(p.replace(/\r\n /g, ""), l);
  }
});
