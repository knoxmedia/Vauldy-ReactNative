import { Ionicons } from "@expo/vector-icons";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "@/constants/theme";
import { useT } from "@/i18n";

type Props = { message?: string; retry?: () => void };
export default function EmptyState({ message, retry }: Props) {
  const t = useT();
  return (
    <View style={styles.wrap}>
      <Ionicons
        name={retry ? "cloud-offline-outline" : "folder-open-outline"}
        size={30}
        color={colors.textMuted}
      />
      <Text style={styles.text}>{message || t(retry ? "error.network" : "common.empty")}</Text>
      {retry && (
        <Pressable accessibilityRole="button" onPress={retry} style={styles.retry}>
          <Text style={{ color: colors.brand, fontWeight: "600" }}>{t("common.retry")}</Text>
        </Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  wrap: { flexGrow: 1, alignItems: "center", justifyContent: "center", padding: 20, gap: 10 },
  text: { color: colors.textSecondary, fontSize: 15, textAlign: "center" },
  retry: {
    paddingHorizontal: 20,
    minHeight: 44,
    justifyContent: "center",
    borderRadius: 12,
    backgroundColor: colors.brandSoft,
  },
});
