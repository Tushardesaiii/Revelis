import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/AppText';
import { COLORS, TYPOGRAPHY } from '@/constants/theme';
import * as rs from '@/lib/responsive';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  private handleReset = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <View style={styles.container}>
          <Text style={styles.title}>Something went wrong</Text>
          <Text style={styles.message}>
            {this.state.error?.message || 'An unexpected error occurred'}
          </Text>
          <Pressable
            style={styles.button}
            onPress={this.handleReset}
            accessibilityRole="button"
            accessibilityLabel="Try again"
          >
            <Text style={styles.buttonText}>Try Again</Text>
          </Pressable>
        </View>
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.appBlack,
    justifyContent: 'center',
    alignItems: 'center',
    padding: rs.ms(32),
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: TYPOGRAPHY.sectionTitle.fontSize,
    fontWeight: '600',
    marginBottom: rs.ms(12),
  },
  message: {
    color: COLORS.textSecondary,
    fontSize: TYPOGRAPHY.body.fontSize,
    textAlign: 'center',
    marginBottom: rs.ms(32),
    lineHeight: rs.fs(24),
  },
  button: {
    backgroundColor: COLORS.neonPink,
    paddingHorizontal: rs.ms(32),
    paddingVertical: rs.ms(14),
    borderRadius: rs.ms(28),
    minHeight: rs.ms(48),
    minWidth: rs.ms(160),
    justifyContent: 'center',
    alignItems: 'center',
  },
  buttonText: {
    color: COLORS.textPrimary,
    fontSize: TYPOGRAPHY.cta.fontSize,
    fontWeight: '600',
  },
});
