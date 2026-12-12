import { CompanyCopyProvider } from "@/components/localization/company-copy-provider";
import { getCompanyWords } from "@/lib/server/company-copy";
import { withRequestTiming } from "@/lib/server/request-timing";
import type { Metadata } from "next";
import { signInMode } from "@/modules/sign-in/domain/policy";
import { realIdentityState } from "@/lib/server/real-identity";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { resolveServerRuntimeContext } from "@/lib/server/runtime-context";
import { IdentityFrame } from "@/components/sign-in/identity-frame";
import { WorkspaceShell } from "@/components/shell/workspace-shell";
import { loadWorkspaceAccount } from "@/lib/server/workspace-account";
import { getServerEnvironment } from "@/lib/env/server-env";
import { getCatalog } from "@/modules/localization/catalog";
import { htmlLanguage, isSupportedLocale, supportedLocales } from "@/modules/localization/config";

import "../globals.css";

type LocaleLayoutProps = {
  children: ReactNode;
  params: Promise<{ locale: string }>;
};

export function generateStaticParams() {
  return supportedLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LocaleLayoutProps): Promise<Metadata> {
  const { locale: rawLocale } = await params;
  if (!isSupportedLocale(rawLocale)) {
    return {};
  }

  const catalog = getCatalog(rawLocale);
  const environment = getServerEnvironment();

  return {
    metadataBase: environment.appOrigin,
    title: {
      default: catalog["app.name"],
      template: `%s · ${catalog["app.name"]}`,
    },
    description: catalog["home.description"],
    alternates: {
      languages: {
        "zh-Hant": "/zh-TW",
        en: "/en",
      },
    },
    robots:
      environment.publicEnvironment === "production"
        ? { index: false, follow: false }
        : { index: false, follow: false, noarchive: true },
  };
}

export default async function LocaleLayout({ children, params }: LocaleLayoutProps) {
  return withRequestTiming("/[locale]", "page", async () => {
    const { locale: rawLocale } = await params;
    if (!isSupportedLocale(rawLocale)) {
      notFound();
    }
    const words = await getCompanyWords();

    const locale = rawLocale;
    const catalog = words(getCatalog, locale);
    const mode = signInMode(process.env);
    const account = await loadWorkspaceAccount(locale);
    const identity = mode !== "demo" ? await realIdentityState() : null;
    const context = await resolveServerRuntimeContext().catch(() => null);

    return (
      <html lang={htmlLanguage(locale)}>
        <body>
          <CompanyCopyProvider
            company={
              context?.firmLists?.tradeTemplate
                ? { tradeTemplate: context.firmLists.tradeTemplate }
                : context
                  ? {}
                  : undefined
            }
          >
            <IdentityFrame
              locale={locale}
              mode={mode}
              year={new Date().getFullYear()}
              standalone={children}
              workspace={
                <WorkspaceShell
                  company={context?.firmLists}
                  dataMode={context?.dataMode}
                  realSignIn={Boolean(identity)}
                  canSwitchFirm={(identity?.choices.length ?? 0) > 1}
                  canReadClients={context?.capabilities.has("client:read") ?? false}
                  locale={locale}
                  catalog={catalog}
                  account={account}
                >
                  {children}
                </WorkspaceShell>
              }
            />
          </CompanyCopyProvider>
        </body>
      </html>
    );
  });
}
