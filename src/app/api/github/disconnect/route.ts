import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { decryptSecret } from "@/lib/crypto";

export async function POST() {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const conn = await prisma.githubConnection.findUnique({
    where: { userId: session.user.id },
  });

  if (conn) {
    const clientId = process.env.GITHUB_REPO_CLIENT_ID;
    const clientSecret = process.env.GITHUB_REPO_CLIENT_SECRET;
    if (clientId && clientSecret) {
      try {
        const token = decryptSecret(
          conn.encryptedAccessToken,
          conn.tokenIv,
          conn.tokenTag
        );
        const basic = Buffer.from(`${clientId}:${clientSecret}`).toString(
          "base64"
        );
        await fetch(`https://api.github.com/applications/${clientId}/token`, {
          method: "DELETE",
          headers: {
            Authorization: `Basic ${basic}`,
            Accept: "application/vnd.github+json",
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ access_token: token }),
        });
      } catch {
        // Proceed to delete local DB record regardless
      }
    }

    await prisma.githubConnection.delete({ where: { id: conn.id } });
  }

  return NextResponse.json({ disconnected: true });
}

