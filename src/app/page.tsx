import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { MerchantStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const merchants = await prisma.merchant.findMany({
    where: { status: MerchantStatus.ACTIVE },
    select: { slug: true, name: true, description: true, logoUrl: true, brandColor: true, location: true },
    orderBy: { name: "asc" },
  });

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 pb-24">
      <header className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-700">Preordrz</h1>
          <p className="text-sm text-slate-500">Book ahead. Pay in person. No apps to juggle.</p>
        </div>
        <Link href="/login" className="btn-secondary text-sm px-4 py-2">
          Sign in
        </Link>
      </header>

      <h2 className="text-lg font-semibold mb-3">Merchant directory</h2>
      {merchants.length === 0 ? (
        <p className="text-slate-500">No stores are live yet. Have a store link? Open it directly.</p>
      ) : (
        <ul className="grid gap-3">
          {merchants.map((m) => (
            <li key={m.slug}>
              <Link href={`/store/${m.slug}`} className="card flex items-center gap-4 p-4 hover:shadow-md transition">
                <div
                  className="h-12 w-12 shrink-0 rounded-xl bg-slate-100 bg-cover bg-center"
                  style={{ backgroundImage: m.logoUrl ? `url(${m.logoUrl})` : undefined, backgroundColor: m.brandColor ?? undefined }}
                />
                <div className="min-w-0">
                  <p className="font-semibold truncate">{m.name}</p>
                  {m.location && <p className="text-sm text-slate-500 truncate">{m.location}</p>}
                  {m.description && <p className="text-sm text-slate-400 truncate">{m.description}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}

      <footer className="mt-10 flex justify-center gap-4 text-sm text-slate-400">
        <Link href="/orders">My orders</Link>
        <Link href="/orders/track">Track a guest order</Link>
        <Link href="/merchant">Merchant portal</Link>
        <Link href="/admin">Admin</Link>
      </footer>
    </main>
  );
}
