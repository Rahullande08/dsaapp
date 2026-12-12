import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";

export async function GET() {
  const session = await auth();
  const oauthConfigured = Boolean(
    process.env.GITHUB_REPO_CLIENT_ID && process.env.GITHUB_REPO_CLIENT_SECRET
  );

  if (!session?.user?.id) {
    return NextResponse.json({
      authenticated: false,
      connected: false,
      oauthConfigured,
    });
  }

  const conn = await prisma.githubConnection
    .findUnique({
      where: { userId: session.user.id },
      select: {
        githubUsername: true,
        repoOwner: true,
        repoName: true,
        defaultBranch: true,
        scopes: true,
        includeProfileReadme: true,
        connectedAt: true,
      },
    })
    .catch(() => null);

  return NextResponse.json({
    authenticated: true,
    connected: Boolean(conn),
    oauthConfigured,
    connection: conn,
  });
}

