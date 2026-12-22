"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, AlertCircle, Loader2, CheckCircle2, Eye, EyeOff, Check, LogIn } from "lucide-react";
import { useAuth } from "@/components/auth-context";
import { useRegisterOrganizer } from "@/hooks/use-auth";
import { PhoneInput, DEFAULT_COUNTRY, type Country } from "@/components/phone-input";
import { friendlyMessage, ApiError } from "@/lib/api";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3.5 py-3 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60";
const labelCls = "mb-1.5 block text-xs font-medium text-text-secondary";

// Mirrors the backend passwordSchema (auth/validation.ts).
const PW_RULES = [
  { key: "len", label: "At least 12 characters", test: (v: string) => v.length >= 12 },
  { key: "upper", label: "An uppercase letter", test: (v: string) => /[A-Z]/.test(v) },
  { key: "lower", label: "A lowercase letter", test: (v: string) => /[a-z]/.test(v) },
  { key: "num", label: "A number", test: (v: string) => /\d/.test(v) },
  { key: "sym", label: "A symbol", test: (v: string) => /[^A-Za-z0-9]/.test(v) },
] as const;

export default function RegisterPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const register = useRegisterOrganizer();

  const [form, setForm] = useState({
    fullName: "",
    organizationName: "",
    email: "",
    password: "",
    confirmPassword: "",
  });
  const [country, setCountry] = useState<Country>(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  // When the email is already taken we surface a "Sign in" path instead.
  const [emailTaken, setEmailTaken] = useState(false);

  // Already signed in → the route guards place them correctly.
  useEffect(() => {
    if (ready && user) router.replace("/");
  }, [ready, user, router]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setError("");
    setEmailTaken(false);
  };

  const pwChecks = useMemo(() => PW_RULES.map((r) => ({ ...r, ok: r.test(form.password) })), [form.password]);
  const pwValid = pwChecks.every((c) => c.ok);
  const nationalDigits = phone.replace(/^0+/, ""); // drop trunk 0 when dialling internationally
  const e164 = `${country.dial}${nationalDigits}`;
  const phoneValid = nationalDigits.length >= 6 && nationalDigits.length <= 14;

  const submit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!form.fullName.trim() || !form.organizationName.trim() || !form.email.trim()) {
      setError("Please fill in your name, organization and email.");
      return;
    }
    if (!phoneValid) {
      setError("Enter a valid phone number for the selected country.");
      return;
    }
    if (!pwValid) {
      setError("Please choose a password that meets all the requirements below.");
      return;
    }
    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }
    setError("");
    setEmailTaken(false);
    register.mutate(
      {
        fullName: form.fullName.trim(),
        organizationName: form.organizationName.trim(),
        email: form.email.trim(),
        phoneNumber: e164,
        password: form.password,
        confirmPassword: form.confirmPassword,
      },
      {
        onSuccess: () => router.replace("/pending"),
        onError: (err) => {
          // A 409 on register means the email is already registered — the
          // specific server message is more helpful than the generic copy, and
          // we offer a direct route to sign in.
          if (err instanceof ApiError && err.status === 409) {
            setEmailTaken(true);
            setError(err.message || "An account with this email already exists.");
          } else {
            setError(friendlyMessage(err));
          }
        },
      },
    );
  };

  const busy = register.isPending;

  return (
    <div className="flex min-h-screen bg-app-black">
      {/* Left — poster (same treatment as /login) */}
      <div className="relative hidden w-1/2 overflow-hidden lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/onboarding-bg.png" alt="Navratri celebration" className="absolute inset-0 h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-tr from-neon-pink/30 via-neon-purple/10 to-neon-blue/30 mix-blend-overlay" />
        <div className="absolute inset-0 bg-gradient-to-t from-app-black via-app-black/50 to-app-black/10" />

        <div className="relative flex h-full flex-col justify-between px-10 pt-10 pb-24">
          <div className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="text-sm font-semibold text-white">Revelis</div>
          </div>

          <div>
            <h2 className="max-w-md text-4xl font-semibold leading-tight text-white">
              Host on Revelis.
              <br />
              <span className="holo-text">Reach every reveller.</span>
            </h2>
            <ul className="mt-5 space-y-2 text-sm text-white/75">
              {["Sell tickets & manage payouts", "Trust, safety & on-ground ops", "Grow with social & analytics"].map((t) => (
                <li key={t} className="flex items-center gap-2">
                  <CheckCircle2 size={15} className="text-neon-pink" /> {t}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      {/* Right — registration form */}
      <div className="flex w-full flex-col items-center justify-center px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="text-sm font-semibold text-text-primary">Revelis</div>
          </div>

          <h1 className="text-2xl font-semibold text-text-primary">Become an Organizer</h1>
          <p className="mt-1 text-sm text-text-secondary">
            Create your organizer account. Applications are reviewed by our team before your dashboard unlocks.
          </p>

          <form onSubmit={submit} className="mt-7 space-y-3.5" noValidate>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className={labelCls}>Full name</label>
                <input className={field} disabled={busy} placeholder="Priya Sharma" value={form.fullName} onChange={set("fullName")} />
              </div>
              <div>
                <label className={labelCls}>Organization name</label>
                <input className={field} disabled={busy} placeholder="Soulbeats Productions" value={form.organizationName} onChange={set("organizationName")} />
              </div>
            </div>

            <div>
              <label className={labelCls}>Email</label>
              <input type="email" autoComplete="email" className={field} disabled={busy} placeholder="you@company.com" value={form.email} onChange={set("email")} />
            </div>

            <div>
              <label className={labelCls}>Phone number</label>
              <PhoneInput country={country} number={phone} onCountry={setCountry} onNumber={setPhone} disabled={busy} />
            </div>

            <div>
              <label className={labelCls}>Password</label>
              <div className="relative">
                <input
                  type={showPw ? "text" : "password"}
                  autoComplete="new-password"
                  className={`${field} pr-10`}
                  disabled={busy}
                  placeholder="Create a strong password"
                  value={form.password}
                  onChange={set("password")}
                />
                <button
                  type="button"
                  onClick={() => setShowPw((s) => !s)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-primary"
                  aria-label={showPw ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>

              {/* Live requirement checklist */}
              {form.password.length > 0 && (
                <ul className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
                  {pwChecks.map((c) => (
                    <li key={c.key} className={`flex items-center gap-1.5 text-[11px] ${c.ok ? "text-success" : "text-text-muted"}`}>
                      <Check size={12} className={c.ok ? "opacity-100" : "opacity-30"} /> {c.label}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <label className={labelCls}>Confirm password</label>
              <input
                type={showPw ? "text" : "password"}
                autoComplete="new-password"
                className={field}
                disabled={busy}
                placeholder="Re-enter your password"
                value={form.confirmPassword}
                onChange={set("confirmPassword")}
              />
              {form.confirmPassword.length > 0 && form.confirmPassword !== form.password && (
                <p className="mt-1.5 text-[11px] text-danger">Passwords don&apos;t match yet.</p>
              )}
            </div>

            {error && (
              <div className="rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2.5 text-xs text-danger">
                <div className="flex items-center gap-2">
                  <AlertCircle size={14} /> {error}
                </div>
                {emailTaken && (
                  <Link
                    href="/login"
                    className="mt-2 inline-flex items-center gap-1.5 font-semibold text-neon-pink hover:underline"
                  >
                    <LogIn size={13} /> Sign in instead
                  </Link>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="shimmer mt-1 flex w-full items-center justify-center gap-2 rounded-full px-4 py-3 text-sm font-semibold text-text-primary disabled:cursor-not-allowed disabled:opacity-70"
            >
              {busy ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Creating your account…
                </>
              ) : (
                <>
                  Create organizer account <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>

          <p className="mt-7 text-center text-sm text-text-secondary">
            Already have an account?{" "}
            <Link href="/login" className="font-medium text-neon-pink hover:underline">
              Sign in
            </Link>
          </p>

          <p className="mt-6 text-center text-[11px] text-text-muted">
            By continuing you agree to our{" "}
            <a href="#" className="text-text-secondary hover:text-text-primary hover:underline">Terms &amp; Conditions</a> and{" "}
            <a href="#" className="text-text-secondary hover:text-text-primary hover:underline">Privacy Policy</a>.
          </p>
        </div>
      </div>
    </div>
  );
}
