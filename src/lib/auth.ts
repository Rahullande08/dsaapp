import NextAuth, { type NextAuthConfig } from "next-auth";
import Google from "next-auth/providers/google";
import GitHub from "next-auth/providers/github";
import Credentials from "next-auth/providers/credentials";
import { PrismaAdapter } from "@auth/prisma-adapter";
import crypto from "crypto";
import { prisma } from "@/lib/db";
import { verifyPassword } from "@/lib/password";

const providers: NextAuthConfig["providers"] = [];

if (process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET) {
  providers.push(
    Google({
      clientId: process.env.AUTH_GOOGLE_ID,
      clientSecret: process.env.AUTH_GOOGLE_SECRET,
    })
  );
}

if (process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET) {
  providers.push(
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      authorization: { params: { scope: "read:user user:email" } },
    })
  );
}

// Email Magic Link verification via signed VerificationToken
providers.push(
  Credentials({
    id: "magic-link",
    name: "Email Magic Link",
    credentials: {
      email: { label: "Email", type: "email" },
      token: { label: "Token", type: "text" },
    },
    async authorize(credentials) {
      const email = String(credentials?.email || "")
        .trim()
        .toLowerCase();
      const token = String(credentials?.token || "").trim();
      if (!email || !token) return null;

      const hashed = crypto.createHash("sha256").update(token).digest("hex");
      const record = await prisma.verificationToken.findUnique({
        where: {
          identifier_token: {
            identifier: email,
            token: hashed,
          },
        },
      });

      if (!record || record.expires < new Date()) {
        return null;
      }

      await prisma.verificationToken.delete({
        where: {
          identifier_token: {
            identifier: email,
            token: hashed,
          },
        },
      });

      const user = await prisma.user.upsert({
        where: { email },
        update: { emailVerified: new Date() },
        create: {
          email,
          name: email.split("@")[0],
          emailVerified: new Date(),
        },
      });

      return { id: user.id, email: user.email, name: user.name };
    },
  })
);

providers.push(
  Credentials({
    id: "password",
    name: "Email and Password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    async authorize(credentials) {
      const email = String(credentials?.email || "")
        .trim()
        .toLowerCase();
      const password = String(credentials?.password || "");
      if (!email || !password) return null;

      const user = await prisma.user.findUnique({ where: { email } });
      if (!user?.passwordHash) return null;

      const valid = verifyPassword(password, user.passwordHash);
      if (!valid) return null;

      return { id: user.id, email: user.email, name: user.name };
    },
  })
);

export const authConfig: NextAuthConfig = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  trustHost: true,
  pages: {
    signIn: "/auth/signin",
  },
  providers,
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.sub = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
      }
      return session;
    },
  },
};

export const { handlers, auth, signIn, signOut } = NextAuth(authConfig);

