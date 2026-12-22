"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Mail, MailCheck, AlertCircle } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none";

const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim());

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!isEmail(email)) {
      setError("Enter a valid email address.");
      return;
    }
    // Mock: pretend we dispatched a reset email.
    setSent(true);
  };

  if (sent) {
    return (
      <AuthShell>
        <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-stroke bg-app-elevated text-neon-pink">
          <MailCheck size={22} />
        </div>
        <h1 className="text-2xl font-semibold text-text-primary">Check your email</h1>
        <p className="mt-2 text-sm text-text-secondary">
          If an account exists for <span className="font-medium text-text-primary">{email}</span>, we&apos;ve sent a
          link to reset your password. The link expires in 30 minutes.
        </p>

        <div className="mt-6 rounded-2xl border border-neon-purple/20 bg-neon-purple/[0.06] px-4 py-3 text-xs text-text-secondary">
          <span className="brand-gradient-text font-semibold">Demo</span> — no real email is sent. Continue to the
          reset screen to try the flow.
        </div>

        <Link
          href="/reset-password?token=demo"
          className="shimmer mt-5 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary"
        >
          Open reset screen <ArrowRight size={16} />
        </Link>

        <button
          onClick={() => {
            setSent(false);
            setError("");
          }}
          className="mt-3 w-full text-center text-sm text-text-secondary hover:text-text-primary"
        >
          Use a different email
        </button>

        <Link
          href="/login"
          className="mt-6 flex items-center justify-center gap-1.5 text-sm font-medium text-neon-pink hover:underline"
        >
          <ArrowLeft size={15} /> Back to sign in
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell>
      <div className="mb-6 grid h-12 w-12 place-items-center rounded-2xl border border-stroke bg-app-elevated text-neon-pink">
        <Mail size={22} />
      </div>
      <h1 className="text-2xl font-semibold text-text-primary">Forgot password?</h1>
      <p className="mt-1 text-sm text-text-secondary">
        Enter the email linked to your account and we&apos;ll send you a reset link.
      </p>

      <form onSubmit={submit} className="mt-7 space-y-3">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-text-secondary">Email</label>
          <input
            type="email"
            autoComplete="username"
            className={field}
            placeholder="you@revelis.app"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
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
          Send reset link <ArrowRight size={16} />
        </button>
      </form>

      <Link
        href="/login"
        className="mt-7 flex items-center justify-center gap-1.5 text-sm font-medium text-neon-pink hover:underline"
      >
        <ArrowLeft size={15} /> Back to sign in
      </Link>
    </AuthShell>
  );
}
