import React, { useCallback, useEffect, useRef, useState } from 'react';
import { View, FlatList, Pressable, Keyboard, Platform, StyleSheet, Image, ActivityIndicator, useWindowDimensions } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import Animated, { useSharedValue, useAnimatedStyle, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import * as haptics from '@/lib/haptics';
import { COLORS, FONTS, SPACING, RADIUS } from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { GlassBackButton, SafeAreaWrapper, GradientButton } from '@/components/ui';
import { IconChevronRight } from '@/components/icons';
import { useSendAiMessage } from '@/features/ai-assistant';
import type { AiChatHistoryMessage } from '@/features/ai-assistant';
import { friendlyMessage } from '@/lib/http/errors';
import FormattedText from './FormattedText';
import * as rs from '@/lib/responsive';

interface Message {
  id: string;
  sender: 'user' | 'ai';
  text: string;
  createdAt: string;
  status?: 'sending' | 'sent' | 'error';
  errorText?: string;
}

const WELCOME_MESSAGE: Message = {
  id: 'welcome',
  sender: 'ai',
  text: "Hi! I'm Revelis AI. Ask me anything about using Revelis — bookings, events, payments, your profile, or organizer tools.",
  createdAt: new Date().toISOString(),
  status: 'sent',
};

const QUICK_ACTIONS = [
  'How do I book a ticket?',
  'How do refunds work?',
  'How do I become an organizer?',
  'How do I edit my profile?',
];

// Only the most recent turns are sent as context — keeps the request small and
// mirrors the backend's own AI_CHAT_HISTORY_LIMIT trim.
const HISTORY_LIMIT = 10;

// Input bar auto-grows with the message, capped so it never eats the message list.
const MIN_INPUT_HEIGHT = 52;
const MAX_INPUT_HEIGHT = 120;

// Extra breathing room above the keyboard, on top of its raw reported height.
const KEYBOARD_GAP = 12;

function buildHistory(messages: Message[]): AiChatHistoryMessage[] {
  return messages
    .filter((m) => m.status !== 'error')
    .slice(0, HISTORY_LIMIT)
    .reverse()
    .map((m) => ({ role: m.sender === 'ai' ? 'assistant' : 'user', content: m.text }));
}

export default function RevelisAIScreen() {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const sendMessage = useSendAiMessage();
  const listRef = useRef<FlatList<Message>>(null);
  const { height: windowHeight } = useWindowDimensions();

  const [messages, setMessages] = useState<Message[]>([WELCOME_MESSAGE]);
  const [inputText, setInputText] = useState('');
  const [inputHeight, setInputHeight] = useState(MIN_INPUT_HEIGHT);

  // Driven by real Keyboard events rather than KeyboardAvoidingView — Android's
  // adjustResize is unreliable once edge-to-edge is enabled (RN 0.81 / Expo
  // SDK 54 default), so we track keyboard height ourselves and animate the
  // whole chat area's bottom padding to match on both platforms. Reanimated
  // (UI-thread shared value) is used instead of core RN `Animated` — the
  // latter's JS-driven (non-native-driver) updates proved unreliable here
  // under the New Architecture, sometimes only flushing once something else
  // (e.g. a keystroke) forced an unrelated re-render.
  const keyboardHeight = useSharedValue(0);
  const chatAreaAnimatedStyle = useAnimatedStyle(() => ({
    paddingBottom: keyboardHeight.value,
  }));
  const scrollToLatest = useCallback(() => {
    requestAnimationFrame(() => listRef.current?.scrollToOffset({ offset: 0, animated: true }));
  }, []);

  // Tracks the height we last told the animation to target, so a "show" event
  // reporting a smaller value (Android can report a stale near-zero height on
  // the very first keyboardDidShow right after focus) never yanks the bar
  // back down — only keyboardDidHide is allowed to shrink it.
  const targetKbHeight = useRef(0);

  const animateKeyboard = useCallback(
    (toValue: number, duration = 250) => {
      targetKbHeight.current = toValue;
      keyboardHeight.value = withTiming(toValue, { duration, easing: Easing.out(Easing.cubic) });
    },
    [keyboardHeight],
  );

  // On some Android devices `keyboardDidShow` fires late — sometimes only once
  // typing forces another layout pass — so don't wait on it for the box's
  // first, most important lift. Jump to a safe estimate the instant the input
  // is focused; the real event (below) then snaps it to the exact height.
  const handleInputFocus = useCallback(() => {
    animateKeyboard(Math.round(windowHeight * 0.32) + KEYBOARD_GAP);
    scrollToLatest();
  }, [animateKeyboard, windowHeight, scrollToLatest]);

  const handleInputBlur = useCallback(() => {
    animateKeyboard(0, 200);
  }, [animateKeyboard]);

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const onShow = (e: { endCoordinates: { height: number }; duration?: number }) => {
      const reported = e.endCoordinates.height + KEYBOARD_GAP;
      animateKeyboard(Math.max(targetKbHeight.current, reported), e.duration ?? 250);
      scrollToLatest();
    };
    const onHide = (e: { duration?: number }) => {
      animateKeyboard(0, e.duration ?? 200);
    };

    const showSub = Keyboard.addListener(showEvent, onShow);
    const hideSub = Keyboard.addListener(hideEvent, onHide);
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [animateKeyboard, scrollToLatest]);

  const handleSend = useCallback(
    (textToSend?: string) => {
      const text = (textToSend ?? inputText).trim();
      if (!text || sendMessage.isPending) return;

      haptics.tap();

      const userMsgId = `u-${Date.now()}`;
      const history = buildHistory(messages);

      setMessages((prev) => [
        { id: userMsgId, sender: 'user', text, createdAt: new Date().toISOString(), status: 'sending' },
        ...prev,
      ]);
      if (!textToSend) {
        setInputText('');
        setInputHeight(MIN_INPUT_HEIGHT);
      }

      sendMessage.mutate(
        { message: text, history },
        {
          onSuccess: (res) => {
            haptics.success();
            setMessages((prev) => [
              { id: `a-${Date.now()}`, sender: 'ai', text: res.reply, createdAt: res.createdAt, status: 'sent' },
              ...prev.map((m) => (m.id === userMsgId ? { ...m, status: 'sent' as const } : m)),
            ]);
          },
          onError: (err) => {
            haptics.error();
            const errorText = friendlyMessage(err);
            setMessages((prev) =>
              prev.map((m) => (m.id === userMsgId ? { ...m, status: 'error' as const, errorText } : m)),
            );
          },
        },
      );
    },
    [inputText, messages, sendMessage],
  );

  const handleRetry = useCallback(
    (msg: Message) => {
      setMessages((prev) => prev.filter((m) => m.id !== msg.id));
      handleSend(msg.text);
    },
    [handleSend],
  );

  const renderMessageItem = useCallback(
    ({ item }: { item: Message }) => {
      const isAI = item.sender === 'ai';
      const time = new Date(item.createdAt).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit',
        hour12: true,
      });

      if (isAI) {
        return (
          <View style={styles.aiMessageWrap}>
            <View style={styles.aiBubbleBorder}>
              <View style={styles.aiBubble}>
                <FormattedText text={item.text} style={styles.aiText} />
                <Text style={styles.messageTime}>{time}</Text>
              </View>
            </View>
          </View>
        );
      }

      return (
        <View style={styles.userMessageWrap}>
          <View style={[styles.userBubbleBorder, item.status === 'sending' && styles.bubbleSending]}>
            <View style={styles.userBubble}>
              <Text style={styles.userText}>{item.text}</Text>
              <Text style={styles.userTime}>{time}</Text>
            </View>
          </View>
          {item.status === 'error' && (
            <Pressable
              onPress={() => handleRetry(item)}
              style={styles.retryRow}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Tap to retry sending this message"
            >
              <Text style={styles.retryText}>{item.errorText ?? 'Failed to send'} · Tap to retry</Text>
            </Pressable>
          )}
        </View>
      );
    },
    [handleRetry],
  );

  const canSend = inputText.trim().length > 0 && !sendMessage.isPending;

  return (
    <SafeAreaWrapper>
      {/* Immersive Stack Header (back icon, app icon then AI Chat) */}
      <View style={styles.header}>
        <GlassBackButton onPress={() => router.replace('/(tabs)/home')} />
        <View style={styles.headerInfo}>
          <Image
            source={require('../../../../assets/app-logo.png')}
            style={styles.headerLogo}
            resizeMode="contain"
          />
          <Text style={styles.headerTitle}>Revelis AI</Text>
        </View>
      </View>

      <Animated.View style={[styles.chatArea, chatAreaAnimatedStyle]}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={renderMessageItem}
          inverted
          contentContainerStyle={styles.messageList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="interactive"
          ListFooterComponent={() => <View style={{ height: rs.ms(20) }} />}
          ListHeaderComponent={() =>
            sendMessage.isPending ? (
              <View style={styles.aiMessageWrap}>
                <View style={styles.aiBubbleBorder}>
                  <View style={[styles.aiBubble, styles.typingBubble]}>
                    <ActivityIndicator size="small" color={COLORS.neonPink} />
                    <Text style={styles.typingText}>Revelis AI is typing...</Text>
                  </View>
                </View>
              </View>
            ) : null
          }
        />

        {/* Quick action suggestion pills */}
        <View style={{ backgroundColor: COLORS.appBlack }}>
          <FlatList
            horizontal
            data={QUICK_ACTIONS}
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(item) => item}
            contentContainerStyle={styles.quickRow}
            renderItem={({ item }) => (
              <Pressable
                style={styles.quickPill}
                onPress={() => handleSend(item)}
                disabled={sendMessage.isPending}
                accessibilityRole="button"
                accessibilityLabel={item}
              >
                <Text style={styles.quickPillText}>{item}</Text>
                <IconChevronRight size={rs.ms(12)} color={COLORS.textSecondary} />
              </Pressable>
            )}
          />
        </View>

        {/* Home Search-style input bar */}
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, SPACING.md) }]}>
          <TextInput
            style={[styles.textInput, { height: Math.min(Math.max(inputHeight, MIN_INPUT_HEIGHT), MAX_INPUT_HEIGHT) }]}
            placeholder="Ask Revelis AI about events or support..."
            placeholderTextColor={COLORS.mutedText}
            value={inputText}
            onChangeText={setInputText}
            onContentSizeChange={(e) => setInputHeight(e.nativeEvent.contentSize.height + 20)}
            onSubmitEditing={() => handleSend()}
            onFocus={handleInputFocus}
            onBlur={handleInputBlur}
            editable={!sendMessage.isPending}
            multiline
            scrollEnabled={inputHeight >= MAX_INPUT_HEIGHT}
            textAlignVertical="top"
            blurOnSubmit={false}
            returnKeyType="send"
            accessibilityLabel="Message input"
          />
          <GradientButton
            title="Send"
            onPress={() => handleSend()}
            disabled={!canSend}
            loading={sendMessage.isPending}
            size="md"
            holo
            shimmer={true}
          />
        </View>
      </Animated.View>
    </SafeAreaWrapper>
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
  headerInfo: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: rs.ms(8),
  },
  headerLogo: {
    width: rs.ms(28),
    height: rs.ms(28),
  },
  headerTitle: {
    fontFamily: FONTS.semiBold,
    fontSize: rs.fs(17),
    color: COLORS.textPrimary,
  },
  chatArea: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
  },
  messageList: {
    paddingHorizontal: SCREEN_PADDING,
    paddingVertical: SPACING.lg,
  },

  // AI message bubbles
  aiMessageWrap: {
    alignItems: 'flex-start',
    marginBottom: SPACING.md,
    marginRight: SPACING.xxl,
  },
  aiBubbleBorder: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: RADIUS.card,
    padding: rs.ms(1),
  },
  aiBubble: {
    backgroundColor: '#0D0D0F',
    borderRadius: RADIUS.card - 1,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.lg,
  },
  aiText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
    lineHeight: rs.fs(22),
  },
  messageTime: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(11),
    color: COLORS.mutedText,
    marginTop: SPACING.md,
  },

  // User message bubbles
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
  bubbleSending: {
    opacity: 0.6,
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
  retryRow: {
    marginTop: SPACING.xs,
    paddingVertical: rs.ms(2),
  },
  retryText: {
    fontFamily: FONTS.medium,
    fontSize: rs.fs(11),
    color: COLORS.danger,
  },

  // Typing bubble
  typingBubble: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  typingText: {
    fontFamily: FONTS.regular,
    fontSize: rs.fs(14),
    color: COLORS.mutedText,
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

  // Input Bar
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: SCREEN_PADDING,
    paddingTop: SPACING.sm,
    gap: SPACING.sm,
    backgroundColor: COLORS.appBlack,
    borderTopWidth: 1,
    borderTopColor: COLORS.stroke,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#0D0D0F',
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    borderRadius: rs.ms(14),
    paddingHorizontal: SPACING.lg,
    paddingVertical: rs.ms(15),
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    lineHeight: rs.fs(20),
    color: COLORS.textPrimary,
  },
});
