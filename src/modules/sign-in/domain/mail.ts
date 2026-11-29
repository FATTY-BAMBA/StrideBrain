import type { Locale } from "@/modules/localization/config";
// Email cannot read app CSS: this sole literal palette mirrors src/styles/tokens.css.
const colors = {
  surface: "#f4f6f5",
  canvas: "#ffffff",
  line: "#b8c7c0",
  ink: "#14211d",
  muted: "#5d6d67",
  accent: "#186b54",
  strong: "#0f503f",
  onAccent: "#ffffff",
};
function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );
}
function frame(locale: Locale, heading: string, content: string, footer: string) {
  return `<!doctype html><html lang="${locale === "zh-TW" ? "zh-Hant" : "en"}"><body style="margin:0;background:${colors.surface};color:${colors.ink};font-family:Arial,sans-serif;font-size:15px;line-height:1.6"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${colors.surface}"><tr><td align="center" style="padding:24px 12px"><!--[if mso]><table role="presentation" width="560" cellpadding="0" cellspacing="0"><tr><td><![endif]--><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:${colors.canvas};border:1px solid ${colors.line}"><tr><td style="padding:24px;overflow-wrap:anywhere"><p style="margin:0 0 24px;color:${colors.strong};font-size:18px;font-weight:700">StrideBrain</p><h1 style="margin:0 0 24px;padding-bottom:12px;border-bottom:2px solid ${colors.ink};font-size:24px;line-height:1.35">${escapeHtml(heading)}</h1>${content}<p style="margin:24px 0 0;font-size:13px;color:${colors.muted}">${escapeHtml(footer)}</p></td></tr></table><!--[if mso]></td></tr></table><![endif]--></td></tr></table></body></html>`;
}
export function codeMail(locale: Locale, code: string) {
  if (!/^\d{6}$/.test(code)) throw new Error("Invalid code.");
  const zh = locale === "zh-TW";
  const subject = zh ? `${code} — StrideBrain 驗證碼` : `${code} — StrideBrain sign-in code`;
  const heading = zh ? "您的 StrideBrain 驗證碼" : "Your StrideBrain sign-in code";
  const validity = zh
    ? "10 分鐘內有效，只能使用一次。"
    : "It works for 10 minutes and can be used once.";
  const safety = zh
    ? "如果您沒有要求登入，請忽略這封信。"
    : "If you did not ask to sign in, ignore this email.";
  const footer = zh
    ? "StrideBrain 不會向您索取這組驗證碼。"
    : "StrideBrain will never ask you for this code.";
  return {
    subject,
    text: [heading, code, validity, safety, footer].join("\n\n"),
    html: frame(
      locale,
      heading,
      `<p style="font-size:32px;font-weight:700;letter-spacing:0.3em;margin:0 0 24px">${code}</p><p>${validity}</p><p>${safety}</p>`,
      footer,
    ),
  };
}
export function invitationMail(
  locale: Locale,
  firm: string,
  origin: string,
  inviter: string,
  role: string,
) {
  const zh = locale === "zh-TW",
    url = `${origin}/${locale}/sign-in`;
  const subject = zh ? `${firm} 邀請您加入 StrideBrain` : `${firm} invited you to StrideBrain`;
  const line = zh
    ? `${inviter} 邀請您以「${role}」的身分加入 ${firm}。`
    : `${inviter} invited you to join ${firm} as ${role}.`;
  const how = zh
    ? "請用這個信箱登入。您會收到 6 位數驗證碼，不需要密碼；Gmail 或 Google Workspace 信箱也可以直接用 Google 登入。"
    : "Sign in with this email address. You will get a 6-digit code, no password needed. A Gmail or Google Workspace address can also use Google sign-in.";
  const button = zh ? "登入 StrideBrain" : "Sign in to StrideBrain";
  const fallback = zh
    ? "按鈕打不開的話，請把這個網址貼到瀏覽器："
    : "If the button does not open, paste this address into your browser:";
  const footer = zh
    ? `這封信是 ${firm} 透過 StrideBrain 寄出的。如果您不認識這家公司，可以忽略這封信。`
    : `${firm} sent this through StrideBrain. If you do not know this company, you can ignore this email.`;
  return {
    subject,
    text: [subject, line, how, button, fallback, url, footer].join("\n\n"),
    html: frame(
      locale,
      subject,
      `<p>${escapeHtml(line)}</p><p>${how}</p><table role="presentation" cellpadding="0" cellspacing="0"><tr><td height="44" style="background:${colors.accent};border-radius:10px;text-align:center"><a href="${escapeHtml(url)}" style="display:block;padding:0 16px;line-height:44px;color:${colors.onAccent};text-decoration:none;font-weight:600">${button}</a></td></tr></table><p>${fallback}<br><span style="word-break:break-all">${escapeHtml(url)}</span></p>`,
      footer,
    ),
  };
}
