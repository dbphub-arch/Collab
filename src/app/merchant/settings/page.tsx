"use client";

import { useEffect, useState } from "react";

const DAY_LABELS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function MerchantSettingsPage() {
  const [merchant, setMerchant] = useState<any>(null);
  const [settings, setSettings] = useState<any>(null);
  const [leadRule, setLeadRule] = useState<any>(null);
  const [platformMin, setPlatformMin] = useState(24);
  const [saved, setSaved] = useState(false);

  function reload() {
    fetch("/api/merchant/settings")
      .then((r) => r.json())
      .then((d) => {
        setMerchant(d.merchant);
        setSettings(d.settings ?? { pickupEnabled: true, deliveryEnabled: false, deliveryNotes: "", operatingDays: [0, 1, 2, 3, 4, 5, 6], timezone: "UTC" });
      });
    fetch("/api/merchant/leadtime")
      .then((r) => r.json())
      .then((d) => {
        setLeadRule(d.rule ?? { mode: "ROLLING", minLeadHours: d.platformMinLeadHours, fixedDates: [] });
        setPlatformMin(d.platformMinLeadHours ?? 24);
      });
  }

  useEffect(reload, []);

  async function saveBranding(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/merchant/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        branding: {
          name: merchant.name,
          description: merchant.description,
          logoUrl: merchant.logoUrl,
          coverUrl: merchant.coverUrl,
          brandColor: merchant.brandColor,
          whatsapp: merchant.whatsapp,
          contactPhone: merchant.contactPhone,
          contactEmail: merchant.contactEmail,
          location: merchant.location,
        },
      }),
    });
    flashSaved();
  }

  async function saveFulfilment(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/merchant/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        settings: {
          pickupEnabled: settings.pickupEnabled,
          deliveryEnabled: settings.deliveryEnabled,
          deliveryNotes: settings.deliveryNotes,
          operatingDays: settings.operatingDays,
          timezone: settings.timezone,
        },
      }),
    });
    flashSaved();
  }

  async function saveLeadTime(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/merchant/leadtime", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: leadRule.mode,
        minLeadHours: leadRule.minLeadHours,
        fixedDates: Array.isArray(leadRule.fixedDates)
          ? leadRule.fixedDates.map((d: string) => d.slice(0, 10))
          : [],
      }),
    });
    flashSaved();
  }

  function flashSaved() {
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
    reload();
  }

  function toggleDay(day: number) {
    setSettings((s: any) => ({
      ...s,
      operatingDays: s.operatingDays.includes(day) ? s.operatingDays.filter((d: number) => d !== day) : [...s.operatingDays, day].sort(),
    }));
  }

  if (!merchant || !settings || !leadRule) return <p className="text-slate-400 text-sm">Loading...</p>;

  return (
    <main className="grid gap-8 max-w-lg">
      <h1 className="text-xl font-bold">Store settings</h1>
      {saved && <p className="text-sm text-green-600">Saved.</p>}

      <form onSubmit={saveBranding} className="card p-4 grid gap-3">
        <h2 className="font-semibold">Branding</h2>
        <input className="input" value={merchant.name} onChange={(e) => setMerchant({ ...merchant, name: e.target.value })} placeholder="Store name" />
        <textarea className="input" rows={2} value={merchant.description ?? ""} onChange={(e) => setMerchant({ ...merchant, description: e.target.value })} placeholder="Description" />
        <input className="input" value={merchant.logoUrl ?? ""} onChange={(e) => setMerchant({ ...merchant, logoUrl: e.target.value })} placeholder="Logo image URL" />
        <input className="input" value={merchant.coverUrl ?? ""} onChange={(e) => setMerchant({ ...merchant, coverUrl: e.target.value })} placeholder="Cover image URL" />
        <input className="input" type="color" value={merchant.brandColor ?? "#2f78ff"} onChange={(e) => setMerchant({ ...merchant, brandColor: e.target.value })} />
        <input className="input" value={merchant.whatsapp ?? ""} onChange={(e) => setMerchant({ ...merchant, whatsapp: e.target.value })} placeholder="WhatsApp number" />
        <input className="input" value={merchant.location ?? ""} onChange={(e) => setMerchant({ ...merchant, location: e.target.value })} placeholder="Location" />
        <button className="btn-primary">Save branding</button>
      </form>

      <form onSubmit={saveFulfilment} className="card p-4 grid gap-3">
        <h2 className="font-semibold">Fulfilment</h2>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={settings.pickupEnabled} onChange={(e) => setSettings({ ...settings, pickupEnabled: e.target.checked })} />
          Pickup enabled
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={settings.deliveryEnabled} onChange={(e) => setSettings({ ...settings, deliveryEnabled: e.target.checked })} />
          Delivery enabled
        </label>
        {settings.deliveryEnabled && (
          <textarea
            className="input"
            rows={2}
            placeholder="Delivery zones/notes (free text — Preordrz doesn't manage routing)"
            value={settings.deliveryNotes ?? ""}
            onChange={(e) => setSettings({ ...settings, deliveryNotes: e.target.value })}
          />
        )}
        <div>
          <p className="label">Operating days</p>
          <div className="flex gap-1 flex-wrap">
            {DAY_LABELS.map((d, i) => (
              <button
                type="button"
                key={d}
                onClick={() => toggleDay(i)}
                className={`rounded-lg px-3 py-1.5 text-xs ${settings.operatingDays.includes(i) ? "bg-brand-600 text-white" : "bg-slate-100"}`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>
        <input className="input" value={settings.timezone} onChange={(e) => setSettings({ ...settings, timezone: e.target.value })} placeholder="Timezone e.g. Asia/Dubai" />
        <button className="btn-primary">Save fulfilment settings</button>
      </form>

      <form onSubmit={saveLeadTime} className="card p-4 grid gap-3">
        <h2 className="font-semibold">Store-wide lead time</h2>
        <p className="text-xs text-slate-400">Platform minimum is {platformMin} hours — this can't be set any lower.</p>
        <div className="flex gap-2">
          <button type="button" className={`btn text-xs px-3 py-1.5 ${leadRule.mode === "ROLLING" ? "bg-brand-600 text-white" : "bg-slate-100"}`} onClick={() => setLeadRule({ ...leadRule, mode: "ROLLING" })}>
            Rolling window
          </button>
          <button type="button" className={`btn text-xs px-3 py-1.5 ${leadRule.mode === "FIXED_DATES" ? "bg-brand-600 text-white" : "bg-slate-100"}`} onClick={() => setLeadRule({ ...leadRule, mode: "FIXED_DATES" })}>
            Fixed date(s)
          </button>
        </div>
        {leadRule.mode === "ROLLING" ? (
          <div className="flex gap-2 flex-wrap">
            {[24, 72, 96].map((h) => (
              <button type="button" key={h} className={`btn text-xs px-3 py-1.5 ${leadRule.minLeadHours === h ? "bg-brand-600 text-white" : "bg-slate-100"}`} onClick={() => setLeadRule({ ...leadRule, minLeadHours: h })}>
                {h === 24 ? "24 hours" : `${h / 24} days`}
              </button>
            ))}
            <input
              className="input w-32"
              type="number"
              min={platformMin}
              value={leadRule.minLeadHours}
              onChange={(e) => setLeadRule({ ...leadRule, minLeadHours: Number(e.target.value) })}
            />
          </div>
        ) : (
          <input
            className="input"
            placeholder="YYYY-MM-DD, YYYY-MM-DD"
            value={Array.isArray(leadRule.fixedDates) ? leadRule.fixedDates.map((d: string) => d.slice(0, 10)).join(", ") : ""}
            onChange={(e) => setLeadRule({ ...leadRule, fixedDates: e.target.value.split(",").map((s) => s.trim()) })}
          />
        )}
        <button className="btn-primary">Save lead time rule</button>
      </form>
    </main>
  );
}
