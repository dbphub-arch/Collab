"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}

function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const callbackUrl = params.get("callbackUrl") ?? "/";

  const [step, setStep] = useState<"start" | "code">("start");
  const [target, setTarget] = useState("");
  const [code, setCode] = useState("");
  const [challengeId, setChallengeId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to send code");
      setChallengeId(data.challengeId);
      setStep("code");
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ challengeId, code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Invalid code");

      const result = await signIn("otp", {
        target,
        verifiedChallengeId: challengeId,
        redirect: false,
      });
      if (result?.error) throw new Error("Sign in failed");
      router.push(callbackUrl);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-sm px-4 py-10">
      <h1 className="text-2xl font-bold mb-1">Sign in</h1>
      <p className="text-sm text-slate-500 mb-6">
        Or skip this — you can place an order as a guest and create an account afterward.
      </p>

      <div className="grid gap-3 mb-6">
        <button className="btn-secondary" onClick={() => signIn("google", { callbackUrl })}>
          Continue with Google
        </button>
        <button className="btn-secondary" onClick={() => signIn("facebook", { callbackUrl })}>
          Continue with Facebook
        </button>
        <button className="btn-secondary" onClick={() => signIn("apple", { callbackUrl })}>
          Continue with Apple
        </button>
      </div>

      <div className="flex items-center gap-3 mb-6">
        <div className="h-px flex-1 bg-slate-200" />
        <span className="text-xs text-slate-400">OR USE A CODE</span>
        <div className="h-px flex-1 bg-slate-200" />
      </div>

      {step === "start" ? (
        <form onSubmit={requestOtp} className="grid gap-3">
          <div>
            <label className="label">Email or phone</label>
            <input
              className="input"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="you@example.com"
              required
            />
          </div>
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-primary" disabled={loading} type="submit">
            {loading ? "Sending..." : "Send code"}
          </button>
        </form>
      ) : (
        <form onSubmit={verifyOtp} className="grid gap-3">
          <p className="text-sm text-slate-500">Enter the 6-digit code sent to {target}.</p>
          <input
            className="input text-center tracking-[0.5em] text-lg"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            maxLength={6}
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button className="btn-primary" disabled={loading || code.length !== 6} type="submit">
            {loading ? "Verifying..." : "Verify & sign in"}
          </button>
          <button type="button" className="text-sm text-slate-400" onClick={() => setStep("start")}>
            Use a different email/phone
          </button>
        </form>
      )}

      <p className="mt-8 text-center text-sm text-slate-400">
        <Link href="/">Continue browsing without signing in</Link>
      </p>
    </main>
  );
}
