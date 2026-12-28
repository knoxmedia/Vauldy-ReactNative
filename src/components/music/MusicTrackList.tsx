import { useCallback, useMemo } from "react";
import { Alert, FlatList, Pressable, StyleSheet, Text, View, type ListRenderItemInfo } from "react-native";
import type { MusicTrackRow } from "@/api/types";
import NowPlayingIndicator from "@/components/music/NowPlayingIndicator";
import { colors, radius, spacing } from "@/constants/theme";
import { checkPlaybackAccess } from "@/api/client";
import { useT } from "@/i18n";
import { formatDuration } from "@/lib/mediaUrl";
import { trackRowsToMusicTracks } from "@/lib/musicQueue";
import { useMusicPlayerStore } from "@/store/musicPlayer";

type Props = {
  tracks: MusicTrackRow[];
};

export default function MusicTrackList({ tracks }: Props) {
  const t = useT();
  const currentMediaId = useMusicPlayerStore((s) => s.mediaId);
  const playing = useMusicPlayerStore((s) => s.playing);
  const playTrack = useMusicPlayerStore((s) => s.playTrack);

  const sortedTracks = useMemo(
    () => [...tracks].sort((a, b) => (a.title || "").localeCompare(b.title || "", "zh-CN")),
    [tracks],
  );
  const queue = useMemo(() => trackRowsToMusicTracks(sortedTracks), [sortedTracks]);

  const playAt = useCallback(
    async (mediaId: number) => {
      try {
        if (!(await checkPlaybackAccess())) return Alert.alert(t("error.forbidden"));
      } catch {
        return Alert.alert(t("error.network"));
      }
      const index = queue.findIndex((track) => track.mediaId === mediaId);
      if (index < 0) return;
      playTrack(queue[index]!, queue);
    },
    [playTrack, queue, t],
  );

  const renderRow = ({ item, index }: ListRenderItemInfo<MusicTrackRow>) => {
    const isCurrent = currentMediaId === item.media_id;
    const artist = item.artist || item.album_artist || t("music.unknown");
    const duration = item.duration ? formatDuration(item.duration) : "—";

    return (
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ selected: isCurrent }}
        onPress={() => playAt(item.media_id)}
        style={[styles.row, isCurrent && styles.rowActive]}
      >
        <View style={styles.colIndex}>
          {isCurrent ? (
            <NowPlayingIndicator playing={playing} />
          ) : (
            <Text style={styles.indexText}>{item.track_number || index + 1}</Text>
          )}
        </View>
        <View style={styles.colTitle}>
          <Text style={[styles.cell, isCurrent && styles.cellActive]} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.colArtist} numberOfLines={1}>
            {artist}
          </Text>
        </View>
        <Text style={[styles.cell, styles.colDuration, styles.durationText]} numberOfLines={1}>
          {duration}
        </Text>
      </Pressable>
    );
  };

  return (
    <FlatList
      data={sortedTracks}
      keyExtractor={(item) => String(item.id)}
      contentContainerStyle={styles.list}
      removeClippedSubviews={false}
      renderItem={renderRow}
    />
  );
}

const styles = StyleSheet.create({
  list: { paddingBottom: spacing.md },
  row: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: spacing.sm,
    marginBottom: 2,
    borderRadius: radius.sm,
  },
  rowActive: {
    backgroundColor: colors.brandSoft,
  },
  colIndex: {
    width: 32,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 8,
  },
  colTitle: { flex: 2, minWidth: 0, marginRight: 8 },
  colArtist: { color: colors.textSecondary, fontSize: 13, marginTop: 4 },
  colDuration: { width: 56, minWidth: 56 },
  cell: {
    color: colors.text,
    fontSize: 15,
  },
  cellActive: {
    color: colors.brand,
    fontWeight: "600",
  },
  indexText: {
    color: colors.textMuted,
    fontSize: 14,
    textAlign: "center",
  },
  durationText: {
    color: colors.textSecondary,
    textAlign: "right",
    fontSize: 13,
  },
});
