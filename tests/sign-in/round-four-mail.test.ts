import { afterEach, expect, it, vi } from "vitest";
import { codeMail, invitationMail } from "@/modules/sign-in/domain/mail";
import { ResendSignInMail } from "@/modules/sign-in/infrastructure/resend-mail";
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
it.each(["en", "zh-TW"] as const)("renders escaped branded invitation and code in %s", (locale) => {
  const mail = invitationMail(
    locale,
    'Firm <&"',
    "https://signin.example.invalid",
    'Owner <&"',
    "Viewer",
  );
  expect(mail.html).toContain("Firm &lt;&amp;&quot;");
  expect(mail.html).toContain("Owner &lt;&amp;&quot;");
  expect(mail.text).toContain('Owner <&"');
  expect(mail.html).not.toContain('Owner <&"');
  const code = codeMail(locale, "123456");
  for (const m of [mail, code]) {
    expect(m.html).toContain(`lang="${locale === "zh-TW" ? "zh-Hant" : "en"}"`);
    expect(m.html).toContain("max-width:560px");
    expect(m.html).toContain('role="presentation"');
    expect(m.html).not.toMatch(/<img|<script|<link|tracking|utm_/);
    expect(m.text).toContain("StrideBrain");
  }
  expect(code.text.split("\n\n")[1]).toBe("123456");
  for (const bad of ["12345", "1234567", "abcdef", "<1234>", "１２３４５６"])
    expect(() => codeMail(locale, bad)).toThrow();
});
it.each(["invitation", "code"] as const)(
  "logs only bounded delivery diagnostics for %s",
  async (kind) => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = vi.fn(async () =>
      Response.json(
        { name: "validation_error", message: "private@example.invalid secret-key" },
        { status: 401 },
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const mail = new ResendSignInMail(
      "secret-key",
      "private@example.invalid",
      "reply@example.invalid",
    );
    const message = {
      kind,
      to: "recipient@example.invalid",
      subject: "private subject",
      text: "private body",
      html: "private html",
    };
    await expect(mail.send(message)).rejects.toThrow();
    expect(log).toHaveBeenCalledTimes(1);
    expect(JSON.parse(log.mock.calls[0]![0])).toEqual({
      event: "mail_send_failed",
      kind,
      status: 401,
      type: "validation_error",
    });
    expect(fetch.mock.calls[0]).toBeDefined();
    log.mockClear();
    fetch.mockRejectedValueOnce(new DOMException("private@example.invalid", "TimeoutError"));
    await expect(mail.send(message)).rejects.toThrow();
    expect(JSON.parse(log.mock.calls[0]![0])).toMatchObject({ status: null, type: "timeout" });
    log.mockClear();
    fetch.mockRejectedValueOnce(new Error("secret-key"));
    await expect(mail.send(message)).rejects.toThrow();
    expect(JSON.parse(log.mock.calls[0]![0])).toMatchObject({ status: null, type: "network" });
    log.mockClear();
    fetch.mockResolvedValueOnce(
      Response.json({ name: "recipient@example.invalid" }, { status: 403 }),
    );
    await expect(mail.send(message)).rejects.toThrow();
    expect(JSON.parse(log.mock.calls[0]![0]).type).toBeNull();
  },
);
