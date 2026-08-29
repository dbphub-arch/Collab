"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";

const NAV = [
  { href: "/admin/dashboard", label: "Dashboard" },
  { href: "/admin/merchants", label: "Merchants" },
  { href: "/admin/customers", label: "Customers" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/settings", label: "Settings" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-10 border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-3 flex items-center justify-between">
          <Link href="/admin/dashboard" className="font-bold text-brand-700">
            Preordrz Admin
          </Link>
          <button className="text-sm text-slate-400" onClick={() => signOut({ callbackUrl: "/" })}>
            Sign out
          </button>
        </div>
        <nav className="mx-auto max-w-5xl px-4 flex gap-1 overflow-x-auto pb-2">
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
      <div className="mx-auto max-w-5xl px-4 py-6">{children}</div>
    </div>
  );
}
