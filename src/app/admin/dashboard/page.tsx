"use client";

import { useEffect, useState } from "react";

type Stats = {
  totalMerchants: number;
  activeMerchants: number;
  totalCustomers: number;
  ordersToday: number;
  upcomingOrders: number;
  totalOrders: number;
  cancellationRate: number;
};

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="card p-4">
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-sm text-slate-500">{label}</p>
    </div>
  );
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<Stats | null>(null);

  useEffect(() => {
    fetch("/api/admin/dashboard")
      .then((r) => r.json())
      .then(setStats);
  }, []);

  return (
    <main className="grid gap-6">
      <h1 className="text-xl font-bold">Platform dashboard</h1>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <StatCard label="Total merchants" value={stats?.totalMerchants ?? "–"} />
        <StatCard label="Active merchants" value={stats?.activeMerchants ?? "–"} />
        <StatCard label="Total customers" value={stats?.totalCustomers ?? "–"} />
        <StatCard label="Orders today" value={stats?.ordersToday ?? "–"} />
        <StatCard label="Upcoming orders" value={stats?.upcomingOrders ?? "–"} />
        <StatCard label="Total orders (all-time)" value={stats?.totalOrders ?? "–"} />
        <StatCard label="Cancellation rate" value={stats ? `${(stats.cancellationRate * 100).toFixed(1)}%` : "–"} />
      </div>
    </main>
  );
}
