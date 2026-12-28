import { useState } from "react";
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import type { MediaItem } from "@/api/types";
import { colors, radius } from "@/constants/theme";
import { useT } from "@/i18n";
import { formatDuration, mediaPosterSrc, mediaReleaseYear, withAccessToken } from "@/lib/mediaUrl";

type Props = {
  item: MediaItem;
  onPress: () => void;
  onPlay?: () => void;
  aspect?: "poster" | "landscape" | "square";
  fill?: boolean;
};
export default function MediaCard({ item, onPress, onPlay, aspect, fill }: Props) {
  const t = useT();
  const { width } = useWindowDimensions();
  const title = item.title || item.file_path;
  const wide = aspect === "landscape";
  const square = aspect === "square" || ["image", "audio"].includes(item.file_type);
  const poster = mediaPosterSrc(item);
  const backdrop = wide && item.backdrop_url ? withAccessToken(item.backdrop_url) : "";
  const [failed, setFailed] = useState("");
  const src = backdrop && failed !== backdrop && failed !== poster ? backdrop : poster;
  const position = item.position ?? 0;
  const progress = onPlay && item.duration > position ? position / item.duration : 0;
  const year = mediaReleaseYear(item);
  const meta = onPlay
    ? progress
      ? t("home.remaining", { time: formatDuration(item.duration - position) })
      : ""
    : [!square && width >= 350 && year, item.duration > 0 && formatDuration(item.duration)]
        .filter(Boolean)
        .join(" · ");
  const size = wide ? Math.max(152, Math.min(280, (width - 44) / 2)) : Math.min(156, (width - 52) / 3);
  const icon =
    item.file_type === "audio"
      ? "musical-notes-outline"
      : item.file_type === "document"
        ? "document-text-outline"
        : item.file_type === "image"
          ? "image-outline"
          : "film-outline";
  return (
    <View style={{ width: fill ? "100%" : size }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("home.details", { title }) + (meta ? ", " + meta : "")}
        onPress={onPress}
        style={({ pressed }) => pressed && { opacity: 0.74 }}
      >
        <View style={[styles.art, { aspectRatio: wide ? 16 / 9 : square ? 1 : 2 / 3 }]}>
          {src && failed !== src ? (
            <Image
              source={{ uri: src }}
              onError={() => setFailed(src)}
              style={StyleSheet.absoluteFill}
              contentFit={
                (wide && src === poster && item.library_type === "movie") || (!wide && !square)
                  ? "contain"
                  : "cover"
              }
              transition={160}
            />
          ) : (
            <Ionicons name={icon} size={30} color={colors.textMuted} />
          )}
          {!!progress && (
            <View style={styles.track}>
              <View style={{ height: 4, width: `${progress * 100}%`, backgroundColor: colors.accent }} />
            </View>
          )}
        </View>
        <Text numberOfLines={2} style={styles.title}>
          {title}
        </Text>
        {!!meta && <Text style={styles.meta}>{meta}</Text>}
      </Pressable>
      {onPlay && (
        <Pressable
          onPress={onPlay}
          accessibilityRole="button"
          accessibilityLabel={t("home.play", { title })}
          style={({ pressed }) => [styles.play, { top: (size * 9) / 16 - 53 }, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="play" size={22} color={colors.onBrand} />
        </Pressable>
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  art: {
    width: "100%",
    borderRadius: radius.md,
    backgroundColor: colors.surfaceElevated,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  play: {
    position: "absolute",
    right: 7,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.brand,
    shadowColor: "#000",
    shadowOpacity: 0.35,
    shadowRadius: 5,
    elevation: 3,
  },
  track: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 4,
    backgroundColor: "rgba(255,255,255,.22)",
  },
  title: { fontWeight: "600", fontSize: 14, color: colors.text, marginTop: 8, lineHeight: 19 },
  meta: { fontSize: 12, color: colors.textSecondary, marginTop: 3 },
});
