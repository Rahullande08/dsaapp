import Link from "next/link";
import { siteConfig } from "@/config/site";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Privacy Policy</h1>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Back to {siteConfig.name}
        </Link>
      </div>

      <div className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Minimal Data Collection</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              {siteConfig.name} collects only what is needed to build your study schedule and save your progress: your learning profile (language, goal, schedule preferences), problem completion notes, and optional accountability challenges.
            </p>
            <p>
              You can use Guest Mode without creating an account. Guest plans stay inside your browser&apos;s local storage until you choose to sign in.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>GitHub &amp; Third-Party Links</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              When you connect GitHub to push solutions, OAuth tokens are encrypted server-side using AES-256-GCM and never exposed to client scripts. We never commit or create repositories without your explicit click.
            </p>
            <p>
              Practice problems open directly on their original platforms (such as LeetCode, Codeforces, or GeeksforGeeks). We do not scrape or copy problem statements.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Export, Analytics &amp; Deletion</CardTitle>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground space-y-2">
            <p>
              Optional analytics run only with your explicit consent. From your Profile page, you can export all of your saved data as JSON or permanently delete your account and all associated records at any time.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

