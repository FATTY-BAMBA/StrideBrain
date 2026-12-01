import { describe, expect, it } from "vitest";

import { parseServerEnvironment } from "@/lib/env/server-env";

describe("server environment", () => {
  it("uses safe synthetic defaults", () => {
    const environment = parseServerEnvironment({});

    expect(environment.dataMode).toBe("DEMO_SYNTHETIC");
    expect(environment.publicEnvironment).toBe("development");
    expect(environment.appOrigin.toString()).toBe("http://localhost:3000/");
  });

  it("rejects private data outside production", () => {
    expect(() => parseServerEnvironment({ STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE" })).toThrow(
      /DEMO_SYNTHETIC/,
    );
  });

  it("accepts only private data with real sign-in in production", () => {
    const base = { NEXT_PUBLIC_STRIDEBRAIN_ENV: "production", STRIDEBRAIN_SIGN_IN_MODE: "real" };
    expect(
      parseServerEnvironment({ ...base, STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE" }).dataMode,
    ).toBe("TENANT_PRIVATE");
    expect(() => parseServerEnvironment(base)).toThrow(/TENANT_PRIVATE/);
    for (const mode of ["demo", "both"])
      expect(() =>
        parseServerEnvironment({
          ...base,
          STRIDEBRAIN_SIGN_IN_MODE: mode,
          STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE",
        }),
      ).toThrow();
    for (const env of ["development", "preview"])
      expect(() =>
        parseServerEnvironment({
          ...base,
          NEXT_PUBLIC_STRIDEBRAIN_ENV: env,
          STRIDEBRAIN_DATA_MODE: "TENANT_PRIVATE",
        }),
      ).toThrow();
  });

  it("rejects invalid deployment labels", () => {
    expect(() => parseServerEnvironment({ NEXT_PUBLIC_STRIDEBRAIN_ENV: "customer" })).toThrow(
      /development, preview, or production/,
    );
  });

  it("rejects non-http origins", () => {
    expect(() =>
      parseServerEnvironment({ STRIDEBRAIN_APP_ORIGIN: "file:///tmp/stridebrain" }),
    ).toThrow(/http or https/);
  });
});
