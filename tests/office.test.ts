import assert from "node:assert/strict";
import { test } from "node:test";
import { detectPlatform } from "../src/lib/platform.ts";
import { officeApps, officeSource, sizeLabel, windowsUrl } from "../src/tools/office.ts";

const UA = {
  win: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 Safari/605.1.15",
  linux: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36",
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148",
  chromeos: "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 Chrome/131.0 Safari/537.36",
};

test("detecta o sistema do visitante", () => {
  assert.equal(detectPlatform(UA.win), "windows");
  assert.equal(detectPlatform(UA.win, "Windows"), "windows");
  assert.equal(detectPlatform(UA.mac), "mac");
  assert.equal(detectPlatform(UA.mac, "macOS"), "mac");
  assert.equal(detectPlatform(UA.linux), "linux");
  assert.equal(detectPlatform(UA.chromeos, "Chrome OS"), "linux");
  assert.equal(detectPlatform(UA.android), "android"); // Android cita "Linux", mas não é desktop
  assert.equal(detectPlatform(UA.iphone), "ios"); // iPhone cita "Mac OS X"
  assert.equal(detectPlatform("curl/8"), "outro");
});

test("links de download do Windows", () => {
  const word = officeApps.find((a) => a.id === "wordcraft")!;
  assert.equal(
    windowsUrl(word, "oficial"),
    "https://github.com/storytold/wordcraft/releases/download/v0.20.2/wordcraft-0.20.2-windows-x64.msi",
  );
  assert.equal(
    windowsUrl(word, "espelho"),
    "https://github.com/Matheus-Fernando-br/GENOMA/releases/download/pacote-office-v1/wordcraft-0.20.2-windows-x64.msi",
  );
  assert.equal(officeSource(undefined), "oficial");
  assert.equal(officeSource("espelho"), "espelho");
  assert.equal(officeSource("qualquer"), "oficial");
});

test("três programas, todos com SHA256 e instalador .msi de 64 bits", () => {
  assert.deepEqual(officeApps.map((a) => a.kind), ["Word", "Excel", "Apresentações"]);
  for (const a of officeApps) {
    assert.match(a.sha256, /^[0-9a-f]{64}$/);
    assert.match(a.file, /-windows-x64\.msi$/);
    assert.equal(a.siteUrl, `https://getartcraft.com/apps/${a.id}`);
  }
  assert.equal(sizeLabel(133136384), "133 MB");
});
