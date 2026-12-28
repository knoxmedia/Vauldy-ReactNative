import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import { fetchRecentDocuments } from "@/api/client";
import type { DocumentDetail, ReadProgress } from "@/api/types";
import { colors, radius, typography } from "@/constants/theme";
import { useResource } from "@/hooks/useResource";
import { useLocale, useT } from "@/i18n";
import {
  normalizeDocumentFormat,
  isOfficeDocumentFormat,
  TEXT_DOCUMENT_FORMATS,
  parseResumePage,
} from "@/lib/documentPdfViewer";
import { documentCoverSrc } from "@/lib/mediaUrl";
import EmptyState from "./EmptyState";

type RowProps = { doc: DocumentDetail; progress?: ReadProgress; featured?: boolean };
function DocumentRow({ doc, progress, featured }: RowProps) {
  const router = useRouter();
  const t = useT(),
    locale = useLocale();
  const [failed, setFailed] = useState(false);
  const format = normalizeDocumentFormat(doc.format, doc.file_path);
  const title = doc.title || doc.file_path?.split(/[\\/]/).pop() || format;
  const paged = format === "pdf" || isOfficeDocumentFormat(format);
  const supported = paged || TEXT_DOCUMENT_FORMATS.has(format) || format === "epub";
  const total = doc.page_count || doc.pages;
  const ratio = Math.max(0, Math.min(1, progress?.percent || 0));
  const parts = [
    format.toUpperCase(),
    doc.author,
    !supported
      ? t("reader.unsupported")
      : paged && progress?.position
        ? t("reader.page", { page: parseResumePage(progress.position) })
        : ratio
          ? new Intl.NumberFormat(locale, { style: "percent" }).format(ratio)
          : "",
    total ? t("reader.pages", { count: total }) : "",
  ].filter(Boolean);
  return (
    <View style={[styles.row, featured && styles.feature]}>
      <Pressable
        style={styles.open}
        accessibilityRole="button"
        accessibilityLabel={[t("media.read_document"), title, ...parts].join(", ")}
        onPress={() => router.push(`/reader/${doc.id}`)}
      >
        <View style={[styles.cover, featured && { width: 64, height: 90 }]}>
          {failed ? (
            <Ionicons name="document-text-outline" size={23} color={colors.brand} />
          ) : (
            <Image
              source={{ uri: documentCoverSrc(doc.id) }}
              onError={() => setFailed(true)}
              style={StyleSheet.absoluteFill}
            />
          )}
        </View>
        <View style={{ flex: 1, gap: 5 }}>
          <Text style={featured ? typography.subtitle : styles.title} numberOfLines={2}>
            {title}
          </Text>
          <Text style={typography.caption} numberOfLines={2}>
            {parts.join(" · ")}
          </Text>
          {ratio > 0 && (
            <View style={styles.rail}>
              <View style={{ height: 4, width: `${ratio * 100}%`, backgroundColor: colors.accent }} />
            </View>
          )}
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t("home.details", { title })}
        style={styles.info}
        onPress={() => router.push(`/media/${doc.id}`)}
      >
        <Ionicons name="information-circle-outline" color={colors.textSecondary} size={23} />
      </Pressable>
    </View>
  );
}

export default function DocumentList({ items, libraryId }: { items: DocumentDetail[]; libraryId: number }) {
  const t = useT();
  const { data, error, reload } = useResource(
    useCallback(() => fetchRecentDocuments(libraryId), [libraryId]),
  );
  const byId = new Map(data?.map((d) => [d.id, d]));
  const recent = data?.find((d) => d.position && d.percent < 1);
  const selected = recent && (items.find((d) => d.id === recent.id) ?? recent);
  return (
    <FlatList
      data={items}
      maintainVisibleContentPosition={{ minIndexForVisible: 1 }}
      keyExtractor={(doc) => String(doc.id)}
      contentContainerStyle={{ paddingBottom: 16 }}
      ListHeaderComponent={
        <>
          {error && <EmptyState message={t(error)} retry={reload} />}
          {selected && (
            <>
              <Text style={styles.section}>{t("reader.continue")}</Text>
              <DocumentRow key={selected.id} doc={selected} progress={recent} featured />
              {items.length > 0 && <Text style={styles.section}>{t("reader.all")}</Text>}
            </>
          )}
        </>
      }
      ListEmptyComponent={selected ? null : <EmptyState message={t("library.empty")} />}
      renderItem={({ item }) => <DocumentRow doc={item} progress={byId.get(item.id)} />}
    />
  );
}
const styles = StyleSheet.create({
  section: { ...typography.subtitle, marginVertical: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderColor: colors.borderLight,
  },
  feature: {
    paddingLeft: 12,
    paddingVertical: 4,
    borderRadius: radius.lg,
    backgroundColor: colors.brandSoft,
    borderBottomWidth: 0,
    marginBottom: 10,
  },
  cover: {
    width: 36,
    height: 50,
    borderRadius: 5,
    backgroundColor: colors.surfaceElevated,
    overflow: "hidden",
    alignItems: "center",
    justifyContent: "center",
  },
  open: { flex: 1, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10 },
  title: { ...typography.body, fontWeight: "600" },
  rail: { height: 4, borderRadius: 2, overflow: "hidden", backgroundColor: colors.borderLight, marginTop: 4 },
  info: { width: 44, height: 52, alignItems: "center", justifyContent: "center" },
});
