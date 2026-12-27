import React, { useEffect, useMemo, useState, useCallback, useRef } from 'react';

import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  Pressable,
  Platform,
} from 'react-native';

import {useIsFocused} from '@react-navigation/native';
import Video from 'react-native-video';
import Svg, { Path } from 'react-native-svg';

import { Stream, Playlist } from '../models/model';
import { generateurlplayer, insertDatarecent } from '../utils/constants';

import { colors } from '../theme/colors';
import { spacing, borderRadius } from '../theme/spacing';
import { typography } from '../theme/typography';

import { useGlobalContext } from '../context/GlobalContext';
import { useTVEventHandler } from '../hooks/useTVEventHandler';

const DOUBLE_TAP_MS = 300;

interface Props {
  channel: Stream | null;
  profile: Playlist;
  isFullscreen?: boolean;
  onFullscreenChange?: (value: boolean) => void;
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
}

const LiveEmbeddedPlayer: React.FC<Props> = ({
  channel,
  profile,
  isFullscreen = false,
  onFullscreenChange,
  isFavorite = false,
  onToggleFavorite,
}) => {
  const { access, listLiveRecent, changeListLiveRecent } = useGlobalContext();
  const screenFocused = useIsFocused();
  const isMobile = !Platform.isTV;
  const isCompact = isMobile && !isFullscreen;
  const lastVideoTap = useRef<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [buffering, setBuffering] = useState(false);
  const [error, setError] = useState(false);

  const videoUrl = useMemo(() => {
    if (!access?.hasAccess || !channel || !profile) {
      return null;
    }

    return generateurlplayer('live', channel.stream_id, 'm3u8', profile);
  }, [access?.hasAccess, channel, profile]);

  const videoSource = useMemo(() => ({
    uri: videoUrl ?? '',
    ...(/\.m3u8(?:[?#]|$)/i.test(videoUrl ?? '') ? { type: 'm3u8' } : {}),
  }), [videoUrl]);

  useEffect(() => {
    setPaused(false);
    setLoading(!!videoUrl);
    setBuffering(false);
    setError(false);
  }, [videoUrl]);

  useEffect(() => {
    lastVideoTap.current = null;
  }, [videoUrl, isFullscreen]);

  const exitFullscreen = useCallback(() => {
    if (isFullscreen) {
      onFullscreenChange?.(false);
    }
  }, [isFullscreen, onFullscreenChange]);

  useTVEventHandler({
    onSelect: exitFullscreen,
    onPlayPause: exitFullscreen,
    onUp: exitFullscreen,
    onDown: exitFullscreen,
    onLeft: exitFullscreen,
    onRight: exitFullscreen,
    onBack: exitFullscreen,
    onMenu: exitFullscreen,
  });

  const retry = useCallback(() => {
    setError(false);
    setLoading(true);
    setPaused(false);
  }, []);

  const togglePlayback = useCallback(() => {
    setPaused(value => !value);
  }, []);

  const toggleFullscreen = useCallback(() => {
    lastVideoTap.current = null;
    onFullscreenChange?.(!isFullscreen);
  }, [isFullscreen, onFullscreenChange]);

  const handleVideoPress = useCallback(() => {
    const now = Date.now();
    const previousTap = lastVideoTap.current;
    if (previousTap !== null && now - previousTap <= DOUBLE_TAP_MS) {
      toggleFullscreen();
    } else {
      lastVideoTap.current = now;
    }
  }, [toggleFullscreen]);

  const renderControl = (
    id: string,
    label: string,
    onPress: () => void,
  ) => (
    <Pressable
      key={id}
      focusable={Platform.isTV}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={id === 'favorite' ? { selected: isFavorite } : undefined}
      onPress={() => {
        lastVideoTap.current = null;
        onPress();
      }}
      style={({ focused }) => [
        styles.controlButton,
        isCompact && styles.compactButton,
        id === 'favorite' && styles.favoriteButton,
        focused && styles.controlButtonFocused,
        id === 'favorite' && isFavorite && styles.favoriteActive,
      ]}>
      {id === 'favorite' ? (
        <Svg width={18} height={18} viewBox="0 0 24 24">
          <Path
            d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78Z"
            fill={isFavorite ? colors.error : 'none'}
            stroke={isFavorite ? colors.error : colors.text}
            strokeWidth={2}
            strokeLinejoin="round"
          />
        </Svg>
      ) : (
        <Text style={styles.controlText} numberOfLines={1}>{label}</Text>
      )}
    </Pressable>
  );

  if (!channel || !videoUrl) {
    return (
      <View style={styles.emptyPlayer}>
        <View style={styles.emptyIcon}>
          <Text style={styles.emptyIconText}>▶</Text>
        </View>

        <Text style={styles.emptyTitle}>Live Preview</Text>

        <Text style={styles.emptyDescription}>
          {channel ? 'Playback access is required.' : 'Select a channel to start watching'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[styles.container, isFullscreen && styles.containerFullscreen]}>
      <View style={styles.videoContainer}>
        <Video
          key={String(channel.stream_id)}
          source={videoSource}
          style={styles.video}
          resizeMode="contain"
          paused={paused || !screenFocused}
          playInBackground={false}
          playWhenInactive={false}
          onLoad={() => {
            if (profile.standalone) {
              const id = String(channel.stream_id);
              void insertDatarecent(id, 'live', profile);
              changeListLiveRecent([id, ...listLiveRecent.filter(item => item !== id)].slice(0, 50));
            }
            setLoading(false);
            setBuffering(false);
            setError(false);
          }}
          onBuffer={({ isBuffering }: { isBuffering: boolean }) => {
            setBuffering(isBuffering);
          }}
          onError={() => {

            setLoading(false);
            setBuffering(false);
            setError(true);
          }}
        />

        {isMobile && onFullscreenChange && (
          <Pressable
            accessible={false}
            focusable={false}
            style={StyleSheet.absoluteFillObject}
            onPress={handleVideoPress}
          />
        )}

        {(loading || buffering) && !error && (
          <View pointerEvents="none" style={styles.videoOverlay}>
            <ActivityIndicator size="large" color={colors.primary} />

            <Text style={styles.overlayText}>
              {buffering ? 'Buffering...' : 'Connecting...'}
            </Text>
          </View>
        )}

        {error && (
          <View pointerEvents="box-none" style={styles.videoOverlay}>
            <Text style={styles.errorText}>Unable to play this channel</Text>

            {renderControl('retry-overlay', 'Retry', retry)}
          </View>
        )}
      </View>

      <View style={[styles.bottomBar, isCompact && styles.compactBar]}>
        <View style={[styles.channelInfo, isCompact && styles.compactChannelInfo]}>
          <View style={styles.liveIndicator}>
            <View style={styles.liveDot} />
            <Text style={styles.liveText}>LIVE</Text>
          </View>

          <Text style={styles.channelName} numberOfLines={1}>
            {channel.name}
          </Text>
        </View>

        <View style={[styles.controls, isCompact && styles.compactControls]}>
          {renderControl('play', paused ? '▶ Play' : 'Ⅱ Pause', togglePlayback)}

          {renderControl('retry', '↻ Retry', retry)}

          {renderControl(
            'favorite',
            isFavorite ? 'Remove from favourites' : 'Add to favourites',
            onToggleFavorite || (() => {}),
          )}

          {renderControl(
            'fullscreen',
            isFullscreen ? '⛶ Exit' : isCompact ? '⛶ Full size' : '⛶ Fullscreen',
            toggleFullscreen,
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minWidth: 0,
    backgroundColor: colors.backgroundCard,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    overflow: 'hidden',
  },
  containerFullscreen: {
    borderRadius: 0,
    borderWidth: 0,
  },
  videoContainer: {
    flex: 1,
    minHeight: 0,
    backgroundColor: '#000',
    justifyContent: 'center',
    alignItems: 'center',
  },
  video: {
    width: '100%',
    height: '100%',
  },
  videoOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    gap: spacing.sm,
  },
  overlayText: {
    ...typography.bodySmall,
    color: colors.textSecondary,
  },
  errorText: {
    ...typography.body,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  bottomBar: {
    minHeight: 58,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.sm,
    backgroundColor: colors.backgroundSecondary,
  },
  compactBar: {
    flexDirection: 'column',
    alignItems: 'stretch',
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
    gap: spacing.xs,
  },
  channelInfo: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  compactChannelInfo: {
    flex: 0,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  liveIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  liveText: {
    ...typography.labelSmall,
    color: '#EF4444',
    fontWeight: '700',
  },
  channelName: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
    flexShrink: 1,
  },
  controls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  compactControls: {
    flexWrap: 'wrap',
    gap: spacing.xs,
  },
  controlButton: {
    minHeight: 38,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: colors.borderLight,
    backgroundColor: colors.backgroundCard,
  },
  compactButton: {
    paddingHorizontal: spacing.sm,
  },
  favoriteButton: {
    width: 42,
    paddingHorizontal: 0,
  },
  controlButtonFocused: {
    borderColor: colors.primary,
    backgroundColor: colors.backgroundTertiary,
  },
  controlText: {
    ...typography.labelSmall,
    color: colors.text,
    fontWeight: '600',
  },
  favoriteActive: {
    borderColor: colors.error,
  },
  emptyPlayer: {
    flex: 1,
    minHeight: 170,
    backgroundColor: colors.backgroundCard,
    borderRadius: borderRadius.md,
    borderWidth: 1,
    borderColor: colors.borderLight,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.backgroundTertiary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  emptyIconText: {
    color: colors.primary,
    fontSize: 20,
  },
  emptyTitle: {
    ...typography.body,
    color: colors.text,
    fontWeight: '600',
  },
  emptyDescription: {
    ...typography.bodySmall,
    color: colors.textSecondary,
    textAlign: 'center',
    marginTop: spacing.xs,
  },
});

export default LiveEmbeddedPlayer;
