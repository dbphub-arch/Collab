export default function AdminSettingsPage() {
  const platformMinLeadHours = Math.max(24, Number(process.env.PLATFORM_MIN_LEAD_HOURS ?? 24));

  return (
    <main className="grid gap-6 max-w-lg">
      <h1 className="text-xl font-bold">Platform settings</h1>

      <div className="card p-4">
        <h2 className="font-semibold mb-2">Lead time floor</h2>
        <p className="text-sm text-slate-600">
          Every merchant, regardless of their own lead-time configuration, must give customers at least{" "}
          <strong>{platformMinLeadHours} hours</strong> notice. Configured via the <code>PLATFORM_MIN_LEAD_HOURS</code>{" "}
          environment variable.
        </p>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold mb-2">Billing</h2>
        <p className="text-sm text-slate-600">
          Preordrz is free for merchants in V1 — there is no billing module. The <code>Merchant.planId</code> and{" "}
          <code>MerchantSettings.billingPlanId</code> fields are reserved so a subscription layer can be added later
          without a schema rewrite.
        </p>
      </div>

      <div className="card p-4">
        <h2 className="font-semibold mb-2">Notifications</h2>
        <p className="text-sm text-slate-600">
          Email is sent via SMTP (configure <code>SMTP_HOST</code> etc.) and web push via VAPID keys. WhatsApp
          notifications are a planned paid add-on, not part of V1.
        </p>
      </div>
    </main>
  );
}
