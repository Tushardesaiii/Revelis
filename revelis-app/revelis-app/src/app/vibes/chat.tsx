import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, FlatList, Pressable, KeyboardAvoidingView, Platform, StyleSheet, Image, Dimensions, Alert } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Defs, LinearGradient as SvgGradient, Stop, Circle } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, TYPOGRAPHY, FONTS, SPACING, RADIUS, HOLO_SHIMMER } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, SafeAreaWrapper, ShimmerBorder, BottomSheet } from '@/components/ui';
import { IconChevronRight, IconSend, IconSmile, IconClose, IconRefund, IconCheck, IconGroup, IconLock } from '@/components/icons';
import { useVibesStore, MAX_PARTNER_CHANGES, MAX_GROUP_CHANGES } from '@/stores/vibes.store';
import { useAuthStore } from '@/stores/auth.store';
import { vibesService } from '@/services';
import { connectVibeChat } from '@/services/api/vibes.ws';
import { resolveAvatarUri } from '@/services/mock/images';
import type { VibeRoomType } from '@/services/types';
import type { VibeChatMessage, VibeProfile } from '@/types';
import ENV from '@/config/env';
import * as rs from '@/lib/responsive';

// Quick emoji palette for the chat composer.
const EMOJIS = [
  '😀', '😂', '😍', '🥰', '😎', '😉', '😋', '😘',
  '🤩', '🥳', '😅', '🤔', '😴', '😭', '😡', '👍',
  '👎', '👏', '🙏', '🙌', '🔥', '✨', '🎉', '💯',
  '❤️', '💜', '💙', '💃', '🕺', '🎶', '📍', '⏱️',
];

// Quick reactions shown on long-press of a message.
const QUICK_REACTIONS = ['👍', '❤️', '😂', '🔥', '🎉', '😮'];

const STORY_GRADIENT = ['#FF4FA3', '#A35CFF', '#4B54FF'] as const;

/** Emoji → how many reacted + whether *I* reacted with it. */
type Reactions = Record<string, { count: number; mine: boolean }>;

interface Msg {
  id: string;
  sender: 'me' | 'them';
  name?: string;
  /** Sender's profile photo (Instagram-style) for their messages. */
  avatar?: string;
  /** Backend user id — used to resolve a group member's avatar/profile. */
  senderId?: string;
  text: string;
  createdAt: string;
  reactions?: Reactions;
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
}

// Seed a believable opening conversation for the partner / group chat.
function seedMessages(isDM: boolean, peer: string, eventName: string, peerAvatar?: string): Msg[] {
  const now = Date.now();
  const t = (minsAgo: number) => new Date(now - minsAgo * 60000).toISOString();
  const ava = (name: string) => resolveAvatarUri(undefined, name);

  if (isDM) {
    const pa = peerAvatar || ava(peer);
    return [
      { id: 'd3', sender: 'them', name: peer, avatar: pa, text: 'Should we meet at the main gate ~15 min before it starts?', createdAt: t(2) },
      { id: 'd2', sender: 'me', text: "Same here! Can't wait 💃", createdAt: t(5) },
      { id: 'd1', sender: 'them', name: peer, avatar: pa, text: `Hey! So glad we matched for ${eventName} 🎉`, createdAt: t(8) },
    ];
  }

  return [
    { id: 'g5', sender: 'them', name: 'Ananya', avatar: ava('Ananya'), text: "Let's grab food stalls together after the first set 😋", createdAt: t(3) },
    { id: 'g4', sender: 'me', text: "I'm in! Adding it to the plan ✦", createdAt: t(6), reactions: { '🔥': { count: 2, mine: false } } },
    { id: 'g3', sender: 'them', name: 'Rohan', avatar: ava('Rohan'), text: 'Gate A at 6:45 works for everyone?', createdAt: t(9) },
    { id: 'g2', sender: 'them', name: 'Karan', avatar: ava('Karan'), text: `So hyped for ${eventName}! 🔥`, createdAt: t(12), reactions: { '❤️': { count: 3, mine: false }, '🎉': { count: 1, mine: false } } },
    { id: 'g1', sender: 'them', name: 'Ananya', avatar: ava('Ananya'), text: 'Heyy squad! 👋', createdAt: t(15) },
  ];
}

export default function VibeChatScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const params = useLocalSearchParams<{
    title?: string;
    subtitle?: string;
    avatar?: string;
    dm?: string;
    eventId?: string;
    canFind?: string;
    roomType?: string;
    roomId?: string;
    /** ISO timestamp the chat unlocks (72h before the event). */
    activatesAt?: string;
  }>();
  const isDM = params.dm === '1';
  const roomType: VibeRoomType = params.roomType === 'group' ? 'group' : params.roomType === 'partner' ? 'partner' : isDM ? 'partner' : 'group';
  const roomId = params.roomId ?? '';
  // Live backend chat when we have a real room id (and not in mock mode); else
  // fall back to a seeded local demo thread.
  const useBackendChat = !!roomId && !ENV.IS_MOCK;
  const title = params.title || (isDM ? 'Partner' : 'Your Squad');
  const subtitle = params.subtitle || (isDM ? 'Partner chat' : 'Group chat');
  const eventName = subtitle.includes('·') ? subtitle.split('·').slice(-1)[0].trim() : 'the event';

  // ── "Find again" — re-roll this partner / group from the chat detail ──
  const eventId = params.eventId ?? '';
  const changePartner = useVibesStore((s) => s.changePartner);
  const changeGroup = useVibesStore((s) => s.changeGroup);
  const partnerChangesLeft = useVibesStore((s) => s.partnerChangesLeft);
  const groupChangesLeft = useVibesStore((s) => s.groupChangesLeft);
  const selection = useVibesStore((s) => (eventId ? s.selections[eventId] : undefined));
  // Only offer it when we know which event this chat belongs to and the event
  // hasn't already finished.
  const canFind = !!eventId && params.canFind !== '0';
  const changesLeft = isDM ? partnerChangesLeft(eventId) : groupChangesLeft(eventId);
  const maxChanges = isDM ? MAX_PARTNER_CHANGES : MAX_GROUP_CHANGES;

  // ── Live roster (from the store) — powers per-message avatars, the stacked
  // header avatars, the participants sheet, and member profiles. ──────────────
  const group = useVibesStore((s) => (eventId ? s.groups[eventId] : undefined));
  const match = useVibesStore((s) => s.matches.find((m) => m.id === roomId));
  const { user } = useAuthStore();

  const members = useMemo<VibeProfile[]>(() => group?.members ?? [], [group]);
  const memberById = useMemo(() => {
    const map = new Map<string, VibeProfile>();
    members.forEach((m) => {
      if (m.userId) map.set(m.userId, m);
      if (m.id) map.set(m.id, m);
    });
    return map;
  }, [members]);

  const peerProfile = match?.profile;
  const peerAvatar = params.avatar || peerProfile?.avatar;

  // Group chats are named after the event; DMs keep the person's name.
  const displayEventName = group?.eventTitle || eventName;
  const memberCount = members.length + 1; // + you
  const displayTitle = roomType === 'group' ? displayEventName : title;
  const displaySub =
    roomType === 'group' ? `${memberCount} member${memberCount === 1 ? '' : 's'}` : subtitle;

  // Resolve the profile photo to show beside a "them" message (Instagram-style).
  const avatarForMsg = useCallback(
    (m: Msg): string => {
      if (m.avatar) return m.avatar;
      if (roomType === 'partner') return peerAvatar || resolveAvatarUri(undefined, m.name || title);
      const prof = m.senderId ? memberById.get(m.senderId) : undefined;
      return prof?.avatar || resolveAvatarUri(undefined, m.name || 'guest');
    },
    [roomType, peerAvatar, memberById, title],
  );

  // Participants sheet + tapped member profile.
  const [participantsOpen, setParticipantsOpen] = useState(false);
  const [viewProfile, setViewProfile] = useState<VibeProfile | null>(null);

  const openHeaderInfo = useCallback(() => {
    haptics.tap();
    if (roomType === 'group') setParticipantsOpen(true);
    else if (peerProfile) setViewProfile(peerProfile);
  }, [roomType, peerProfile]);

  const handleFindAgain = () => {
    if (changesLeft <= 0) {
      haptics.warning();
      Alert.alert(
        'No changes left',
        `You've used all ${maxChanges} ${isDM ? 'partner' : 'group'} changes for this event.`,
      );
      return;
    }
    Alert.alert(
      isDM ? 'Find a new partner?' : 'Find a new group?',
      isDM
        ? `This ends your current match and starts a fresh search. ${changesLeft} of ${maxChanges} changes left.`
        : `We'll match you with a different squad. ${changesLeft} of ${maxChanges} changes left.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Find again',
          style: 'destructive',
          onPress: () => {
            haptics.tap();
            const evTitle = selection?.eventTitle ?? eventName;
            const poster = selection?.eventPoster ?? '';
            const q = `?eventId=${encodeURIComponent(eventId)}&title=${encodeURIComponent(evTitle)}&poster=${encodeURIComponent(poster)}`;
            if (isDM) {
              changePartner(eventId);
              router.replace(`/vibes/partner${q}` as any);
            } else {
              changeGroup(eventId);
              router.replace(`/vibes/group${q}` as any);
            }
          },
        },
      ],
    );
  };

  // ── 72h send lock ─────────────────────────────────────────────────────────
  // The room always opens (you can read the thread and see who you matched
  // with); only sending waits for the unlock, mirroring the backend, which
  // serves history freely but rejects a send before `chatActivatesAt`. Ticking
  // every 30s means the composer unlocks on its own while the screen is open,
  // instead of stranding someone who's sitting there at the boundary.
  const activatesAtMs = params.activatesAt ? new Date(params.activatesAt).getTime() : NaN;
  const [nowMs, setNowMs] = useState(() => Date.now());
  const locked = Number.isFinite(activatesAtMs) && nowMs < activatesAtMs;
  useEffect(() => {
    if (!locked) return;
    const id = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, [locked]);

  // "2d 4h" → "4h 12m" → "8m" as the unlock approaches.
  const unlockCountdown = useMemo(() => {
    const mins = Math.max(0, Math.floor((activatesAtMs - nowMs) / 60000));
    const d = Math.floor(mins / 1440);
    const h = Math.floor((mins % 1440) / 60);
    const m = mins % 60;
    if (d > 0) return `${d}d ${h}h`;
    if (h > 0) return `${h}h ${m}m`;
    return `${Math.max(1, m)}m`;
  }, [activatesAtMs, nowMs]);

  const flatListRef = useRef<FlatList>(null);
  const quickActions = isDM
    ? ['See you there! 🎉', 'Share location 📍', 'What are you wearing?']
    : ['Where are we meeting?', "I'm running late ⏱️", 'Share the plan ✦'];

  const [messages, setMessages] = useState<Msg[]>(() => (useBackendChat ? [] : seedMessages(isDM, title, eventName, params.avatar)));
  const [inputText, setInputText] = useState('');

  // Load history + open the realtime socket for a real chat room.
  useEffect(() => {
    if (!useBackendChat) return;
    let mounted = true;
    const toMsg = (m: VibeChatMessage): Msg => ({
      id: m.id,
      sender: m.isMine ? 'me' : 'them',
      name: m.isMine ? undefined : m.senderName,
      senderId: m.senderUserId,
      text: m.body,
      createdAt: m.createdAt,
    });
    vibesService
      .getChatHistory(roomType, roomId)
      .then((rows) => {
        if (mounted) setMessages(rows.map(toMsg).reverse()); // newest-first for the inverted list
      })
      .catch(() => {});
    const socket = connectVibeChat({
      roomType,
      roomId,
      onMessage: (m) =>
        setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [toMsg(m), ...prev])),
    });
    return () => {
      mounted = false;
      socket.close();
    };
  }, [useBackendChat, roomType, roomId]);
  const [showEmoji, setShowEmoji] = useState(false);
  // The message whose reaction picker is open (long-press), with where to
  // float the picker on screen.
  const [reacting, setReacting] = useState<{ id: string; top: number; mine: boolean } | null>(null);

  const addEmoji = useCallback((emoji: string) => {
    haptics.tap();
    setInputText((prev) => prev + emoji);
  }, []);

  const openReactions = useCallback((id: string, pageY: number, mine: boolean) => {
    haptics.tap();
    const { height } = Dimensions.get('window');
    // Float the picker just above the touch point, clamped on-screen.
    const top = Math.min(Math.max(pageY - 64, 80), height - 220);
    setReacting((prev) => (prev?.id === id ? null : { id, top, mine }));
  }, []);

  // Toggle my reaction with `emoji` on message `id`.
  const toggleReaction = useCallback((id: string, emoji: string) => {
    haptics.tap();
    setReacting(null);
    setMessages((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const reactions: Reactions = { ...(m.reactions ?? {}) };
        const cur = reactions[emoji];
        if (cur?.mine) {
          const count = cur.count - 1;
          if (count <= 0) delete reactions[emoji];
          else reactions[emoji] = { count, mine: false };
        } else {
          reactions[emoji] = { count: (cur?.count ?? 0) + 1, mine: true };
        }
        return { ...m, reactions };
      }),
    );
  }, []);

  const handleSend = useCallback(
    (textToSend?: string) => {
      const text = (textToSend ?? inputText).trim();
      if (!text || locked) return;
      haptics.tap();
      const msg: Msg = {
        id: `tmp-${Date.now()}`,
        sender: 'me',
        text,
        createdAt: new Date().toISOString(),
      };
      setMessages((prev) => [msg, ...prev]);
      if (!textToSend) setInputText('');
      if (useBackendChat) {
        // Persist + fan out to the other room members in realtime.
        vibesService.sendChatMessage(roomType, roomId, text).catch(() => {});
      }
    },
    [inputText, locked, useBackendChat, roomType, roomId],
  );

  const renderItem = useCallback(
    ({ item }: { item: Msg }) => {
      const time = formatTime(item.createdAt);
      const mine = item.sender === 'me';
      const reactionEntries = item.reactions ? Object.entries(item.reactions) : [];

      const pills =
        reactionEntries.length > 0 ? (
          <View style={[styles.reactionPills, mine ? styles.alignRight : styles.alignLeft]}>
            {reactionEntries.map(([emoji, r]) => (
              <Pressable
                key={emoji}
                style={[styles.reactionPill, r.mine && styles.reactionPillMine]}
                onPress={() => toggleReaction(item.id, emoji)}
                accessibilityRole="button"
                accessibilityLabel={`${emoji} ${r.count}`}
              >
                <Text style={styles.reactionPillEmoji}>{emoji}</Text>
                <Text style={styles.reactionPillCount}>{r.count}</Text>
              </Pressable>
            ))}
          </View>
        ) : null;

      if (mine) {
        return (
          <View style={styles.userMessageWrap}>
            <Pressable
              onLongPress={(e) => openReactions(item.id, e.nativeEvent.pageY, true)}
              delayLongPress={220}
            >
              <View style={styles.userBubbleBorder}>
                <View style={styles.userBubble}>
                  <Text style={styles.userText}>{item.text}</Text>
                  <Text style={styles.userTime}>{time}</Text>
                </View>
              </View>
            </Pressable>
            {pills}
          </View>
        );
      }
      const openSender = () => {
        const prof =
          roomType === 'partner'
            ? peerProfile
            : item.senderId
              ? memberById.get(item.senderId)
              : undefined;
        if (prof) {
          haptics.tap();
          setViewProfile(prof);
        }
      };
      return (
        <View style={styles.themRow}>
          <Pressable onPress={openSender} accessibilityRole="button" accessibilityLabel={item.name ? `View ${item.name}'s profile` : 'View profile'}>
            <Image source={{ uri: avatarForMsg(item) }} style={styles.themMsgAvatar} />
          </Pressable>
          <View style={styles.themMessageWrap}>
            {roomType === 'group' && item.name ? <Text style={styles.themName}>{item.name}</Text> : null}
            <Pressable
              onLongPress={(e) => openReactions(item.id, e.nativeEvent.pageY, false)}
              delayLongPress={220}
            >
              <View style={styles.themBubbleBorder}>
                <View style={styles.themBubble}>
                  <Text style={styles.themText}>{item.text}</Text>
                  <Text style={styles.messageTime}>{time}</Text>
                </View>
              </View>
            </Pressable>
            {pills}
          </View>
        </View>
      );
    },
    [openReactions, toggleReaction, avatarForMsg, roomType, peerProfile, memberById],
  );

  const initial = (displayTitle || title).charAt(0).toUpperCase();

  return (
    <SafeAreaWrapper>
      {/* Header — same immersive style as Revelis AI chat */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.back()} />

        {/* Avatar + title — tap to see the participants (group) or profile (DM). */}
        <Pressable
          style={styles.headerMain}
          onPress={openHeaderInfo}
          disabled={roomType === 'partner' && !peerProfile}
          accessibilityRole="button"
          accessibilityLabel={roomType === 'group' ? 'See group participants' : 'See profile'}
        >
          {roomType === 'group' ? (
            members.length > 0 ? (
              <View style={styles.headerStack}>
                {members.slice(0, 3).map((m, i) => (
                  <Image
                    key={m.id}
                    source={{ uri: m.avatar }}
                    style={[styles.headerStackAvatar, i > 0 && styles.headerStackOverlap, { zIndex: 3 - i }]}
                  />
                ))}
              </View>
            ) : (
              <LinearGradient colors={STORY_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerAvatar}>
                <IconGroup size={rs.ms(18)} color={COLORS.white} />
              </LinearGradient>
            )
          ) : peerAvatar ? (
            <Image source={{ uri: peerAvatar }} style={styles.headerAvatarImg} />
          ) : (
            <LinearGradient colors={STORY_GRADIENT} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.headerAvatar}>
              <Text style={styles.headerAvatarText}>{initial}</Text>
            </LinearGradient>
          )}
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>{displayTitle}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{displaySub}</Text>
          </View>
        </Pressable>

        {/* Find again — re-roll this partner / group (top-right corner) */}
        {canFind && (
          <Pressable
            style={[styles.findAgainBtn, changesLeft <= 0 && styles.findAgainBtnDisabled]}
            onPress={handleFindAgain}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={
              changesLeft <= 0 ? 'No changes left' : `Find a new ${isDM ? 'partner' : 'group'}`
            }
          >
            <IconRefund size={rs.ms(15)} color={changesLeft <= 0 ? COLORS.mutedText : COLORS.neonPink} />
            <Text style={[styles.findAgainText, changesLeft <= 0 && { color: COLORS.mutedText }]}>
              Find again
            </Text>
          </Pressable>
        )}
      </View>

      <KeyboardAvoidingView
        style={styles.chatArea}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderItem}
          inverted
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          onScrollBeginDrag={() => setReacting(null)}
          ListFooterComponent={() => <View style={{ height: rs.ms(20) }} />}
        />

        {/* Quick suggestion pills — nothing to suggest while sending is locked. */}
        <View style={{ backgroundColor: COLORS.appBlack, display: locked ? 'none' : 'flex' }}>
          <FlatList
            horizontal
            data={quickActions}
            showsHorizontalScrollIndicator={false}
            keyExtractor={(item) => item}
            contentContainerStyle={styles.quickRow}
            renderItem={({ item }) => (
              <Pressable
                style={styles.quickPill}
                onPress={() => handleSend(item)}
                accessibilityRole="button"
                accessibilityLabel={item}
              >
                <Text style={styles.quickPillText}>{item}</Text>
                <IconChevronRight size={rs.ms(12)} color={COLORS.textSecondary} />
              </Pressable>
            )}
          />
        </View>

        {/* Emoji palette */}
        {showEmoji && !locked && (
          <View style={styles.emojiPanel}>
            <FlatList
              data={EMOJIS}
              numColumns={8}
              keyExtractor={(item) => item}
              keyboardShouldPersistTaps="always"
              showsVerticalScrollIndicator={false}
              columnWrapperStyle={styles.emojiRow}
              contentContainerStyle={styles.emojiGrid}
              renderItem={({ item }) => (
                <Pressable
                  style={styles.emojiCell}
                  onPress={() => addEmoji(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`Emoji ${item}`}
                >
                  <Text style={styles.emojiText}>{item}</Text>
                </Pressable>
              )}
            />
          </View>
        )}

        {/* Locked composer — says when it opens rather than offering an input
            whose send the backend would reject anyway. */}
        {locked ? (
          <View style={[styles.lockedBar, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
            <View style={styles.lockedPill}>
              <IconLock size={rs.ms(15)} color={COLORS.textSecondary} />
              <Text style={styles.lockedText} numberOfLines={1}>
                Chat opens in {unlockCountdown}
              </Text>
            </View>
            <Text style={styles.lockedHint}>
              Messages unlock 72h before the event — you can still see who you matched with.
            </Text>
          </View>
        ) : (
        /* Input bar — emoji (left) · text · send icon (right) */
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
          <Pressable
            style={styles.emojiButton}
            onPress={() => setShowEmoji((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={showEmoji ? 'Hide emojis' : 'Add emoji'}
          >
            {showEmoji ? (
              <IconClose size={rs.ms(22)} color={COLORS.textSecondary} />
            ) : (
              <IconSmile size={rs.ms(24)} color={COLORS.textSecondary} />
            )}
          </Pressable>

          <TextInput
            style={styles.textInput}
            placeholder={isDM ? 'Message your partner...' : 'Message the squad...'}
            placeholderTextColor={COLORS.mutedText}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={() => handleSend()}
            onFocus={() => setShowEmoji(false)}
            returnKeyType="send"
            accessibilityLabel="Message input"
          />

          <Pressable
            onPress={() => handleSend()}
            disabled={!inputText.trim()}
            style={[styles.sendButton, !inputText.trim() && styles.sendButtonDisabled]}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            {/* Black circle with the holographic shimmer ring */}
            <ShimmerBorder
              borderRadius={26}
              borderWidth={2}
              innerColor={COLORS.appBlack}
              colors={HOLO_SHIMMER}
              spinDuration={4800}
              style={styles.sendRing}
              innerStyle={styles.sendRingInner}
            >
              <View style={styles.sendIconNudge}>
                <IconSend size={rs.ms(19)} color={COLORS.white} />
              </View>
            </ShimmerBorder>
          </Pressable>
        </View>
        )}
      </KeyboardAvoidingView>

      {/* Reaction picker — dims the whole screen; tap anywhere to dismiss */}
      {reacting && (
        <View style={StyleSheet.absoluteFill}>
          <Pressable
            style={styles.reactionBackdrop}
            onPress={() => setReacting(null)}
            accessibilityRole="button"
            accessibilityLabel="Close reactions"
          />
          <View
            style={[
              styles.reactionPicker,
              { top: reacting.top },
              reacting.mine ? styles.pickerRight : styles.pickerLeft,
            ]}
          >
            {QUICK_REACTIONS.map((e) => (
              <Pressable
                key={e}
                style={styles.pickerEmojiBtn}
                onPress={() => toggleReaction(reacting.id, e)}
                accessibilityRole="button"
                accessibilityLabel={`React ${e}`}
              >
                <Text style={styles.pickerEmoji}>{e}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}

      {/* Group participants — the event's squad. Tap anyone to see their vibe. */}
      <BottomSheet
        isVisible={participantsOpen}
        onClose={() => setParticipantsOpen(false)}
        title={`${memberCount} in this squad`}
        snapPoints={[70]}
      >
        <Text style={styles.sheetSubtitle} numberOfLines={1}>{displayEventName}</Text>
        <FlatList
          data={members}
          keyExtractor={(m) => m.id}
          keyboardShouldPersistTaps="handled"
          ListHeaderComponent={
            <View style={styles.participantRow}>
              <Image source={{ uri: resolveAvatarUri(user?.avatar, user?.id ?? user?.phone) }} style={styles.participantAvatar} />
              <View style={styles.participantInfo}>
                <Text style={styles.participantName}>You</Text>
                <Text style={styles.participantMeta}>That's you</Text>
              </View>
            </View>
          }
          renderItem={({ item: m }) => (
            <Pressable
              style={styles.participantRow}
              onPress={() => setViewProfile(m)}
              accessibilityRole="button"
              accessibilityLabel={`View ${m.name}'s profile`}
            >
              <Image source={{ uri: m.avatar }} style={styles.participantAvatar} />
              <View style={styles.participantInfo}>
                <View style={styles.participantNameRow}>
                  <Text style={styles.participantName} numberOfLines={1}>{m.name}</Text>
                  {m.isVerified && (
                    <View style={styles.verifiedDot}>
                      <IconCheck size={rs.ms(9)} color={COLORS.white} />
                    </View>
                  )}
                </View>
                <Text style={styles.participantMeta} numberOfLines={1}>
                  {[m.age ? `${m.age}` : null, m.city].filter(Boolean).join(' · ')}
                  {m.matchScore ? `  ·  ${m.matchScore}% vibe` : ''}
                </Text>
              </View>
              <IconChevronRight size={rs.ms(16)} color={COLORS.mutedText} />
            </Pressable>
          )}
          ListEmptyComponent={<Text style={styles.sheetEmpty}>Your squad is forming — check back soon.</Text>}
        />
      </BottomSheet>

      {/* A single member's profile — features, vibe preferences & socials. */}
      <BottomSheet
        isVisible={!!viewProfile}
        onClose={() => setViewProfile(null)}
        title="Profile"
        snapPoints={[80]}
      >
        {viewProfile && <MemberProfile profile={viewProfile} />}
      </BottomSheet>
    </SafeAreaWrapper>
  );
}

// A member's full vibe profile: photo, verified, vibe-match, bio, personality
// and interests.
function MemberProfile({ profile }: { profile: VibeProfile }) {
  return (
    <View style={styles.profileWrap}>
      <View style={styles.profileHead}>
        <Image source={{ uri: profile.avatar }} style={styles.profileAvatar} />
        <View style={styles.profileHeadInfo}>
          <View style={styles.participantNameRow}>
            <Text style={styles.profileName} numberOfLines={1}>{profile.name}</Text>
            {profile.isVerified && (
              <View style={styles.verifiedDot}>
                <IconCheck size={rs.ms(10)} color={COLORS.white} />
              </View>
            )}
          </View>
          <Text style={styles.profileMeta}>
            {[profile.age ? `${profile.age}` : null, profile.gender, profile.city].filter(Boolean).join(' · ')}
          </Text>
          {!!profile.matchScore && (
            <View style={styles.profileScorePill}>
              <Text style={styles.profileScoreText}>✦ {profile.matchScore}% vibe match</Text>
            </View>
          )}
        </View>
      </View>

      {!!profile.bio && <Text style={styles.profileBio}>{profile.bio}</Text>}

      {profile.personalityTags?.length > 0 && (
        <>
          <Text style={styles.profileSection}>Personality</Text>
          <View style={styles.profileChips}>
            {profile.personalityTags.map((t) => (
              <View key={t} style={[styles.profileChip, styles.profileChipAccent]}>
                <Text style={[styles.profileChipText, styles.profileChipTextAccent]}>{t}</Text>
              </View>
            ))}
          </View>
        </>
      )}

      {profile.interests?.length > 0 && (
        <>
          <Text style={styles.profileSection}>Vibe preferences</Text>
          <View style={styles.profileChips}>
            {profile.interests.map((it) => (
              <View key={it} style={styles.profileChip}>
                <Text style={styles.profileChipText}>{it}</Text>
              </View>
            ))}
          </View>
        </>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    height: rs.ms(56),
    gap: SPACING.md,
    backgroundColor: COLORS.appBlack,
  },
  headerAvatar: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerAvatarImg: {
    width: rs.ms(36),
    height: rs.ms(36),
    borderRadius: rs.ms(18),
    backgroundColor: COLORS.glassCard,
  },
  headerAvatarText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(16),
    color: COLORS.white,
  },
  headerInfo: {
    flex: 1,
  },
  findAgainBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(4),
    paddingHorizontal: SPACING.sm + 2,
    paddingVertical: rs.ms(7),
    borderRadius: RADIUS.full,
    backgroundColor: `${COLORS.neonPink}1A`,
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}55`,
  },
  findAgainBtnDisabled: {
    backgroundColor: COLORS.glassCard,
    borderColor: COLORS.stroke,
  },
  findAgainText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '700',
  },
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: COLORS.textPrimary,
  },
  headerSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },
  chatArea: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  messageList: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.lg,
  },

  // Their messages (left) — avatar + bubble column (Instagram-style)
  themRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
    marginRight: SPACING.xxl,
  },
  themMsgAvatar: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: COLORS.stroke,
    marginBottom: rs.ms(2),
  },
  themMessageWrap: {
    alignItems: 'flex-start',
    flexShrink: 1,
  },
  themName: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginBottom: rs.ms(4),
    marginLeft: SPACING.sm,
  },
  themBubbleBorder: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
    borderBottomLeftRadius: SPACING.xs,
    padding: rs.ms(1),
  },
  themBubble: {
    backgroundColor: '#0D0D0F',
    borderRadius: RADIUS.card - 1,
    borderBottomLeftRadius: SPACING.xs - 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  themText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(22),
  },
  messageTime: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },

  // My messages (right)
  userMessageWrap: {
    alignItems: 'flex-end',
    marginBottom: SPACING.md,
    marginLeft: SPACING.xxl,
  },
  userBubbleBorder: {
    maxWidth: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
    borderBottomRightRadius: SPACING.xs,
    padding: rs.ms(1),
  },
  userBubble: {
    backgroundColor: '#0D0D0F',
    borderRadius: RADIUS.card - 1,
    borderBottomRightRadius: SPACING.xs - 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
  },
  userText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(22),
  },
  userTime: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
    alignSelf: 'flex-end',
  },

  // Message reactions
  alignLeft: { alignSelf: 'flex-start' },
  alignRight: { alignSelf: 'flex-end' },
  reactionBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
  },
  reactionPicker: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(2),
    backgroundColor: '#1B1B21',
    borderRadius: RADIUS.full,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: rs.ms(6),
    paddingVertical: rs.ms(6),
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: rs.ms(12),
    shadowOffset: { width: 0, height: rs.ms(6) },
    elevation: 12,
  },
  pickerLeft: { left: SCREEN_PADDING },
  pickerRight: { right: SCREEN_PADDING },
  pickerEmojiBtn: {
    paddingHorizontal: rs.ms(5),
    paddingVertical: rs.ms(2),
  },
  pickerEmoji: {
    fontSize: rs.fs(24),
  },
  reactionPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: rs.ms(4),
    marginTop: rs.ms(5),
    marginHorizontal: SPACING.sm,
  },
  reactionPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(3),
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.full,
    paddingHorizontal: rs.ms(7),
    paddingVertical: rs.ms(2),
  },
  reactionPillMine: {
    backgroundColor: 'rgba(163, 92, 255, 0.22)',
    borderColor: 'rgba(163, 92, 255, 0.5)',
  },
  reactionPillEmoji: {
    fontSize: rs.fs(12),
  },
  reactionPillCount: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: COLORS.textSecondary,
  },

  // Quick suggestions
  quickRow: {
    gap: SPACING.sm,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
    paddingBottom: SPACING.md,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: rs.ms(14),
    paddingVertical: rs.ms(10),
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  quickPillText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(12),
    color: COLORS.textSecondary,
  },

  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
  // Stands in for the input bar until the 72h unlock.
  lockedBar: {
    alignItems: 'center',
    gap: SPACING.sm,
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.md,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
  lockedPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(7),
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.glassCard,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  lockedText: {
    ...TYPOGRAPHY.bodySmall,
    fontFamily: FONTS.semiBold,
    color: COLORS.textPrimary,
  },
  lockedHint: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    textAlign: 'center',
  },
  textInput: {
    flex: 1,
    height: rs.ms(52),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    borderRadius: rs.ms(14),
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  emojiButton: {
    width: rs.ms(44),
    height: rs.ms(52),
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButton: {
    width: rs.ms(52),
    height: rs.ms(52),
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendRing: {
    width: rs.ms(52),
    height: rs.ms(52),
    borderRadius: rs.ms(26),
  },
  sendRingInner: {
    width: rs.ms(48),
    height: rs.ms(48),
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Optically center the paper-plane glyph (its mass sits lower-left).
  sendIconNudge: {
    transform: [{ translateX: 1 }, { translateY: -1 }],
  },
  sendButtonDisabled: {
    opacity: 0.4,
  },

  // Emoji palette
  emojiPanel: {
    maxHeight: rs.ms(220),
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
  emojiGrid: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.md,
  },
  emojiRow: {
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  emojiCell: {
    width: rs.ms(40),
    height: rs.ms(40),
    alignItems: 'center',
    justifyContent: 'center',
  },
  emojiText: {
    fontSize: rs.fs(26),
  },

  // Header — tappable avatar + title
  headerMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  headerStack: {
    flexDirection: 'row',
    alignItems: 'center',
    width: rs.ms(44),
    height: rs.ms(36),
  },
  headerStackAvatar: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    backgroundColor: COLORS.stroke,
    borderWidth: 1.5,
    borderColor: COLORS.appBlack,
  },
  headerStackOverlap: {
    marginLeft: rs.ms(-12),
  },

  // Verified badge (shared)
  verifiedDot: {
    width: rs.ms(16),
    height: rs.ms(16),
    borderRadius: rs.ms(8),
    backgroundColor: COLORS.neonPink,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Participants sheet
  sheetSubtitle: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginBottom: SPACING.md,
  },
  sheetEmpty: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.mutedText,
    paddingVertical: SPACING.md,
  },
  participantRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
    paddingVertical: SPACING.sm + 2,
  },
  participantAvatar: {
    width: rs.ms(44),
    height: rs.ms(44),
    borderRadius: rs.ms(22),
    backgroundColor: COLORS.stroke,
  },
  participantInfo: {
    flex: 1,
  },
  participantNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(6),
  },
  participantName: {
    ...TYPOGRAPHY.bodySmall,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  participantMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(1),
  },

  // Member profile sheet
  profileWrap: {
    paddingBottom: SPACING.lg,
  },
  profileHead: {
    flexDirection: 'row',
    gap: SPACING.md,
    marginBottom: SPACING.lg,
  },
  profileAvatar: {
    width: rs.ms(76),
    height: rs.ms(76),
    borderRadius: rs.ms(38),
    backgroundColor: COLORS.stroke,
  },
  profileHeadInfo: {
    flex: 1,
    justifyContent: 'center',
    gap: rs.ms(4),
  },
  profileName: {
    ...TYPOGRAPHY.title,
    fontWeight: '700',
    color: COLORS.textPrimary,
    flexShrink: 1,
  },
  profileMeta: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    textTransform: 'capitalize',
  },
  profileScorePill: {
    alignSelf: 'flex-start',
    backgroundColor: `${COLORS.neonPink}1A`,
    borderWidth: 1,
    borderColor: `${COLORS.neonPink}55`,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(3),
    marginTop: rs.ms(2),
  },
  profileScoreText: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    fontWeight: '700',
  },
  profileBio: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    lineHeight: rs.fs(21),
    marginBottom: SPACING.md,
  },
  profileSection: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    fontWeight: '700',
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  profileChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: SPACING.sm,
  },
  profileChip: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderWidth: 1,
    borderColor: COLORS.stroke,
    borderRadius: RADIUS.full,
    paddingHorizontal: SPACING.md,
    paddingVertical: rs.ms(6),
  },
  profileChipText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
  profileChipAccent: {
    backgroundColor: `${COLORS.royalPurple}1A`,
    borderColor: `${COLORS.royalPurple}55`,
  },
  profileChipTextAccent: {
    color: COLORS.textPrimary,
  },
});
