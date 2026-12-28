import { LinearGradient } from "expo-linear-gradient";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { colors, libGradient, radius, spacing } from "@/constants/theme";
import { libraryTypeLabel } from "@/lib/library";
import { absoluteUrl } from "@/lib/mediaUrl";
import { Ionicons } from "@expo/vector-icons";
import { useT } from "@/i18n";
import type { Library } from "@/api/types";

type Props = {
  library: Library;
  onPress: () => void;
  compact?: boolean;
};

export default function LibraryCard({ library, onPress, compact }: Props) {
  const t = useT();
  const [c1, c2, c3] = libGradient(library.type, library.id);
  const preview = library.preview_url ? absoluteUrl(library.preview_url) : null;

  const icons: Record<string, keyof typeof Ionicons.glyphMap> = {
    movie: "film-outline",
    tv: "tv-outline",
    music: "musical-notes-outline",
    document: "document-text-outline",
    photo: "images-outline",
    anime: "planet-outline",
    video: "videocam-outline",
  };
  const icon = icons[library.type] || "folder-outline";
  if (compact)
    return (
      <Pressable onPress={onPress} accessibilityRole="button" style={styles.shortcut}>
        <View style={styles.tile}>
          <Ionicons name={icon} size={24} color={colors.brand} />
        </View>
        <Text style={styles.shortName} numberOfLines={2}>
          {library.name}
        </Text>
      </Pressable>
    );
  return (
    <Pressable accessibilityRole="button" style={styles.card} onPress={onPress}>
      <LinearGradient colors={[c1, c2, c3]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.cover}>
        {preview ? (
          <Image source={{ uri: preview }} style={styles.preview} contentFit="cover" />
        ) : (
          <Ionicons
            name={icon}
            style={{ position: "absolute", right: 20, top: 30 }}
            size={48}
            color={colors.brand}
          />
        )}
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{libraryTypeLabel(library.type, t)}</Text>
        </View>
      </LinearGradient>
      <View style={styles.meta}>
        <Text style={styles.name} numberOfLines={1}>
          {library.name}
        </Text>
        <Text style={styles.count}>{t("library.media_count", { count: library.media_count ?? 0 })}</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  shortcut: { alignItems: "center", gap: 7, width: 66 },
  tile: {
    alignItems: "center",
    justifyContent: "center",
    height: 48,
    width: 58,
    backgroundColor: colors.brandSoft,
    borderRadius: radius.lg,
  },
  shortName: { color: colors.text, fontSize: 13, fontWeight: "500", textAlign: "center" },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  cover: { height: 120, justifyContent: "flex-end" },
  preview: { ...StyleSheet.absoluteFillObject, opacity: 0.55 },
  badge: {
    alignSelf: "flex-start",
    margin: spacing.sm,
    backgroundColor: colors.overlay,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  badgeText: { color: colors.text, fontSize: 11, fontWeight: "600" },
  meta: { padding: spacing.md, gap: 4 },
  name: { color: colors.text, fontSize: 16, fontWeight: "600" },
  count: { color: colors.textSecondary, fontSize: 12 },
});
