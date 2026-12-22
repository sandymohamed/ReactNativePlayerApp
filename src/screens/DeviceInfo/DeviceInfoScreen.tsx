import React, { useCallback, useMemo, useState } from 'react';

import {
  Platform,
  View,
  Text,
  StyleSheet,
  ScrollView,
  Pressable,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import Clipboard from '@react-native-clipboard/clipboard';
import {
  isPlayConfigured,
  loadStandaloneGrant,
  purchaseMonthlySubscription,
} from '../../services/access/standaloneEntitlements';
import BackButton from '../../components/BackButton';
import LinearGradient from 'react-native-linear-gradient';

import { useGlobalContext } from '../../context/GlobalContext';

import { colors } from '../../theme/colors';
import { spacing, borderRadius } from '../../theme/spacing';
import { typography } from '../../theme/typography';
import { useResponsive } from '../../theme';

import { useAppAlert } from '../../components/AppAlert';
import {formatDate} from '../../utils/formatDate';



const DeviceInfoScreen: React.FC = () => {
  const { width, height } = useWindowDimensions();

  const responsive = useResponsive();
  const { showAlert } = useAppAlert();

  const { deviceInfo, providerLogin, refreshProvider, refreshAccess, access } =
    useGlobalContext();

  const [copied, setCopied] = useState('');

  const copyValue = (value: string) => {
    if (Platform.isTV || !value) {
      return;
    }

    Clipboard.setString(value);
    setCopied(value);
  };
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isBilling, setIsBilling] = useState(false);
  const identifier = deviceInfo?.androidId || '';
  const identifierLabel = 'Android ID';
  const deviceVersion = deviceInfo?.version || '—';
  const deviceType = deviceInfo?.type;

  // PROVIDER INFORMATION
  // --------------------------------------------------

  const providerStatus = providerLogin?.status;
  const hasProviderGrant =
    access?.grants.some(grant => grant.source === 'provider') ?? false;
  const playGrant = access?.grants.find(
    grant => grant.source === 'google_play',
  );

  const providerStatusLabel = useMemo(() => {
    if (!providerLogin) {
      return 'Not verified';
    }

    if (providerStatus === -1) {
      return providerLogin.ExipiredAt ? 'Expired' : 'Waiting for activation';
    }

    if (providerStatus === 0) {
      return 'Trial';
    }

    if (typeof providerStatus === 'number') {
      return providerLogin.is_terial
        ? 'Trial'
        : hasProviderGrant
          ? 'Active'
          : 'Verification required';
    }

    return 'Unknown';
  }, [hasProviderGrant, providerLogin, providerStatus]);

  const providerStatusColor = useMemo(() => {
    if (!providerLogin) {
      return colors.textTertiary;
    }

    if (providerStatus === -1) {
      return colors.error;
    }

    if (providerStatus === 0 || providerLogin.is_terial) {
      return colors.warning;
    }

    return hasProviderGrant ? colors.success : colors.warning;
  }, [hasProviderGrant, providerLogin, providerStatus]);

  console.log('providerLogin', providerLogin);
  // const providerExpiry = providerLogin?.ExipiredAt || '—';
  const providerExpiry = formatDate(providerLogin?.ExipiredAt);

  const providerPlaylistCount = providerLogin?.playlist?.length || 0;

  // --------------------------------------------------
  // REFRESH
  // --------------------------------------------------

  const handleRefresh = useCallback(async () => {
    if (isRefreshing) {
      return;
    }

    setIsRefreshing(true);

    try {
      // The legacy device-login endpoint also registers a first-time Android
      // device in the new database. Keep this step before entitlement checks.
      await refreshProvider();

      // A failed first-launch trial request is throttled for five minutes by
      // the entitlement service. An explicit user refresh must bypass that
      // throttle so registration/trial can recover as soon as the API is ready.
      await loadStandaloneGrant('trial', true);
      await refreshAccess();
    } catch (error) {
      showAlert({
        type: 'warning',
        title: 'Refresh Failed',
        message:
          error instanceof Error
            ? error.message
            : 'Could not register this device or verify its access.',
      });
    } finally {
      setIsRefreshing(false);
    }
  }, [isRefreshing, refreshProvider, refreshAccess, showAlert]);

  const handleBilling = async (purchase: boolean) => {
    if (isBilling) return;
    setIsBilling(true);
    try {
      const grant = purchase
        ? await purchaseMonthlySubscription()
        : await loadStandaloneGrant('google_play', true);
      await refreshAccess();
      if (!grant)
        showAlert({
          type: 'warning',
          title: 'Subscription not active',
          message: 'No completed subscription was verified for this device.',
        });
    } catch (error) {
      showAlert({
        type: 'warning',
        title: 'Google Play',
        message:
          error instanceof Error
            ? error.message
            : 'Could not verify the subscription.',
      });
    } finally {
      setIsBilling(false);
    }
  };

  // RESPONSIVE LAYOUT
  // --------------------------------------------------

  const isCompact = responsive.isMobile;

  const horizontalPadding = responsive.pagePaddingX;
  const verticalPadding = responsive.pagePaddingY;

  const contentMaxWidth = responsive.isTV
    ? 1050
    : responsive.isTablet
      ? 850
      : 680;

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.background,
        },

        gradient: {
          flex: 1,
        },

        scrollContent: {
          flexGrow: 1,
          alignItems: 'center',
          paddingHorizontal: horizontalPadding,
          paddingVertical: verticalPadding,
        },

        content: {
          width: '100%',
          maxWidth: contentMaxWidth,
          flex: 1,
        },

        header: {
          minHeight: responsive.headerHeight,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: responsive.sectionGap,
        },

        headerTitle: {
          ...typography.h2,
          fontSize: responsive.font.title,
          color: colors.text,
        },

        headerSubtitle: {
          fontSize: responsive.font.secondary,
          color: colors.textSecondary,
          marginTop: 2,
        },

        section: {
          backgroundColor: colors.backgroundCard,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: responsive.cardRadius,
          padding: responsive.cardPadding,
          marginBottom: responsive.cardGap,
        },

        sectionHeader: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: responsive.cardGap,
        },

        sectionTitle: {
          color: colors.text,
          fontSize: responsive.font.heading,
          fontWeight: '700',
        },

        sectionDescription: {
          color: colors.textTertiary,
          fontSize: responsive.font.secondary,
          marginTop: 3,
        },

        statusBadge: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          paddingHorizontal: 10,
          paddingVertical: 6,
          borderRadius: borderRadius.round,
          backgroundColor: colors.backgroundSecondary,
        },

        statusDot: {
          width: 7,
          height: 7,
          borderRadius: borderRadius.round,
        },

        statusText: {
          fontSize: responsive.font.secondary,
          fontWeight: '700',
        },

        detailsGrid: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: responsive.cardGap,
        },

        detailItem: {
          flexGrow: 1,
          flexBasis: isCompact ? '45%' : '30%',
          minWidth: isCompact ? 110 : 150,
          backgroundColor: colors.background,
          borderRadius: borderRadius.md,
          borderWidth: 1,
          borderColor: colors.borderDark,
          padding: responsive.cardPadding,
        },

        detailLabel: {
          color: colors.textTertiary,
          fontSize: responsive.font.caption,
          marginBottom: 6,
        },

        detailValue: {
          color: colors.text,
          fontSize: responsive.font.body,
          fontWeight: '600',
        },

        description: {
          color: colors.textSecondary,
          fontSize: responsive.font.body,
          lineHeight: responsive.font.body * 1.5,
          marginTop: responsive.cardGap,
        },

        refreshButton: {
          minHeight: responsive.buttonHeight,
          backgroundColor: colors.primary,
          borderRadius: borderRadius.md,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: responsive.cardPadding,
          marginLeft: responsive.cardGap,
          borderWidth: 2,
          borderColor: 'transparent',
        },

        refreshButtonFocused: {
          borderColor: colors.white,
          backgroundColor: colors.primaryDark,
        },

        refreshButtonDisabled: {
          opacity: 0.65,
        },

        refreshButtonText: {
          color: colors.white,
          fontSize: responsive.font.button,
          fontWeight: '700',
        },

        loadingContainer: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: spacing.sm,
          minHeight: responsive.buttonHeight,
        },

        emptyValue: {
          color: colors.textTertiary,
          fontSize: responsive.font.body,
          fontWeight: '500',
        },

        footer: {
          marginTop: responsive.cardGap,
          alignItems: 'center',
        },

        footerText: {
          color: colors.textTertiary,
          fontSize: responsive.font.caption,
          textAlign: 'center',
        },
      }),
    [
      horizontalPadding,
      verticalPadding,
      contentMaxWidth,
      responsive,
      isCompact,
    ],
  );

  // --------------------------------------------------
  // RENDER HELPERS
  // --------------------------------------------------

  const renderDetail = (label: string, value: string | number | undefined) => (
    <View style={styles.detailItem}>
      <Text style={styles.detailLabel}>{label}</Text>

      <Text style={styles.detailValue} selectable>
        {value !== undefined && value !== '' ? String(value) : '—'}
      </Text>
    </View>
  );

  // --------------------------------------------------
  // SCREEN
  // --------------------------------------------------

  return (
    <View style={[styles.container, { width, height }]}>
      <LinearGradient colors={colors.gradients.dark} style={styles.gradient}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          <View style={styles.content}>
            {/* HEADER */}

            <View style={styles.header}>
              <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <BackButton compact />

                <View>
                  <Text style={styles.headerTitle}>Device Information</Text>

                  <Text style={styles.headerSubtitle}>
                    Device and activation details
                  </Text>
                </View>
              </View>

              <Pressable
                focusable={Platform.isTV}
                accessibilityRole="button"
                disabled={isRefreshing}
                onPress={handleRefresh}
                style={({ focused }) => [
                  styles.refreshButton,
                  focused && styles.refreshButtonFocused,
                  isRefreshing && styles.refreshButtonDisabled,
                ]}>
                {isRefreshing ? (
                  <View style={styles.loadingContainer}>
                    <ActivityIndicator color={colors.white} />

                    <Text style={styles.refreshButtonText}>Checking...</Text>
                  </View>
                ) : (
                  <Text style={styles.refreshButtonText}>Refresh</Text>
                )}
              </Pressable>
            </View>

            {/* DEVICE IDENTITY */}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Device Identity</Text>

                  <Text style={styles.sectionDescription}>
                    Information about this device
                  </Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                {identifier && !Platform.isTV ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Copy ${identifierLabel} ${identifier}`}
                    onPress={() => copyValue(identifier)}
                    style={({ pressed }) => [
                      styles.detailItem,
                      localStyles.copyItem,
                      pressed && localStyles.focused,
                    ]}>
                    <Text style={styles.detailLabel}>{identifierLabel}</Text>

                    <Text style={styles.detailValue}>{identifier}</Text>

                    <Text
                      accessibilityLiveRegion="polite"
                      style={localStyles.link}>
                      {copied === identifier
                        ? 'Copied'
                        : `Copy ${identifierLabel}`}
                    </Text>
                  </Pressable>
                ) : (
                  renderDetail(identifierLabel, identifier || 'Unavailable')
                )}

                {renderDetail('App Version', deviceVersion)}
                {renderDetail('Device Type', deviceType ?? '—')}
              </View>
            </View>

            {/* PROVIDER ACTIVATION */}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>Provider Activation</Text>

                  <Text style={styles.sectionDescription}>
                    Activation information from your provider
                  </Text>
                </View>

                <View style={styles.statusBadge}>
                  <View
                    style={[
                      styles.statusDot,
                      { backgroundColor: providerStatusColor },
                    ]}
                  />

                  <Text
                    style={[styles.statusText, { color: providerStatusColor }]}>
                    {providerStatusLabel}
                  </Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                {renderDetail('Activation Status', providerStatusLabel)}

                {renderDetail('Expiration Date', providerExpiry)}

                {renderDetail(
                  'Activation Type',
                  providerLogin
                    ? providerLogin.is_terial
                      ? 'Trial'
                      : 'Provider'
                    : '—',
                )}

                {renderDetail(
                  'Provider Playlists',
                  providerLogin ? providerPlaylistCount : '—',
                )}
              </View>

              {!providerLogin && (
                <Text style={styles.description}>
                  Provider activation information is not available yet. It will
                  appear here after connecting to the provider service.
                </Text>
              )}
            </View>

            {/* GOOGLE PLAY */}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <View>
                  <Text style={styles.sectionTitle}>
                    Google Play Subscription
                  </Text>

                  <Text style={styles.sectionDescription}>
                    If you changed phones, contact support for help with your
                    existing subscription.
                  </Text>
                </View>
              </View>

              <View style={styles.detailsGrid}>
                {renderDetail(
                  'Subscription Status',
                  playGrant?.status ?? 'No verified subscription',
                )}

                {renderDetail('Subscription Plan', playGrant?.plan ?? '—')}
                {renderDetail(
                  'Free Trial',
                  access?.grants.some(grant => grant.source === 'trial')
                    ? 'Active'
                    : 'Unavailable',
                )}
                {isPlayConfigured && !playGrant && (
                  <Pressable
                    focusable={Platform.isTV}
                    accessibilityRole="button"
                    disabled={isBilling}
                    style={({ focused }) => [
                      styles.refreshButton,
                      focused && styles.refreshButtonFocused,
                    ]}
                    onPress={() => void handleBilling(true)}>
                    <Text style={styles.refreshButtonText}>
                      Subscribe monthly
                    </Text>
                  </Pressable>
                )}
                {isPlayConfigured && (
                  <Pressable
                    focusable={Platform.isTV}
                    accessibilityRole="button"
                    disabled={isBilling}
                    style={({ focused }) => [
                      styles.refreshButton,
                      focused && styles.refreshButtonFocused,
                    ]}
                    onPress={() => void handleBilling(false)}>
                    <Text style={styles.refreshButtonText}>
                      {isBilling ? 'Checking…' : 'Restore subscription'}
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            <View style={styles.footer}>
              <Text style={styles.footerText}>
                Refresh verifies your device and retrieves playlists from your
                provider.
              </Text>
            </View>
          </View>
        </ScrollView>
      </LinearGradient>
    </View>
  );
};

const localStyles = StyleSheet.create({
  copyItem: { borderWidth: 2 },
  focused: {
    borderColor: colors.primaryLight,
    backgroundColor: colors.backgroundTertiary,
  },
  link: { ...typography.button, color: colors.primaryLight },
});

export default DeviceInfoScreen;
