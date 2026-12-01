import { assertOutsideFirmReadUnit } from "@/lib/server/read-unit-scope";
import type { SignInMailPort, SignInMessage } from "@/repositories/ports/sign-in-mail";
export class ResendSignInMail implements SignInMailPort {
  constructor(
    private readonly key: string,
    private readonly from: string,
    private readonly replyTo: string,
  ) {}
  async send({ kind, ...message }: SignInMessage) {
    assertOutsideFirmReadUnit();
    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        signal: AbortSignal.timeout(10_000),
        headers: { Authorization: `Bearer ${this.key}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, reply_to: this.replyTo, ...message }),
      });
    } catch (error) {
      console.error(
        JSON.stringify({
          event: "mail_send_failed",
          kind,
          status: null,
          type:
            error instanceof Error && ["TimeoutError", "AbortError"].includes(error.name)
              ? "timeout"
              : "network",
        }),
      );
      throw new Error("Mail delivery unavailable.");
    }
    if (!response.ok) {
      const data = (await response.json().catch(() => null)) as { name?: unknown } | null;
      // Only the provider's bounded type identifier; never its message or request content.
      const type =
        typeof data?.name === "string" && /^[a-z_]{1,80}$/.test(data.name) ? data.name : null;
      console.error(
        JSON.stringify({ event: "mail_send_failed", kind, status: response.status, type }),
      );
      throw new Error("Mail delivery unavailable.");
    }
  }
}
