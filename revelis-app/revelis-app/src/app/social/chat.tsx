import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, FlatList, Pressable, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as haptics from '@/lib/haptics';
import { COLORS, GRADIENTS, TYPOGRAPHY, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING, SCREEN_WIDTH } from '@/constants/layout';
import { GlassCard, GlassBackButton } from '@/components/ui';
import { IconPlus, IconChevronRight } from '@/components/icons';
import { chatService, CURRENT_USER_ID } from '@/services';
import type { ChatMessage } from '@/types';
import * as rs from '@/lib/responsive';

const AI_USER_ID = 'reveli-ai';
const AVATAR_COLORS = [COLORS.neonPink, COLORS.electricBlue, COLORS.royalPurple, COLORS.cyanGlow, COLORS.violet, COLORS.success];

interface DisplayMessage extends ChatMessage {
  userName: string;
  isOwn: boolean;
  isAI: boolean;
}

const MOCK_MESSAGES: DisplayMessage[] = [
  {
    id: '1', groupId: 'g1', userId: 'u1', text: 'Hey everyone! So excited for Neon Garba Nights!', type: 'text', createdAt: '2024-10-12T10:00:00Z',
    userName: 'Priya Sharma', isOwn: false, isAI: false,
  },
  {
    id: '2', groupId: 'g1', userId: 'u2', text: 'Same here! Anyone know if there is parking nearby?', type: 'text', createdAt: '2024-10-12T10:02:00Z',
    userName: 'Karan Patel', isOwn: false, isAI: false,
  },
  {
    id: '3', groupId: 'g1', userId: AI_USER_ID, text: 'Hi Karan! There are 3 parking zones near GMDC Ground - Zone A (closest, 2 min walk), Zone B, and Zone C. I can share the parking map if you\'d like.', type: 'text', createdAt: '2024-10-12T10:03:00Z',
    userName: 'Revelis AI Assistant', isOwn: false, isAI: true,
  },
  {
    id: '4', groupId: 'g1', userId: CURRENT_USER_ID, text: 'Let\'s book the VIP section together!', type: 'text', createdAt: '2024-10-12T10:05:00Z',
    userName: 'You', isOwn: true, isAI: false,
  },
  {
    id: '5', groupId: 'g1', userId: 'u3', text: 'I\'m in for VIP! When should we meet at the venue?', type: 'text', createdAt: '2024-10-12T10:07:00Z',
    userName: 'Neha Desai', isOwn: false, isAI: false,
  },
  {
    id: '6', groupId: 'g1', userId: 'u4', text: 'Doors open at 7 PM, let\'s gather at Gate A by 6:45', type: 'text', createdAt: '2024-10-12T10:08:00Z',
    userName: 'Dhruv Mehta', isOwn: false, isAI: false,
  },
];

const QUICK_ACTIONS = ['View Parking Map', 'Event Info'];

const OWN_BUBBLE_BORDER = [
  'rgba(10,10,15,0)',
  '#FF4FA3',
  'rgba(255,79,163,0.35)',
  'rgba(10,10,15,0)',
] as const;

function getAvatarColor(userId: string): string {
  const hash = userId.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  return AVATAR_COLORS[hash % AVATAR_COLORS.length];
}

function formatTime(dateString: string): string {
  const d = new Date(dateString);
  return d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function MessageBubble({ message }: { message: DisplayMessage }) {
  if (message.isAI) {
    return (
      <View style={styles.aiMessageWrap}>
        <GlassCard borderColors={[...GRADIENTS.aiGlow]} borderRadius={RADIUS.card}>
          <View style={styles.aiMessageInner}>
            <View style={styles.aiBadgeRow}>
              <LinearGradient
                colors={[...GRADIENTS.primaryCta]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.aiBadge}
              >
                <Text style={styles.aiBadgeText}>AI</Text>
              </LinearGradient>
              <Text style={styles.aiName}>{message.userName}</Text>
            </View>
            <Text style={styles.aiText}>{message.text}</Text>
            <Text style={styles.messageTime}>{formatTime(message.createdAt)}</Text>
          </View>
        </GlassCard>
      </View>
    );
  }

  if (message.isOwn) {
    return (
      <View style={styles.ownMessageWrap}>
        <LinearGradient
          colors={OWN_BUBBLE_BORDER}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.ownBubbleBorder}
        >
          <View style={styles.ownBubble}>
            <Text style={styles.ownText}>{message.text}</Text>
            <Text style={styles.ownTime}>{formatTime(message.createdAt)}</Text>
          </View>
        </LinearGradient>
      </View>
    );
  }

  return (
    <View style={styles.otherMessageWrap}>
      <View
        style={[
          styles.avatarCircle,
          { backgroundColor: getAvatarColor(message.userId) },
        ]}
      >
        <Text style={styles.avatarLetter}>
          {message.userName.charAt(0).toUpperCase()}
        </Text>
      </View>
      <View style={styles.otherBubbleWrap}>
        <Text style={styles.otherName}>{message.userName}</Text>
        <View style={styles.otherBubble}>
          <Text style={styles.otherText}>{message.text}</Text>
          <Text style={styles.otherTime}>{formatTime(message.createdAt)}</Text>
        </View>
      </View>
    </View>
  );
}

export default function EventChatScreen() {
  const { eventId, title, subtitle, dm } = useLocalSearchParams<{
    eventId: string;
    title?: string;
    subtitle?: string;
    dm?: string;
  }>();
  const router = useRouter();
  const isDM = dm === '1';
  const headerTitle = title || 'Neon Garba Nights Group';
  const headerSub = subtitle || '134 members | 12 online';
  const insets = useSafeAreaInsets();
  const [messages, setMessages] = useState<DisplayMessage[]>(MOCK_MESSAGES);
  const [inputText, setInputText] = useState('');
  const flatListRef = useRef<FlatList>(null);

  const handleSend = useCallback(() => {
    if (!inputText.trim()) return;
    haptics.tap();
    const newMsg: DisplayMessage = {
      id: Date.now().toString(),
      groupId: 'g1',
      userId: CURRENT_USER_ID,
      text: inputText.trim(),
      type: 'text',
      createdAt: new Date().toISOString(),
      userName: 'You',
      isOwn: true,
      isAI: false,
    };
    setMessages((prev) => [newMsg, ...prev]);
    setInputText('');
  }, [inputText]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerRow}>
          <GlassBackButton onPress={() => router.back()} />
          <View style={styles.eventThumb}>
            <Text style={styles.eventThumbText}>{headerTitle.charAt(0).toUpperCase()}</Text>
          </View>
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>{headerTitle}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>{headerSub}</Text>
          </View>
        </View>
        <View style={styles.headerActions}>
          <Pressable
            style={styles.headerActionBtn}
            onPress={() => {
              haptics.tap();
              router.push(`/event/${eventId || '1'}`);
            }}
            accessibilityRole="button"
            accessibilityLabel="View Event"
          >
            <Text style={styles.headerActionText}>View Event</Text>
          </Pressable>
          <Pressable
            style={styles.headerActionBtn}
            onPress={() => haptics.tap()}
            accessibilityRole="button"
            accessibilityLabel="Join Meetup"
          >
            <Text style={styles.headerActionText}>Join Meetup</Text>
          </Pressable>
        </View>
      </View>

      <KeyboardAvoidingView
        style={styles.chatArea}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={0}
      >
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => <MessageBubble message={item} />}
          inverted
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
        />

        {/* Quick action pills */}
        <View style={styles.quickRow}>
          {QUICK_ACTIONS.map((action) => (
            <Pressable
              key={action}
              style={styles.quickPill}
              onPress={() => haptics.tap()}
              accessibilityRole="button"
              accessibilityLabel={action}
            >
              <Text style={styles.quickPillText}>{action}</Text>
              <IconChevronRight size={rs.ms(12)} color={COLORS.textSecondary} />
            </Pressable>
          ))}
        </View>

        {/* Input bar */}
        <View style={[styles.inputBar, { paddingBottom: insets.bottom + SPACING.sm }]}>
          <Pressable
            style={styles.plusBtn}
            accessibilityRole="button"
            accessibilityLabel="Attach"
            accessibilityHint="Add an attachment to the message"
          >
            <IconPlus size={rs.ms(20)} color={COLORS.textSecondary} />
          </Pressable>
          <TextInput
            style={styles.textInput}
            placeholder="Message the group..."
            placeholderTextColor={COLORS.mutedText}
            value={inputText}
            onChangeText={setInputText}
            onSubmitEditing={handleSend}
            returnKeyType="send"
            accessibilityLabel="Message input"
            accessibilityHint="Type a message and press send"
          />
          <Pressable
            onPress={handleSend}
            style={styles.sendBtn}
            accessibilityRole="button"
            accessibilityLabel="Send message"
          >
            <LinearGradient
              colors={OWN_BUBBLE_BORDER}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.sendBorder}
            >
              <View style={styles.sendInner}>
                <Text style={styles.sendText}>Send</Text>
              </View>
            </LinearGradient>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  header: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.lg,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  eventThumb: {
    width: rs.ms(40),
    height: rs.ms(40),
    borderRadius: SPACING.sm,
    backgroundColor: COLORS.neonPink,
    justifyContent: 'center',
    alignItems: 'center',
  },
  eventThumbText: {
    fontSize: rs.fs(16),
    fontWeight: '700',
    color: COLORS.white,
  },
  headerInfo: {
    flex: 1,
  },
  headerTitle: {
    ...TYPOGRAPHY.body,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  headerSub: {
    ...TYPOGRAPHY.caption,
    color: COLORS.mutedText,
    marginTop: rs.ms(2),
  },
  headerActions: {
    flexDirection: 'row',
    gap: SPACING.sm,
    marginTop: SPACING.md,
  },
  headerActionBtn: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: COLORS.stroke,
    backgroundColor: COLORS.glassCard,
  },
  headerActionText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
  },
  chatArea: {
    flex: 1,
  },
  messageList: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.lg,
  },
  // Own messages
  ownMessageWrap: {
    alignItems: 'flex-end',
    marginBottom: SPACING.md,
  },
  ownBubbleBorder: {
    maxWidth: '78%',
    padding: rs.ms(1.5),
    borderRadius: RADIUS.card,
    borderBottomRightRadius: SPACING.xs,
  },
  ownBubble: {
    backgroundColor: '#0D0D0F',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.card - 1,
    borderBottomRightRadius: SPACING.xs,
  },
  ownText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
  },
  ownTime: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
    alignSelf: 'flex-end',
  },
  // Other messages
  otherMessageWrap: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: SPACING.sm,
    marginBottom: SPACING.md,
  },
  avatarCircle: {
    width: rs.ms(28),
    height: rs.ms(28),
    borderRadius: rs.ms(14),
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLetter: {
    fontSize: rs.fs(12),
    fontWeight: '600',
    color: COLORS.white,
  },
  otherBubbleWrap: {
    maxWidth: '78%',
  },
  otherName: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginBottom: rs.ms(4),
  },
  otherBubble: {
    backgroundColor: COLORS.glassCard,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: RADIUS.card,
    borderBottomLeftRadius: SPACING.xs,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  otherText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
  },
  otherTime: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: SPACING.xs,
  },
  // AI messages
  aiMessageWrap: {
    marginBottom: SPACING.md,
    marginRight: SPACING.xxl,
  },
  aiMessageInner: {
    padding: SPACING.lg,
  },
  aiBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginBottom: SPACING.sm,
  },
  aiBadge: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: rs.ms(2),
    borderRadius: RADIUS.chip,
  },
  aiBadgeText: {
    ...TYPOGRAPHY.label,
    color: COLORS.white,
    fontWeight: '700',
    fontSize: rs.fs(9),
  },
  aiName: {
    ...TYPOGRAPHY.caption,
    fontWeight: '600',
    color: COLORS.neonPink,
  },
  aiText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    lineHeight: rs.fs(22),
  },
  messageTime: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginTop: SPACING.sm,
  },
  // Quick actions
  quickRow: {
    flexDirection: 'row',
    gap: SPACING.sm,
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.sm,
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.glassCard,
    borderRadius: RADIUS.chip,
    borderWidth: 1,
    borderColor: COLORS.stroke,
  },
  quickPillText: {
    ...TYPOGRAPHY.label,
    color: COLORS.textSecondary,
  },
  // Input bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
    backgroundColor: COLORS.appBlack,
  },
  plusBtn: {
    width: rs.ms(52),
    height: rs.ms(52),
    borderRadius: rs.ms(26),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  textInput: {
    flex: 1,
    height: rs.ms(52),
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    borderRadius: rs.ms(26),
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  sendBtn: {
    borderRadius: rs.ms(26),
  },
  sendBorder: {
    padding: rs.ms(1.5),
    borderRadius: rs.ms(26),
  },
  sendInner: {
    paddingHorizontal: SPACING.lg,
    height: rs.ms(49),
    minWidth: rs.ms(56),
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: rs.ms(25),
    backgroundColor: '#0D0D0F',
  },
  sendText: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
});
