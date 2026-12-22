import React from 'react';
import { View, StyleSheet, Dimensions } from 'react-native';
import { Text } from '@/components/ui/AppText';
import Svg, { Path, Image as SvgImage, ClipPath, Defs } from 'react-native-svg';
import QRCode from 'react-native-qrcode-svg';
import { ShieldCheck, MapPin } from 'lucide-react-native';
import { COLORS, FONTS } from '@/constants/theme';
import * as rs from '@/lib/responsive';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

/**
 * Fixed ticket height, in px. Exported because the SVG cutout is drawn to an
 * exact path and every screen that frames a ticket (the My Tickets deck, the
 * confirmation screen) has to reserve precisely this much room — they used to
 * each hardcode their own copy and rely on a "keep in sync" comment.
 *
 * Sized to fit the tallest a ticket gets: a two-line title plus a serial and an
 * "Issued to" line. At 616 that content overflowed the card and spilled past the
 * bottom edge with no background behind it. The layout was later tightened
 * (smaller cover image + QR, denser detail grid) so the whole card fits in a
 * much shorter frame while still showing every field.
 */
export const TICKET_CARD_HEIGHT = 472;

const CURRENCY_SYMBOLS: Record<string, string> = {
  INR: '₹',
  USD: '$',
  EUR: '€',
  GBP: '£',
};

function formatMoney(amount?: number, currency?: string): string | null {
  if (amount == null || !Number.isFinite(amount)) return null;
  const code = (currency ?? 'INR').toUpperCase();
  const symbol = CURRENCY_SYMBOLS[code] ?? `${code} `;
  return `${symbol}${amount.toLocaleString('en-IN')}`;
}

export interface TicketDisplay {
  id: string;
  eventId: string;
  eventTitle: string;
  eventImage: string;
  venueName: string;
  city: string;
  dates: string;
  time: string;
  passName: string;
  isOfflineReady: boolean;
  status: 'active' | 'used' | 'expired';
  /** Exact string encoded in the QR — the backend's per-ticket token. Falls back
   * to `id` so the QR is never blank, but real tickets always pass the token. */
  qrValue?: string;
  /** Human ticket number printed under the QR (e.g. COUPLE-2026-000006). */
  serial?: string;
  /** Full venue location, carried so a tapped card can open precise directions. */
  venueAddress?: string;
  venueLat?: number;
  venueLng?: number;
  /** Exact Google Maps URL the organizer pasted; opened as-is for directions. */
  venueMapsUrl?: string;
  /** Ticket price + ISO currency code, shown in the details grid when known. */
  price?: number;
  currency?: string;
  /** Name of the person this ticket admits — the purchaser, shown as issuance proof. */
  holderName?: string;
  /** People admitted per ticket (Couple = 2, etc.). */
  persons?: number;
}

interface TicketCardProps {
  item: TicketDisplay;
  /** Card width — defaults to 74% of screen (same as the My Tickets carousel). */
  width?: number;
}

/**
 * Premium cut-out ticket card with notch divider, clipped event image and a
 * real per-ticket QR. Shared between the My Tickets carousel and the booking
 * confirmation screen so both render the exact same ticket UI.
 */
function TicketCard({ item, width }: TicketCardProps) {
  const W = width ?? SCREEN_WIDTH * 0.74;
  const IMAGE_H = 118;
  const H = TICKET_CARD_HEIGHT;
  const isConfirmed = item.status === 'active';
  const R = 12; // notch radius
  const r = 24; // corner radius
  const Y = IMAGE_H; // notch center Y

  const ticketPath =
    `M ${r},0 ` +
    `H ${W - r} ` +
    `A ${r},${r} 0 0,1 ${W},${r} ` +
    `V ${Y - R} ` +
    `A ${R},${R} 0 0,0 ${W},${Y + R} ` +
    `V ${H - r} ` +
    `A ${r},${r} 0 0,1 ${W - r},${H} ` +
    `H ${r} ` +
    `A ${r},${r} 0 0,1 0,${H - r} ` +
    `V ${Y + R} ` +
    `A ${R},${R} 0 0,0 0,${Y - R} ` +
    `V ${r} ` +
    `A ${r},${r} 0 0,1 ${r},0 ` +
    `Z`;

  const imageClipPath =
    `M ${r},0 ` +
    `H ${W - r} ` +
    `A ${r},${r} 0 0,1 ${W},${r} ` +
    `V ${Y - R} ` +
    `A ${R},${R} 0 0,0 ${W - R},${Y} ` +
    `H ${R} ` +
    `A ${R},${R} 0 0,0 0,${Y - R} ` +
    `V ${r} ` +
    `A ${r},${r} 0 0,1 ${r},0 ` +
    `Z`;

  const priceLabel = formatMoney(item.price, item.currency);
  const locationLine = [item.venueName, item.city].filter(Boolean).join(', ');
  const persons = item.persons && item.persons > 0 ? Math.floor(item.persons) : 1;
  const personsValue = `${persons} ${persons === 1 ? 'person' : 'people'}`;

  return (
    <View style={[styles.mainTicketCard, { width: W, height: H }]}>
      {/* Cutout SVG background with clipped image */}
      <Svg
        width={W}
        height={H}
        viewBox={`0 0 ${W} ${H}`}
        style={StyleSheet.absoluteFillObject}
      >
        <Defs>
          <ClipPath id="imageClip">
            <Path d={imageClipPath} />
          </ClipPath>
        </Defs>

        <Path d={ticketPath} fill="#000000" opacity={0.35} transform="translate(0, 10)" />
        <Path
          d={ticketPath}
          fill="#1C1C1E"
          stroke="rgba(255, 255, 255, 0.08)"
          strokeWidth={1}
        />
        <SvgImage
          href={typeof item.eventImage === 'string' ? { uri: item.eventImage } : item.eventImage}
          width={W}
          height={IMAGE_H}
          preserveAspectRatio="xMidYMid slice"
          clipPath="url(#imageClip)"
        />
      </Svg>

      {/* Top spacer (image rendered in background SVG) */}
      <View style={{ height: IMAGE_H }} />

      {/* Notch divider */}
      <View style={styles.notchRow}>
        <View style={styles.dashedDivider} />
      </View>

      {/* Details */}
      <View style={styles.ticketDetailsWrap}>
        <Text style={styles.ticketEventTitle} numberOfLines={2}>
          {item.eventTitle}
        </Text>

        {!!locationLine && (
          <View style={styles.locationRow}>
            <MapPin size={rs.ms(12)} color="rgba(255,255,255,0.55)" />
            <Text style={styles.locationText} numberOfLines={1}>
              {locationLine}
            </Text>
          </View>
        )}

        <View style={styles.detailsGrid}>
          {/* Date · Time · Admits packed into one compact row, Pass · Price
              below — folds the old three-row grid into two to save height. */}
          <View style={styles.detailsGridRow}>
            <View style={styles.gridCol}>
              <Text style={styles.detailLabelText}>Date</Text>
              <Text style={styles.detailValueText} numberOfLines={1}>
                {item.dates || '—'}
              </Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={styles.detailLabelText}>Time</Text>
              <Text style={styles.detailValueText} numberOfLines={1}>
                {item.time || '—'}
              </Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={styles.detailLabelText}>Admits</Text>
              <Text style={styles.detailValueText} numberOfLines={1}>{personsValue}</Text>
            </View>
          </View>

          <View style={[styles.detailsGridRow, { marginTop: rs.ms(8) }]}>
            <View style={styles.gridCol}>
              <Text style={styles.detailLabelText}>Pass</Text>
              <Text style={styles.detailValueText} numberOfLines={1}>
                {item.passName || '—'}
              </Text>
            </View>
            <View style={styles.gridCol}>
              <Text style={styles.detailLabelText}>Price</Text>
              <Text style={styles.detailValueText} numberOfLines={1}>
                {priceLabel ?? '—'}
              </Text>
            </View>
          </View>
        </View>

        {/* Perforated stub divider */}
        <View style={styles.stubDivider} />

        {/* QR code — rendered locally (offline-capable) from the real per-ticket
            token, so every ticket has a distinct, scannable QR. */}
        <View style={styles.qrSection}>
          <View style={styles.qrContainer}>
            <QRCode
              value={item.qrValue || item.id || 'revelis-ticket'}
              size={rs.ms(96)}
              color="#111115"
              backgroundColor="#FFFFFF"
              ecl="M"
            />
            {!isConfirmed && (
              <View style={styles.qrStatusOverlay}>
                <Text
                  style={[
                    styles.qrStatusText,
                    item.status === 'expired' ? styles.qrStatusExpired : styles.qrStatusUsed,
                  ]}
                >
                  {item.status === 'expired' ? 'Expired' : 'Used'}
                </Text>
              </View>
            )}
          </View>

          <View style={styles.qrCaptionRow}>
            <ShieldCheck size={rs.ms(12)} color="rgba(255,255,255,0.5)" />
            <Text style={styles.qrCaptionText}>Scan to verify entry</Text>
          </View>

          {!!item.serial && (
            <Text style={styles.serialText} numberOfLines={1}>
              {item.serial}
            </Text>
          )}

          {!!item.holderName && (
            <Text style={styles.holderText} numberOfLines={1}>
              Issued to {item.holderName}
            </Text>
          )}
        </View>
      </View>
    </View>
  );
}

// Memoized: the My Tickets deck-swiper keeps a stack of these mounted and
// re-renders on every swipe/parent update. Each card renders an SVG cutout, an
// SVG-clipped image and a QR — all expensive — so skipping re-renders when the
// ticket data is unchanged is a big win for the ticket screen's smoothness.
export default React.memo(TicketCard);

const styles = StyleSheet.create({
  mainTicketCard: {
    backgroundColor: 'transparent',
    zIndex: 5,
    // Clip to the ticket's own bounds. The card's background is an SVG path
    // drawn to exactly W x H, so anything that escapes this box renders with no
    // background behind it, floating over whatever card is stacked underneath.
    // TICKET_CARD_HEIGHT is sized so nothing should reach this — it's a
    // backstop against an unusually long title, not the primary fix.
    overflow: 'hidden',
  },
  notchRow: {
    height: rs.ms(24),
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
    overflow: 'visible',
    marginVertical: rs.ms(-12),
    zIndex: 10,
  },
  dashedDivider: {
    flex: 1,
    marginHorizontal: rs.ms(12),
    height: rs.ms(1),
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  ticketDetailsWrap: {
    flex: 1,
    paddingHorizontal: rs.ms(16),
    paddingTop: rs.ms(10),
    paddingBottom: rs.ms(10),
    justifyContent: 'flex-start',
    backgroundColor: 'transparent',
  },
  ticketEventTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(16),
    fontWeight: '700',
    color: COLORS.textPrimary,
    textAlign: 'center',
    lineHeight: rs.fs(20),
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: rs.ms(4),
    marginTop: rs.ms(5),
    paddingHorizontal: rs.ms(8),
  },
  locationText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: 'rgba(255,255,255,0.55)',
    flexShrink: 1,
  },
  detailsGrid: {
    marginTop: rs.ms(10),
    width: '100%',
  },
  detailsGridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  gridCol: {
    flex: 1,
    paddingHorizontal: rs.ms(4),
  },
  detailLabelText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: 'rgba(255, 255, 255, 0.5)',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: rs.ms(2),
  },
  detailValueText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(14),
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  stubDivider: {
    marginTop: rs.ms(10),
    marginHorizontal: rs.ms(-16),
    height: rs.ms(1),
    borderStyle: 'dashed',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  qrSection: {
    alignItems: 'center',
    marginTop: rs.ms(10),
  },
  qrContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
    padding: rs.ms(8),
    borderRadius: rs.ms(12),
  },
  serialText: {
    fontFamily: 'Courier',
    fontSize: rs.fs(11),
    color: 'rgba(255, 255, 255, 0.75)',
    textAlign: 'center',
    marginTop: rs.ms(6),
    letterSpacing: 1.2,
  },
  holderText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: 'rgba(255, 255, 255, 0.4)',
    textAlign: 'center',
    marginTop: rs.ms(4),
  },
  qrStatusOverlay: {
    ...StyleSheet.absoluteFillObject,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(17, 17, 21, 0.85)',
    borderRadius: rs.ms(12),
  },
  qrStatusText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  qrStatusUsed: {
    color: '#22C55E',
  },
  qrStatusExpired: {
    color: '#EF4444',
  },
  qrCaptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    marginTop: rs.ms(6),
  },
  qrCaptionText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(10),
    color: 'rgba(255,255,255,0.5)',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
  },
});
