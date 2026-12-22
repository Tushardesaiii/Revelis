"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, AlertCircle, Loader2 } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useLogin } from "@/hooks/use-auth";
import { friendlyMessage } from "@/lib/api";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60";

export default function LoginPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const login = useLogin();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  // Already signed in → go straight to the console.
  useEffect(() => {
    if (ready && user) router.replace("/");
  }, [ready, user, router]);

  const signIn = (creds: { email: string; password: string }) => {
    setError("");
    login.mutate(creds, {
      onSuccess: () => router.replace("/"),
      onError: (err) => setError(friendlyMessage(err)),
    });
  };

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }
    signIn({ email: email.trim(), password });
  };

  const busy = login.isPending;

  return (
    <div className="flex min-h-screen bg-app-black">
      {/* ---------------------------------------------------------------- */}
      {/* Left — full-screen event poster                                  */}
      {/* ---------------------------------------------------------------- */}
      <div className="relative hidden w-1/2 overflow-hidden lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/onboarding-bg.png"
          alt="Navratri celebration"
          className="absolute inset-0 h-full w-full object-cover"
        />
        {/* tint + legibility overlays */}
        <div className="absolute inset-0 bg-gradient-to-tr from-neon-pink/30 via-neon-purple/10 to-neon-blue/30 mix-blend-overlay" />
        <div className="absolute inset-0 bg-gradient-to-t from-app-black via-app-black/50 to-app-black/10" />

        <div className="relative flex h-full flex-col justify-between px-10 pt-10 pb-24">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-white">Revelis</div>
            </div>
          </div>

          <div>
            <h2 className="max-w-md text-4xl font-semibold leading-tight text-white">
              9 nights of Garba.
              <br />
              <span className="holo-text">One console</span> to run it all.
            </h2>
            <p className="mt-4 max-w-sm text-sm text-white/70">
              Ticketing, payments, trust &amp; safety, on-ground ops and social — for organizers and the
              platform team.
            </p>
          </div>
        </div>
      </div>

      {/* ---------------------------------------------------------------- */}
      {/* Right — login form                                               */}
      {/* ---------------------------------------------------------------- */}
      <div className="flex w-full flex-col items-center justify-center px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          {/* Brand (mobile only — left panel carries it on desktop) */}
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-text-primary">Revelis</div>
            </div>
          </div>

          <h1 className="text-2xl font-semibold text-text-primary">Sign in</h1>
          <p className="mt-1 text-sm text-text-secondary">Welcome back to the Revelis console.</p>

          <form onSubmit={submit} className="mt-7 space-y-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Email</label>
              <input
                type="email"
                autoComplete="username"
                disabled={busy}
                className={field}
                placeholder="you@revelis.app"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  setError("");
                }}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-text-secondary">Password</label>
              <input
                type="password"
                autoComplete="current-password"
                disabled={busy}
                className={field}
                placeholder="••••••••"
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError("");
                }}
              />
              <div className="mt-2 text-right">
                <Link href="/forgot-password" className="text-xs font-medium text-neon-pink hover:underline">
                  Forgot password?
                </Link>
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
                <AlertCircle size={14} /> {error}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="shimmer mt-1 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary disabled:cursor-not-allowed disabled:opacity-70"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Signing in…
                </>
              ) : (
                <>
                  Sign in <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          {/* Sign-up */}
          <p className="mt-7 text-center text-sm text-text-secondary">
            Want to host events on Revelis?{" "}
            <Link href="/register" className="font-medium text-neon-pink hover:underline">
              Become an Organizer
            </Link>
          </p>

          {/* Legal */}
          <p className="mt-6 text-center text-[11px] text-text-muted">
            By continuing you agree to our{" "}
            <a href="#" className="text-text-secondary hover:text-text-primary hover:underline">
              Terms &amp; Conditions
            </a>{" "}
            and{" "}
            <a href="#" className="text-text-secondary hover:text-text-primary hover:underline">
              Privacy Policy
            </a>
            .
          </p>
        </div>
      </div>
    </div>
  );
}
