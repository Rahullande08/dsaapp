import Link from "next/link";
import { prisma } from "@/lib/db";
import { siteConfig } from "@/config/site";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";

export default async function PublicAccountabilityPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username } = await params;

  const user = await prisma.user
    .findUnique({
      where: { username },
      include: {
        challenges: { where: { isPublic: true }, orderBy: { createdAt: "desc" } },
      },
    })
    .catch(() => null);

  if (!user) {
    return (
      <main className="mx-auto max-w-xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">Public profile not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          This learner hasn&apos;t enabled a public accountability page.
        </p>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", className: "mt-6" })}
        >
          Back to {siteConfig.name}
        </Link>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-primary">
            {siteConfig.name} Accountability
          </p>
          <h1 className="text-2xl font-bold">@{user.username}</h1>
        </div>
        <Link
          href="/"
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          Build your own plan
        </Link>
      </div>

      {user.challenges.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-sm text-muted-foreground">
            No public challenges shared yet.
          </CardContent>
        </Card>
      ) : (
        user.challenges.map((ch) => (
          <Card key={ch.id}>
            <CardHeader className="pb-2">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">{ch.title}</CardTitle>
                <Badge variant="default">{ch.status}</Badge>
              </div>
            </CardHeader>
            <CardContent className="text-xs text-muted-foreground">
              Started {ch.startDate} · Deadline {ch.deadlineDate}
            </CardContent>
          </Card>
        ))
      )}
    </main>
  );
}

