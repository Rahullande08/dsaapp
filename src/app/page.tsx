import Link from "next/link";
import { getTranslations } from "next-intl/server";
import {
  ArrowRight,
  Compass,
  CalendarCheck,
  Target,
  GitBranch,
  ShieldCheck,
} from "lucide-react";
import { siteConfig } from "@/config/site";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";

export default async function LandingPage() {
  const t = await getTranslations("landing");

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
          <Link href="/" className="flex items-center gap-2.5 font-semibold">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Compass className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg tracking-tight">{siteConfig.name}</span>
          </Link>
          <div className="flex items-center gap-3">
            <Link
              href="/today"
              className="text-sm font-medium text-muted-foreground hover:text-foreground"
            >
              {t("ctaSecondary")}
            </Link>
            <Link
              href="/auth/signin"
              className={buttonVariants({ size: "sm", variant: "outline" })}
            >
              Sign in
            </Link>
          </div>
        </div>
      </header>

      <main id="main-content" className="flex-1">
        <section className="mx-auto max-w-4xl px-4 py-16 text-center sm:px-6 sm:py-24">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary-soft px-3.5 py-1 text-xs font-semibold text-primary">
            <Target className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t("badge")}</span>
          </div>

          <h1 className="mt-6 text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            {t("headline")}
          </h1>

          <p className="mx-auto mt-5 max-w-2xl text-base text-muted-foreground sm:text-lg">
            {t("subheadline")}
          </p>

          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/onboarding"
              className={buttonVariants({ size: "lg", className: "px-8 text-base" })}
            >
              {t("ctaPrimary")}
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </section>

        <section
          aria-labelledby="how-it-works-heading"
          className="mx-auto max-w-5xl px-4 pb-20 sm:px-6"
        >
          <h2
            id="how-it-works-heading"
            className="text-center text-sm font-semibold uppercase tracking-wider text-muted-foreground"
          >
            {t("howItWorksTitle")}
          </h2>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            <Card>
              <CardContent className="pt-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-soft text-primary">
                  <CalendarCheck className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{t("step1Title")}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t("step1Desc")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-accent-soft text-accent">
                  <Target className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{t("step2Title")}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t("step2Desc")}</p>
              </CardContent>
            </Card>

            <Card>
              <CardContent className="pt-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-success-soft text-success">
                  <GitBranch className="h-5 w-5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 text-base font-semibold">{t("step3Title")}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{t("step3Desc")}</p>
              </CardContent>
            </Card>
          </div>
        </section>
      </main>

      <footer className="border-t border-border bg-surface py-6">
        <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-xs text-muted-foreground sm:flex-row sm:px-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" />
            <span>
              {siteConfig.name} — curated roadmaps, link-only problems, zero distractions.
            </span>
          </div>
          <div className="flex items-center gap-4">
            <Link href="/privacy" className="hover:text-foreground underline-offset-4 hover:underline">
              Privacy Policy
            </Link>
            <Link href="/onboarding" className="hover:text-foreground underline-offset-4 hover:underline">
              Build my plan
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
