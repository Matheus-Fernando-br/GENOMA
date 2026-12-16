import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizarUrl } from "../src/db.ts";

test("codifica # e @ na senha", () => {
  const u = new URL(normalizarUrl("postgresql://postgres.abc:se#nh@a@host.exemplo.com:5432/postgres"));
  assert.equal(u.hostname, "host.exemplo.com");
  assert.equal(decodeURIComponent(u.password), "se#nh@a");
  assert.equal(u.pathname, "/postgres");
});
test("mantém senha já codificada", () => {
  const u = new URL(normalizarUrl("postgresql://u:a%23b@h:5432/db"));
  assert.equal(decodeURIComponent(u.password), "a#b");
});
