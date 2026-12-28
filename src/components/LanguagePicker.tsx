import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, spacing, typography } from "@/constants/theme";
import { languages, useLocale, useT, type Locale } from "@/i18n";
import { useAuthStore } from "@/store/auth";

export default function LanguagePicker({ compact = false }: { compact?: boolean }) {
  const [open, show] = useState(false);
  const t = useT();
  const locale = useLocale();
  const choose = useAuthStore((s) => s.chooseLanguage);
  const title = t("settings.language");
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={title + ", " + languages[locale]}
        onPress={() => show(true)}
        style={[styles.row, compact && styles.compact]}
      >
        <Ionicons name="globe-outline" size={21} color={colors.brand} />
        {!compact && <Text style={[typography.body, { flex: 1 }]}>{title}</Text>}
        <Text style={styles.active}>{languages[locale]}</Text>
        <Ionicons
          name={compact ? "chevron-down" : "chevron-forward"}
          size={16}
          color={colors.textSecondary}
        />
      </Pressable>
      <Modal visible={open} transparent animationType="fade" onRequestClose={() => show(false)}>
        <View style={styles.backdrop}>
          <Pressable style={StyleSheet.absoluteFill} accessible={false} onPress={() => show(false)} />
          <SafeAreaView edges={["left", "bottom", "right"]} style={styles.sheet} accessibilityViewIsModal>
            <View style={styles.row}>
              <Text style={[typography.subtitle, { flex: 1 }]}>{title}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t("common.cancel")}
                onPress={() => show(false)}
                style={styles.close}
              >
                <Ionicons name="close" color={colors.text} size={24} />
              </Pressable>
            </View>
            <ScrollView>
              {(Object.keys(languages) as Locale[]).map((code) => (
                <Pressable
                  key={code}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: code === locale }}
                  onPress={() => {
                    choose(code);
                    show(false);
                  }}
                  style={[styles.row, styles.choice]}
                >
                  <Text style={code === locale ? styles.active : typography.body}>{languages[code]}</Text>
                  {code === locale && <Ionicons name="checkmark" color={colors.brand} size={21} />}
                </Pressable>
              ))}
            </ScrollView>
          </SafeAreaView>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8, minHeight: 52 },
  compact: { alignSelf: "flex-end", minHeight: 44 },
  close: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
  active: { color: colors.brand, fontWeight: "600", fontSize: 14 },
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: "flex-end" },
  sheet: {
    alignSelf: "center",
    width: "100%",
    maxWidth: 540,
    maxHeight: "92%",
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
    backgroundColor: colors.card,
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.md,
  },
  choice: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.borderLight,
    paddingHorizontal: 6,
  },
});
