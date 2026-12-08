export type Platform = "windows" | "mac" | "linux" | "android" | "ios" | "outro";

/**
 * Sistema do visitante, a partir do userAgent e de `navigator.userAgentData.platform` / `navigator.platform`.
 * Celulares são identificados antes do Linux/macOS (Android e iPad também citam esses nomes).
 */
export function detectPlatform(userAgent: string, platform = ""): Platform {
  const ua = userAgent || "";
  const p = platform || "";
  if (/iPhone|iPad|iPod/i.test(ua)) return "ios";
  if (/Android/i.test(ua) || /^android$/i.test(p)) return "android";
  if (/^win/i.test(p) || /Windows|Win(32|64)/i.test(ua)) return "windows";
  if (/^mac/i.test(p) || /Macintosh|Mac OS X/i.test(ua)) return "mac";
  if (/linux|x11|cros|chrome os/i.test(`${p} ${ua}`)) return "linux";
  return "outro";
}

export const PLATFORM_LABEL: Record<Platform, string> = {
  windows: "Windows",
  mac: "macOS",
  linux: "Linux",
  android: "Android",
  ios: "iPhone/iPad",
  outro: "outro sistema",
};
