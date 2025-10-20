import xss from "xss";

export function sanitizeCommentBody(input: unknown): string {
  if (typeof input !== "string") return "";
  const trimmed = input.trim();

  // batasi panjang (mis. 2.000 char)
  const limited = trimmed.slice(0, 2000);

  // jika ingin benar-benar plain text, strip semua tag:
  const noHtml = limited.replace(/<[^>]*>/g, "");

  // tambahan XSS filter (double safety)
  const safe = xss(noHtml);

  return safe;
}
