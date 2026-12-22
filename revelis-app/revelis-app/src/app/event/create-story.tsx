import React, { useState, useEffect, useMemo } from 'react';
import { View, Pressable, StyleSheet, Alert } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { COLORS, SPACING } from '@/constants/theme';
import { useQueryClient } from '@tanstack/react-query';
import { useStoriesStore } from '@/stores/stories.store';
import { useBookingStore } from '@/stores/booking.store';
import { useAuthStore } from '@/stores/auth.store';
import { useAllEvents } from '@/features/events';
import { submitStory } from '@/services/api/stories.api';
import { friendlyMessage } from '@/lib/http/errors';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import StoryCamera, { CapturedMedia } from '@/components/story/StoryCamera';
import StoryEditor, { StoryPostPayload } from '@/components/story/StoryEditor';
import * as rs from '@/lib/responsive';

export default function CreateStoryScreen() {
  const router = useRouter();
  const { eventId } = useLocalSearchParams<{ eventId?: string }>();

  const { getPurchasedEvents } = useStoriesStore();
  const { bookings, fetchBookings } = useBookingStore();
  const { user, city } = useAuthStore();
  const queryClient = useQueryClient();

  const [media, setMedia] = useState<CapturedMedia | null>(null);
  const [selectedEventId, setSelectedEventId] = useState(eventId || '');
  const [posting, setPosting] = useState(false);

  // Fetch user bookings on mount to verify ticket purchases
  useEffect(() => {
    if (user?.id) {
      fetchBookings(user.id);
    }
  }, [user?.id]);

  // Load real events for the current city
  const { data: allEventsData } = useAllEvents(city);

  // Real events only. A story is submitted to the backend against a real event
  // id, so offering mock events here would just produce a server rejection.
  // This picker is a convenience — the ticket check that counts is server-side.
  const purchasedEvents = useMemo(() => {
    const apiEvents = allEventsData?.pages.flatMap((p) => p.events) ?? [];
    return getPurchasedEvents(bookings, apiEvents);
  }, [allEventsData, bookings, getPurchasedEvents]);

  // Set default event if available
  useEffect(() => {
    if (purchasedEvents.length > 0 && !selectedEventId) {
      setSelectedEventId(purchasedEvents[0].id);
    }
  }, [purchasedEvents, selectedEventId]);

  const selectedEvent = purchasedEvents.find((e) => e.id === selectedEventId);

  const handlePost = async (payload: StoryPostPayload) => {
    if (!user?.id || !media || posting) return;
    if (!selectedEventId) {
      Alert.alert('Select an event', 'Choose which event this story is for.');
      return;
    }

    setPosting(true);
    try {
      // Images arrive flattened from the editor; video keeps its layers as data.
      await submitStory({
        eventId: selectedEventId,
        uri: payload.flattenedUri ?? media.uri,
        type: media.type,
        elements: payload.elements,
        drawing: payload.drawing,
      });

      // The submission genuinely is pending now, so the copy can say so.
      await queryClient.invalidateQueries({ queryKey: ['my-stories'] });
      Alert.alert(
        'Sent for review 🎉',
        `Your story was sent to the organizer of "${selectedEvent?.title}". It goes live once they approve it.`,
        [{ text: 'Got it', onPress: () => router.back() }],
      );
    } catch (err) {
      Alert.alert('Could not post your story', friendlyMessage(err));
    } finally {
      setPosting(false);
    }
  };

  if (purchasedEvents.length === 0) {
    return (
      <SafeAreaWrapper>
        <ScreenHeader title="Create Story" showBack onBack={() => router.back()} />
        <View style={styles.content}>
          <GlassCard style={styles.noTicketsCard}>
            <Text style={styles.noTicketsTitle}>No Purchased Tickets Found</Text>
            <Text style={styles.noTicketsSub}>
              You must purchase a ticket to post event stories. Find an event and reserve your passes to get started!
            </Text>
            <Pressable style={styles.browseBtn} onPress={() => router.push('/search')}>
              <Text style={styles.browseText}>Browse Events</Text>
            </Pressable>
          </GlassCard>
        </View>
      </SafeAreaWrapper>
    );
  }

  // Instagram-style: land straight in the camera. Once something is
  // captured/picked, `media` flips us into the full-screen editor below.
  if (!media) {
    return <StoryCamera onCaptured={setMedia} onClose={() => router.back()} />;
  }

  return (
    <StoryEditor
      media={media}
      purchasedEvents={purchasedEvents}
      selectedEventId={selectedEventId}
      onSelectEvent={setSelectedEventId}
      onRetake={() => setMedia(null)}
      onPost={handlePost}
      posting={posting}
    />
  );
}

const styles = StyleSheet.create({
  content: {
    padding: SPACING.lg,
  },
  noTicketsCard: {
    padding: rs.ms(30),
    alignItems: 'center',
    marginTop: rs.ms(40),
  },
  noTicketsTitle: {
    fontFamily: 'Outfit-Bold',
    fontSize: rs.fs(20),
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: SPACING.md,
  },
  noTicketsSub: {
    fontFamily: 'Outfit-Regular',
    fontSize: rs.fs(14),
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: rs.fs(20),
    marginBottom: SPACING.xl,
  },
  browseBtn: {
    height: rs.ms(48),
    borderRadius: rs.ms(12),
    backgroundColor: COLORS.neonPink,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: rs.ms(28),
  },
  browseText: {
    fontFamily: 'Outfit-SemiBold',
    fontSize: rs.fs(15),
    color: COLORS.white,
  },
});
