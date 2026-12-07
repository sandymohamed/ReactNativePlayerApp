import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import FastImage from 'react-native-fast-image';
import LinearGradient from 'react-native-linear-gradient';
import { SvgUri } from 'react-native-svg';
import BackButton from './BackButton';
import { colors, typography, spacing, borderRadius } from '../theme';

interface DetailHeroProps {
  title: string;
  artwork?: string;
  backdrop?: string;
  synopsis?: string;
  metadata: Array<string | undefined>;
  actions: React.ReactNode;
  children?: React.ReactNode;
}

export function DetailAction({
  label,
  onPress,
  primary = false,
  selected,
}: {
  label: string;
  onPress: () => void;
  primary?: boolean;
  selected?: boolean;
}) {
  return (
    <Pressable
      focusable={Platform.isTV}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ focused, pressed }) => [
        styles.action,
        primary && styles.primary,
        (focused || pressed) && styles.focused,
      ]}>
      <Text style={styles.actionLabel}>{label}</Text>
    </Pressable>
  );
}

export default function DetailHero({
  title,
  artwork,
  backdrop,
  synopsis,
  metadata,
  actions,
  children,
}: DetailHeroProps) {
  const { width } = useWindowDimensions();
  const posterWidth = Math.min(width * (Platform.isTV ? .25 : .34), Platform.isTV ? 270 : 185);
  const backgroundArt = backdrop || artwork;
  const portrait = !Platform.isTV && width < 600;
  const visibleMeta = metadata.filter(Boolean);
  const svg = artwork?.split('?')[0].toLowerCase().endsWith('.svg');
  return (
    <LinearGradient colors={colors.gradients.dark} style={styles.screen}>
      {backgroundArt && !backgroundArt.split('?')[0].toLowerCase().endsWith('.svg') ? (
        <View pointerEvents="none" style={styles.backdrop}><FastImage source={{ uri: backgroundArt }} style={StyleSheet.absoluteFill} resizeMode={FastImage.resizeMode.cover}/><LinearGradient colors={[colors.overlayLight, colors.background]} style={StyleSheet.absoluteFill}/></View>
      ) : null}
      <View style={styles.toolbar}>
        <BackButton />
      </View>
      <ScrollView contentContainerStyle={styles.page}>
        <View style={[styles.hero, portrait && { flexDirection: 'column' }]}>
          {artwork ? (
            <View
              style={[
                styles.poster,
                { width: posterWidth, height: posterWidth * 1.42 },
              ]}>
              {svg ? (
                <SvgUri
                  uri={artwork}
                  width="100%"
                  height="100%"
                  preserveAspectRatio="xMidYMid slice"
                />
              ) : (
                <FastImage
                  source={{ uri: artwork }}
                  style={styles.art}
                  resizeMode={FastImage.resizeMode.cover}
                />
              )}
            </View>
          ) : null}
          <View style={styles.content}>
            <Text
              accessibilityRole="header"
              style={[styles.title, Platform.isTV && styles.tvTitle]}>
              {title}
            </Text>
            {visibleMeta.length > 0 && (
              <View style={styles.meta}>
                {visibleMeta.map((value, index) => (
                  <Text key={index} style={styles.chip}>
                    {value}
                  </Text>
                ))}
              </View>
            )}
            <View style={styles.actions}>{actions}</View>
            {synopsis ? <Text style={styles.synopsis}>{synopsis}</Text> : null}
          </View>
        </View>
        {children}
      </ScrollView>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, height: 340 },
  toolbar: {
    alignItems: 'flex-start',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
  },
  page: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.lg,
    gap: spacing.lg,
  },
  hero: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.lg },
  poster: {
    overflow: 'hidden',
    borderRadius: borderRadius.xl,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.backgroundCard,
  },
  art: { width: '100%', height: '100%' },
  content: { flex: 1, gap: spacing.md, paddingVertical: spacing.sm },
  title: { ...typography.h1, fontSize: 26, lineHeight: 32, color: colors.text },
  tvTitle: { fontSize: 38, lineHeight: 46 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    ...typography.label,
    color: colors.textSecondary,
    backgroundColor: colors.backgroundCard,
    borderColor: colors.borderLight,
    borderWidth: 1,
    borderRadius: borderRadius.round,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  action: {
    borderColor: colors.borderLight,
    borderWidth: 2,
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.lg,
    backgroundColor: colors.backgroundCard,
  },
  primary: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.primaryDark,
  },
  focused: {
    backgroundColor: colors.backgroundTertiary,
    borderColor: colors.primaryLight,
  },
  actionLabel: { ...typography.button, color: colors.text },
  synopsis: { ...typography.body, color: colors.textSecondary, maxWidth: 720 },
});
