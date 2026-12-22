import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { View, ScrollView, StyleSheet, LayoutChangeEvent, Pressable } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { FadeInDown } from 'react-native-reanimated';
import * as haptics from '@/lib/haptics';
import { Mail } from 'lucide-react-native';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING, HEADER_HEIGHT } from '@/constants/layout';
import { ScreenHeader } from '@/components/ui';
import {
  OrderSummaryCard,
  TicketLineItems,
  BillBreakdown,
  PaymentMethods,
  BankPicker,
  WalletPicker,
  CardDetailsSheet,
  PaymentMethodSheet,
  TrustBadges,
  PayBar,
  PaymentErrorToast,
  CoinsPanel,
  type MethodId,
  type UpiApp,
  type BillRow,
} from '@/components/payments';
import { useBookingStore } from '@/stores/booking.store';
import { useEvent } from '@/features/events';
import { usePlatformConfig } from '@/hooks/usePlatformConfig';
import { usePaymentMethods } from '@/hooks/usePaymentMethods';
import { computeConvenienceFee, computeGst } from '@/services/api/config.api';
import { useWalletStore } from '@/stores/wallet.store';
import { useAuthStore } from '@/stores/auth.store';
import { eventService, paymentService, ticketService } from '@/services';
import type { PassType } from '@/types';

// ── Payment Layer Imports ──────────────────────────────────────────────────
import { PaymentState } from '@/lib/payments/state.machine';
import { PaymentMethodRegistry } from '@/lib/payments/method.registry';
import {
  CHECKOUT_METHOD_ROWS,
  CTA_LABEL,
  hasSheet,
  mapUpiApps,
  walletLabel,
  withMethodStatus,
} from '@/lib/payments/methods.catalog';
import { RazorpayCustomProvider } from '@/lib/payments/razorpay.provider';
import { PaymentRecoveryService, type PaymentSession } from '@/lib/payments/recovery.service';
import { armCelebration } from '@/lib/celebration';
import { COINS_LABEL, coinsForAmount, formatCoins, hasEnoughCoins } from '@/lib/coins';
import * as rs from '@/lib/responsive';

// There is no static UPI app list on purpose. The apps shown are the ones the
// device reports as installed (via the Razorpay SDK), so we never advertise an
// app the user doesn't have or invent a logo for one.

// The method tables, CTA labels and UPI-app mapping live in
// lib/payments/methods.catalog so this screen and wallet top-up can never drift.

const getCtaLabel = (state: PaymentState, method: MethodId): string => {
  switch (state) {
    case PaymentState.CREATING_ORDER:
      return 'Creating booking...';
    case PaymentState.WAITING_FOR_PAYMENT_APP:
      return 'Waiting for payment app...';
    case PaymentState.PAYMENT_IN_PROGRESS:
      return 'Processing payment...';
    case PaymentState.VERIFYING_PAYMENT:
      return 'Confirming your ticket...';
    default:
      return CTA_LABEL[method];
  }
};

export default function ExpressCheckoutScreen() {
  const { eventId } = useLocalSearchParams<{ eventId: string }>();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  // Atomic selectors — this screen must not re-render mid-payment because an
  // unrelated field elsewhere in these stores changed.
  const selectedPasses = useBookingStore((s) => s.selectedPasses);
  const setPaymentMethod = useBookingStore((s) => s.setPaymentMethod);
  const createBooking = useBookingStore((s) => s.createBooking);
  const selectedDate = useBookingStore((s) => s.selectedDate);
  const selectedDateId = useBookingStore((s) => s.selectedDateId);
  const { data: currentEvent } = useEvent(eventId);
  const walletBalance = useWalletStore((s) => s.balance);
  const loadWallet = useWalletStore((s) => s.loadWallet);
  const walletLoading = useWalletStore((s) => s.isLoading);
  const user = useAuthStore((s) => s.user);

  // ── UI state ──────────────────────────────────────────────────────────────
  // Nothing is preselected. A method arrives chosen only because the user chose
  // it — a default (this used to be 'upi') means the pay button is live on
  // arrival for something nobody picked.
  const [selectedPayment, setSelectedPayment] = useState<MethodId | null>(null);
  // Set from the installed-app list once it loads; there's no sensible default
  // before then, since we don't know what the user has.
  const [selectedUpiApp, setSelectedUpiApp] = useState<string>('');
  const [payError, setPayError] = useState<{ message: string; retry: boolean } | null>(null);
  const [contactEmail, setContactEmail] = useState<string>(user?.email ?? '');
  const [editingEmail, setEditingEmail] = useState<boolean>(!user?.email);
  const [loadingPasses, setLoadingPasses] = useState(true);
  // Set once the user touches the field, so a late-arriving stored address can
  // never overwrite what they're in the middle of typing.
  const emailTouched = useRef(false);
  const emailInputRef = useRef<TextInput>(null);

  // ── Custom UI states for Payments ─────────────────────────────────────────
  const [installedUpiApps, setInstalledUpiApps] = useState<UpiApp[]>([]);
  // Distinguishes "still looking for UPI apps" from "there are none", so the
  // picker doesn't flash an empty state on every open.
  const [upiAppsLoaded, setUpiAppsLoaded] = useState(false);
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [cardName, setCardName] = useState('');
  // Start empty and adopt the gateway's first real option once the list lands —
  // a hardcoded default could name a bank/wallet this account doesn't accept.
  const [selectedBank, setSelectedBank] = useState('');
  const [selectedWallet, setSelectedWallet] = useState('');
  const {
    methods: supportedMethods,
    isLoading: methodsLoading,
    refetch: refetchMethods,
  } = usePaymentMethods();
  // Which method's drawer is open, if any. Every non-UPI method confirms in a
  // sheet, so this is one flag rather than one per method — two sheets can never
  // be open at once, and that used to be expressible.
  const [openSheet, setOpenSheet] = useState<MethodId | null>(null);

  // ── Payment Layer Infrastructure ──────────────────────────────────────────
  const [paymentState, setPaymentState] = useState<PaymentState>(PaymentState.IDLE);
  const paymentProvider = useMemo(() => new RazorpayCustomProvider(), []);
  
  const pendingReservation = useRef<{ reservationId?: string; reservationToken?: string } | null>(null);
  const liveBookingId = useRef<string | null>(null);
  // The pending booking a failed coins attempt already created, plus the cart it
  // was created for. Retrying with an unchanged cart settles THIS booking again
  // instead of minting a second one — the common "pay → insufficient → top up →
  // pay again" loop used to leave an orphaned pending booking (holding
  // inventory) behind on every tap.
  const coinsBooking = useRef<{ bookingId: string; cartKey: string } | null>(null);
  // Set the moment a pay attempt begins in THIS mounted screen. The recovery
  // check keys off it so it can never mistake a just-started payment for an
  // abandoned one and tear it down. Resets naturally on a genuine remount (e.g.
  // the app being killed mid-payment), which is exactly when recovery SHOULD run.
  const paymentAttemptStarted = useRef(false);

  // Scroll-to-bill affordance from the pay bar.
  const scrollRef = useRef<ScrollView>(null);
  const billY = useRef(0);

  // ── Analytics funnel helper ───────────────────────────────────────────────
  // The log context is read through a ref so `logAnalytics` keeps a STABLE
  // identity across renders. This matters: any effect that lists `logAnalytics`
  // in its deps (e.g. the payment-recovery check below) would otherwise re-run
  // on every `paymentState` change — including mid-payment, which previously
  // tore down the in-flight booking. Keep this callback dependency-free.
  const analyticsCtx = useRef({ eventId, selectedPayment, paymentState });
  analyticsCtx.current = { eventId, selectedPayment, paymentState };
  const logAnalytics = useCallback((event: string, metadata: any = {}) => {
    const ctx = analyticsCtx.current;
    // Dev-only: this trace carries eventId, payment method and payment state.
    if (!__DEV__) return;
    console.log(`[Analytics] Event: "${event}"`, {
      timestamp: new Date().toISOString(),
      eventId: ctx.eventId,
      selectedPayment: ctx.selectedPayment,
      paymentState: ctx.paymentState,
      ...metadata,
    });
  }, []);

  // The auth store can hydrate AFTER this screen mounts, in which case the
  // initial state above read `user` as null and latched into edit mode — showing
  // an empty "enter your email" row to someone who has one on file. Adopt the
  // stored address as soon as it arrives, unless the user is already editing.
  useEffect(() => {
    if (!user?.email || emailTouched.current) return;
    setContactEmail(user.email);
    setEditingEmail(false);
  }, [user?.email]);

  // ── Load passes (presentation only; pricing labels) ─────────────────────────
  const [passes, setPasses] = useState<PassType[]>([]);
  useEffect(() => {
    let active = true;
    if (!eventId) return;
    setLoadingPasses(true);
    eventService
      .getEventPasses(eventId)
      .then((p) => { if (active) setPasses(p); })
      .catch(() => { if (active) setPasses([]); })
      .finally(() => { if (active) setLoadingPasses(false); });
    return () => { active = false; };
  }, [eventId]);

  // ── Fetch installed UPI apps ────────────────────────────────────────────────
  // Whatever the device actually has — GPay, PhonePe, BHIM, Slice, CRED — with
  // each app's own name and its own icon. We deliberately do NOT re-brand or
  // re-draw them: the name and icon are the app's, so the row a user taps looks
  // exactly like the app that's about to open.
  useEffect(() => {
    let active = true;
    paymentProvider.getInstalledUpiApps().then((apps) => {
      if (!active) return;

      const mapped: UpiApp[] = mapUpiApps(apps);

      setInstalledUpiApps(mapped);
      setUpiAppsLoaded(true);
      // No app is preselected and no method is switched to on the user's behalf:
      // nothing is chosen until they choose it. (The old fallback flipped the
      // method to card when no UPI app was found, which is a choice being made
      // for someone.) With no UPI apps the picker says so and the other methods
      // are right there.
    });
    return () => { active = false; };
  }, [paymentProvider]);

  // ── Derived data ────────────────────────────────────────────────────────────
  const lineItems = useMemo(
    () =>
      selectedPasses
        .filter((sp) => sp.quantity > 0)
        .map((sp) => {
          const passType = passes.find((pt) => pt.id === sp.passTypeId);
          const unitPrice = passType?.price ?? 0;
          return {
            id: sp.passTypeId,
            name: passType?.name ?? sp.passTypeId,
            unitPrice,
            quantity: sp.quantity,
            total: unitPrice * sp.quantity,
            persons: passType?.persons,
          };
        }),
    [selectedPasses, passes],
  );

  const subtotal = useMemo(() => lineItems.reduce((s, i) => s + i.total, 0), [lineItems]);
  const { config } = usePlatformConfig();
  const convenienceFee = useMemo(
    () => computeConvenienceFee(subtotal, config.convenienceFeeBps),
    [subtotal, config.convenienceFeeBps],
  );
  const gst = useMemo(
    () => computeGst(subtotal, config.gstBps),
    [subtotal, config.gstBps],
  );
  const totalAmount = subtotal + convenienceFee + gst;
  const inr = useCallback((n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`, []);

  const dateLabel = selectedDate
    ? new Date(selectedDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
    : currentEvent?.startDate ?? '';
  const timeLabel = selectedDate
    ? new Date(selectedDate).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
    : currentEvent?.startTime ?? '';
  const venueLabel = currentEvent?.venue?.name
    ? `${currentEvent.venue.name}, ${currentEvent.venue.city ?? currentEvent.city ?? ''}`
    : '';

  const billRows: BillRow[] = useMemo(() => {
    return [
      { key: 'subtotal', label: 'Item total', amount: subtotal, kind: 'charge' },
      {
        key: 'fee',
        label: `Convenience fee (${config.convenienceFeePercent}%)`,
        amount: convenienceFee,
        kind: 'charge',
      },
      {
        key: 'gst',
        label: `GST (${config.gstPercent}%)`,
        amount: gst,
        kind: 'charge',
      },
    ];
  }, [subtotal, convenienceFee, gst, config.convenienceFeePercent, config.gstPercent]);

  // ── Log page load ─────────────────────────────────────────────────────────
  useEffect(() => {
    logAnalytics('Payment Screen Opened');
  }, []);

  // Refresh the wallet balance whenever checkout opens — walletStore only
  // updates when something explicitly calls loadWallet(), so without this a
  // user who tops up and then jumps straight to checkout (or never visited
  // the Wallet screen this session) would see a stale/zero balance and the
  // "Pay via Coins" option would be wrongly blocked or under-priced.
  useEffect(() => {
    if (user) loadWallet(user.id);
  }, [user]);

  // ── Local Recovery Check ──────────────────────────────────────────────────
  useEffect(() => {
    let active = true;
    const checkPendingRecovery = async () => {
      // Never recover a payment that this screen started itself — that isn't an
      // abandoned session, it's the live checkout in flight.
      if (paymentAttemptStarted.current) return;
      const pendingSession = await PaymentRecoveryService.getActiveSession();
      if (!pendingSession || pendingSession.eventId !== eventId) return;

      logAnalytics('Payment Recovery Checked', { bookingId: pendingSession.bookingId });
      setPaymentState(PaymentState.VERIFYING_PAYMENT);

      try {
        // If Razorpay already returned a signature but verify never completed
        // (app killed / network drop), finish confirmation before giving up.
        if (pendingSession.signature && paymentService) {
          try {
            await paymentService.verify(
              pendingSession.signature,
              {
                reservationId: pendingSession.reservationId,
                reservationToken: pendingSession.reservationToken,
              },
              pendingSession.email,
            );
          } catch (verifyErr) {
            console.warn('Payment recovery verify failed (will still check tickets):', verifyErr);
          }
        }

        const tickets = await ticketService.getTicketsByBooking(pendingSession.bookingId);
        if (active && tickets && tickets.length > 0) {
          logAnalytics('Payment Recovery Success', { bookingId: pendingSession.bookingId });
          setPaymentState(PaymentState.SUCCESS);
          await PaymentRecoveryService.clearActiveSession();

          // A payment that completed while the app was away still deserves the
          // celebration — this is the first time the user is seeing the ticket.
          armCelebration(pendingSession.bookingId);
          router.replace({
            pathname: '/confirmation',
            params: {
              eventId: eventId!,
              title: pendingSession.eventName,
              poster: pendingSession.eventPoster ?? '',
              venue: pendingSession.eventVenue ?? '',
              city: pendingSession.eventCity ?? '',
              venueAddress: pendingSession.eventVenueAddress ?? '',
              venueLat: pendingSession.eventVenueLat ?? '',
              venueLng: pendingSession.eventVenueLng ?? '',
              venueMapsUrl: pendingSession.eventVenueMapsUrl ?? '',
              date: pendingSession.eventDate ?? '',
              time: pendingSession.eventTime ?? '',
              pass: pendingSession.passName ?? 'Pass',
              status: 'active',
              bookingId: pendingSession.bookingId,
              email: pendingSession.email ?? '',
            },
          });
          return;
        }

        // Paid but tickets not issued yet — keep the session so the next open
        // (or webhook) can still finish. Only clear unsigned abandoned carts.
        if (pendingSession.signature) {
          if (active) setPaymentState(PaymentState.IDLE);
          return;
        }
      } catch (err) {
        console.warn('Failed to recover pending payment:', err);
        if (pendingSession.signature) {
          if (active) setPaymentState(PaymentState.IDLE);
          return;
        }
      }

      if (active) {
        await PaymentRecoveryService.clearActiveSession();
        setPaymentState(PaymentState.IDLE);
      }
    };

    checkPendingRecovery();
    return () => { active = false; };
  }, [eventId, logAnalytics]);

  // ── Selection handlers ──────────────────────────────────────────────────────
  const selectUpi = useCallback((appId: string) => {
    logAnalytics('Payment Method Selected', { method: 'upi', app: appId });
    setSelectedUpiApp(appId);
    setSelectedPayment('upi');
    setPaymentMethod('upi');
  }, [setPaymentMethod, logAnalytics]);

  const selectMethod = useCallback((method: MethodId) => {
    logAnalytics('Payment Method Selected', { method });
    setSelectedPayment(method);
    setPaymentMethod(method);
    // Tapping a method IS the request to configure it, so its sheet opens here
    // and nowhere else. Only a real tap reaches this — the no-UPI-apps fallback
    // sets `selectedPayment` directly, so it can't pop a sheet (or the card
    // keyboard) during page load.
    if (hasSheet(method)) setOpenSheet(method);
  }, [setPaymentMethod, logAnalytics]);

  // Enough of a card to attempt payment; the registry does the real validation.
  const cardDigits = cardNumber.replace(/\s/g, '');
  const cardComplete =
    cardDigits.length >= 12 &&
    /^\d{2}\/\d{2}$/.test(cardExpiry) &&
    cardCvv.length >= 3 &&
    cardName.trim().length > 0;
  const cardLast4 = cardDigits.slice(-4);

  const scrollToBill = useCallback(() => {
    scrollRef.current?.scrollTo({ y: Math.max(0, billY.current - 24), animated: true });
  }, []);

  const handlePaymentSuccess = useCallback(
    (
      signature: Parameters<NonNullable<typeof paymentService>['verify']>[0],
      reservation: { reservationId?: string; reservationToken?: string },
    ) => {
      // The gateway has succeeded, so the user has paid — hand them their ticket
      // NOW and let the confirmation screen finish server-side verification
      // behind its own "Securing your ticket…" mask. Verifying here first would
      // park them on the checkout form for the length of the round trip (plus
      // any retries) with nothing to look at.
      armCelebration(liveBookingId.current ?? undefined);
      router.replace({
        pathname: '/confirmation',
        params: {
          verify: '1',
          rzpOrderId: signature.razorpay_order_id,
          rzpPaymentId: signature.razorpay_payment_id,
          rzpSignature: signature.razorpay_signature,
          reservationId: reservation.reservationId ?? '',
          reservationToken: reservation.reservationToken ?? '',
          eventId: eventId!,
          title: currentEvent?.title ?? 'Your Event',
          poster: currentEvent?.images?.[0] ?? '',
          venue: currentEvent?.venue?.name ?? '',
          city: currentEvent?.venue?.city ?? '',
          venueAddress: currentEvent?.venue?.address ?? '',
          venueLat: currentEvent?.venue?.lat != null ? String(currentEvent.venue.lat) : '',
          venueLng: currentEvent?.venue?.lng != null ? String(currentEvent.venue.lng) : '',
          venueMapsUrl: currentEvent?.venue?.mapsUrl ?? '',
          date: dateLabel,
          time: timeLabel,
          pass: lineItems[0]?.name ?? 'Pass',
          status: 'active',
          bookingId: liveBookingId.current ?? '',
          email: contactEmail ?? '',
        },
      });
    },
    [router, eventId, currentEvent, dateLabel, timeLabel, lineItems, contactEmail],
  );

  // ── Pay (Custom UI Abstraction Flow) ──────────────────────────────────────
  const handlePay = useCallback(async () => {
    // Block only while a payment is actively in flight; allow a fresh attempt
    // from IDLE as well as after a prior FAILED / CANCELLED result (retry).
    const inFlight =
      paymentState === PaymentState.CREATING_ORDER ||
      paymentState === PaymentState.WAITING_FOR_PAYMENT_APP ||
      paymentState === PaymentState.PAYMENT_IN_PROGRESS ||
      paymentState === PaymentState.VERIFYING_PAYMENT;
    if (!eventId || inFlight) return;

    haptics.tap();
    paymentAttemptStarted.current = true;
    setPayError(null);
    setPaymentState(PaymentState.CREATING_ORDER);

    const inputs = {
      selectedUpiApp,
      cardNumber,
      cardExpiry,
      cardCvv,
      cardName,
      selectedBank,
      selectedWallet,
      walletBalance,
      totalAmount,
      installedUpiApps,
    };

    // Belt and braces: the pay button is inert until a method is chosen, so this
    // is unreachable from the UI — but it keeps the null out of the registry.
    if (!selectedPayment) {
      setPayError({ message: 'Choose a payment method to continue.', retry: false });
      setPaymentState(PaymentState.FAILED);
      return;
    }

    const methodConfig = PaymentMethodRegistry.get(selectedPayment);
    if (!methodConfig) {
      setPayError({ message: 'Invalid payment method selected.', retry: false });
      setPaymentState(PaymentState.FAILED);
      return;
    }

    const validationError = methodConfig.validate(inputs);
    if (validationError) {
      setPayError({ message: validationError, retry: false });
      setPaymentState(PaymentState.FAILED);
      return;
    }

    // Custom UI rejects empty contact before any UPI/card UI opens. Prefer the
    // auth-store phone; backend prefill fills in after checkout if needed.
    const contactDigits = String(user?.phone || '').replace(/\D/g, '');
    if (selectedPayment !== 'coins' && contactDigits.length < 10) {
      setPayError({
        message: 'Add a valid phone number to your profile before paying.',
        retry: false,
      });
      setPaymentState(PaymentState.FAILED);
      return;
    }

    try {
      const items = selectedPasses
        .filter((p) => p.quantity > 0)
        .map((p) => ({ ticketTypeId: p.passTypeId, quantity: p.quantity }));

      if (selectedPayment === 'coins') {
        // Identifies the exact cart this booking covers. If the user changes
        // passes or date between attempts the old booking is wrong to reuse.
        const cartKey = [
          eventId,
          selectedDateId ?? '',
          items.map((i) => `${i.ticketTypeId}x${i.quantity}`).sort().join(','),
        ].join('|');

        const reusable = coinsBooking.current?.cartKey === cartKey ? coinsBooking.current : null;
        let bookingId: string;
        if (reusable) {
          bookingId = reusable.bookingId;
        } else {
          ({ bookingId } = await paymentService!.checkout({
            eventId,
            eventDateId: selectedDateId ?? undefined,
            items,
          }));
          coinsBooking.current = { bookingId, cartKey };
        }
        liveBookingId.current = bookingId;

        try {
          await paymentService!.checkoutWithCoins(bookingId);
        } catch (err) {
          // A booking we already retried once and still can't settle is dead
          // (reservation expired, or it went through server-side and is no
          // longer pending). Drop it so the next tap starts clean rather than
          // hammering the same doomed id forever.
          if (reusable) coinsBooking.current = null;
          throw err;
        }
        coinsBooking.current = null;

        if (user) await loadWallet(user.id);

        logAnalytics('Verification Success', { bookingId });
        setPaymentState(PaymentState.SUCCESS);

        armCelebration(bookingId);
        router.replace({
          pathname: '/confirmation',
          params: {
            eventId: eventId!,
            title: currentEvent?.title ?? 'Your Event',
            poster: currentEvent?.images?.[0] ?? '',
            venue: currentEvent?.venue?.name ?? '',
            city: currentEvent?.venue?.city ?? '',
            venueAddress: currentEvent?.venue?.address ?? '',
            venueLat: currentEvent?.venue?.lat != null ? String(currentEvent.venue.lat) : '',
            venueLng: currentEvent?.venue?.lng != null ? String(currentEvent.venue.lng) : '',
            venueMapsUrl: currentEvent?.venue?.mapsUrl ?? '',
            date: dateLabel,
            time: timeLabel,
            pass: lineItems[0]?.name ?? 'Pass',
            status: 'active',
            bookingId: bookingId,
            email: contactEmail ?? '',
          },
        });
        return;
      }

      // Standard Razorpay flow
      logAnalytics('Order Created');
      const { bookingId, order } = await paymentService!.checkout({
        eventId,
        eventDateId: selectedDateId ?? undefined,
        items,
      });

      liveBookingId.current = bookingId;
      pendingReservation.current = {
        reservationId: order.reservationId,
        reservationToken: order.reservationToken,
      };

      // Save session details locally for recovery purposes
      const activeSession: PaymentSession = {
        bookingId,
        orderId: order.orderId,
        reservationId: order.reservationId,
        reservationToken: order.reservationToken,
        email: contactEmail,
        eventId: eventId!,
        eventName: currentEvent?.title ?? '',
        eventPoster: currentEvent?.images?.[0],
        eventVenue: currentEvent?.venue?.name ?? '',
        eventCity: currentEvent?.venue?.city ?? '',
        eventVenueAddress: currentEvent?.venue?.address ?? '',
        eventVenueLat: currentEvent?.venue?.lat != null ? String(currentEvent.venue.lat) : undefined,
        eventVenueLng: currentEvent?.venue?.lng != null ? String(currentEvent.venue.lng) : undefined,
        eventVenueMapsUrl: currentEvent?.venue?.mapsUrl ?? undefined,
        eventDate: dateLabel,
        eventTime: timeLabel,
        passName: lineItems[0]?.name ?? 'Pass',
      };
      await PaymentRecoveryService.saveActiveSession(activeSession);

      // Compile payment options payload using Registry configuration rules
      const providerPayload = methodConfig.buildPayload(inputs, order);
      const prefillEmail =
        contactEmail ||
        user?.email ||
        order.prefill?.email ||
        '';
      const prefillContact =
        (user?.phone || order.prefill?.contact || '').replace(/\D/g, '');
      const params = {
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        orderId: order.orderId,
        name: 'Revelis',
        description: currentEvent?.title ?? 'Event tickets',
        prefill: {
          name: user?.name || order.prefill?.name,
          email: prefillEmail,
          contact: prefillContact,
        },
        theme: order.theme,
        notes: {
          bookingOrderId: order.notes?.bookingOrderId ?? bookingId,
          reservationIds: order.reservationId ?? '',
          reservationTokens: order.reservationToken ?? '',
          eventTitle: currentEvent?.title ?? 'Event Booking',
        },
        ...providerPayload,
      } as any;

      logAnalytics('SDK Opened');
      setPaymentState(PaymentState.WAITING_FOR_PAYMENT_APP);
      
      const signature = await paymentProvider.executePayment(params);
      
      logAnalytics('Payment Returned');
      setPaymentState(PaymentState.VERIFYING_PAYMENT);

      // Update recovery cache to include returned signature
      await PaymentRecoveryService.saveActiveSession({
        ...activeSession,
        signature,
      });

      // Verification itself now happens on the confirmation screen, which owns
      // the retry/error UI for it. The recovery session stays saved until then:
      // it's what rescues this booking if the app dies between here and there.
      setPaymentState(PaymentState.SUCCESS);

      handlePaymentSuccess(signature, {
        reservationId: order.reservationId,
        reservationToken: order.reservationToken,
      });
    } catch (e: any) {
      logAnalytics('Payment Cancelled', { error: e.description || e.message, code: e?.code });

      // The custom-UI SDK reports a user back-press / dismissal as code 5.
      const isCancellation =
        e?.code === 5 ||
        e.description === 'Payment cancelled' ||
        e.message === 'Payment cancelled' ||
        /cancel|back button/i.test(e?.description ?? e?.message ?? '');
      setPaymentState(isCancellation ? PaymentState.CANCELLED : PaymentState.FAILED);
      setPayError({
        message: isCancellation
          ? 'Payment cancelled. You can try again whenever you’re ready.'
          : e?.description || e?.message || 'Something went wrong. Please try again.',
        retry: true,
      });

      await PaymentRecoveryService.clearActiveSession();
    }
  }, [
    eventId,
    paymentState,
    selectedPayment,
    selectedPasses,
    contactEmail,
    walletBalance,
    totalAmount,
    selectedUpiApp,
    cardNumber,
    cardExpiry,
    cardCvv,
    cardName,
    selectedBank,
    selectedWallet,
    installedUpiApps,
    selectedDateId,
    user,
    currentEvent,
    dateLabel,
    timeLabel,
    lineItems,
    paymentProvider,
    handlePaymentSuccess,
    logAnalytics,
  ]);

  // ── Render ──────────────────────────────────────────────────────────────────
  const noItems = lineItems.length === 0;

  // Coins are 1:1 with rupees (see lib/coins), so the coin cost is the rupee
  // total — but it's derived rather than assumed, so a future rate change lands
  // in one place instead of silently misquoting here.
  const payingWithCoins = selectedPayment === 'coins';
  const coinCost = coinsForAmount(totalAmount);
  // Don't call a still-loading balance "insufficient" — that would flash a
  // shortfall warning and a dead CTA at every user while the wallet fetches.
  const coinsReady = !walletLoading;
  const coinsShort = payingWithCoins && coinsReady && !hasEnoughCoins(walletBalance, coinCost);

  const goAddCoins = useCallback(() => {
    haptics.tap();
    // push, not replace: topping up returns here with the cart intact.
    router.push('/wallet');
  }, [router]);
  const isProcessing = paymentState !== PaymentState.IDLE && paymentState !== PaymentState.SUCCESS && paymentState !== PaymentState.FAILED && paymentState !== PaymentState.CANCELLED;

  // Does the chosen method have everything it needs to actually charge?
  //
  // This is what gates the pay button, so the button can only ever be live when
  // a tap will really pay. It's the same question each method's registry entry
  // validates — asked before the tap rather than after it, which is the whole
  // difference between an inert button and an error message.
  const methodReady = useMemo(() => {
    switch (selectedPayment) {
      case 'upi':
        return !!selectedUpiApp;
      case 'card':
        return cardComplete;
      case 'netbanking':
        return !!selectedBank;
      case 'wallet':
        return !!selectedWallet;
      case 'coins':
        return coinsReady && !coinsShort;
      default:
        return false; // nothing chosen
    }
  }, [selectedPayment, selectedUpiApp, cardComplete, selectedBank, selectedWallet, coinsReady, coinsShort]);

  const cartBlocked = noItems || totalAmount <= 0 || loadingPasses;
  const ctaDisabled = cartBlocked || !methodReady;

  // Says what the button will do, or why it won't.
  const barCtaLabel = (() => {
    if (isProcessing) return getCtaLabel(paymentState, selectedPayment ?? 'upi');
    if (!selectedPayment) return 'Select payment method';
    if (coinsShort) return 'Not enough coins';
    if (!methodReady) {
      switch (selectedPayment) {
        case 'card':
          return 'Add card details';
        case 'netbanking':
          return 'Select a bank';
        case 'wallet':
          return 'Select a wallet';
        case 'upi':
          return 'Select a UPI app';
        default:
          return 'Select payment method';
      }
    }
    return 'Pay now';
  })();

  // A sheet's own CTA pays — close it first so our drawer never sits on top of
  // the SDK's screen.
  const payFromSheet = useCallback(() => {
    setOpenSheet(null);
    handlePay();
  }, [handlePay]);

  const bankName = supportedMethods.netbanking.find((b) => b.code === selectedBank)?.name;
  const walletName = selectedWallet ? walletLabel(selectedWallet) : undefined;

  // Row subtitles carry each method's current selection, since the pickers now
  // live in sheets rather than under the list.
  const methodRows = useMemo(
    () =>
      withMethodStatus(CHECKOUT_METHOD_ROWS, {
        cardLast4: cardComplete ? cardLast4 : undefined,
        bankName,
        walletName,
        coinsNote: coinsReady
          ? `Balance ${formatCoins(walletBalance)} · costs ${formatCoins(coinCost)}`
          : undefined,
      }),
    [cardComplete, cardLast4, bankName, walletName, coinsReady, walletBalance, coinCost],
  );

  return (
    <View style={[styles.screen, { paddingTop: insets.top }]}>
      <ScreenHeader title="Checkout" onBack={() => router.back()} />

      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 156 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeInDown.delay(40).duration(360)}>
          <OrderSummaryCard
            image={currentEvent?.images?.[0]}
            title={currentEvent?.title ?? 'Your Event'}
            dateLabel={dateLabel}
            timeLabel={currentEvent?.startTime}
            venueLabel={venueLabel}
            loading={!currentEvent}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(100).duration(360)} style={styles.section}>
          <TicketLineItems items={lineItems} loading={loadingPasses} formatPrice={inr} />
        </Animated.View>

        <Animated.View
          entering={FadeInDown.delay(160).duration(360)}
          style={styles.section}
          onLayout={(e: LayoutChangeEvent) => { billY.current = e.nativeEvent.layout.y; }}
        >
          <Text style={styles.sectionTitle}>Bill details</Text>
          <BillBreakdown
            rows={billRows}
            total={totalAmount}
            loading={loadingPasses}
            formatPrice={inr}
          />
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(220).duration(360)} style={styles.section}>
          <Text style={styles.sectionTitle}>Ticket delivery</Text>
          <View style={styles.deliveryCard}>
            {editingEmail ? (
              <View style={styles.emailRow}>
                <Mail size={rs.ms(16)} color={COLORS.mutedText} />
                <TextInput
                  ref={emailInputRef}
                  value={contactEmail}
                  onChangeText={(t) => {
                    emailTouched.current = true;
                    setContactEmail(t);
                  }}
                  placeholder="you@email.com"
                  placeholderTextColor={COLORS.mutedText}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  // Deliberately NOT autoFocus: checkout is a review screen, and
                  // landing on it threw up the keyboard before the user had seen
                  // their own order — covering the bill and the pay button. The
                  // keyboard now appears only when the field is actually tapped.
                  style={styles.emailInput}
                  accessibilityLabel="Email address for ticket and receipt"
                  onSubmitEditing={() => setEditingEmail(false)}
                />
                <Pressable onPress={() => setEditingEmail(false)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Done editing email">
                  <Text style={styles.emailAction}>Done</Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.emailRow}>
                <Mail size={rs.ms(16)} color={COLORS.mutedText} />
                <Text style={styles.emailValue} numberOfLines={1}>
                  {contactEmail || 'No email on file'}
                </Text>
                <Pressable
                  onPress={() => {
                    // Tapping "Change" IS the request to type, so focus here —
                    // this is the intent that autoFocus-on-mount was faking.
                    emailTouched.current = true;
                    setEditingEmail(true);
                    requestAnimationFrame(() => emailInputRef.current?.focus());
                  }}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="Change receipt email"
                >
                  <Text style={styles.emailAction}>Change</Text>
                </Pressable>
              </View>
            )}
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(280).duration(360)} style={styles.section}>
          <Text style={styles.sectionTitle}>Pay using</Text>
          <PaymentMethods
            upiApps={installedUpiApps}
            upiAppsLoaded={upiAppsLoaded}
            methods={methodRows}
            selected={selectedPayment}
            selectedUpiApp={selectedUpiApp}
            onSelectUpi={selectUpi}
            onSelectMethod={selectMethod}
          />

          {/* Nothing method-specific renders here on purpose. Every non-UPI
              method is configured in its own sheet (opened by tapping its row),
              so the pay button is never sitting below a form the user still has
              to fill in. UPI needs no sheet: its app tiles are inside the list
              above, and picking an app is the whole decision. */}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(340).duration(360)} style={styles.trust}>
          <TrustBadges />
        </Animated.View>
      </ScrollView>

      {/* Paying with coins? Quote the bar in coins — that's the number actually
          leaving the user's balance. The rupee total stays as the caption so the
          1:1 rate is visible rather than something they have to know. */}
      <PayBar
        amountLabel={payingWithCoins ? `${formatCoins(coinCost)} Coins` : inr(totalAmount)}
        caption={payingWithCoins ? `${inr(totalAmount)} · incl. all taxes & fees` : 'incl. all taxes & fees'}
        ctaLabel={barCtaLabel}
        onPay={handlePay}
        onPressAmount={scrollToBill}
        loading={isProcessing}
        disabled={ctaDisabled}
        bottomInset={insets.bottom}
      />

      {/* Every non-UPI method confirms in a drawer, all driving the same
          handlePay as each other — no separate payment path per method. */}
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
        amountLabel={inr(totalAmount)}
        ctaLabel={getCtaLabel(paymentState, 'card')}
        busy={isProcessing}
        onPay={payFromSheet}
      />

      <PaymentMethodSheet
        visible={openSheet === 'netbanking'}
        onClose={() => setOpenSheet(null)}
        title="Net Banking"
        amountLabel={inr(totalAmount)}
        ctaLabel={getCtaLabel(paymentState, 'netbanking')}
        canPay={!!selectedBank}
        busy={isProcessing}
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
        amountLabel={inr(totalAmount)}
        ctaLabel={getCtaLabel(paymentState, 'wallet')}
        canPay={!!selectedWallet}
        busy={isProcessing}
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

      {/* Coins never reach the gateway — they settle server-side — so the
          reassurance line would be a lie here. */}
      <PaymentMethodSheet
        visible={openSheet === 'coins'}
        onClose={() => setOpenSheet(null)}
        title={COINS_LABEL}
        amountLabel={`${formatCoins(coinCost)} Coins`}
        ctaLabel={coinsShort ? 'Not enough coins' : getCtaLabel(paymentState, 'coins')}
        canPay={coinsReady && !coinsShort}
        busy={isProcessing}
        onPay={payFromSheet}
        footnote="Coins are deducted from your Revelis balance instantly."
        snapPercent={60}
      >
        <CoinsPanel
          balance={walletBalance}
          cost={coinCost}
          loading={!coinsReady}
          onAddCoins={goAddCoins}
        />
      </PaymentMethodSheet>

      {/* Error-only toast: floats over the sheet (no layout shift) and retracts
          on its own. The Pay CTA already allows a fresh attempt after a failure. */}
      {payError ? (
        <PaymentErrorToast
          message={payError.message}
          topOffset={insets.top + HEADER_HEIGHT + SPACING.sm}
          onHide={() => {
            setPayError(null);
            setPaymentState(PaymentState.IDLE);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.appBlack },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SCREEN_PADDING, paddingTop: SPACING.sm },
  section: { marginTop: SPACING.xl },
  sectionTitle: { fontFamily: FONTS.semiBold, fontSize: rs.fs(17), color: COLORS.textPrimary, marginBottom: SPACING.md },
  deliveryCard: {
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.card,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  emailRow: { flexDirection: 'row', alignItems: 'center', gap: SPACING.sm },
  emailValue: { ...TYPOGRAPHY.bodySmall, color: COLORS.textPrimary, flex: 1 },
  emailInput: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    flex: 1,
    padding: 0,
  },
  emailAction: { ...TYPOGRAPHY.caption, fontFamily: FONTS.semiBold, fontWeight: '600', color: COLORS.neonPink },
  trust: { marginTop: SPACING.xl, marginBottom: SPACING.sm },

  // Custom UI Subform styles
});
