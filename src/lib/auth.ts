import { PrismaAdapter } from "@next-auth/prisma-adapter";
import type { AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import GoogleProvider from "next-auth/providers/google";
import FacebookProvider from "next-auth/providers/facebook";
import AppleProvider from "next-auth/providers/apple";
import { prisma } from "@/lib/prisma";
import { Role } from "@prisma/client";

const providers: AuthOptions["providers"] = [];

if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET) {
  providers.push(
    GoogleProvider({
      clientId: process.env.GOOGLE_CLIENT_ID,
      clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    })
  );
}

if (process.env.FACEBOOK_CLIENT_ID && process.env.FACEBOOK_CLIENT_SECRET) {
  providers.push(
    FacebookProvider({
      clientId: process.env.FACEBOOK_CLIENT_ID,
      clientSecret: process.env.FACEBOOK_CLIENT_SECRET,
    })
  );
}

if (process.env.APPLE_CLIENT_ID && process.env.APPLE_CLIENT_SECRET) {
  providers.push(
    AppleProvider({
      clientId: process.env.APPLE_CLIENT_ID,
      clientSecret: process.env.APPLE_CLIENT_SECRET,
    })
  );
}

// OTP (email or phone) — the actual code issuance/verification happens against
// OtpChallenge via /api/auth/otp/request + /api/auth/otp/verify. This credentials
// provider just exchanges an already-verified OTP challenge id for a session.
providers.push(
  CredentialsProvider({
    id: "otp",
    name: "OTP",
    credentials: {
      target: { label: "Email or phone", type: "text" },
      verifiedChallengeId: { label: "Verified challenge", type: "text" },
    },
    async authorize(credentials) {
      if (!credentials?.target || !credentials?.verifiedChallengeId) return null;

      const challenge = await prisma.otpChallenge.findUnique({
        where: { id: credentials.verifiedChallengeId },
      });
      if (!challenge || !challenge.consumed || challenge.target !== credentials.target) {
        return null;
      }
      // Challenges are single-use for login exchange too — require verify to have just run.
      if (challenge.expiresAt < new Date()) return null;

      const isEmail = challenge.target.includes("@");
      const user = await prisma.user.upsert({
        where: isEmail ? { email: challenge.target } : { phone: challenge.target },
        update: {},
        create: {
          email: isEmail ? challenge.target : undefined,
          phone: isEmail ? undefined : challenge.target,
          role: Role.CUSTOMER,
          provider: isEmail ? "OTP_EMAIL" : "OTP_PHONE",
        },
      });

      await prisma.customer.upsert({
        where: { userId: user.id },
        update: {},
        create: { userId: user.id, name: user.name ?? user.email ?? user.phone ?? "Customer" },
      });

      return { id: user.id, email: user.email, name: user.name, image: user.image };
    },
  })
);

export const authOptions: AuthOptions = {
  adapter: PrismaAdapter(prisma),
  session: { strategy: "jwt" },
  pages: {
    signIn: "/login",
  },
  providers,
  callbacks: {
    async signIn({ user, account }) {
      // OAuth sign-ins: ensure a Customer profile exists for storefront ordering.
      if (account?.provider && account.provider !== "otp" && user.email) {
        const dbUser = await prisma.user.findUnique({ where: { email: user.email } });
        if (dbUser) {
          await prisma.customer.upsert({
            where: { userId: dbUser.id },
            update: {},
            create: { userId: dbUser.id, name: dbUser.name ?? dbUser.email ?? "Customer", email: dbUser.email },
          });
        }
      }
      return true;
    },
    async jwt({ token, user, trigger }) {
      const userId = user?.id ?? (token.uid as string | undefined);
      // Refetch on sign-in and on explicit client-triggered updates (e.g. right after
      // merchant onboarding) so a freshly granted role/merchant membership takes effect
      // without forcing a full re-login.
      if (userId && (user || trigger === "update")) {
        const dbUser = await prisma.user.findUnique({
          where: { id: userId },
          include: { merchantUsers: true, customer: true },
        });
        if (dbUser) {
          token.uid = dbUser.id;
          token.role = dbUser.role;
          token.merchantIds = dbUser.merchantUsers.map((mu) => mu.merchantId);
          token.customerId = dbUser.customer?.id ?? null;
        }
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as any).id = token.uid;
        (session.user as any).role = token.role;
        (session.user as any).merchantIds = token.merchantIds ?? [];
        (session.user as any).customerId = token.customerId ?? null;
      }
      return session;
    },
  },
};
