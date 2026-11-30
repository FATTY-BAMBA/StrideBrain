import { expect, it } from "vitest";
import { realSignInSettings } from "@/lib/env/sign-in";
const env = {
  STRIDEBRAIN_SIGN_IN_MODE: "real",
  STRIDEBRAIN_AUTH_SECRET: "synthetic-local-secret-32-characters-long",
  STRIDEBRAIN_APP_ORIGIN: "https://signin.example.invalid",
  STRIDEBRAIN_GOOGLE_CLIENT_ID: "synthetic",
  STRIDEBRAIN_GOOGLE_CLIENT_SECRET: "synthetic",
  STRIDEBRAIN_RESEND_API_KEY: "synthetic",
  STRIDEBRAIN_MAIL_FROM: "hello@mail.example.invalid",
  STRIDEBRAIN_MAIL_REPLY_TO: "reply@example.invalid",
};
it("sender case 1: bare address is sent as StrideBrain <address>", () => {
  expect(realSignInSettings(env).sender).toBe("StrideBrain <hello@mail.example.invalid>");
});
it("sender case 2: full Name <address> is preserved exactly", () => {
  for (const value of [
    "StrideBrain <hello@mail.example.invalid>",
    "Firm Team <Hello@mail.example.invalid>",
    '"Firm, Team" <hello@mail.example.invalid>',
  ])
    expect(realSignInSettings({ ...env, STRIDEBRAIN_MAIL_FROM: value }).sender).toBe(value);
});
it("sender case 3: invalid sender fails naming only STRIDEBRAIN_MAIL_FROM", () => {
  for (const value of [
    "private-invalid-value",
    "<hello@mail.example.invalid>",
    "Name <bad>",
    "Name <hello@example.invalid>\n",
    "hello@example.invalid,other@example.invalid",
    "Name <hello@example.invalid> trailing",
    "Name\r\nBcc: private@example.invalid <hello@example.invalid>",
    "a..b@example.invalid",
    "a@-invalid.example",
    "hello@example.invalid\n",
  ]) {
    try {
      realSignInSettings({ ...env, STRIDEBRAIN_MAIL_FROM: value });
      throw new Error("accepted invalid value");
    } catch (error) {
      expect((error as Error).message).toBe(
        "STRIDEBRAIN_MAIL_FROM must be one address or Name <address>.",
      );
      expect((error as Error).message).not.toContain(value);
    }
  }
});
it("reply-to case 4: one plain address only; invalid values name only STRIDEBRAIN_MAIL_REPLY_TO", () => {
  expect(realSignInSettings(env).replyTo).toBe("reply@example.invalid");
  for (const value of [
    "private-invalid-value",
    "Name <reply@example.invalid>",
    "reply@example.invalid,other@example.invalid",
    "reply@example.invalid\r\nBcc: private@example.invalid",
  ]) {
    expect(() => realSignInSettings({ ...env, STRIDEBRAIN_MAIL_REPLY_TO: value })).toThrow(
      "STRIDEBRAIN_MAIL_REPLY_TO must be one plain address.",
    );
  }
});
