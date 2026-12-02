import { signInMode } from "../../modules/sign-in/domain/policy";

export type DataMode = "DEMO_SYNTHETIC" | "TENANT_PRIVATE";
export type PublicEnvironment = "development" | "preview" | "production";

export type ServerEnvironment = {
  dataMode: DataMode;
  publicEnvironment: PublicEnvironment;
  appOrigin: URL;
};

const publicEnvironments = new Set<PublicEnvironment>(["development", "preview", "production"]);

export function parseServerEnvironment(
  input: Record<string, string | undefined>,
): ServerEnvironment {
  const mode = signInMode(input);
  const dataMode = input.STRIDEBRAIN_DATA_MODE ?? "DEMO_SYNTHETIC";
  const rawPublicEnvironment = input.NEXT_PUBLIC_STRIDEBRAIN_ENV ?? "development";
  if (!publicEnvironments.has(rawPublicEnvironment as PublicEnvironment)) {
    throw new Error("NEXT_PUBLIC_STRIDEBRAIN_ENV must be development, preview, or production.");
  }
  if (dataMode !== "DEMO_SYNTHETIC" && dataMode !== "TENANT_PRIVATE") {
    throw new Error("STRIDEBRAIN_DATA_MODE must be DEMO_SYNTHETIC or TENANT_PRIVATE.");
  }
  if (rawPublicEnvironment === "production") {
    if (dataMode !== "TENANT_PRIVATE" || mode !== "real")
      throw new Error("Production requires TENANT_PRIVATE and real sign-in.");
  } else if (dataMode !== "DEMO_SYNTHETIC") {
    throw new Error("Outside production requires DEMO_SYNTHETIC.");
  }

  const rawOrigin = input.STRIDEBRAIN_APP_ORIGIN ?? "http://localhost:3000";
  let appOrigin: URL;
  try {
    appOrigin = new URL(rawOrigin);
  } catch {
    throw new Error("STRIDEBRAIN_APP_ORIGIN must be a valid absolute URL.");
  }

  if (!new Set(["http:", "https:"]).has(appOrigin.protocol)) {
    throw new Error("STRIDEBRAIN_APP_ORIGIN must use http or https.");
  }

  return {
    dataMode,
    publicEnvironment: rawPublicEnvironment as PublicEnvironment,
    appOrigin,
  };
}

export function getServerEnvironment(): ServerEnvironment {
  return parseServerEnvironment(process.env);
}
