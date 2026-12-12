import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    include: {
      profile: true,
      roadmaps: { include: { items: true } },
      problemProgress: true,
      resourceProgress: true,
      challenges: true,
      badges: { include: { badge: true } },
      activityLogs: true,
      githubConnection: {
        select: {
          githubUsername: true,
          repoOwner: true,
          repoName: true,
          defaultBranch: true,
          scopes: true,
          includeProfileReadme: true,
          connectedAt: true,
        },
      },
    },
  });

  if (!user) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  return new NextResponse(JSON.stringify(user, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": 'attachment; filename="roadmentor-export.json"',
    },
  });
}

