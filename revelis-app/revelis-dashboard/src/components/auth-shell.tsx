import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Shared split layout for all auth screens — full-screen event poster on the
 * left, content slot on the right. Mirrors the /login design.
 */
export function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen bg-app-black">
      {/* Left — full-screen event poster */}
      <div className="relative hidden w-1/2 overflow-hidden lg:block">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/onboarding-bg.png"
          alt="Navratri celebration"
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-tr from-neon-pink/30 via-neon-purple/10 to-neon-blue/30 mix-blend-overlay" />
        <div className="absolute inset-0 bg-gradient-to-t from-app-black via-app-black/50 to-app-black/10" />

        <div className="relative flex h-full flex-col justify-between px-10 pt-10 pb-24">
          <Link href="/login" className="flex items-center gap-2.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-white">Revelis</div>
            </div>
          </Link>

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

      {/* Right — content */}
      <div className="flex w-full flex-col items-center justify-center px-5 py-10 lg:w-1/2">
        <div className="w-full max-w-md">
          {/* Brand (mobile only) */}
          <Link href="/login" className="mb-8 flex items-center gap-2.5 lg:hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/revelis-logo.png" alt="Revelis" className="h-10 w-10 rounded-xl object-contain" />
            <div className="leading-tight">
              <div className="text-sm font-semibold text-text-primary">Revelis</div>
            </div>
          </Link>

          {children}
        </div>
      </div>
    </div>
  );
}
