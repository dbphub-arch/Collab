"use client";

import { useEffect, useState } from "react";

type Slot = { id: string; startTime: string; endTime: string; maxOrders: number };
type FulfilmentDate = { id: string; date: string; isClosed: boolean; slots: Slot[] };

export default function MerchantSlotsPage() {
  const [dates, setDates] = useState<FulfilmentDate[]>([]);
  const [newDate, setNewDate] = useState("");
  const [expanded, setExpanded] = useState<string | null>(null);

  function reload() {
    fetch("/api/merchant/dates")
      .then((r) => r.json())
      .then((d) => setDates(d.dates ?? []));
  }
  useEffect(reload, []);

  async function addDate(e: React.FormEvent) {
    e.preventDefault();
    if (!newDate) return;
    const res = await fetch("/api/merchant/dates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ date: newDate }),
    });
    const d = await res.json();
    setNewDate("");
    reload();
    if (d.date) setExpanded(d.date.id);
  }

  async function toggleClosed(fd: FulfilmentDate) {
    await fetch(`/api/merchant/dates/${fd.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isClosed: !fd.isClosed }),
    });
    reload();
  }

  async function deleteDate(id: string) {
    if (!confirm("Delete this date and all its slots?")) return;
    await fetch(`/api/merchant/dates/${id}`, { method: "DELETE" });
    reload();
  }

  return (
    <main className="grid gap-6">
      <h1 className="text-xl font-bold">Dates & slots</h1>

      <form onSubmit={addDate} className="card p-4 flex gap-2 items-end">
        <div className="flex-1">
          <label className="label">Add a fulfilment date</label>
          <input className="input" type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} required />
        </div>
        <button className="btn-primary">Add</button>
      </form>

      <div className="grid gap-3">
        {dates.map((fd) => (
          <div key={fd.id} className="card p-4">
            <div className="flex items-center justify-between">
              <button className="font-semibold" onClick={() => setExpanded(expanded === fd.id ? null : fd.id)}>
                {new Date(fd.date).toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
                {fd.isClosed && <span className="badge bg-red-100 text-red-700 ml-2">Closed</span>}
              </button>
              <div className="flex gap-3 text-xs">
                <button className="text-amber-600" onClick={() => toggleClosed(fd)}>
                  {fd.isClosed ? "Reopen" : "Close (holiday)"}
                </button>
                <button className="text-red-500" onClick={() => deleteDate(fd.id)}>
                  Delete
                </button>
              </div>
            </div>
            {expanded === fd.id && <SlotEditor fulfilmentDateId={fd.id} slots={fd.slots} onChange={reload} />}
          </div>
        ))}
        {dates.length === 0 && <p className="text-slate-400 text-sm">No dates yet. Add one above, then add time slots to it.</p>}
      </div>
    </main>
  );
}

function SlotEditor({ fulfilmentDateId, slots, onChange }: { fulfilmentDateId: string; slots: Slot[]; onChange: () => void }) {
  const [startTime, setStartTime] = useState("09:00");
  const [endTime, setEndTime] = useState("10:00");
  const [maxOrders, setMaxOrders] = useState(20);

  async function addSlot(e: React.FormEvent) {
    e.preventDefault();
    await fetch(`/api/merchant/dates/${fulfilmentDateId}/slots`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ startTime, endTime, maxOrders }),
    });
    onChange();
  }

  async function deleteSlot(id: string) {
    await fetch(`/api/merchant/slots/${id}`, { method: "DELETE" });
    onChange();
  }

  return (
    <div className="mt-3 border-t border-slate-100 pt-3">
      <ul className="grid gap-2 mb-3">
        {slots.map((s) => (
          <li key={s.id} className="flex items-center justify-between text-sm bg-slate-50 rounded-lg px-3 py-2">
            <span>
              {s.startTime}–{s.endTime} · max {s.maxOrders} orders
            </span>
            <button className="text-red-500 text-xs" onClick={() => deleteSlot(s.id)}>
              Remove
            </button>
          </li>
        ))}
        {slots.length === 0 && <p className="text-xs text-slate-400">No slots yet for this date.</p>}
      </ul>
      <form onSubmit={addSlot} className="flex gap-2 items-end flex-wrap">
        <div>
          <label className="label text-xs">Start</label>
          <input className="input" type="time" value={startTime} onChange={(e) => setStartTime(e.target.value)} />
        </div>
        <div>
          <label className="label text-xs">End</label>
          <input className="input" type="time" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
        </div>
        <div>
          <label className="label text-xs">Max orders</label>
          <input className="input w-24" type="number" min={1} value={maxOrders} onChange={(e) => setMaxOrders(Number(e.target.value))} />
        </div>
        <button className="btn-secondary">+ Add slot</button>
      </form>
    </div>
  );
}
