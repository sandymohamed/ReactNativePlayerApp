import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { colors, typography, spacing, borderRadius } from '../theme';

interface BackButtonProps {
  onPress?: () => void;
  compact?: boolean;
}

export default function BackButton({ onPress, compact }: BackButtonProps) {
  const navigation = useNavigation();
  return (
    <Pressable
      focusable
      accessibilityRole="button"
      accessibilityLabel="Back"
      onPress={onPress ?? (() => navigation.goBack())}
      style={({ focused, pressed }) => [
        styles.button,
        compact && styles.compact,
        (focused || pressed) && styles.active,
      ]}>
      <Text style={styles.arrow}>‹</Text>
      {!compact && <Text style={styles.label}>Back</Text>}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 44,
    borderWidth: 2,
    borderColor: colors.borderLight,
    marginRight: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    borderRadius: borderRadius.round,
    backgroundColor: colors.backgroundCard,
  },
  compact: { width: 44, paddingHorizontal: 0 },
  active: {
    borderColor: colors.primaryLight,
    backgroundColor: colors.backgroundTertiary,
  },
  arrow: { fontSize: 27, lineHeight: 30, color: colors.text },
  label: { ...typography.button, color: colors.text },
});
