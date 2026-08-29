"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useMerchantContext } from "@/lib/useMerchantContext";
import { PushSubscribeButton } from "@/components/PushSubscribeButton";
import QRCode from "qrcode";

type Dashboard = {
  todayCount: number;
  tomorrowCount: number;
  upcomingCount: number;
  totalOrders: number;
  unpaidCount: number;
  paidCount: number;
  cancelledCount: number;
};

function StatCard({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="card p-4">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}

export default function MerchantDashboardPage() {
  const { data: ctx } = useMerchantContext();
  const [stats, setStats] = useState<Dashboard | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/merchant/dashboard")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  useEffect(() => {
    if (!ctx?.merchant) return;
    const url = `${process.env.NEXT_PUBLIC_APP_URL ?? ""}/store/${ctx.merchant.slug}`;
    QRCode.toDataURL(url, { width: 200 }).then(setQrDataUrl);
  }, [ctx]);

  return (
    <main className="grid gap-6">
      <div className="flex justify-end">
        <PushSubscribeButton />
      </div>
      {ctx?.merchant?.status !== "ACTIVE" && (
        <div className="card p-4 bg-amber-50 border-amber-200 text-amber-800 text-sm">
          Your store is <strong>{ctx?.merchant?.status ?? "pending"}</strong> — it isn't visible to customers until
          Preordrz activates it.
        </div>
      )}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Today" value={stats?.todayCount ?? "–"} />
        <StatCard label="Tomorrow" value={stats?.tomorrowCount ?? "–"} />
        <StatCard label="Upcoming" value={stats?.upcomingCount ?? "–"} />
        <StatCard label="All-time orders" value={stats?.totalOrders ?? "–"} />
        <StatCard label="Unpaid" value={stats?.unpaidCount ?? "–"} />
        <StatCard label="Paid" value={stats?.paidCount ?? "–"} />
        <StatCard label="Cancelled" value={stats?.cancelledCount ?? "–"} />
      </div>

      {ctx?.merchant && (
        <div className="card p-4 flex items-center gap-4">
          {qrDataUrl && <img src={qrDataUrl} alt="Storefront QR code" className="h-24 w-24" />}
          <div>
            <p className="font-semibold">Your storefront link</p>
            <Link href={`/store/${ctx.merchant.slug}`} className="text-brand-600 text-sm break-all">
              {process.env.NEXT_PUBLIC_APP_URL ?? ""}/store/{ctx.merchant.slug}
            </Link>
            <p className="text-xs text-slate-400 mt-1">Print the QR code for counters, packaging, or your Instagram bio.</p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3">
        <Link href="/merchant/products" className="btn-secondary justify-start">
          Manage products →
        </Link>
        <Link href="/merchant/slots" className="btn-secondary justify-start">
          Manage slots →
        </Link>
        <Link href="/merchant/orders" className="btn-secondary justify-start">
          View orders →
        </Link>
        <Link href="/merchant/settings" className="btn-secondary justify-start">
          Store settings →
        </Link>
      </div>
    </main>
  );
}
