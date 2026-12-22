"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Lock, Eye, EyeOff, CheckCircle2, AlertCircle, ShieldAlert } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 pr-10 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none";

function ResetForm() {
  const router = useRouter();
  const params = useSearchParams();
  const token = params.get("token");

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords don't match.");
      return;
    }
    // Mock: pretend we saved the new password.
    setDone(true);
  };

  // Invalid / missing token
  if (!token) {
    return (
      <AuthShell>
        <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-stroke bg-app-elevated text-danger">
          <ShieldAlert size={22} />
        </div>
        <h1 className="text-2xl font-semibold text-text-primary">Invalid reset link</h1>
        <p className="mt-2 text-sm text-text-secondary">
          This password reset link is missing or has expired. Request a new one to continue.
        </p>
        <Link
          href="/forgot-password"
          className="shimmer mt-6 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary"
        >
          Request new link <ArrowRight size={16} />
        </Link>
        <Link href="/login" className="mt-6 flex items-center justify-center gap-1.5 text-sm font-medium text-neon-pink hover:underline">
          <ArrowLeft size={15} /> Back to sign in
        </Link>
      </AuthShell>
    );
  }

  if (done) {
    return (
      <AuthShell>
        <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-success/30 bg-success/10 text-success">
          <CheckCircle2 size={22} />
        </div>
        <h1 className="text-2xl font-semibold text-text-primary">Password updated</h1>
        <p className="mt-2 text-sm text-text-secondary">
          Your password has been reset. You can now sign in with your new password.
        </p>
        <button
          onClick={() => router.replace("/login")}
          className="shimmer mt-6 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary"
        >
          Continue to sign in <ArrowRight size={16} />
        </button>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-stroke bg-app-elevated text-neon-pink">
        <Lock size={22} />
      </div>
      <h1 className="text-2xl font-semibold text-text-primary">Set a new password</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Choose a strong password you haven&apos;t used before. Must be at least 8 characters.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">New password</label>
          <div className="relative">
            <input
              type={show ? "text" : "password"}
              autoComplete="new-password"
              className={field}
              placeholder="••••••••"
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError("");
              }}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-secondary"
              aria-label={show ? "Hide password" : "Show password"}
            >
              {show ? <EyeOff size={16} /> : <Eye size={16} />}
            </button>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Confirm password</label>
          <input
            type={show ? "text" : "password"}
            autoComplete="new-password"
            className={field}
            placeholder="••••••••"
            value={confirm}
            onChange={(e) => {
              setConfirm(e.target.value);
              setError("");
            }}
          />
        </div>

        {error && (
          <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
            <AlertCircle size={14} /> {error}
          </div>
        )}

        <button
          type="submit"
          className="shimmer mt-1 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary"
        >
          Reset password <ArrowRight size={16} />
        </button>
      </form>

      <Link href="/login" className="mt-7 flex items-center justify-center gap-1.5 text-sm font-medium text-neon-pink hover:underline">
        <ArrowLeft size={15} /> Back to sign in
      </Link>
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-app-black" />}>
      <ResetForm />
    </Suspense>
  );
}
