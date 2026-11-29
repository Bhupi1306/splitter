import { useState } from 'react';
import {
  FlatList,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Card, ScreenContainer, SectionHeader } from '@/components';
import { currencies, getCurrencyByCode } from '@/constants/currency';
import { useTheme } from '@/constants/theme';
import { useSettingsStore } from '@/services/settingsStore';

const THEME_OPTIONS = [
  { key: 'light', label: 'Light' },
  { key: 'dark', label: 'Dark' },
  { key: 'system', label: 'System' },
];

export default function SettingsScreen() {
  const theme = useTheme();
  const currencyCode = useSettingsStore((s) => s.currencyCode);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const setCurrencyCode = useSettingsStore((s) => s.setCurrencyCode);
  const setThemeMode = useSettingsStore((s) => s.setThemeMode);

  const [currencyModalVisible, setCurrencyModalVisible] = useState(false);
  const selectedCurrency = getCurrencyByCode(currencyCode);

  return (
    <ScreenContainer scrollable keyboardAware>
      <View style={{ marginBottom: theme.spacing.lg }}>
        <Text
          style={{
            color: theme.colors.text,
            fontSize: theme.typography.fontSize.xl,
            fontWeight: theme.typography.fontWeight.bold,
          }}
        >
          Settings
        </Text>
        <Text
          style={{
            color: theme.colors.textSecondary,
            fontSize: theme.typography.fontSize.sm,
            marginTop: 2,
          }}
        >
          Customize your Splitter experience
        </Text>
      </View>

      <SectionHeader title="Preferences" />

      <Card style={{ marginBottom: theme.spacing.xl }} padded={false}>
        <Pressable
          onPress={() => setCurrencyModalVisible(true)}
          style={({ pressed }) => [
            styles.settingRow,
            { padding: theme.spacing.lg },
            pressed && styles.pressed,
          ]}
        >
          <View style={styles.settingTextCol}>
            <Text
              style={{
                color: theme.colors.text,
                fontSize: theme.typography.fontSize.base,
                fontWeight: theme.typography.fontWeight.medium,
              }}
            >
              Default currency
            </Text>
            <Text
              style={{
                color: theme.colors.textSecondary,
                fontSize: theme.typography.fontSize.xs,
                marginTop: 2,
              }}
            >
              {selectedCurrency.name} ({selectedCurrency.symbol})
            </Text>
          </View>

          <View
            style={[
              styles.badge,
              {
                backgroundColor: theme.isDark ? '#2D2654' : '#EEF0FF',
                borderRadius: theme.borderRadius.md,
              },
            ]}
          >
            <Text
              style={{
                color: theme.colors.primary,
                fontSize: theme.typography.fontSize.sm,
                fontWeight: theme.typography.fontWeight.bold,
              }}
            >
              {selectedCurrency.code}
            </Text>
          </View>
        </Pressable>

        <View
          style={[
            styles.rowDivider,
            { backgroundColor: theme.colors.divider },
          ]}
        />

        <View style={{ padding: theme.spacing.lg }}>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.base,
              fontWeight: theme.typography.fontWeight.medium,
              marginBottom: theme.spacing.sm,
            }}
          >
            Theme
          </Text>
          <View
            style={[
              styles.segmentedControl,
              {
                backgroundColor: theme.colors.background,
                borderColor: theme.colors.border,
                borderRadius: theme.borderRadius.lg,
              },
            ]}
          >
            {THEME_OPTIONS.map((option) => {
              const isActive = themeMode === option.key;
              return (
                <Pressable
                  key={option.key}
                  onPress={() => setThemeMode(option.key)}
                  accessibilityLabel={`Theme ${option.label} mode`}
                  style={[
                    styles.segmentItem,
                    {
                      backgroundColor: isActive
                        ? theme.colors.surface
                        : 'transparent',
                      borderRadius: theme.borderRadius.md,
                    },
                    isActive && theme.shadow.sm,
                  ]}
                >
                  <Text
                    style={{
                      color: isActive
                        ? theme.colors.primary
                        : theme.colors.textSecondary,
                      fontSize: theme.typography.fontSize.sm,
                      fontWeight: isActive
                        ? theme.typography.fontWeight.semibold
                        : theme.typography.fontWeight.medium,
                    }}
                  >
                    {option.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </Card>

      <SectionHeader title="About" />

      <Card padded={false}>
        <View style={[styles.aboutRow, { padding: theme.spacing.lg }]}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            Application
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            Splitter
          </Text>
        </View>

        <View
          style={[
            styles.rowDivider,
            { backgroundColor: theme.colors.divider },
          ]}
        />

        <View style={[styles.aboutRow, { padding: theme.spacing.lg }]}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            Version
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            1.0.0
          </Text>
        </View>

        <View
          style={[
            styles.rowDivider,
            { backgroundColor: theme.colors.divider },
          ]}
        />

        <View style={[styles.aboutRow, { padding: theme.spacing.lg }]}>
          <Text
            style={{
              color: theme.colors.textSecondary,
              fontSize: theme.typography.fontSize.sm,
            }}
          >
            Mode
          </Text>
          <Text
            style={{
              color: theme.colors.text,
              fontSize: theme.typography.fontSize.sm,
              fontWeight: theme.typography.fontWeight.semibold,
            }}
          >
            Offline · Single-device
          </Text>
        </View>
      </Card>

      <Modal
        visible={currencyModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setCurrencyModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: theme.colors.surface,
                borderColor: theme.colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.modalHeader,
                { borderBottomColor: theme.colors.divider },
              ]}
            >
              <Text
                style={{
                  color: theme.colors.text,
                  fontSize: theme.typography.fontSize.md,
                  fontWeight: theme.typography.fontWeight.bold,
                }}
              >
                Select currency
              </Text>
              <Pressable
                onPress={() => setCurrencyModalVisible(false)}
                hitSlop={16}
              >
                <Text
                  style={{
                    color: theme.colors.primary,
                    fontSize: theme.typography.fontSize.sm,
                    fontWeight: theme.typography.fontWeight.semibold,
                  }}
                >
                  Done
                </Text>
              </Pressable>
            </View>

            <FlatList
              data={currencies}
              keyExtractor={(item) => item.code}
              showsVerticalScrollIndicator={false}
              renderItem={({ item }) => {
                const isSelected = item.code === currencyCode;
                return (
                  <Pressable
                    onPress={() => {
                      setCurrencyCode(item.code);
                      setCurrencyModalVisible(false);
                    }}
                    style={[
                      styles.currencyRow,
                      {
                        borderBottomColor: theme.colors.divider,
                        backgroundColor: isSelected
                          ? theme.isDark
                            ? '#2D2654'
                            : '#F4F3FF'
                          : 'transparent',
                      },
                    ]}
                  >
                    <View>
                      <Text
                        style={{
                          color: theme.colors.text,
                          fontSize: theme.typography.fontSize.base,
                          fontWeight: isSelected
                            ? theme.typography.fontWeight.semibold
                            : theme.typography.fontWeight.regular,
                        }}
                      >
                        {item.code} · {item.name}
                      </Text>
                    </View>
                    <Text
                      style={{
                        color: isSelected
                          ? theme.colors.primary
                          : theme.colors.textSecondary,
                        fontSize: theme.typography.fontSize.base,
                        fontWeight: theme.typography.fontWeight.semibold,
                      }}
                    >
                      {item.symbol}
                    </Text>
                  </Pressable>
                );
              }}
            />
          </View>
        </View>
      </Modal>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingTextCol: {
    flex: 1,
    marginRight: 12,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rowDivider: {
    height: 1,
    width: '100%',
  },
  segmentedControl: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 3,
    gap: 4,
  },
  segmentItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  aboutRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  pressed: {
    opacity: 0.75,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.45)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '70%',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: 1,
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
  },
  currencyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
});
