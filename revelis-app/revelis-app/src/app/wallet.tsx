import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View, ScrollView, StyleSheet, Pressable, Dimensions, RefreshControl, ActivityIndicator, BackHandler } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import Animated, {
  FadeInDown,
  FadeOut,
  useSharedValue,
  useAnimatedStyle,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Stop, LinearGradient as SvgGradient } from 'react-native-svg';
import * as haptics from '@/lib/haptics';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Gift,
  TrendingUp,
  TrendingDown,
  History,
  RefreshCcw,
  Coins,
  X,
  Eye,
  EyeOff,
  Plus,
  CheckCircle2,
  ShieldCheck,
  ChevronLeft,
} from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, SafeAreaWrapper, GradientButton } from '@/components/ui';
import ShimmerBorder from '@/components/ui/ShimmerBorder';
import {
  PaymentErrorBanner,
  PaymentMethods,
  BankPicker,
  WalletPicker,
  CardDetailsSheet,
  PaymentMethodSheet,
  type MethodId,
  type PaymentMethod,
  type UpiApp,
} from '@/components/payments';
import { useWalletStore } from '@/stores/wallet.store';
import { useAuthStore } from '@/stores/auth.store';
import { WalletSkeleton } from '@/components/skeletons';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';
import { walletService } from '@/services';
import { RazorpayCustomProvider } from '@/lib/payments/razorpay.provider';
import { PaymentMethodRegistry } from '@/lib/payments/method.registry';
import {
  CTA_LABEL,
  TOPUP_METHOD_ROWS,
  hasSheet,
  mapUpiApps,
  walletLabel,
  withMethodStatus,
} from '@/lib/payments/methods.catalog';
import { usePaymentMethods } from '@/hooks/usePaymentMethods';
import type { NetbankingBank } from '@/services/api/payment-methods.api';
import { COINS_LABEL, formatCoins } from '@/lib/coins';
import * as rs from '@/lib/responsive';

const SCREEN_W = Dimensions.get('window').width;
const CARD_W = SCREEN_W - SCREEN_PADDING * 2;

const AMBER = '#F5A623';

// Balance-health ring geometry — large diameter, thin stroke.
const RING = 76;
const RING_W = 3;
const RING_R = (RING - RING_W) / 2;
const RING_C = 2 * Math.PI * RING_R;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// SVG <Stop> needs colour + opacity split out; the onboarding bar uses HOLO_SHIMMER.
const HOLO_STOPS = HOLO_SHIMMER.map((c, i) => {
  const offset = i / (HOLO_SHIMMER.length - 1);
  const m = c.match(/rgba?\(([^)]+)\)/);
  if (m) {
    const [r, g, b, a] = m[1].split(',').map((s) => s.trim());
    return { offset, color: `rgb(${r},${g},${b})`, opacity: a === undefined ? 1 : Number(a) };
  }
  return { offset, color: c, opacity: 1 };
});

type FilterId = 'all' | 'credits' | 'debits' | 'rewards';

const FILTERS: { id: FilterId; label: string; Icon: any }[] = [
  { id: 'all', label: 'All', Icon: Coins },
  { id: 'credits', label: 'Credits', Icon: ArrowDownLeft },
  { id: 'debits', label: 'Debits', Icon: ArrowUpRight },
  { id: 'rewards', label: 'Rewards', Icon: Gift },
];

// Per-transaction wallet top-up limits. The Add-Coins CTA reflects these live:
// below MIN it reads "Minimum ₹500", above MAX it reads "Maximum ₹10,000".
const MIN_ADD = 500;
const MAX_ADD = 10000;
const AMOUNT_PRESETS = [500, 1000, 2000, 5000];
const QUICK_ADD = [500, 1000, 2000];

interface TxRow {
  id: string;
  title: string;
  sub: string;
  amount: number; // signed: + credit, - debit
  type: string;
  createdAt: string;
}

interface TxGroup {
  label: string;
  items: TxRow[];
}

// Shared with checkout so a balance reads identically in both places. The old
// local version rounded to whole coins, which quietly misreported a balance
// carrying paise (a ₹423.60 refund showed as 424).

// "10:30 AM" style clock, used inside a row once its date is already grouped.
const formatTime = (iso: string) => {
  const d = new Date(iso);
  const h = d.getHours();
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = ((h + 11) % 12) + 1;
  return `${h12}:${String(d.getMinutes()).padStart(2, '0')} ${ampm}`;
};

// "Today" / "Yesterday" / "12 May" section header for the grouped tx list.
const dayLabel = (iso: string) => {
  const d = new Date(iso);
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (d.toDateString() === now.toDateString()) return 'Today';
  if (d.toDateString() === yesterday.toDateString()) return 'Yesterday';
  const withYear = d.getFullYear() !== now.getFullYear() ? ` ${d.getFullYear()}` : '';
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${withYear}`;
};

// Per-type icon + accent for the transaction row avatar.
const txMeta = (type: string) => {
  switch (type) {
    case 'credit':
      return { Icon: ArrowDownLeft, tint: COLORS.success };
    case 'refund':
      return { Icon: RefreshCcw, tint: COLORS.success };
    case 'cashback':
      return { Icon: Gift, tint: AMBER };
    case 'debit':
    default:
      return { Icon: ArrowUpRight, tint: COLORS.danger };
  }
};

// Animates a number from its previous value to `target` with an ease-out
// curve — used for the hero balance so it visibly "counts up" whenever it
// changes (first load, pull-to-refresh, or right after a successful recharge)
// instead of just popping to the new figure.
function useCountUp(target: number, duration = 700) {
  const [value, setValue] = useState(target);
  const prevTarget = useRef(target);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    const from = prevTarget.current;
    const to = target;
    if (from === to) return;
    prevTarget.current = to;

    const start = Date.now();
    const tick = () => {
      const elapsed = Date.now() - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setValue(Math.round(from + (to - from) * eased));
      if (t < 1) rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [target, duration]);

  return value;
}

type RechargeStage = 'idle' | 'creating' | 'awaiting' | 'verifying' | 'success' | 'error';

// "Awaiting" means something different per method — a UPI hand-off leaves the
// app entirely, a card doesn't. Saying "opening your UPI app" to someone paying
// by card reads as a bug.
const stageCaption = (stage: RechargeStage, method: MethodId | null) => {
  switch (stage) {
    case 'creating':
      return 'Creating your order…';
    case 'awaiting':
      if (method === 'upi') return 'Opening your UPI app — complete the payment there.';
      if (method === 'netbanking') return 'Opening your bank — complete the payment there.';
      if (method === 'wallet') return 'Opening your wallet — complete the payment there.';
      return 'Processing your card — this can take a few seconds.';
    case 'verifying':
      return 'Verifying your payment…';
    default:
      return null;
  }
};

/** Step 2's CTA copy: says what the button will do, or why it won't. */
const payCtaLabel = (payment: PaymentPicker, stage: RechargeStage, amount: string): string => {
  if (!payment.method) return 'Select payment method';
  if (!payment.ready) {
    switch (payment.method) {
      case 'card':
        return 'Add card details';
      case 'netbanking':
        return 'Select a bank';
      case 'wallet':
        return 'Select a wallet';
      default:
        return 'Select a UPI app';
    }
  }
  if (stage === 'error') return `Retry · ₹${amount}`;
  return `Pay now · ₹${amount}`;
};

/** Everything the method picker needs. Bundled because the state itself lives in
 *  WalletScreen (it's what `runRecharge` reads at pay time), while the controls
 *  render inside the takeover. */
interface PaymentPicker {
  upiApps: UpiApp[];
  upiAppsLoaded: boolean;
  /** `null` = nothing chosen yet. */
  method: MethodId | null;
  /** True when the chosen method has everything it needs to charge. */
  ready: boolean;
  upiApp: string;
  bank: string;
  wallet: string;
  /** The gateway's live netbanking + wallet lists. */
  banks: NetbankingBank[];
  wallets: string[];
  methodsLoading: boolean;
  onRetryMethods: () => void;
  /** Method rows, with the Card row already carrying any entered-card status. */
  methodRows: PaymentMethod[];
  cardComplete: boolean;
  onSelectUpi: (appId: string) => void;
  onSelectMethod: (id: MethodId) => void;
  onSelectBank: (code: string) => void;
  onSelectWallet: (code: string) => void;
}

/** 'amount' asks how much; 'method' asks how to pay. Never both at once. */
type AddCoinsStep = 'amount' | 'method';

interface AddCoinsScreenProps {
  visible: boolean;
  step: AddCoinsStep;
  /** Digits only, owned by WalletScreen — the card drawer bills the same figure. */
  amount: string;
  onChangeAmount: (next: string) => void;
  stage: RechargeStage;
  errorMessage: string | null;
  successAmount: number | null;
  bottomInset: number;
  payment: PaymentPicker;
  onClose: () => void;
  /** Amount step → method step. */
  onProceed: () => void;
  /** Method step → amount step. */
  onBack: () => void;
  onSubmit: (amount: number) => void;
  onDismissError: () => void;
}

// Full-screen "Add Coins" takeover, in two steps: how much, then how to pay.
//
// They're deliberately separate screens rather than one long scroll. Deciding an
// amount and choosing a payment method are unrelated decisions, and putting the
// method list under the keypad meant the amount — the thing being decided —
// scrolled away while a wall of options nobody had asked for yet sat below it.
// Step one is just the number and the presets; step two is just the methods,
// with the amount pinned at the top as a chip you can tap to go back.
//
// Amount entry is a real, native `TextInput` (number-pad keyboard) styled to
// read as the big hero figure — the OS keyboard is the single most reliable,
// fastest way to enter an arbitrary rupee amount (a hand-rolled on-screen digit
// grid is a common source of dropped/duplicate taps; the system keyboard doesn't
// have that problem). No KeyboardAvoidingView needed: everything above the
// sticky CTA bar lives in a ScrollView, exactly like event/checkout.tsx.
const AddCoinsScreen = React.memo(
  ({
    visible,
    step,
    amount,
    onChangeAmount,
    stage,
    errorMessage,
    successAmount,
    bottomInset,
    payment,
    onClose,
    onProceed,
    onBack,
    onSubmit,
    onDismissError,
  }: AddCoinsScreenProps) => {
    const bump = useSharedValue(1);
    const inputRef = useRef<TextInput>(null);

    const isBusy = stage === 'creating' || stage === 'awaiting' || stage === 'verifying';
    const amountNum = amount ? parseInt(amount, 10) : 0;
    const belowMin = amountNum > 0 && amountNum < MIN_ADD;
    const aboveMax = amountNum > MAX_ADD;
    // A valid single top-up sits within [MIN_ADD, MAX_ADD]; the CTA enforces it.
    const amountValid = amountNum >= MIN_ADD && amountNum <= MAX_ADD;
    const onAmountStep = step === 'amount';
    // Only ever true when a tap will really charge.
    const payReady = amountValid && !!payment.method && payment.ready;

    // Only steal focus on the amount step, and only for a fresh entry — not for
    // a quick-add chip that opened this straight on the method step.
    useEffect(() => {
      if (!visible || !onAmountStep || stage !== 'idle') return;
      const t = setTimeout(() => inputRef.current?.focus(), 260);
      return () => clearTimeout(t);
    }, [visible, onAmountStep, stage]);

    // Hardware back retraces the step order rather than dumping the user out of
    // the flow from the method step.
    useEffect(() => {
      if (!visible) return;
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (isBusy) return true;
        if (onAmountStep) onClose();
        else onBack();
        return true;
      });
      return () => sub.remove();
    }, [visible, isBusy, onAmountStep, onClose, onBack]);

    useEffect(() => {
      bump.value = withSequence(withTiming(1.05, { duration: 80 }), withTiming(1, { duration: 120 }));
    }, [amount]);

    const bumpStyle = useAnimatedStyle(() => ({ transform: [{ scale: bump.value }] }));

    if (!visible) return null;

    const handleTextChange = (val: string) => {
      const digitsOnly = val.replace(/[^0-9]/g, '');
      const normalized = digitsOnly.replace(/^0+(?=\d)/, '');
      onChangeAmount(normalized.slice(0, 7));
    };

    const pickPreset = (amt: number) => {
      haptics.tap();
      onChangeAmount(String(amt));
      inputRef.current?.focus();
    };

    // Step 1's CTA: no payment happens here, it only advances to the methods.
    const handleProceed = () => {
      // Out of range → the button already reads "Minimum ₹500" / "Maximum ₹10,000";
      // give a warning haptic and don't advance.
      if (!amountValid) {
        haptics.warning();
        return;
      }
      onProceed();
    };

    // Step 2's CTA. It's inert until a method is chosen AND has what it needs,
    // so a tap here can only ever be a real payment — never a validation error
    // for a form the user hasn't filled in yet.
    const handlePay = () => {
      if (isBusy || !amountValid || !payment.method || !payment.ready) return;
      onSubmit(amountNum);
    };

    return (
      <Animated.View
        entering={FadeInDown.duration(260)}
        exiting={FadeOut.duration(180)}
        style={styles.overlay}
      >
        <View style={styles.overlayHeader}>
          <Pressable
            onPress={() => {
              if (isBusy) return;
              if (onAmountStep) onClose();
              else onBack();
            }}
            disabled={isBusy}
            hitSlop={10}
            style={[styles.overlayCloseBtn, isBusy && { opacity: 0.35 }]}
            accessibilityRole="button"
            accessibilityLabel={onAmountStep ? 'Close add coins' : 'Back to amount'}
          >
            {onAmountStep ? (
              <X size={rs.ms(18)} color={COLORS.textPrimary} strokeWidth={2} />
            ) : (
              <ChevronLeft size={rs.ms(20)} color={COLORS.textPrimary} strokeWidth={2} />
            )}
          </Pressable>
          <Text style={styles.overlayTitle}>{onAmountStep ? 'Add Coins' : 'Payment'}</Text>
          <View style={{ width: rs.ms(36) }} />
        </View>

        {stage === 'success' ? (
          <View style={styles.successWrapFull}>
            <View style={styles.successIconRing}>
              <CheckCircle2 size={rs.ms(44)} color={COLORS.success} strokeWidth={1.75} />
            </View>
            <Text style={styles.successTitle}>₹{formatCoins(successAmount ?? 0)} Added</Text>
            <Text style={styles.successSub}>Your {COINS_LABEL} balance has been topped up.</Text>
          </View>
        ) : onAmountStep ? (
          /* ── Step 1: how much ─────────────────────────────────────────── */
          <>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.overlayScrollContent}
            >
              <Pressable
                style={styles.amountDisplayWrap}
                onPress={() => inputRef.current?.focus()}
                accessibilityRole="button"
                accessibilityLabel="Tap to edit amount"
              >
                <Text style={styles.amountCaption}>Tap to enter amount</Text>
                <Animated.View style={[styles.amountRow, bumpStyle]}>
                  <Text style={styles.amountPrefix}>₹</Text>
                  <TextInput
                    ref={inputRef}
                    style={styles.amountInput}
                    value={amount}
                    onChangeText={handleTextChange}
                    keyboardType="number-pad"
                    placeholder="0"
                    placeholderTextColor="rgba(255, 255, 255, 0.2)"
                    maxLength={7}
                    selectionColor={COLORS.neonPink}
                  />
                </Animated.View>
                <Text style={styles.amountHint}>
                  {belowMin || aboveMax
                    ? `Add between ₹${formatCoins(MIN_ADD)} and ₹${formatCoins(MAX_ADD)}`
                    : amountValid
                      ? `${formatCoins(amountNum)} ${COINS_LABEL}`
                      : '1 Coin = ₹1 · instant top-up'}
                </Text>
              </Pressable>

              <View style={styles.presetRow}>
                {AMOUNT_PRESETS.map((amt) => {
                  const isActive = amount === String(amt);
                  return (
                    <Pressable
                      key={amt}
                      onPress={() => pickPreset(amt)}
                      style={[styles.presetBtn, isActive && styles.presetBtnActive]}
                    >
                      <Text style={[styles.presetText, isActive && styles.presetTextActive]}>+₹{amt}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View style={styles.ctaBar}>
              <LinearGradient colors={['transparent', COLORS.appBlack]} style={styles.ctaFade} pointerEvents="none" />
              <View style={[styles.ctaContent, { paddingBottom: bottomInset + SPACING.md }]}>
                <GradientButton
                  title={
                    belowMin
                      ? `Minimum ₹${formatCoins(MIN_ADD)}`
                      : aboveMax
                        ? `Maximum ₹${formatCoins(MAX_ADD)}`
                        : `Proceed to pay ₹${amount || 0}`
                  }
                  onPress={handleProceed}
                  size="lg"
                  fullWidth
                  holo
                  shimmer
                  disabled={amountNum === 0}
                />
                <View style={styles.secureRow}>
                  <ShieldCheck size={rs.ms(12)} color={COLORS.success} />
                  <Text style={styles.secureText}>100% secure · encrypted payment</Text>
                </View>
              </View>
            </View>
          </>
        ) : (
          /* ── Step 2: how to pay ───────────────────────────────────────── */
          <>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.methodScrollContent}
            >
              {/* The amount stays on screen the whole time — it's what's being
                  authorised, and tapping it is the way back to change it. */}
              <Pressable
                style={styles.amountChip}
                onPress={() => !isBusy && onBack()}
                disabled={isBusy}
                accessibilityRole="button"
                accessibilityLabel={`Adding ₹${amount}. Tap to change the amount.`}
              >
                <View style={styles.amountChipIcon}>
                  <Coins size={rs.ms(16)} color={AMBER} strokeWidth={2.5} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.amountChipLabel}>Adding to wallet</Text>
                  <Text style={styles.amountChipValue}>
                    ₹{amount} · {formatCoins(amountNum)} {COINS_LABEL}
                  </Text>
                </View>
                {!isBusy && <Text style={styles.amountChipAction}>Change</Text>}
              </Pressable>

              {errorMessage && !isBusy && (
                <PaymentErrorBanner
                  message={errorMessage}
                  onRetry={() => amountValid && onSubmit(amountNum)}
                  onDismiss={onDismissError}
                />
              )}

              {isBusy ? (
                <View style={styles.busyPanel}>
                  <ActivityIndicator size="large" color={COLORS.textSecondary} />
                  <Text style={styles.stageText}>{stageCaption(stage, payment.method)}</Text>
                </View>
              ) : (
                /* Same picker, same registry, same SDK call as event checkout —
                   a top-up is just another Razorpay order. */
                <View>
                  <Text style={styles.payUsingTitle}>Pay using</Text>
                  <PaymentMethods
                    upiApps={payment.upiApps}
                    upiAppsLoaded={payment.upiAppsLoaded}
                    methods={payment.methodRows}
                    selected={payment.method}
                    selectedUpiApp={payment.upiApp}
                    onSelectUpi={payment.onSelectUpi}
                    onSelectMethod={payment.onSelectMethod}
                  />

                  {/* Nothing method-specific below the list: each method is
                      configured in its own sheet, opened by tapping its row, so
                      the CTA is never sitting under a form still to be filled. */}
                </View>
              )}
            </ScrollView>

            <View style={styles.ctaBar}>
              <LinearGradient colors={['transparent', COLORS.appBlack]} style={styles.ctaFade} pointerEvents="none" />
              <View style={[styles.ctaContent, { paddingBottom: bottomInset + SPACING.md }]}>
                {/* Inert (and un-shimmered) until a method is chosen and filled
                    in — a shimmering button reads as alive and invites the tap
                    it's about to refuse. */}
                <GradientButton
                  title={payCtaLabel(payment, stage, amount)}
                  onPress={handlePay}
                  size="lg"
                  fullWidth
                  holo={payReady}
                  shimmer={payReady}
                  loading={isBusy}
                  disabled={isBusy || !payReady}
                />
                <View style={styles.secureRow}>
                  <ShieldCheck size={rs.ms(12)} color={COLORS.success} />
                  <Text style={styles.secureText}>100% secure · encrypted payment</Text>
                </View>
              </View>
            </View>
          </>
        )}
      </Animated.View>
    );
  },
);

AddCoinsScreen.displayName = 'AddCoinsScreen';

export default function WalletScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Atomic selectors — see _layout.tsx. A bare store call re-renders this
  // 1.8k-line screen on every unrelated field change in the store.
  const user = useAuthStore((s) => s.user);
  const balance = useWalletStore((s) => s.balance);
  const transactions = useWalletStore((s) => s.transactions);
  const loadWallet = useWalletStore((s) => s.loadWallet);
  const isLoading = useWalletStore((s) => s.isLoading);
  const [filter, setFilter] = useState<FilterId>('all');
  const [showBalance, setShowBalance] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [showAddCoins, setShowAddCoins] = useState(false);
  const [addStep, setAddStep] = useState<AddCoinsStep>('amount');
  // Owned here, not in the takeover: the card drawer has to bill the figure the
  // user actually typed, and it renders outside AddCoinsScreen.
  const [addAmount, setAddAmount] = useState('');
  const [stage, setStage] = useState<RechargeStage>('idle');
  const [rechargeError, setRechargeError] = useState<string | null>(null);
  const [successAmount, setSuccessAmount] = useState<number | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Payment method state (mirrors event/checkout) ─────────────────────────
  // Nothing preselected — a method is chosen only because the user chose it.
  const [selectedMethod, setSelectedMethod] = useState<MethodId | null>(null);
  const [installedUpiApps, setInstalledUpiApps] = useState<UpiApp[]>([]);
  const [upiAppsLoaded, setUpiAppsLoaded] = useState(false);
  const [selectedUpiApp, setSelectedUpiApp] = useState('');
  // Start empty and adopt the gateway's first real option once the list lands —
  // a hardcoded default could name a bank/wallet this account doesn't accept.
  const [selectedBank, setSelectedBank] = useState('');
  const [selectedWallet, setSelectedWallet] = useState('');
  const {
    methods: supportedMethods,
    isLoading: methodsLoading,
    refetch: refetchMethods,
  } = usePaymentMethods();
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  // Which method's drawer is open, if any — two can never be open at once.
  const [openSheet, setOpenSheet] = useState<MethodId | null>(null);

  const scrollRef = useRef<ScrollView>(null);
  const [txSectionY, setTxSectionY] = useState(0);

  const paymentProvider = useMemo(() => new RazorpayCustomProvider(), []);
  const isBusy = stage === 'creating' || stage === 'awaiting' || stage === 'verifying';

  useEffect(() => {
    if (user) loadWallet(user.id);
  }, [user]);

  // Whatever UPI apps the device actually has. Nothing is preselected and no
  // method is switched to on the user's behalf — with no UPI apps the picker
  // says so and the other methods are right there.
  useEffect(() => {
    let active = true;
    paymentProvider.getInstalledUpiApps().then((apps) => {
      if (!active) return;
      setInstalledUpiApps(mapUpiApps(apps));
      setUpiAppsLoaded(true);
    });
    return () => { active = false; };
  }, [paymentProvider]);

  useEffect(() => () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
  }, []);

  const cardDigits = cardNumber.replace(/\s+/g, '');
  const cardComplete =
    cardDigits.length >= 12 &&
    /^\d{2}\/\d{2}$/.test(cardExpiry) &&
    cardCvv.length >= 3 &&
    cardName.trim().length > 0;
  const cardLast4 = cardDigits.slice(-4);

  const showSkeleton = useDelayedLoading(isLoading && transactions.length === 0);

  const coins = balance;
  const displayCoins = useCountUp(coins);

  const txData: TxRow[] = useMemo(
    () =>
      transactions.map((tx) => ({
        id: tx.id,
        title: tx.description,
        sub: tx.relatedBookingId ? `Booking #${tx.relatedBookingId.slice(0, 8)}` : 'Wallet',
        amount: tx.type === 'debit' ? -Math.abs(tx.amount) : Math.abs(tx.amount),
        type: tx.type,
        createdAt: tx.createdAt,
      })),
    [transactions],
  );

  const { added, spent, health } = useMemo(() => {
    const a = txData.filter((t) => t.amount > 0).reduce((s, t) => s + t.amount, 0);
    const s = txData.filter((t) => t.amount < 0).reduce((sum, t) => sum + Math.abs(t.amount), 0);
    const h = a > 0 ? Math.max(1, Math.min(99, Math.round((a / (a + s)) * 100))) : 0;
    return { added: a, spent: s, health: h };
  }, [txData]);

  const filtered = useMemo(() => {
    if (filter === 'credits') return txData.filter((t) => t.type === 'credit' || t.type === 'refund');
    if (filter === 'debits') return txData.filter((t) => t.type === 'debit');
    if (filter === 'rewards') return txData.filter((t) => t.type === 'cashback');
    return txData;
  }, [txData, filter]);

  // Groups consecutive same-day rows under one "Today / Yesterday / 12 May"
  // header — the list is already newest-first, so this never re-sorts.
  const grouped = useMemo(() => {
    const groups: TxGroup[] = [];
    for (const tx of filtered) {
      const label = dayLabel(tx.createdAt);
      const last = groups[groups.length - 1];
      if (last && last.label === label) last.items.push(tx);
      else groups.push({ label, items: [tx] });
    }
    return groups;
  }, [filtered]);

  const tap = () => haptics.tap();

  const onRefresh = async () => {
    if (!user) return;
    setRefreshing(true);
    haptics.tap();
    try {
      await loadWallet(user.id);
    } finally {
      setRefreshing(false);
    }
  };

  const jumpToTransactions = () => {
    tap();
    scrollRef.current?.scrollTo({ y: Math.max(0, txSectionY - SPACING.lg), animated: true });
  };

  // The gateway has already taken the money by the time we call verify, so a
  // transient failure here must not be reported as "payment failed" — that
  // invites the user to pay a second time. Retry instead: the server's verify is
  // idempotent (it locks the recharge row and no-ops once completed), so a
  // replay can only ever credit once. A 4xx is the server's final answer.
  const verifyRechargeWithRetry = async (
    payload: { razorpayOrderId: string; razorpayPaymentId: string; razorpaySignature: string },
    attempt = 1,
  ): Promise<void> => {
    try {
      await walletService.verifyRecharge(payload);
    } catch (err: any) {
      const retryable = !err?.status || err.status >= 500;
      if (retryable && attempt < 3) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 2000));
        return verifyRechargeWithRetry(payload, attempt + 1);
      }
      throw err;
    }
  };

  const runRecharge = async (amount: number) => {
    // Safety net for every entry point (incl. quick-add): enforce the per-txn range.
    if (amount < MIN_ADD || amount > MAX_ADD) {
      setStage('error');
      setRechargeError(`You can add between ₹${formatCoins(MIN_ADD)} and ₹${formatCoins(MAX_ADD)} at a time.`);
      return;
    }

    // Belt and braces: the CTA is inert until a method is chosen, so this is
    // unreachable from the UI — but it keeps the null out of the registry.
    if (!selectedMethod) {
      setStage('error');
      setRechargeError('Choose a payment method to continue.');
      return;
    }

    const methodConfig = PaymentMethodRegistry.get(selectedMethod);
    if (!methodConfig) {
      setStage('error');
      setRechargeError('This payment method is unavailable right now.');
      return;
    }

    // The same inputs shape the registry validates at checkout, so a method's
    // rules are written once and enforced identically on both surfaces.
    const inputs = {
      installedUpiApps,
      selectedUpiApp,
      cardNumber,
      cardExpiry,
      cardCvv,
      cardName,
      selectedBank,
      selectedWallet,
    };

    const validationError = methodConfig.validate(inputs);
    if (validationError) {
      setStage('error');
      setRechargeError(validationError);
      haptics.warning();
      return;
    }

    setRechargeError(null);
    setStage('creating');
    // Flips the moment the gateway reports success — from here on the user has
    // genuinely been charged, and the failure copy has to say so.
    let charged = false;
    try {
      const order = await walletService.createRechargeOrder(amount);
      setStage('awaiting');

      // `order.amount` is in rupees (the backend creates the Razorpay order from
      // its own minor-unit conversion and echoes the major-unit figure back), so
      // it has to be converted here. Checkout's order is already in paise — the
      // two endpoints genuinely differ; don't "fix" this to match.
      const params: any = {
        key: order.keyId,
        amount: order.amount * 100,
        currency: order.currency,
        orderId: order.razorpayOrderId,
        name: 'Revelis Coins Wallet',
        description: `Add ${order.amount} Coins`,
        prefill: {
          name: user?.name,
          email:
            user?.email ||
            (user?.phone
              ? `${String(user.phone).replace(/\D/g, '')}@users.revelis.app`
              : 'guest@users.revelis.app'),
          contact: String(user?.phone || '').replace(/\D/g, ''),
        },
        // Method + its payload (UPI package / card / bank / wallet) come from the
        // registry. The old code hardcoded `method: 'upi'` and fell back to
        // GPay's package when no app was found — the SDK validates the package
        // against its OWN discovered list and rejects anything else, so that
        // fallback could only ever fail on a device without GPay.
        ...methodConfig.buildPayload(inputs, order),
      };

      const sig = await paymentProvider.executePayment(params);
      charged = true;
      setStage('verifying');
      await verifyRechargeWithRetry({
        razorpayOrderId: sig.razorpay_order_id,
        razorpayPaymentId: sig.razorpay_payment_id,
        razorpaySignature: sig.razorpay_signature,
      });

      if (user) await loadWallet(user.id);

      setSuccessAmount(amount);
      setStage('success');
      haptics.success();

      closeTimerRef.current = setTimeout(() => {
        setShowAddCoins(false);
        setAddStep('amount');
        setStage('idle');
        setSuccessAmount(null);
      }, 1600);
    } catch (err: any) {
      setStage('error');
      setRechargeError(
        charged
          ? // Never say "failed, try again" to someone who has already been
            // charged — that's how a user pays twice for one top-up.
            "We've received your payment but couldn't add your coins just yet. " +
              'They will appear in your balance shortly — please don\'t pay again.'
          : err?.description || err?.message || 'Payment failed. Please try again.',
      );
      haptics.error();
    }
  };

  // Memoised so the memoised takeover actually stays memoised — an inline object
  // would be a new prop identity on every parent render (the hero balance
  // counts up frame by frame), re-rendering the amount TextInput each time.
  // Mirrors each method's registry validation, asked BEFORE the tap rather than
  // after it — the difference between an inert button and an error message.
  const methodReady = useMemo(() => {
    switch (selectedMethod) {
      case 'upi':
        return !!selectedUpiApp;
      case 'card':
        return cardComplete;
      case 'netbanking':
        return !!selectedBank;
      case 'wallet':
        return !!selectedWallet;
      default:
        return false; // nothing chosen
    }
  }, [selectedMethod, selectedUpiApp, cardComplete, selectedBank, selectedWallet]);

  const payment: PaymentPicker = useMemo(
    () => ({
      upiApps: installedUpiApps,
      upiAppsLoaded,
      method: selectedMethod,
      ready: methodReady,
      upiApp: selectedUpiApp,
      bank: selectedBank,
      wallet: selectedWallet,
      banks: supportedMethods.netbanking,
      wallets: supportedMethods.wallets,
      methodsLoading,
      onRetryMethods: refetchMethods,
      methodRows: withMethodStatus(TOPUP_METHOD_ROWS, {
        cardLast4: cardComplete ? cardLast4 : undefined,
        bankName: supportedMethods.netbanking.find((b) => b.code === selectedBank)?.name,
        walletName: selectedWallet ? walletLabel(selectedWallet) : undefined,
      }),
      cardComplete,
      onSelectUpi: (appId: string) => {
        setSelectedMethod('upi');
        setSelectedUpiApp(appId);
      },
      onSelectMethod: (id: MethodId) => {
        setSelectedMethod(id);
        // Tapping a method IS the request to configure it, so its drawer opens
        // here and nowhere else — including to change an existing selection.
        if (hasSheet(id)) setOpenSheet(id);
      },
      onSelectBank: setSelectedBank,
      onSelectWallet: setSelectedWallet,
    }),
    [
      installedUpiApps,
      upiAppsLoaded,
      selectedMethod,
      methodReady,
      selectedUpiApp,
      selectedBank,
      selectedWallet,
      supportedMethods,
      methodsLoading,
      refetchMethods,
      cardComplete,
      cardLast4,
    ],
  );

  // A drawer's own CTA charges — close it first so ours never sits on top of
  // the SDK's screen.
  const payFromSheet = () => {
    setOpenSheet(null);
    const amt = parseInt(addAmount, 10);
    if (amt > 0) runRecharge(amt);
  };

  const openAddCoins = (amount: string) => {
    tap();
    setAddAmount(amount);
    setAddStep('amount');
    setShowAddCoins(true);
  };

  // A quick-add chip IS the amount decision, so it skips step 1 and lands
  // straight on the methods. It no longer fires a payment on its own: there's a
  // method to choose first, and the old one-tap version silently assumed UPI.
  const handleQuickAdd = (amount: number) => {
    if (isBusy) return;
    haptics.tap();
    setAddAmount(String(amount));
    setRechargeError(null);
    setStage('idle');
    setAddStep('method');
    setShowAddCoins(true);
  };

  const handleClose = () => {
    if (isBusy) return;
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    setShowAddCoins(false);
    setAddStep('amount');
    setStage('idle');
    setRechargeError(null);
  };

  let rowIndex = 0;

  return (
    <SafeAreaWrapper>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <GlassBackButton onPress={() => router.back()} />
          <Text style={styles.headerTitle}>Wallet</Text>
        </View>
        <Pressable
          style={styles.iconBtn}
          onPress={jumpToTransactions}
          accessibilityRole="button"
          accessibilityLabel="Jump to transaction history"
        >
          <History size={rs.ms(18)} color={COLORS.textPrimary} strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + SPACING.xxl }]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={COLORS.textSecondary}
            colors={[COLORS.neonPink]}
            progressBackgroundColor={COLORS.glassCard}
          />
        }
      >
        {showSkeleton ? (
          <WalletSkeleton rows={5} />
        ) : (
          <>
            <View style={styles.heroWrap}>
              <LinearGradient
                colors={['rgba(163,92,255,0.22)', 'rgba(0,0,0,0)']}
                style={styles.heroGlow}
                pointerEvents="none"
              />
              <Animated.View entering={FadeInDown.duration(400)}>
                <ShimmerBorder
                  borderRadius={24}
                  innerColor={COLORS.appBlack}
                  borderWidth={3}
                  colors={HOLO_SHIMMER}
                  spinDuration={4800}
                  style={{ width: CARD_W }}
                >
                  <View style={styles.hero}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.heroLabelRow}>
                        <Text style={styles.heroLabel}>REV COINS</Text>
                        <Pressable
                          onPress={() => {
                            haptics.tap();
                            setShowBalance((v) => !v);
                          }}
                          hitSlop={10}
                          accessibilityRole="button"
                          accessibilityLabel={showBalance ? 'Hide balance' : 'Show balance'}
                        >
                          {showBalance ? (
                            <Eye size={rs.ms(13)} color={COLORS.textSecondary} strokeWidth={2} />
                          ) : (
                            <EyeOff size={rs.ms(13)} color={COLORS.textSecondary} strokeWidth={2} />
                          )}
                        </Pressable>
                      </View>
                      <Text style={styles.heroAmount}>
                        {showBalance ? formatCoins(displayCoins) : '••••••'}
                      </Text>
                      <Text style={styles.heroSub}>Available Balance</Text>
                    </View>
                    <GradientButton
                      title={isBusy ? 'Processing…' : 'Add Coins'}
                      onPress={() => openAddCoins('')}
                      size="md"
                      disabled={isBusy}
                    />
                  </View>
                </ShimmerBorder>
              </Animated.View>
            </View>

            {/* Quick Add — one-tap top-ups for the amounts people reach for most. */}
            <Animated.View entering={FadeInDown.delay(60).duration(400)} style={styles.quickAddSection}>
              <Text style={styles.sectionLabel}>QUICK ADD</Text>
              <View style={styles.quickAddRow}>
                {QUICK_ADD.map((amt) => (
                  <Pressable
                    key={amt}
                    disabled={isBusy}
                    onPress={() => handleQuickAdd(amt)}
                    style={[styles.quickChip, isBusy && styles.quickChipDisabled]}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${amt} coins instantly`}
                  >
                    <Plus size={rs.ms(12)} color={COLORS.textPrimary} strokeWidth={2.5} />
                    <Text style={styles.quickChipText}>₹{amt}</Text>
                  </Pressable>
                ))}
                <Pressable
                  disabled={isBusy}
                  onPress={() => openAddCoins('')}
                  style={[styles.quickChip, styles.quickChipCustom, isBusy && styles.quickChipDisabled]}
                  accessibilityRole="button"
                  accessibilityLabel="Add a custom amount of coins"
                >
                  <Text style={styles.quickChipText}>Custom</Text>
                </Pressable>
              </View>
            </Animated.View>

            {/* This month stats */}
            <Animated.View entering={FadeInDown.delay(100).duration(400)} style={styles.statsCard}>
              <Text style={styles.statsLabel}>THIS MONTH</Text>
              <View style={styles.statsRow}>
                <View style={styles.statsLeft}>
                  <View style={styles.statLine}>
                    <TrendingUp size={rs.ms(16)} color={COLORS.success} strokeWidth={2.5} />
                    <Text style={styles.statText}>Added</Text>
                    <Text style={[styles.statValue, { color: COLORS.success }]}>+{formatCoins(added)}</Text>
                  </View>
                  <View style={styles.statLine}>
                    <TrendingDown size={rs.ms(16)} color={COLORS.danger} strokeWidth={2.5} />
                    <Text style={styles.statText}>Spent</Text>
                    <Text style={[styles.statValue, { color: COLORS.danger }]}>-{formatCoins(spent)}</Text>
                  </View>
                </View>

                <View style={styles.statsRight}>
                  <View style={styles.healthTextCol}>
                    <Text style={styles.healthTitle}>Balance Health</Text>
                    <Text style={styles.healthSub}>{health >= 70 ? 'Great going!' : 'Keep it up!'}</Text>
                  </View>
                  <View style={styles.ringWrap}>
                    <Svg width={RING} height={RING}>
                      <Defs>
                        <SvgGradient id="healthGrad" x1="0" y1="0" x2="1" y2="0">
                          {HOLO_STOPS.map((s) => (
                            <Stop key={s.offset} offset={s.offset} stopColor={s.color} stopOpacity={s.opacity} />
                          ))}
                        </SvgGradient>
                      </Defs>
                      <Circle
                        cx={RING / 2}
                        cy={RING / 2}
                        r={RING_R}
                        stroke="rgba(255,255,255,0.12)"
                        strokeWidth={RING_W}
                        fill="none"
                      />
                      <Circle
                        cx={RING / 2}
                        cy={RING / 2}
                        r={RING_R}
                        stroke="url(#healthGrad)"
                        strokeWidth={RING_W}
                        fill="none"
                        strokeDasharray={RING_C}
                        strokeDashoffset={RING_C * (1 - health / 100)}
                        strokeLinecap="round"
                        transform={`rotate(-90 ${RING / 2} ${RING / 2})`}
                      />
                    </Svg>
                    <Text style={styles.ringText}>{health}%</Text>
                  </View>
                </View>
              </View>
            </Animated.View>

            {/* Transactions */}
            <View
              style={styles.txHeader}
              onLayout={(e) => setTxSectionY(e.nativeEvent.layout.y)}
            >
              <Text style={styles.sectionLabel}>TRANSACTIONS</Text>
              <Pressable onPress={tap} accessibilityRole="button" accessibilityLabel="View all transactions">
                <Text style={styles.viewAll}>View All</Text>
              </Pressable>
            </View>

            {/* Filter chips — active = holo shimmer border over the same dark bg */}
            <View style={styles.filterRow}>
              {FILTERS.map((f) => {
                const active = filter === f.id;
                const onPress = () => {
                  haptics.tap();
                  setFilter(f.id);
                };
                const inner = (
                  <Pressable
                    onPress={onPress}
                    style={styles.chipContent}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={f.label}
                  >
                    <f.Icon size={rs.ms(13)} color={active ? COLORS.white : COLORS.textSecondary} strokeWidth={2.5} />
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>{f.label}</Text>
                  </Pressable>
                );

                if (active) {
                  return (
                    <ShimmerBorder
                      key={f.id}
                      borderRadius={999}
                      borderWidth={1.5}
                      innerColor={COLORS.glassCard}
                      colors={HOLO_SHIMMER}
                      spinDuration={4800}
                      innerStyle={styles.chipShimmerInner}
                    >
                      {inner}
                    </ShimmerBorder>
                  );
                }
                return (
                  <View key={f.id} style={styles.chip}>
                    {inner}
                  </View>
                );
              })}
            </View>

            {filtered.length === 0 ? (
              <View style={styles.emptyState}>
                <Coins size={rs.ms(32)} color={COLORS.mutedText} strokeWidth={1.5} style={{ marginBottom: rs.ms(8) }} />
                <Text style={styles.emptyText}>
                  {txData.length === 0 ? 'No transactions yet' : `No ${filter} transactions`}
                </Text>
                {txData.length === 0 && (
                  <Pressable
                    onPress={() => openAddCoins('')}
                    style={styles.emptyCta}
                    accessibilityRole="button"
                    accessibilityLabel="Add coins to get started"
                  >
                    <Text style={styles.emptyCtaText}>Add your first coins</Text>
                  </Pressable>
                )}
              </View>
            ) : (
              grouped.map((group) => (
                <View key={group.label}>
                  <Text style={styles.dateGroupLabel}>{group.label}</Text>
                  {group.items.map((tx) => {
                    const isCredit = tx.amount >= 0;
                    const meta = txMeta(tx.type);
                    const i = rowIndex++;
                    return (
                      <Animated.View
                        key={tx.id}
                        entering={FadeInDown.delay(80 + i * 40).duration(300)}
                        style={styles.txCard}
                      >
                        <View style={[styles.txIcon, { backgroundColor: `${meta.tint}1F` }]}>
                          <meta.Icon size={rs.ms(18)} color={meta.tint} strokeWidth={2.5} />
                        </View>
                        <View style={styles.txInfo}>
                          <Text style={styles.txTitle} numberOfLines={1}>{tx.title}</Text>
                          <Text style={styles.txSub} numberOfLines={1}>{tx.sub}</Text>
                        </View>
                        <View style={styles.txAmountCol}>
                          <Text style={[styles.txAmount, { color: isCredit ? COLORS.success : COLORS.textPrimary }]}>
                            {isCredit ? '+' : '-'}{formatCoins(tx.amount)}
                          </Text>
                          <Text style={styles.txWhen}>{formatTime(tx.createdAt)}</Text>
                        </View>
                      </Animated.View>
                    );
                  })}
                </View>
              ))
            )}
          </>
        )}
      </ScrollView>

      <AddCoinsScreen
        visible={showAddCoins}
        step={addStep}
        amount={addAmount}
        onChangeAmount={setAddAmount}
        stage={stage}
        errorMessage={rechargeError}
        successAmount={successAmount}
        bottomInset={insets.bottom}
        payment={payment}
        onClose={handleClose}
        onProceed={() => setAddStep('method')}
        onBack={() => {
          // Leaving the method step abandons the failed attempt it belonged to;
          // the stale banner would otherwise still be there on the way back in.
          setRechargeError(null);
          setStage('idle');
          setAddStep('amount');
        }}
        onSubmit={runRecharge}
        onDismissError={() => {
          setStage('idle');
          setRechargeError(null);
        }}
      />

      {/* The same drawers as event checkout, all driving the same runRecharge as
          the step-2 CTA — there is no separate payment path per method. */}
      <CardDetailsSheet
        visible={openSheet === 'card'}
        onClose={() => setOpenSheet(null)}
        cardNumber={cardNumber}
        onChangeCardNumber={setCardNumber}
        cardExpiry={cardExpiry}
        onChangeCardExpiry={setCardExpiry}
        cardCvv={cardCvv}
        onChangeCardCvv={setCardCvv}
        cardName={cardName}
        onChangeCardName={setCardName}
        amountLabel={`₹${addAmount || 0}`}
        ctaLabel={CTA_LABEL.card}
        busy={isBusy}
        onPay={payFromSheet}
      />

      <PaymentMethodSheet
        visible={openSheet === 'netbanking'}
        onClose={() => setOpenSheet(null)}
        title="Net Banking"
        amountLabel={`₹${addAmount || 0}`}
        ctaLabel={CTA_LABEL.netbanking}
        canPay={!!selectedBank}
        busy={isBusy}
        onPay={payFromSheet}
        footnote="You'll finish the payment on your bank's own page."
      >
        <BankPicker
          banks={supportedMethods.netbanking}
          loading={methodsLoading}
          onRetry={refetchMethods}
          selected={selectedBank}
          onSelect={setSelectedBank}
        />
      </PaymentMethodSheet>

      <PaymentMethodSheet
        visible={openSheet === 'wallet'}
        onClose={() => setOpenSheet(null)}
        title="Wallets"
        amountLabel={`₹${addAmount || 0}`}
        ctaLabel={CTA_LABEL.wallet}
        canPay={!!selectedWallet}
        busy={isBusy}
        onPay={payFromSheet}
        snapPercent={60}
      >
        <WalletPicker
          wallets={supportedMethods.wallets}
          loading={methodsLoading}
          selected={selectedWallet}
          onSelect={setSelectedWallet}
        />
      </PaymentMethodSheet>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  headerTitle: {
    ...TYPOGRAPHY.body,
    fontSize: rs.fs(17),
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  iconBtn: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(12),
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
  },

  // Hero — dark bg, fills the ShimmerBorder's inner area; balance left, CTA right.
  heroWrap: {
    position: 'relative',
  },
  heroGlow: {
    position: 'absolute',
    top: rs.ms(-36),
    left: rs.ms(-16),
    right: rs.ms(-16),
    height: rs.ms(140),
    borderRadius: rs.ms(100),
  },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: rs.ms(22),
    backgroundColor: COLORS.appBlack,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.xl,
    gap: SPACING.md,
  },
  heroLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  heroLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  heroAmount: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(40),
    fontWeight: '800',
    color: COLORS.textPrimary,
    marginTop: rs.ms(2),
  },
  heroSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginTop: rs.ms(2),
  },

  // Quick Add
  quickAddSection: {
    marginTop: SPACING.lg,
  },
  quickAddRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.sm,
  },
  quickChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(9),
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  quickChipCustom: {
    borderColor: COLORS.brightStroke,
  },
  quickChipDisabled: {
    opacity: 0.4,
  },
  quickChipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },

  // Stats
  statsCard: {
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    padding: SPACING.lg,
    marginTop: SPACING.lg,
  },
  statsLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
    letterSpacing: 1.5,
    fontWeight: '700',
    marginBottom: SPACING.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statsLeft: {
    gap: SPACING.sm,
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
  },
  statText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  statValue: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    marginLeft: rs.ms(2),
  },
  statsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  healthTextCol: {
    alignItems: 'flex-end',
  },
  healthTitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  healthSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  ringWrap: {
    width: RING,
    height: RING,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    position: 'absolute',
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '700',
    color: COLORS.textPrimary,
  },

  // Transactions
  txHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: SPACING.xl,
    marginBottom: SPACING.md,
  },
  sectionLabel: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
    letterSpacing: 1.5,
    fontWeight: '700',
  },
  viewAll: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '700',
    textDecorationLine: 'underline',
  },
  filterRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginBottom: SPACING.lg,
  },
  // Inactive shell: dark pill with a hairline border.
  chip: {
    borderRadius: rs.ms(999),
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  // Active inner (inside the holo ShimmerBorder) — same dark bg, pill-shaped.
  chipShimmerInner: {
    borderRadius: rs.ms(999),
  },
  // Shared row content (icon + label) for both states.
  chipContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(5),
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(7),
  },
  chipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  chipTextActive: {
    color: COLORS.white,
  },
  dateGroupLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    fontWeight: '700',
    marginBottom: SPACING.sm,
    marginTop: SPACING.xs,
  },
  txCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.card,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    marginBottom: SPACING.sm,
  },
  txIcon: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: rs.ms(20),
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.md,
  },
  txInfo: {
    flex: 1,
    marginRight: SPACING.md,
  },
  txTitle: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  txSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  txAmountCol: {
    alignItems: 'flex-end',
  },
  txAmount: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '800',
  },
  txWhen: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
    fontSize: rs.fs(11),
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.xxl,
    opacity: 0.9,
  },
  emptyText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  emptyCta: {
    marginTop: SPACING.lg,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: COLORS.brightStroke,
  },
  emptyCtaText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textPrimary,
    fontWeight: '700',
  },

  // Add Coins — full-screen takeover
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.appBlack,
    paddingHorizontal: SCREEN_PADDING,
    zIndex: 50,
  },
  overlayHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    height: rs.ms(56),
  },
  overlayCloseBtn: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(12),
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  overlayTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: COLORS.textPrimary,
  },
  overlayScrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    gap: SPACING.xl,
    paddingBottom: SPACING.xl,
  },
  amountDisplayWrap: {
    alignItems: 'center',
  },
  amountCaption: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
  },
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountPrefix: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(44),
    fontWeight: '800',
    color: COLORS.textSecondary,
    marginRight: rs.ms(2),
  },
  amountInput: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(56),
    fontWeight: '800',
    color: COLORS.textPrimary,
    letterSpacing: 0.5,
    padding: 0,
    minWidth: rs.ms(40),
  },
  amountHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },
  busyPanel: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.lg,
    paddingVertical: SPACING.xxl,
  },
  stageText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    textAlign: 'center',
    paddingHorizontal: SPACING.xl,
  },
  // Step 2 starts at the top rather than centring like the amount step — it's a
  // list, and a centred list jumps as methods expand their subforms.
  methodScrollContent: {
    flexGrow: 1,
    gap: SPACING.lg,
    paddingTop: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  amountChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    padding: SPACING.lg,
    borderRadius: RADIUS.card - 6,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  amountChipIcon: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(12),
    backgroundColor: 'rgba(245,166,35,0.14)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  amountChipLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
  },
  amountChipValue: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginTop: rs.ms(1),
  },
  amountChipAction: {
    ...TYPOGRAPHY.caption,
    color: COLORS.neonPink,
    fontWeight: '700',
  },
  payUsingTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
    marginBottom: SPACING.md,
  },
  presetRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    justifyContent: 'space-between',
  },
  presetBtn: {
    flex: 1,
    height: rs.ms(38),
    borderRadius: rs.ms(12),
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    alignItems: 'center',
    justifyContent: 'center',
  },
  presetBtnActive: {
    borderColor: COLORS.neonPink,
    backgroundColor: 'rgba(255,0,128,0.1)',
  },
  presetText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(13),
    color: COLORS.textSecondary,
  },
  presetTextActive: {
    color: COLORS.neonPink,
    fontWeight: '700',
  },
  ctaBar: {
    position: 'relative',
  },
  ctaFade: {
    position: 'absolute',
    top: rs.ms(-32),
    left: 0,
    right: 0,
    height: rs.ms(32),
  },
  ctaContent: {
    paddingTop: SPACING.md,
  },
  secureRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.xs,
    marginTop: SPACING.md,
  },
  secureText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
  },
  successWrapFull: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: SPACING.xl,
  },
  successIconRing: {
    width: rs.ms(88),
    height: rs.ms(88),
    borderRadius: rs.ms(44),
    backgroundColor: 'rgba(50,232,117,0.12)',
    borderWidth: 1,
    borderColor: 'rgba(50,232,117,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.xl,
  },
  successTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(24),
    color: COLORS.textPrimary,
  },
  successSub: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
});
