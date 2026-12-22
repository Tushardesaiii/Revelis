import {
  LayoutDashboard,
  Building2,
  Users,
  Scale,
  Undo2,
  Banknote,
  Wallet,
  CalendarDays,
  Sparkles,
  Activity,
  ClipboardCheck,
  Siren,
  Clapperboard,
  Images,
  Accessibility,
  UserCog,
  Mic2,
  UserCheck,
  CreditCard,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import type { Role } from "./types";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  feature?: number; // FEATURES.md number
  roles?: Role[]; // undefined = both
}

export interface NavGroup {
  title: string;
  items: NavItem[];
}

// The dashboard exists to manage the product and onboard organizers + their
// events. Attendee-app features (live map, buddy, chats, reviews, DNA, etc.)
// live in the mobile app, not here.
export const navGroups: NavGroup[] = [
  {
    title: "Platform",
    items: [
      { href: "/", label: "Overview", icon: LayoutDashboard },
      { href: "/profile", label: "My Profile", icon: UserCog, roles: ["organizer"] },
      { href: "/organizer-applications", label: "Organizer Applications", icon: UserCheck, roles: ["superadmin"] },
      { href: "/organizers", label: "Organizers", icon: Building2, roles: ["superadmin"] },
      { href: "/artists", label: "Artists", icon: Mic2, roles: ["superadmin"] },
      { href: "/users", label: "Users & Attendees", icon: Users, roles: ["superadmin"] },
      { href: "/settings", label: "Settings", icon: SlidersHorizontal, roles: ["superadmin"] },
    ],
  },
  {
    title: "Payments",
    items: [
      { href: "/payments", label: "Payments", icon: CreditCard, roles: ["superadmin"] },
      { href: "/payouts", label: "Settlements", icon: Banknote, feature: 24 },
      { href: "/refunds", label: "Refunds", icon: Undo2, feature: 10, roles: ["organizer"] },
      { href: "/wallet", label: "Event Wallet", icon: Wallet, feature: 26, roles: ["organizer"] },
      { href: "/reconciliation", label: "Reconciliation", icon: Scale, feature: 27, roles: ["organizer"] },
    ],
  },
  {
    title: "Events",
    items: [
      { href: "/events", label: "All Events", icon: CalendarDays },
      // Organizers onboard their own events; superadmin reviews & approves them.
      { href: "/events/onboarding", label: "Event Onboarding", icon: Sparkles, feature: 20, roles: ["organizer"] },
      { href: "/approvals", label: "Event Approvals", icon: ClipboardCheck, feature: 20, roles: ["superadmin"] },
      { href: "/analytics", label: "Analytics", icon: Activity, feature: 25 },
    ],
  },
  {
    title: "On-Ground Ops",
    items: [
      { href: "/sos", label: "SOS Console", icon: Siren, feature: 12 },
    ],
  },
  {
    title: "Social & Community",
    items: [
      { href: "/stories", label: "Stories & Posts", icon: Clapperboard, feature: 18 },
    ],
  },
  {
    title: "Post-Event & Access",
    items: [
      { href: "/gallery", label: "Photo Gallery", icon: Images, feature: 29 },
      { href: "/accessibility", label: "Accessibility", icon: Accessibility, feature: 28, roles: ["organizer"] },
    ],
  },
];

export const allItems = navGroups.flatMap((g) => g.items);
