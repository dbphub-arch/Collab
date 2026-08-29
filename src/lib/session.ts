import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import type { Session } from "next-auth";

export function getAuthSession(): Promise<Session | null> {
  return getServerSession(authOptions);
}
