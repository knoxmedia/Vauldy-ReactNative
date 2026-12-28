import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback } from "react";
import { FlatList, Text, View } from "react-native";
import { fetchLibraries, fetchLibraryTracks, fetchMedia, fetchDocuments } from "@/api/client";
import EmptyState from "@/components/EmptyState";
import DocumentList from "@/components/DocumentList";
import MusicTrackList from "@/components/music/MusicTrackList";
import PhotoMasonryList from "@/components/photo/PhotoMasonryList";
import LoadingState from "@/components/LoadingState";
import MediaCard from "@/components/MediaCard";
import Screen from "@/components/Screen";
import { colors } from "@/constants/theme";
import { useResource } from "@/hooks/useResource";
import { PHOTO_QUERY_LIMIT } from "@/lib/photoMasonry";
import { libraryFileType } from "@/lib/library";
import { useT } from "@/i18n";

async function loadLibrary(id: number) {
  const library = (await fetchLibraries()).find((l) => l.id === id && l.enabled !== 0);
  if (!library) throw new Error("library");
  const type = library.type;
  if (type === "music") return { library, kind: "music" as const, items: await fetchLibraryTracks(id) };
  if (type === "document") return { library, kind: "document" as const, items: await fetchDocuments(id) };
  const items = await fetchMedia(id, {
    file_type: libraryFileType(type),
    sort: type === "photo" ? "taken_desc" : "created_desc",
    limit: type === "photo" ? PHOTO_QUERY_LIMIT : 500,
  });
  return { library, kind: type === "photo" ? ("photo" as const) : ("media" as const), items };
}

export default function LibraryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const t = useT();
  const { data, loading, error, reload } = useResource(
    useCallback(() => loadLibrary(Number(id)), [id]),
    false,
  );
  if (loading) return <LoadingState />;
  if (!data) return <EmptyState message={error && t(error)} retry={reload} />;
  const { library } = data;
  const wide = library.type === "video";
  const count = library.media_count || data.items.length;
  return (
    <Screen>
      <Stack.Screen options={{ title: library.name }} />
      <Text style={{ color: colors.textSecondary, marginTop: 4, marginBottom: 12 }}>
        {t("library.media_count", { count })}
      </Text>
      {data.kind === "document" ? (
        <DocumentList libraryId={library.id} items={data.items} />
      ) : !data.items.length ? (
        <EmptyState message={t("library.empty")} />
      ) : data.kind === "music" ? (
        <MusicTrackList tracks={data.items} />
      ) : data.kind === "photo" ? (
        <PhotoMasonryList items={data.items} />
      ) : (
        <FlatList
          key={wide ? "wide" : "posters"}
          data={data.items}
          numColumns={wide ? 2 : 3}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={{ paddingBottom: 18 }}
          columnWrapperStyle={{ gap: "3%", marginBottom: 18 }}
          renderItem={({ item }) => (
            <View style={{ width: wide ? "48.5%" : "31.33%" }}>
              <MediaCard
                item={item}
                fill
                aspect={wide ? "landscape" : "poster"}
                onPress={() => router.push(`/media/${item.id}`)}
              />
            </View>
          )}
        />
      )}
    </Screen>
  );
}
