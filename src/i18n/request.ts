import { getRequestConfig } from "next-intl/server";
import { cookies } from "next/headers";
import { siteConfig } from "@/config/site";

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const requested = cookieStore.get("rm_locale")?.value;
  const locale =
    requested && (siteConfig.supportedLocales as readonly string[]).includes(requested)
      ? requested
      : siteConfig.defaultLocale;

  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});

