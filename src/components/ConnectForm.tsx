import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import type { ReactNode } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { colors, radius, typography } from "@/constants/theme";
import LanguagePicker from "./LanguagePicker";

type Props = {
  title: string;
  subtitle: string;
  submit: string;
  onSubmit: () => void;
  loading: boolean;
  error?: string;
  children: ReactNode;
  secondary: string;
  onSecondary?: () => void;
  showLanguage?: boolean;
  allowCancel?: boolean;
};

export default function ConnectForm({
  title,
  subtitle,
  submit,
  onSubmit,
  loading,
  error,
  children,
  secondary,
  onSecondary,
  allowCancel = false,
  showLanguage = true,
}: Props) {
  return (
    <LinearGradient colors={[colors.brandSoft, colors.background, colors.backgroundDeep]} style={styles.fill}>
      <SafeAreaView style={styles.fill}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.fill}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.wrap}>
            <View style={styles.container}>
              {showLanguage && <LanguagePicker compact />}
              <View style={styles.card}>
                <Ionicons name="shield-checkmark" size={36} color={colors.brand} />
                <Text style={typography.title}>{title}</Text>
                <Text style={styles.subtitle}>{subtitle}</Text>
                {children}
                {!!error && (
                  <Text accessibilityRole="alert" style={styles.error}>
                    {error}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={submit}
                  onPress={onSubmit}
                  disabled={loading}
                  style={[styles.button, loading && { opacity: 0.7 }]}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.onBrand} />
                  ) : (
                    <Text style={styles.primary}>{submit}</Text>
                  )}
                </Pressable>
                {onSecondary && (
                  <Pressable
                    accessibilityRole="button"
                    disabled={loading && !allowCancel}
                    onPress={onSecondary}
                    style={styles.link}
                  >
                    <Text style={{ color: colors.brand }}>{secondary}</Text>
                  </Pressable>
                )}
              </View>
            </View>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </LinearGradient>
  );
}
export const styles = StyleSheet.create({
  fill: { flex: 1 },
  wrap: { flexGrow: 1, justifyContent: "center", padding: 16 },
  container: { width: "100%", maxWidth: 460, alignSelf: "center", gap: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.xl,
    padding: 20,
    borderWidth: 1,
    borderColor: colors.borderLight,
    gap: 8,
  },
  subtitle: { color: colors.textSecondary, lineHeight: 21, marginBottom: 8 },
  label: { color: colors.textSecondary, fontWeight: "500", marginTop: 6 },
  input: {
    backgroundColor: colors.inputBg,
    borderRadius: radius.md,
    borderColor: colors.borderLight,
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.text,
    fontSize: 16,
  },
  button: {
    minHeight: 48,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: radius.md,
    backgroundColor: colors.brand,
    marginTop: 12,
  },
  primary: { color: colors.onBrand, fontWeight: "700", fontSize: 16 },
  link: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  error: { color: colors.error },
});
