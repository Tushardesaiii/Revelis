import React from 'react';
import { View, Image, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS, TYPOGRAPHY } from '@/constants/theme';

interface AvatarUser {
  id: string;
  name: string;
  avatar?: string;
}

interface AvatarStackProps {
  users: AvatarUser[];
  maxVisible?: number;
  size?: number;
  extraCount?: number;
}

const FALLBACK_COLORS = [
  COLORS.neonPink,
  COLORS.electricBlue,
  COLORS.royalPurple,
  COLORS.cyanGlow,
  COLORS.violet,
];

const AvatarStack: React.FC<AvatarStackProps> = ({
  users,
  maxVisible = 4,
  size = 32,
  extraCount,
}) => {
  const visible = users.slice(0, maxVisible);
  const remaining = extraCount ?? Math.max(0, users.length - maxVisible);
  const borderRadius = size / 2;
  const overlap = -8;

  return (
    <View
      style={styles.container}
      accessible
      accessibilityLabel={`${users.length} ${users.length === 1 ? 'person' : 'people'}${remaining > 0 ? `, and ${remaining} more` : ''}`}
      accessibilityRole="text"
    >
      {visible.map((user, index) => (
        <View
          key={user.id}
          style={[
            styles.avatarWrap,
            {
              width: size,
              height: size,
              borderRadius,
              marginLeft: index === 0 ? 0 : overlap,
              zIndex: maxVisible - index,
            },
          ]}
        >
          {user.avatar ? (
            <Image
              source={{ uri: user.avatar }}
              style={{ width: size - 2, height: size - 2, borderRadius: (size - 2) / 2 }}
            />
          ) : (
            <View
              style={[
                styles.fallback,
                {
                  width: size - 2,
                  height: size - 2,
                  borderRadius: (size - 2) / 2,
                  backgroundColor: FALLBACK_COLORS[index % FALLBACK_COLORS.length],
                },
              ]}
            >
              <Text style={[styles.initial, { fontSize: size * 0.38 }]}>
                {user.name.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </View>
      ))}
      {remaining > 0 && (
        <View
          style={[
            styles.avatarWrap,
            styles.extraCircle,
            {
              width: size,
              height: size,
              borderRadius,
              marginLeft: overlap,
            },
          ]}
        >
          <Text style={[styles.extraText, { fontSize: size * 0.34 }]}>
            +{remaining}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarWrap: {
    borderWidth: 1,
    borderColor: COLORS.appBlack,
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
  },
  fallback: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  initial: {
    color: COLORS.white,
    fontWeight: '600',
  },
  extraCircle: {
    backgroundColor: COLORS.stroke,
  },
  extraText: {
    color: COLORS.textSecondary,
    fontWeight: '600',
  },
});

export default AvatarStack;
