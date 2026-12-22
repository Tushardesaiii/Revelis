import React, { useState } from 'react';
import { View, ScrollView, Pressable, StyleSheet } from 'react-native';
import { Text, TextInput } from '@/components/ui/AppText';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import SafeAreaWrapper from '@/components/ui/SafeAreaWrapper';
import ScreenHeader from '@/components/ui/ScreenHeader';
import GlassCard from '@/components/ui/GlassCard';
import GradientButton from '@/components/ui/GradientButton';
import { IconChevronDown } from '@/components/icons';
import {
  COLORS,
  GRADIENTS,
  TYPOGRAPHY,
  FONTS,
  SPACING,
  RADIUS,
} from '@/constants/theme';
import { SCREEN_PADDING } from '@/constants/layout';
import { stripLeadingSpace } from '@/lib/text';
import * as rs from '@/lib/responsive';

const CATEGORIES = ['Garba', 'Concert', 'Comedy', 'Sports', 'Workshop', 'Festival', 'Theatre'];

export default function CreateEvent() {
  const router = useRouter();
  const [eventName, setEventName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [showCategories, setShowCategories] = useState(false);
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [venue, setVenue] = useState('');
  const [attendance, setAttendance] = useState('');

  return (
    <SafeAreaWrapper>
      <ScreenHeader
        title="AI Event Creation"
        showBack
        onBack={() => router.back()}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.titleSection}>
          <Text style={styles.pageTitle}>Create your event with AI assistance</Text>
          <Text style={styles.sparkle}>*</Text>
        </View>

        <View style={styles.stepRow}>
          <View style={styles.stepIndicator}>
            <LinearGradient
              colors={[...GRADIENTS.primaryCta]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.stepBadge}
            >
              <Text style={styles.stepBadgeText}>1/5</Text>
            </LinearGradient>
            <Text style={styles.stepLabel}>Step 1: Basic Info</Text>
          </View>
        </View>

        <View style={styles.progressBg}>
          <LinearGradient
            colors={[...GRADIENTS.primaryCta]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={[styles.progressFill, { width: '20%' }]}
          />
        </View>
        <Text style={styles.progressText}>20% complete</Text>

        <GlassCard style={styles.formCard} hasBorder={false}>
          <Text style={styles.fieldLabel}>Event Name</Text>
          <TextInput
            style={styles.input}
            placeholder="Enter event name"
            placeholderTextColor={COLORS.mutedText}
            value={eventName}
            onChangeText={setEventName}
            accessibilityLabel="Event Name"
          />

          <Text style={styles.fieldLabel}>Category</Text>
          <Pressable
            style={styles.dropdown}
            onPress={() => setShowCategories(!showCategories)}
            accessibilityRole="button"
            accessibilityLabel={`Category, ${selectedCategory || 'not selected'}`}
          >
            <Text style={selectedCategory ? styles.dropdownText : styles.dropdownPlaceholder}>
              {selectedCategory || 'Select category'}
            </Text>
            <IconChevronDown size={rs.ms(18)} color={COLORS.textSecondary} />
          </Pressable>
          {showCategories && (
            <View style={styles.dropdownList}>
              {CATEGORIES.map((cat) => (
                <Pressable
                  key={cat}
                  style={styles.dropdownItem}
                  accessibilityRole="button"
                  accessibilityLabel={cat}
                  accessibilityState={{selected: selectedCategory === cat}}
                  onPress={() => {
                    setSelectedCategory(cat);
                    setShowCategories(false);
                  }}
                >
                  <Text style={[
                    styles.dropdownItemText,
                    selectedCategory === cat && styles.dropdownItemActive,
                  ]}>
                    {cat}
                  </Text>
                </Pressable>
              ))}
            </View>
          )}

          <Text style={styles.fieldLabel}>Description</Text>
          <TextInput
            style={[styles.input, styles.textarea]}
            placeholder="Describe your event..."
            placeholderTextColor={COLORS.mutedText}
            value={description}
            onChangeText={setDescription}
            multiline
            numberOfLines={4}
            textAlignVertical="top"
            accessibilityLabel="Description"
          />
          <Text style={styles.aiHint}>AI will enhance your description</Text>

          <View style={styles.dateRow}>
            <View style={styles.dateCol}>
              <Text style={styles.fieldLabel}>Start Date</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                placeholderTextColor={COLORS.mutedText}
                value={startDate}
                onChangeText={setStartDate}
                accessibilityLabel="Start Date"
              />
            </View>
            <View style={styles.dateCol}>
              <Text style={styles.fieldLabel}>End Date</Text>
              <TextInput
                style={styles.input}
                placeholder="DD/MM/YYYY"
                placeholderTextColor={COLORS.mutedText}
                value={endDate}
                onChangeText={setEndDate}
                accessibilityLabel="End Date"
              />
            </View>
          </View>

          <Text style={styles.fieldLabel}>Venue</Text>
          <TextInput
            style={styles.input}
            placeholder="Search venue"
            placeholderTextColor={COLORS.mutedText}
            value={venue}
            onChangeText={(t) => setVenue(stripLeadingSpace(t))}
            accessibilityLabel="Venue"
          />

          <Text style={styles.fieldLabel}>Expected Attendance</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 5000"
            placeholderTextColor={COLORS.mutedText}
            value={attendance}
            onChangeText={setAttendance}
            keyboardType="number-pad"
            accessibilityLabel="Expected Attendance"
          />
        </GlassCard>

        <GlassCard style={styles.aiCard} hasBorder>
          <View style={styles.aiHeader}>
            <Text style={styles.aiTitle}>AI Suggestions</Text>
            <Text style={styles.sparkleSmall}>*</Text>
          </View>
          <Text style={styles.aiText}>
            Based on similar events in Ahmedabad, we suggest: Navratri timing, 5000+ capacity venue, ₹799-₹2499 pricing
          </Text>
        </GlassCard>

        <View style={styles.ctaWrap}>
          <GradientButton
            title="Continue to Pricing"
            onPress={() => {}}
            fullWidth
            size="lg"
          />
        </View>

        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaWrapper>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: SCREEN_PADDING },
  titleSection: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  pageTitle: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    flex: 1,
  },
  sparkle: {
    fontSize: rs.fs(24),
    color: COLORS.neonPink,
    marginLeft: SPACING.sm,
  },
  stepRow: { marginBottom: SPACING.lg },
  stepIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  stepBadge: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: RADIUS.chip,
  },
  stepBadgeText: {
    ...TYPOGRAPHY.caption,
    color: COLORS.white,
    fontWeight: '600',
  },
  stepLabel: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textPrimary,
    fontWeight: '500',
  },
  progressBg: {
    height: rs.ms(4),
    backgroundColor: COLORS.stroke,
    borderRadius: rs.ms(2),
    overflow: 'hidden',
    marginBottom: SPACING.xs,
  },
  progressFill: {
    height: '100%',
    borderRadius: rs.ms(2),
  },
  progressText: {
    ...TYPOGRAPHY.label,
    color: COLORS.mutedText,
    marginBottom: SPACING.xl,
  },
  formCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.lg,
  },
  fieldLabel: {
    ...TYPOGRAPHY.caption,
    color: COLORS.textSecondary,
    fontWeight: '500',
    marginBottom: SPACING.sm,
    marginTop: SPACING.lg,
  },
  input: {
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14),
    height: rs.ms(52),
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    paddingHorizontal: SPACING.lg,
    fontFamily: FONTS.medium,
    fontSize: rs.fs(15),
    color: COLORS.textPrimary,
  },
  textarea: {
    height: rs.ms(100),
    paddingTop: SPACING.md,
  },
  aiHint: {
    ...TYPOGRAPHY.label,
    color: COLORS.neonPink,
    marginTop: SPACING.xs,
  },
  dateRow: {
    flexDirection: 'row',
    gap: SPACING.md,
  },
  dateCol: { flex: 1 },
  dropdown: {
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14),
    height: rs.ms(52),
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    paddingHorizontal: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dropdownText: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
  },
  dropdownPlaceholder: {
    ...TYPOGRAPHY.body,
    color: COLORS.mutedText,
  },
  dropdownList: {
    backgroundColor: '#0D0D0F',
    borderRadius: rs.ms(14),
    borderWidth: 1,
    borderColor: 'rgba(70,70,82,1)',
    marginTop: SPACING.xs,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.stroke,
  },
  dropdownItemText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
  },
  dropdownItemActive: {
    color: COLORS.neonPink,
    fontWeight: '600',
  },
  aiCard: {
    padding: SPACING.xl,
    marginBottom: SPACING.xl,
  },
  aiHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.sm,
  },
  aiTitle: {
    ...TYPOGRAPHY.body,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  sparkleSmall: {
    fontSize: rs.fs(16),
    color: COLORS.neonPink,
    marginLeft: SPACING.xs,
  },
  aiText: {
    ...TYPOGRAPHY.bodySmall,
    color: COLORS.textSecondary,
    lineHeight: rs.fs(22),
  },
  ctaWrap: { marginBottom: SPACING.xl },
  bottomSpacer: { height: rs.ms(40) },
});
