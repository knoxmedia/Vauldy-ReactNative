import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { logout, updateUserProfile } from "@/api/client";
import Screen from "@/components/Screen";
import LanguagePicker from "@/components/LanguagePicker";
import { colors, radius, typography } from "@/constants/theme";
import { languages, useLocale, useT, type Locale } from "@/i18n";
import { useAuthStore } from "@/store/auth";
import { useConfigStore } from "@/store/config";

export default function SettingsScreen() {
  const t = useT();
  const locale = useLocale();
  const router = useRouter();
  const { username, token, accountLocale } = useAuthStore();
  const { appName, serverUrl } = useConfigStore();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState<Locale>();
  const [leaving, setLeaving] = useState(false);
  const sameSession = () =>
    token === useAuthStore.getState().token && serverUrl === useConfigStore.getState().serverUrl;
  async function save() {
    if (!token || !sameSession() || saving) return;
    setSaving(true);
    setFailed(undefined);
    try {
      await updateUserProfile({ ui_locale: locale });
      if (sameSession()) useAuthStore.setState({ accountLocale: locale });
    } catch {
      if (sameSession()) setFailed(locale);
    } finally {
      setSaving(false);
    }
  }
  async function leave() {
    if (!sameSession()) return;
    setLeaving(true);
    await logout();
    if (sameSession()) useAuthStore.getState().clearSession();
  }
  const synced = accountLocale === locale;
  return (
    <Screen area="tabs">
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={typography.title}>{t("tab.settings")}</Text>
        <View style={[styles.card, styles.profile]}>
          <Ionicons name="person-circle" size={46} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={typography.subtitle}>{username}</Text>
            <Text style={styles.sub}>{appName}</Text>
          </View>
        </View>
        <View style={styles.card}>
          <LanguagePicker />
          <View style={styles.line}>
            <Text style={[styles.sub, { flex: 1 }]}>{t("settings.accountLanguage")}</Text>
            <Text style={typography.body}>{accountLocale ? languages[accountLocale] : "—"}</Text>
          </View>
          {!synced && <Text style={[styles.sub, { marginBottom: 10 }]}>{t("settings.syncHint")}</Text>}
          {failed === locale && (
            <Text accessibilityRole="alert" style={styles.error}>
              {t("settings.local")}
            </Text>
          )}
          <Pressable
            accessibilityRole="button"
            style={[styles.button, !synced && styles.primary]}
            disabled={saving || synced || leaving}
            onPress={save}
          >
            <Text
              style={{
                fontWeight: "600",
                textAlign: "center",
                color: synced ? colors.success : colors.onBrand,
              }}
            >
              {t(
                saving
                  ? "common.loading"
                  : synced
                    ? "settings.synced"
                    : failed === locale
                      ? "common.retry"
                      : "settings.sync",
              )}
            </Text>
          </Pressable>
        </View>
        <Pressable
          accessibilityRole="button"
          disabled={leaving || saving}
          style={[styles.card, styles.profile]}
          onPress={() => router.push("/setup")}
        >
          <Ionicons name="server-outline" size={22} color={colors.brand} />
          <View style={{ flex: 1 }}>
            <Text style={typography.body}>{t("setup.change")}</Text>
            <Text style={styles.sub}>{serverUrl}</Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={leaving}
          style={styles.button}
          onPress={() =>
            Alert.alert(t("settings.logout"), undefined, [
              { text: t("common.cancel"), style: "cancel" },
              { text: t("settings.logout"), style: "destructive", onPress: leave },
            ])
          }
        >
          <Text style={styles.error}>{t(leaving ? "common.loading" : "settings.logout")}</Text>
        </Pressable>
        <Text style={[styles.sub, { textAlign: "center" }]}>{t("settings.version")}</Text>
      </ScrollView>
    </Screen>
  );
}
const styles = StyleSheet.create({
  content: { gap: 16, paddingVertical: 16 },
  card: { backgroundColor: colors.card, borderRadius: radius.lg, paddingHorizontal: 16, paddingBottom: 14 },
  profile: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 14 },
  line: {
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  sub: { color: colors.textSecondary, fontSize: 13, marginTop: 2 },
  error: { color: colors.error, paddingVertical: 6 },
  button: {
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.surface,
    minHeight: 46,
    borderRadius: radius.md,
    paddingHorizontal: 10,
  },
  primary: { backgroundColor: colors.brand },
});
