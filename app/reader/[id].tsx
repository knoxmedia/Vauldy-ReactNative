import { Ionicons } from "@expo/vector-icons";
import { Stack, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { WebView, type WebViewMessageEvent } from "react-native-webview";
import {
  checkPlaybackAccess,
  fetchAuthenticatedText,
  fetchDocumentDetail,
  fetchDocumentPreviewInfo,
  fetchMediaDetail,
  fetchReadProgress,
  forbidden,
} from "@/api/client";
import EmptyState from "@/components/EmptyState";
import LoadingState from "@/components/LoadingState";
import DocumentDownload from "@/components/DocumentDownload";
import Screen from "@/components/Screen";
import { colors, typography } from "@/constants/theme";
import { useMusicPreviewBar } from "@/hooks/useMusicPreviewBar";
import { useReadProgress } from "@/hooks/useReadProgress";
import { useLocale, useT, type MessageKey } from "@/i18n";
import { getBundledPdfJsInline, getBundledPdfJsWorkerSrc } from "@/lib/bundledPdfJs";
import {
  buildPdfViewerHtmlFromUrl,
  buildTextViewerHtml,
  isOfficeDocumentFormat,
  normalizeDocumentFormat,
  parseResumePage,
  TEXT_DOCUMENT_FORMATS,
} from "@/lib/documentPdfViewer";
import { buildEpubViewerHtml } from "@/lib/epubViewer";
import { documentPreviewSrc, mediaPlaySrc } from "@/lib/mediaUrl";
import { viewerProgress } from "@/lib/readProgress";

type Mode = "pdf" | "epub" | "text";
type Viewer = { mode: Mode; source: { html: string }; converting: boolean };
export default function ReaderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const mediaId = Number(id);
  const t = useT(),
    locale = useLocale();
  useMusicPreviewBar();
  const web = useRef<WebView>(null);
  const [document, setDocument] = useState({ title: "", format: "" });
  const [viewer, setViewer] = useState<Viewer>();
  const [attempt, retry] = useState(0);
  const [issue, setIssue] = useState<MessageKey>();
  const [checking, setChecking] = useState(false);
  const [missingProgress, setMissingProgress] = useState(false);
  const [ready, setReady] = useState(false);
  const [chapters, setChapters] = useState<string[]>([]);
  const [toc, showToc] = useState(false);
  const [nav, setNav] = useState({ page: 0, pages: 0, percent: 0, first: true, last: false });
  const { last, update, failed, retry: retrySync } = useReadProgress(mediaId);

  useEffect(() => {
    let live = true;
    setViewer(undefined);
    setReady(false);
    setIssue(undefined);
    setMissingProgress(false);
    setChapters([]);
    showToc(false);
    const load = async () => {
      if (!(await checkPlaybackAccess())) {
        if (live) setIssue("error.forbidden");
        return;
      }
      if (!live) return;
      const [detail, media, saved] = await Promise.all([
        fetchDocumentDetail(mediaId),
        fetchMediaDetail(mediaId),
        fetchReadProgress(mediaId).catch(() => undefined),
      ]);
      if (!live) return;
      const progress = last.current ?? saved;
      setMissingProgress(!last.current && saved === undefined);
      const format = normalizeDocumentFormat(detail.format || media.format, media.file_path);
      setDocument({ title: detail.title || media.title || media.file_path, format });
      const office = isOfficeDocumentFormat(format);
      let html: string,
        mode: Mode,
        converting = false;
      if (format === "pdf" || office) {
        if (office) {
          const info = await fetchDocumentPreviewInfo(mediaId);
          if (!live) return;
          if (info.conversion_enabled === false) {
            setIssue("reader.disabled");
            return;
          }
          if (info.error) {
            setIssue("reader.failed");
            return;
          }
          // The server starts conversion on GET preview.pdf. Checking /info alone never starts a job.
          converting = !info.preview_ready;
        }
        mode = "pdf";
        html = buildPdfViewerHtmlFromUrl(
          office ? documentPreviewSrc(mediaId) : mediaPlaySrc(mediaId),
          getBundledPdfJsInline(),
          getBundledPdfJsWorkerSrc(),
          parseResumePage(progress?.position),
        );
      } else if (format === "epub") {
        mode = "epub";
        html = buildEpubViewerHtml(mediaPlaySrc(mediaId), progress?.position);
      } else if (TEXT_DOCUMENT_FORMATS.has(format)) {
        mode = "text";
        const content = await fetchAuthenticatedText(`/api/v1/media/${mediaId}/play`);
        html = buildTextViewerHtml(content, format, progress?.percent);
      } else {
        setIssue("reader.unsupported");
        return;
      }
      if (live) setViewer({ mode, source: { html }, converting });
    };
    load().catch((e) => {
      if (live) setIssue(forbidden(e) ? "error.forbidden" : "reader.failed");
    });
    return () => {
      live = false;
    };
  }, [mediaId, attempt, last]);
  useEffect(() => {
    if (!viewer || ready || issue) return;
    const timer = setTimeout(() => setIssue("reader.failed"), 90000);
    return () => clearTimeout(timer);
  }, [viewer, ready, issue]);

  async function checkConversion() {
    if (checking) return;
    setChecking(true);
    try {
      const info = await fetchDocumentPreviewInfo(mediaId);
      if (info.conversion_enabled === false) setIssue("reader.disabled");
      else if (info.error) setIssue("reader.failed");
      else if (info.preview_ready) setViewer((v) => (v ? { ...v, converting: false } : v));
    } catch (e) {
      setIssue(forbidden(e) ? "error.forbidden" : "reader.failed");
    } finally {
      setChecking(false);
    }
  }

  function onMessage(event: WebViewMessageEvent) {
    try {
      const msg = JSON.parse(event.nativeEvent.data);
      if (msg.type === "error") {
        setIssue(msg.status === 403 ? "error.forbidden" : "reader.failed");
        return;
      }
      if (msg.type === "toc" && Array.isArray(msg.titles)) {
        setChapters(msg.titles.map((v: unknown) => String(v)));
        return;
      }
      const progress = viewerProgress(msg);
      if (!progress) return;
      // If reading the saved position failed, don't overwrite it with the initial page.
      if (!missingProgress || ready) {
        update.current(progress);
        setMissingProgress(false);
      }
      setReady(true);
      setNav({
        page: msg.page || 0,
        pages: msg.pages || 0,
        percent: progress.percent,
        first: msg.type === "page" ? msg.page === 1 : !!msg.atStart,
        last: msg.type === "page" ? msg.page === msg.pages : !!msg.atEnd,
      });
    } catch {
      /* Ignore non-viewer messages. */
    }
  }
  const inject = (expr: string) => web.current?.injectJavaScript(expr + ";true;");
  const turn = (delta: number) =>
    inject(
      viewer?.mode === "pdf"
        ? "window.goToPage(" + (nav.page + delta) + ")"
        : "window.turnPage(" + delta + ")",
    );
  const canRetry = issue === "reader.failed";
  return (
    <Screen area="reader" padded={false}>
      <Stack.Screen
        options={{
          title: document.title || t("common.read"),
          headerRight: () => (document.title ? <DocumentDownload id={mediaId} {...document} /> : null),
        }}
      />
      {issue ? (
        <EmptyState message={t(issue)} retry={canRetry ? () => retry((n) => n + 1) : undefined} />
      ) : (
        <View style={{ flex: 1 }}>
          {viewer && (
            <WebView
              key={attempt}
              ref={web}
              source={viewer.source}
              originWhitelist={["*"]}
              javaScriptEnabled
              style={{ flex: 1, backgroundColor: colors.background }}
              onMessage={onMessage}
              onShouldStartLoadWithRequest={(request) =>
                request.url === "about:blank" ||
                request.url === "about:srcdoc" ||
                request.url.startsWith("data:") ||
                request.url.startsWith("blob:")
              }
              onError={() => setIssue("reader.failed")}
              onHttpError={(event) =>
                setIssue(event.nativeEvent.statusCode === 403 ? "error.forbidden" : "reader.failed")
              }
              mixedContentMode="always"
              setDisplayZoomControls={false}
              setBuiltInZoomControls={false}
            />
          )}
          {!ready && (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}>
              <LoadingState label={t(viewer?.converting ? "reader.not_ready" : "reader.loading")} />
              {viewer?.converting && (
                <Pressable
                  accessibilityRole="button"
                  style={styles.retry}
                  disabled={checking}
                  onPress={checkConversion}
                >
                  <Text style={{ color: colors.brand }}>
                    {t(checking ? "common.loading" : "reader.check")}
                  </Text>
                </Pressable>
              )}
            </View>
          )}
        </View>
      )}
      {(failed || (missingProgress && ready)) && (
        <Pressable
          accessibilityRole="button"
          onPress={missingProgress ? () => retry((n) => n + 1) : retrySync}
          style={styles.retry}
        >
          <Text style={{ color: colors.accent }}>
            {t("reader.progressError")} · {t("common.retry")}
          </Text>
        </Pressable>
      )}
      {ready && !issue && viewer?.mode !== "text" && (
        <View style={styles.controls}>
          {chapters.length > 0 && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t("reader.toc")}
              style={styles.key}
              onPress={() => showToc(true)}
            >
              <Ionicons name="list" color={colors.brand} size={23} />
            </Pressable>
          )}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("reader.prev")}
            style={styles.key}
            disabled={nav.first}
            onPress={() => turn(-1)}
          >
            <Ionicons name="chevron-back" color={nav.first ? colors.borderLight : colors.brand} size={23} />
          </Pressable>
          <Text accessibilityLiveRegion="polite" style={styles.counter}>
            {nav.pages
              ? nav.page.toLocaleString(locale) + " / " + nav.pages.toLocaleString(locale)
              : new Intl.NumberFormat(locale, { style: "percent" }).format(nav.percent)}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t("reader.next")}
            style={styles.key}
            disabled={nav.last}
            onPress={() => turn(1)}
          >
            <Ionicons name="chevron-forward" color={nav.last ? colors.borderLight : colors.brand} size={23} />
          </Pressable>
          {viewer?.mode === "pdf" && (
            <Pressable
              style={styles.key}
              accessibilityRole="button"
              accessibilityLabel={t("photo.zoom") + " / " + t("photo.fit")}
              onPress={() => inject("window.zoomPage()")}
            >
              <Ionicons name="scan-outline" size={21} color={colors.brand} />
            </Pressable>
          )}
        </View>
      )}
      <Modal visible={toc} onRequestClose={() => showToc(false)} animationType="slide">
        <SafeAreaView style={{ flex: 1, padding: 16, backgroundColor: colors.background }}>
          <View style={styles.controls}>
            <Text style={typography.title}>{t("reader.toc")}</Text>
            <Pressable accessibilityRole="button" style={styles.key} onPress={() => showToc(false)}>
              <Text style={{ color: colors.brand }}>{t("common.close")}</Text>
            </Pressable>
          </View>
          <FlatList
            data={chapters}
            keyExtractor={(_, i) => String(i)}
            renderItem={({ item, index }) => (
              <Pressable
                style={styles.chapter}
                accessibilityRole="button"
                onPress={() => {
                  showToc(false);
                  inject("window.jumpChapter(" + index + ")");
                }}
              >
                <Text style={typography.body}>{item}</Text>
              </Pressable>
            )}
          />
        </SafeAreaView>
      </Modal>
    </Screen>
  );
}
const styles = StyleSheet.create({
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  key: { minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" },
  counter: { flex: 1, textAlign: "center", color: colors.text, fontWeight: "600" },
  retry: { minHeight: 44, alignItems: "center", justifyContent: "center" },
  chapter: { borderBottomColor: colors.borderLight, borderBottomWidth: 1, paddingVertical: 16 },
});
