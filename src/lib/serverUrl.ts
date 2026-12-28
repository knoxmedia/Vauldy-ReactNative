// React Native's built-in URL implementation can throw when reading hostname and username.
export function normalizeServerUrl(raw: string): string {
  const input = raw.trim().replace(/\/+$/, "");
  const url = /^https?:\/\//i.test(input) ? input : "http://" + input;
  const match = /^https?:\/\/(?:\[[\da-f:.]+\]|[^:/?#\s@\\]+)(?::(\d{1,5}))?(?:\/[^?#\s\\]*)?$/i.exec(url);
  if (!match || (match[1] && (+match[1] > 65535 || +match[1] === 0))) throw new Error("Invalid server URL");
  return url;
}
