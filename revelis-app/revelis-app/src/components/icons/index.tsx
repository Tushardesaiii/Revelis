/**
 * All app icons via lucide-react-native.
 * Components are exported under the same names as before so no screen imports change.
 */
import React from 'react';
import { Image } from 'react-native';
import * as rs from '@/lib/responsive';
import {
  Home, Compass, Sparkles, Ticket, User, Flame,
  Bell, Search, Heart, Star, MapPin, Calendar,
  ChevronRight, ChevronDown, ArrowLeft, X, Plus, Minus,
  Lock, Phone, Camera, Eye, Download, Share2,
  BookOpen, Image as ImageIcon, Film, Music, Laugh,
  Trophy, Radio, LayoutGrid, Disc,
  MessageCircle, Users, Shield, ShieldCheck,
  Map, Building, Building2, ParkingSquare, CreditCard,
  Banknote, Wallet, QrCode, Tag, FileCheck, RefreshCcw,
  BarChart3, TrendingUp, Megaphone, Settings, Trash2,
  Pencil, Filter, HelpCircle, WifiOff, Vote, Bot,
  AlertTriangle, Check, Bookmark, Dna, ZapIcon,
  Send, Smile, Hourglass,
} from 'lucide-react-native';

// ─── ICON PROPS ──────────────────────────────────────────────────────────────

interface IconProps {
  size?: number;
  color?: string;
  strokeWidth?: number;
}

// Scaled so a caller that omits `size` still tracks the device, matching the
// explicit `rs.ms(...)` sizes every call site passes today.
const d = { size: rs.ms(24), color: '#F5F2EE', strokeWidth: 1.5 };

// ─── TAB BAR ─────────────────────────────────────────────────────────────────

export const TabHome       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Home size={size} color={color} strokeWidth={strokeWidth} />;
export const TabExplore    = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Compass size={size} color={color} strokeWidth={strokeWidth} />;
export const TabVibes      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Flame size={size} color={color} strokeWidth={strokeWidth} />;
export const TabReveliAI   = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Sparkles size={size} color={color} strokeWidth={strokeWidth} />;
export const TabBookings   = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Ticket size={size} color={color} strokeWidth={strokeWidth} />;
export const TabProfile    = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <User size={size} color={color} strokeWidth={strokeWidth} />;

// ─── CATEGORY ICONS ──────────────────────────────────────────────────────────

export const IconCatAll        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <LayoutGrid size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatMovies     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Film size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatGarba      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Disc size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatMusic      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Music size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatSports     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Trophy size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatComedy     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Laugh size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCatLiveEvents = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Radio size={size} color={color} strokeWidth={strokeWidth} />;

// ─── NAVIGATION ──────────────────────────────────────────────────────────────

export const IconBack         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ArrowLeft size={size} color={color} strokeWidth={strokeWidth} />;
export const IconClose        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <X size={size} color={color} strokeWidth={strokeWidth} />;
export const IconChevronRight = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ChevronRight size={size} color={color} strokeWidth={strokeWidth} />;
export const IconChevronDown  = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ChevronDown size={size} color={color} strokeWidth={strokeWidth} />;

// ─── ACTIONS ─────────────────────────────────────────────────────────────────

export const IconSearch       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Search size={size} color={color} strokeWidth={strokeWidth} />;
export const IconNotification = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Bell size={size} color={color} strokeWidth={strokeWidth} />;
export const IconHeart        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Heart size={size} color={color} strokeWidth={strokeWidth} />;
export const IconHeartFilled  = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Heart size={size} color={color} strokeWidth={strokeWidth} fill={color} />;
export const IconStar         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Star size={size} color={color} strokeWidth={strokeWidth} fill={color} />;
export const IconStarOutline  = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Star size={size} color={color} strokeWidth={strokeWidth} />;
export const IconShare        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Share2 size={size} color={color} strokeWidth={strokeWidth} />;
export const IconBookmark     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Bookmark size={size} color={color} strokeWidth={strokeWidth} />;
export const IconFilter       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Filter size={size} color={color} strokeWidth={strokeWidth} />;
export const IconDownload     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Download size={size} color={color} strokeWidth={strokeWidth} />;
export const IconEdit         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Pencil size={size} color={color} strokeWidth={strokeWidth} />;
export const IconTrash        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Trash2 size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPlus         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Plus size={size} color={color} strokeWidth={strokeWidth} />;
export const IconMinus        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Minus size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCheck        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Check size={size} color={color} strokeWidth={strokeWidth} />;
export const IconEye          = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Eye size={size} color={color} strokeWidth={strokeWidth} />;
export const IconSettings     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Settings size={size} color={color} strokeWidth={strokeWidth} />;
export const IconCamera       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Camera size={size} color={color} strokeWidth={strokeWidth} />;
export const IconArrowUp      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ZapIcon size={size} color={color} strokeWidth={strokeWidth} />;
export const IconSend         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Send size={size} color={color} strokeWidth={strokeWidth} />;
export const IconSmile        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Smile size={size} color={color} strokeWidth={strokeWidth} />;

// ─── INFO & STATUS ───────────────────────────────────────────────────────────

export const IconCalendar     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Calendar size={size} color={color} strokeWidth={strokeWidth} />;
export const IconLocation     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <MapPin size={size} color={color} strokeWidth={strokeWidth} />;
export const IconClock        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Calendar size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPending      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Hourglass size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPhone        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Phone size={size} color={color} strokeWidth={strokeWidth} />;
export const IconLock         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Lock size={size} color={color} strokeWidth={strokeWidth} />;
export const IconHelp         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <HelpCircle size={size} color={color} strokeWidth={strokeWidth} />;
export const IconOffline      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <WifiOff size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPrivacy      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ShieldCheck size={size} color={color} strokeWidth={strokeWidth} />;

// ─── SOCIAL ──────────────────────────────────────────────────────────────────

export const IconChat         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <MessageCircle size={size} color={color} strokeWidth={strokeWidth} />;
export const IconGroup        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Users size={size} color={color} strokeWidth={strokeWidth} />;
export const IconGarbaBuddy   = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Users size={size} color={color} strokeWidth={strokeWidth} />;
export const IconVote         = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Vote size={size} color={color} strokeWidth={strokeWidth} />;
export const IconStory        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <BookOpen size={size} color={color} strokeWidth={strokeWidth} />;
export const IconGallery      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ImageIcon size={size} color={color} strokeWidth={strokeWidth} />;

// ─── EVENTS & BOOKING ────────────────────────────────────────────────────────

export const IconTicket       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Ticket size={size} color={color} strokeWidth={strokeWidth} />;
export const IconQR           = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <QrCode size={size} color={color} strokeWidth={strokeWidth} />;
export const IconMap          = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Map size={size} color={color} strokeWidth={strokeWidth} />;
export const IconVenue        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Building size={size} color={color} strokeWidth={strokeWidth} />;
export const IconParking      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <ParkingSquare size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPayment      = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <CreditCard size={size} color={color} strokeWidth={strokeWidth} />;
export const IconWallet       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Wallet size={size} color={color} strokeWidth={strokeWidth} />;
export const IconRefund       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <RefreshCcw size={size} color={color} strokeWidth={strokeWidth} />;
export const IconReview       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Star size={size} color={color} strokeWidth={strokeWidth} />;
export const IconAccessibility = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Shield size={size} color={color} strokeWidth={strokeWidth} />;

// ─── ORGANIZER ───────────────────────────────────────────────────────────────

export const IconOrganizer     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Building2 size={size} color={color} strokeWidth={strokeWidth} />;
export const IconAnalytics     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <BarChart3 size={size} color={color} strokeWidth={strokeWidth} />;
export const IconDemand        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <TrendingUp size={size} color={color} strokeWidth={strokeWidth} />;
export const IconMarketing     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Megaphone size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPricing       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Tag size={size} color={color} strokeWidth={strokeWidth} />;
export const IconPayout        = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Banknote size={size} color={color} strokeWidth={strokeWidth} />;
export const IconReconciliation = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <FileCheck size={size} color={color} strokeWidth={strokeWidth} />;
export const IconBotDetect     = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Bot size={size} color={color} strokeWidth={strokeWidth} />;

// ─── SAFETY ──────────────────────────────────────────────────────────────────

export const IconSafety       = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Shield size={size} color={color} strokeWidth={strokeWidth} />;
export const IconSOS          = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <AlertTriangle size={size} color={color} strokeWidth={strokeWidth} />;

// ─── DNA / ONBOARDING ────────────────────────────────────────────────────────

export const IconDNA          = ({ size = d.size, color = d.color, strokeWidth = d.strokeWidth }: IconProps) => <Dna size={size} color={color} strokeWidth={strokeWidth} />;

// ─── BRAND LOGO ──────────────────────────────────────────────────────────────

interface ReveliLogoProps {
  size?: number;
  showGlow?: boolean;
}

export const ReveliLogo = ({ size = 48 }: ReveliLogoProps) => (
  <Image
    source={require('../../../assets/app-logo.png')}
    style={{ width: size, height: size }}
    resizeMode="contain"
  />
);
