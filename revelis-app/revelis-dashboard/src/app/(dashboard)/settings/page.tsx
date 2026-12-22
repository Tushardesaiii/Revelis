"use client";

import { useEffect, useState } from "react";
import { SlidersHorizontal, AlertCircle, Loader2, Check, Percent } from "lucide-react";
import { PageHeader, Card, ShimmerButton } from "@/components/ui";
import { usePlatformSettings, useUpdatePlatformSettings } from "@/hooks/use-platform-settings";
import { friendlyMessage } from "@/lib/api";

const field =
  "w-full rounded-xl border border-stroke bg-app-elevated px-3 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:border-neon-pink/50 focus:outline-none disabled:opacity-60";
const label = "mb-1.5 block text-xs font-medium text-text-secondary";

export default function SettingsPage() {
  const { data, isLoading, isError, error } = usePlatformSettings();
  const update = useUpdatePlatformSettings();

  const [percent, setPercent] = useState("");
  const [gst, setGst] = useState("");
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);

  // Seed the inputs from the loaded values once they arrive.
  useEffect(() => {
    if (data) {
      setPercent(String(data.convenienceFeePercent));
      setGst(String(data.gstPercent));
    }
  }, [data]);

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    setSaved(false);
    const feeValue = Number(percent);
    const gstValue = Number(gst);
    const valid = (n: number) => Number.isFinite(n) && n >= 0 && n <= 100;
    if (!valid(feeValue) || !valid(gstValue)) {
      setErr("Enter a percentage between 0 and 100 for both fields.");
      return;
    }
    setErr("");
    update.mutate(
      { convenienceFeePercent: feeValue, gstPercent: gstValue },
      {
        onSuccess: () => {
          setSaved(true);
          setTimeout(() => setSaved(false), 2500);
        },
        onError: (e2) => setErr(friendlyMessage(e2)),
      },
    );
  };

  return (
    <div>
      <PageHeader
        title="Settings"
        icon={<SlidersHorizontal size={20} />}
        subtitle="Platform-wide configuration applied across every tenant and transaction"
      />

      {isLoading ? (
        <Card className="flex items-center gap-2 text-sm text-text-muted">
          <Loader2 size={16} className="animate-spin" /> Loading settings…
        </Card>
      ) : isError ? (
        <Card className="flex items-center gap-2 text-sm text-danger">
          <AlertCircle size={16} /> {friendlyMessage(error)}
        </Card>
      ) : (
        <Card className="max-w-xl">
          <form onSubmit={save} className="space-y-5">
            <div>
              <h2 className="text-base font-semibold text-text-primary">Convenience fee</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Charged on <span className="font-medium text-text-primary">every</span> ticket booking in the app, on
                top of the ticket price. The same rate applies to all events and transactions.
              </p>
            </div>

            <div className="max-w-[220px]">
              <label className={label}>Fee percentage</label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className={`${field} pr-9`}
                  value={percent}
                  onChange={(e) => setPercent(e.target.value)}
                  disabled={update.isPending}
                  placeholder="9"
                />
                <Percent size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted" />
              </div>
              <p className="mt-1.5 text-xs text-text-muted">
                Example: a ₹1,000 ticket at {percent || "9"}% adds ₹
                {(1000 * (Number(percent) || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}.
              </p>
            </div>

            <div className="border-t border-stroke pt-5">
              <h2 className="text-base font-semibold text-text-primary">GST</h2>
              <p className="mt-1 text-sm text-text-secondary">
                Goods &amp; Services Tax applied on <span className="font-medium text-text-primary">every</span> ticket
                booking, on top of the ticket price. Default is 18%.
              </p>
            </div>

            <div className="max-w-[220px]">
              <label className={label}>GST percentage</label>
              <div className="relative">
                <input
                  type="number"
                  min={0}
                  max={100}
                  step={0.5}
                  className={`${field} pr-9`}
                  value={gst}
                  onChange={(e) => setGst(e.target.value)}
                  disabled={update.isPending}
                  placeholder="18"
                />
                <Percent size={15} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted" />
              </div>
              <p className="mt-1.5 text-xs text-text-muted">
                Example: a ₹1,000 ticket at {gst || "18"}% adds ₹
                {(1000 * (Number(gst) || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}.
              </p>
            </div>

            {err && (
              <div className="flex items-center gap-2 rounded-xl border border-danger/30 bg-danger/[0.07] px-3 py-2 text-xs text-danger">
                <AlertCircle size={14} /> {err}
              </div>
            )}
            {saved && (
              <div className="flex items-center gap-2 rounded-xl border border-success/30 bg-success/[0.07] px-3 py-2 text-xs text-success">
                <Check size={14} /> Saved — the new fees now apply to all bookings.
              </div>
            )}

            <div className="flex justify-end">
              <ShimmerButton type="submit" disabled={update.isPending}>
                {update.isPending ? (
                  <>
                    <Loader2 size={15} className="animate-spin" /> Saving…
                  </>
                ) : (
                  <>
                    <Check size={15} /> Save changes
                  </>
                )}
              </ShimmerButton>
            </div>
          </form>
        </Card>
      )}
    </div>
  );
}
