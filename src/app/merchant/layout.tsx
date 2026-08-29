"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";

const NAV = [
  { href: "/merchant/dashboard", label: "Dashboard" },
  { href: "/merchant/orders", label: "Orders" },
  { href: "/merchant/products", label: "Products" },
  { href: "/merchant/slots", label: "Slots" },
  { href: "/merchant/settings", label: "Settings" },
];

export default function MerchantLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { data: session } = useSession();

  if (pathname === "/merchant/onboarding") return <>{children}</>;

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-4xl px-4 py-3 flex items-center justify-between">
          <Link href="/merchant/dashboard" className="font-bold text-brand-700">
            Preordrz Merchant
          </Link>
          <button className="text-sm text-slate-400" onClick={() => signOut({ callbackUrl: "/" })}>
            Sign out {session?.user?.name ? `(${session.user.name})` : ""}
          </button>
        </div>
        <nav className="mx-auto max-w-4xl px-4 flex gap-1 overflow-x-auto pb-2">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium ${pathname?.startsWith(item.href) ? "bg-brand-600 text-white" : "text-slate-500 hover:bg-slate-100"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      </header>
      <div className="mx-auto max-w-4xl px-4 py-6">{children}</div>
    </div>
  );
}
