import assert from "node:assert/strict";
import { test } from "node:test";
import { initials } from "@/src/lib/initials";

test("initials work for non-Latin names", () => {
  // The regression this exists for: `\W` is [^A-Za-z0-9_], so it deleted every
  // Cyrillic letter and most of a real workspace's leads rendered as blank
  // circles.
  assert.equal(initials("Дмитрий Орлов"), "ДО");
  assert.equal(initials("Ольга Смирнова"), "ОС");
  assert.equal(initials("Неизвестный"), "Н");
  assert.equal(initials("Aziza Karimova"), "AK");
  assert.equal(initials("Нодира"), "Н");
});

test("initials never render as an empty tile", () => {
  for (const value of [null, undefined, "", "   ", "!!!", "—"]) {
    assert.equal(initials(value), "?", `${JSON.stringify(value)} should fall back`);
  }
});

test("initials take the first letter of the first two words only", () => {
  assert.equal(initials("Anna Maria Lopez Garcia"), "AM");
  assert.equal(initials("single"), "S");
});
