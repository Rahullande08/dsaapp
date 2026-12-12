import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { encryptSecret } from "@/lib/crypto";

export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.redirect(new URL("/auth/signin", req.url));
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  const cookieStore = await cookies();
  const expectedState = cookieStore.get("rm_gh_state")?.value;
  cookieStore.delete("rm_gh_state");

  if (!code || !state || !expectedState || state !== expectedState) {
    return NextResponse.redirect(new URL("/github?error=invalid_state", req.url));
  }

  const clientId = process.env.GITHUB_REPO_CLIENT_ID;
  const clientSecret = process.env.GITHUB_REPO_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      new URL("/github?error=oauth_not_configured", req.url)
    );
  }

  const tokenRes = await fetch("https://github.com/login/oauth/access_token", {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
    }),
  });

  if (!tokenRes.ok) {
    return NextResponse.redirect(new URL("/github?error=token_exchange", req.url));
  }

  const tokenData = (await tokenRes.json()) as {
    access_token?: string;
    scope?: string;
  };
  if (!tokenData.access_token) {
    return NextResponse.redirect(new URL("/github?error=token_missing", req.url));
  }

  const userRes = await fetch("https://api.github.com/user", {
    headers: {
      Authorization: `Bearer ${tokenData.access_token}`,
      Accept: "application/vnd.github+json",
    },
  });
  if (!userRes.ok) {
    return NextResponse.redirect(new URL("/github?error=user_fetch", req.url));
  }
  const ghUser = (await userRes.json()) as { id: number; login: string };

  const encrypted = encryptSecret(tokenData.access_token);

  await prisma.githubConnection.upsert({
    where: { userId: session.user.id },
    update: {
      githubUserId: String(ghUser.id),
      githubUsername: ghUser.login,
      repoOwner: ghUser.login,
      encryptedAccessToken: encrypted.ciphertext,
      tokenIv: encrypted.iv,
      tokenTag: encrypted.tag,
      scopes: tokenData.scope || "public_repo",
    },
    create: {
      userId: session.user.id,
      githubUserId: String(ghUser.id),
      githubUsername: ghUser.login,
      repoOwner: ghUser.login,
      repoName: "dsa-solutions",
      defaultBranch: "main",
      encryptedAccessToken: encrypted.ciphertext,
      tokenIv: encrypted.iv,
      tokenTag: encrypted.tag,
      scopes: tokenData.scope || "public_repo",
    },
  });

  return NextResponse.redirect(new URL("/github?connected=1", req.url));
}

