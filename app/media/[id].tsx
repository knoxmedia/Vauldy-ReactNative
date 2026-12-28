import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import {
  addFavorite,
  checkPlaybackAccess,
  fetchDocumentDetail,
  fetchFavoriteStatus,
  fetchLibraryTracks,
  fetchMediaDetail,
  removeFavorite,
} from "@/api/client";

import LoadingState from "@/components/LoadingState";
import Screen from "@/components/Screen";
import { colors, radius, spacing } from "@/constants/theme";
import EmptyState from "@/components/EmptyState";
import { useResource } from "@/hooks/useResource";
import { useT } from "@/i18n";
import { formatBitrate, formatMetaRating, parseMediaMeta } from "@/lib/mediaMeta";
import { mediaItemToMusicTrack, trackRowsToMusicTracks } from "@/lib/musicQueue";
import {
  formatDuration,
  mediaDetailPosterSrc,
  mediaReleaseYear,
  mediaPosterSrc,
  withAccessToken,
} from "@/lib/mediaUrl";
import { useAuthStore } from "@/store/auth";
import { useMusicPlayerStore } from "@/store/musicPlayer";

type MetaItem = { label: string; value: string };

export default function MediaDetailScreen() {
  const t = useT();
  const { width, height } = useWindowDimensions();
  const { id, position } = useLocalSearchParams<{ id: string; position?: string }>();
  const mediaId = Number(id);
  const router = useRouter();
  const {
    data: item,
    loading,
    error,
    reload,
  } = useResource(
    useCallback(() => fetchMediaDetail(mediaId), [mediaId]),
    false,
  );
  const [doc, setDoc] = useState<import("@/api/types").DocumentDetail>();
  const [favorited, setFavorited] = useState<boolean>();
  const [busy, setBusy] = useState(false);
  const [techExpanded, setTechExpanded] = useState(false);
  const [failed, setFailed] = useState("");
  useEffect(() => {
    let active = true;
    fetchFavoriteStatus(mediaId)
      .then((f) => {
        if (active) setFavorited(f);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [mediaId]);
  useEffect(() => {
    if (item?.file_type !== "document") return;
    let active = true;
    fetchDocumentDetail(item.id)
      .then((d) => {
        if (active) setDoc(d);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [item]);

  const meta = useMemo(() => parseMediaMeta(item?.meta_json), [item?.meta_json]);
  const isVideo = item?.file_type === "video";

  if (loading) return <LoadingState />;
  if (!item) return <EmptyState message={error && t(error)} retry={reload} />;

  const backdrop = isVideo && (item.backdrop_url || meta.backdrop);
  const banner = backdrop ? withAccessToken(backdrop) : "";
  const portrait = isVideo ? mediaDetailPosterSrc(item, meta.poster) : mediaPosterSrc(item);
  const poster = banner && failed !== banner && failed !== portrait ? banner : portrait;
  const wide = poster === banner && !!banner;
  const year = mediaReleaseYear(item) || (meta.releaseDate ? meta.releaseDate.slice(0, 4) : "");
  const overview = (item.overview || doc?.description || meta.overview || "").trim();
  const ratingText = formatMetaRating(meta.rating);
  const resolution = item.width > 0 && item.height > 0 ? `${item.width}×${item.height}` : "";
  const bitrateText = formatBitrate(item.bitrate || meta.bitrate);

  const techItems: MetaItem[] = [
    year ? { label: t("media.year"), value: year } : null,
    item.duration > 0 ? { label: t("media.duration"), value: formatDuration(item.duration) } : null,
    ratingText ? { label: t("media.rating"), value: ratingText } : null,
    resolution ? { label: t("media.resolution"), value: resolution } : null,
    meta.videoCodec ? { label: t("media.video_codec"), value: meta.videoCodec.toUpperCase() } : null,
    meta.audioCodec ? { label: t("media.audio_codec"), value: meta.audioCodec.toUpperCase() } : null,
    bitrateText ? { label: t("media.bitrate"), value: bitrateText } : null,
    item.format || meta.container
      ? { label: t("media.container"), value: item.format || meta.container }
      : null,
  ].filter((x): x is MetaItem => x !== null);

  const summaryParts = [
    doc?.author ? t("media.author") + " · " + doc.author : item.music_artist,
    doc?.format?.toUpperCase(),
    doc?.page_count ? t("reader.pages", { count: doc.page_count }) : null,
    year || null,
    item.duration > 0 ? formatDuration(item.duration) : null,
    ratingText || null,
  ].filter(Boolean) as string[];

  const useCompactTech = isVideo && techItems.length > 0;

  const primaryAction = async () => {
    if (item.file_type === "video")
      return router.push({
        pathname: "/player/[id]",
        params: { id: item.id, position: item.completed ? 0 : (item.position ?? position ?? 0) },
      });
    if (item.file_type === "audio") {
      const token = useAuthStore.getState().token;
      try {
        if (!(await checkPlaybackAccess())) return Alert.alert(t("error.forbidden"));
      } catch {
        return Alert.alert(t("error.network"));
      }
      const track = mediaItemToMusicTrack(item);
      const playTrack = useMusicPlayerStore.getState().playTrack;
      if (item.library_id) {
        try {
          const rows = await fetchLibraryTracks(item.library_id);
          if (useAuthStore.getState().token !== token) return;
          const queue = trackRowsToMusicTracks(rows);
          const idx = queue.findIndex((q) => q.mediaId === item.id);
          if (idx >= 0) {
            playTrack(queue[idx]!, queue);
            return;
          }
        } catch {
          /* fall through */
        }
      }
      if (useAuthStore.getState().token === token) playTrack(track);
      return;
    }
    if (item.file_type === "image") return router.push(`/photo/${item.id}`);
    if (item.file_type === "document") return router.push(`/reader/${item.id}`);
  };

  const actionLabel =
    item.file_type === "video"
      ? t("media.play_video")
      : item.file_type === "audio"
        ? t("media.play_audio")
        : item.file_type === "image"
          ? t("media.view_photo")
          : t("media.read_document");

  async function toggleFavorite() {
    if (!item || busy) return;
    setBusy(true);
    try {
      const current = favorited ?? (await fetchFavoriteStatus(item.id));
      if (current) {
        await removeFavorite(item.id);
        setFavorited(false);
      } else {
        await addFavorite(item.id);
        setFavorited(true);
      }
    } catch {
      Alert.alert(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={styles.hero}>
          {poster && failed !== poster ? (
            <Image
              source={{ uri: poster }}
              style={[
                styles.poster,
                wide
                  ? styles.posterVideo
                  : {
                      width: Math.min(width * 0.56, height * 0.27),
                      aspectRatio: item.file_type === "audio" ? 1 : 2 / 3,
                    },
              ]}
              onError={() => setFailed(poster)}
              contentFit={wide ? "cover" : "contain"}
              transition={200}
            />
          ) : (
            <View style={[styles.poster, styles.posterVideo, styles.placeholder]}>
              <Ionicons
                name={
                  isVideo
                    ? "film-outline"
                    : item.file_type === "audio"
                      ? "headset-outline"
                      : item.file_type === "image"
                        ? "image-outline"
                        : "document-text-outline"
                }
                size={48}
                color={colors.textMuted}
              />
            </View>
          )}
        </View>

        <Text numberOfLines={isVideo ? 2 : undefined} style={styles.title}>
          {item.title || item.file_path}
        </Text>

        {!!summaryParts.length && <Text style={styles.summaryLine}>{summaryParts.join(" · ")}</Text>}
        <View style={styles.actions}>
          <Pressable accessibilityRole="button" style={styles.primaryBtn} onPress={primaryAction}>
            <Ionicons
              name={item.file_type === "document" ? "book" : item.file_type === "image" ? "image" : "play"}
              size={19}
              color={colors.onBrand}
            />
            <Text style={styles.primaryText}>{actionLabel}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t(favorited ? "common.unfavorite" : "common.favorite")}
            disabled={busy}
            style={styles.secondaryBtn}
            onPress={toggleFavorite}
          >
            <Ionicons name={favorited ? "heart" : "heart-outline"} size={23} color={colors.accent} />
          </Pressable>
        </View>
        {meta.genres.length > 0 ? (
          <View style={styles.tagRow}>
            {meta.genres.map((g) => (
              <View key={g} style={styles.tag}>
                <Text style={styles.tagText}>{g}</Text>
              </View>
            ))}
          </View>
        ) : null}

        {meta.director.length > 0 ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>{t("media.director")}</Text>
            <Text style={styles.blockBody}>{meta.director.join(" / ")}</Text>
          </View>
        ) : null}

        {overview ? (
          <View style={styles.block}>
            <Text style={styles.blockTitle}>{t("media.overview")}</Text>
            <Text style={styles.overview}>{overview}</Text>
          </View>
        ) : null}

        {!!techItems.length && (
          <View style={styles.techCompact}>
            {useCompactTech && (
              <Pressable
                style={styles.techToggle}
                accessibilityRole="button"
                accessibilityState={{ expanded: techExpanded }}
                onPress={() => setTechExpanded((v) => !v)}
              >
                <Text style={styles.techToggleText}>
                  {t(techExpanded ? "media.collapse_tech" : "media.expand_tech")}
                </Text>
                <Ionicons
                  name={techExpanded ? "chevron-up" : "chevron-down"}
                  size={16}
                  color={colors.brand}
                />
              </Pressable>
            )}
            {(!useCompactTech || techExpanded) && (
              <View style={styles.metaGridCompact}>
                {techItems.map((chip) => (
                  <MetaChip key={chip.label} {...chip} compact />
                ))}
              </View>
            )}
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

function MetaChip({ label, value, compact = false }: { label: string; value: string; compact?: boolean }) {
  return (
    <View style={[styles.chip, compact && styles.chipCompact]}>
      <Text style={styles.chipLabel}>{label}</Text>
      <Text style={[styles.chipValue, compact && styles.chipValueCompact]} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: { paddingBottom: 24 },
  hero: { alignItems: "center", marginBottom: spacing.md },
  poster: {
    width: "72%",
    aspectRatio: 2 / 3,
    borderRadius: radius.lg,
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  posterVideo: {
    width: "100%",
    aspectRatio: 16 / 9,
  },
  placeholder: { alignItems: "center", justifyContent: "center" },
  title: { color: colors.text, fontSize: 24, fontWeight: "700", marginBottom: 8 },
  tagRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: spacing.md,
  },
  tag: {
    backgroundColor: colors.accentBg,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: "rgba(237,109,0,0.2)",
  },
  tagText: { color: colors.accent, fontSize: 12, fontWeight: "600" },
  techCompact: {
    marginBottom: spacing.md,
    gap: 8,
  },
  summaryLine: {
    color: colors.textSecondary,
    fontSize: 14,
    lineHeight: 20,
  },
  techToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    alignSelf: "flex-start",
    minHeight: 44,
  },
  techToggleText: {
    color: colors.brand,
    fontSize: 14,
    fontWeight: "600",
  },
  metaGridCompact: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  chip: {
    minWidth: "47%",
    backgroundColor: colors.surface,
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipCompact: {
    minWidth: "31%",
    flexGrow: 1,
    paddingHorizontal: 8,
    paddingVertical: 8,
  },
  chipLabel: { color: colors.textMuted, fontSize: 11, marginBottom: 2 },
  chipValue: { color: colors.text, fontSize: 14, fontWeight: "600" },
  chipValueCompact: { fontSize: 13 },
  block: { marginBottom: spacing.lg },
  blockTitle: { color: colors.text, fontSize: 16, fontWeight: "600", marginBottom: 8 },
  blockBody: { color: colors.textSecondary, fontSize: 14, lineHeight: 22 },
  overview: { color: colors.textSecondary, lineHeight: 22, fontSize: 14 },
  actions: { flexDirection: "row", gap: 10, marginVertical: 16 },
  primaryBtn: {
    flex: 1,
    backgroundColor: colors.brand,
    borderRadius: radius.md,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryText: { flexShrink: 1, color: colors.onBrand, fontSize: 16, fontWeight: "600" },
  secondaryBtn: {
    width: 54,
    backgroundColor: colors.accentBg,
    borderRadius: radius.md,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderWidth: 1,
    borderColor: "rgba(237,109,0,0.25)",
  },
});
