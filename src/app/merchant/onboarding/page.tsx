"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession, signIn } from "next-auth/react";

function slugify(s: string) {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function MerchantOnboardingPage() {
  const router = useRouter();
  const { data: session, status, update } = useSession();
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [description, setDescription] = useState("");
  const [location, setLocation] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "unauthenticated") {
    return (
      <main className="mx-auto max-w-sm px-4 py-16 text-center">
        <p className="mb-4 text-slate-500">Sign in to set up your store on Preordrz.</p>
        <button className="btn-primary" onClick={() => signIn(undefined, { callbackUrl: "/merchant/onboarding" })}>
          Sign in to continue
        </button>
      </main>
    );
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/merchant/onboard", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, slug, description, location, contactPhone }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Could not create store");
      await update();
      router.push("/merchant/dashboard");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="mx-auto max-w-md px-4 py-10">
      <h1 className="text-xl font-bold mb-1">Set up your store</h1>
      <p className="text-sm text-slate-500 mb-6">
        Takes under a minute. Your store starts hidden until Preordrz activates it.
      </p>
      <form onSubmit={submit} className="grid gap-4">
        <div>
          <label className="label">Business name</label>
          <input
            className="input"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (!slug) setSlug(slugify(e.target.value));
            }}
            required
          />
        </div>
        <div>
          <label className="label">Store URL</label>
          <div className="flex items-center gap-1 text-sm text-slate-400">
            <span>preordrz.com/store/</span>
            <input className="input" value={slug} onChange={(e) => setSlug(slugify(e.target.value))} required />
          </div>
        </div>
        <div>
          <label className="label">Description</label>
          <textarea className="input" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} />
        </div>
        <div>
          <label className="label">Location</label>
          <input className="input" value={location} onChange={(e) => setLocation(e.target.value)} />
        </div>
        <div>
          <label className="label">Contact phone</label>
          <input className="input" value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} />
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button className="btn-primary" disabled={submitting} type="submit">
          {submitting ? "Creating..." : "Create store"}
        </button>
      </form>
    </main>
  );
}
