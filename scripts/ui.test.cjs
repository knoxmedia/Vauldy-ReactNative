require("@babel/register")({
  extensions: [".ts"],
  babelrc: false,
  configFile: false,
  cache: false,
  plugins: ["@babel/plugin-transform-typescript", "@babel/plugin-transform-modules-commonjs"],
});
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { languages, matchLocale, loginLocale } = require("../src/i18n/locale");
const { continueVideos } = require("../src/lib/home");
const { normalizeServerUrl } = require("../src/lib/serverUrl");
const {
  groupPhotos,
  layoutPhotos,
  visiblePhotos,
  photoMasonryColumnCount,
  PHOTO_QUERY_LIMIT,
} = require("../src/lib/photoMasonry");
const { viewerProgress } = require("../src/lib/readProgress");
const {
  parseResumePage,
  normalizeDocumentFormat,
  isOfficeDocumentFormat,
} = require("../src/lib/documentPdfViewer");
const { useMusicPlayerStore: music } = require("../src/store/musicPlayer");

test("all five translations have complete labels and matching placeholders", () => {
  const base = require("../src/i18n/zh-CN").default;
  const vars = (s) => (s.match(/\{\w+\}/g) || []).sort();
  assert.deepEqual(Object.keys(languages), ["zh-CN", "zh-TW", "en", "ja", "ko"]);
  for (const locale of Object.keys(languages)) {
    const messages = require("../src/i18n/" + locale + ".ts").default;
    assert.deepEqual(Object.keys(messages).sort(), Object.keys(base).sort());
    for (const [key, value] of Object.entries(messages)) {
      assert.ok(value.trim(), locale + " " + key);
      assert.deepEqual(vars(value), vars(base[key]), locale + " " + key);
    }
  }
});

test("manual sign-in choice overrides account for this login only", () => {
  assert.equal(loginLocale(true, "zh-CN", "en"), "zh-CN");
  assert.equal(loginLocale(false, "zh-CN", "en-US"), "en");
  assert.equal(loginLocale(false, "ja", "unsupported"), "ja");
  assert.equal(loginLocale(false, "ko", null), "ko");
  assert.equal(matchLocale("zh-Hant-HK"), "zh-TW");
  assert.equal(matchLocale("zh_Hans_CN"), "zh-CN");
  assert.equal(matchLocale("KO-kr"), "ko");
  assert.equal(matchLocale("ja-JP"), "ja");
});

test("server input accepts hosts and paths but rejects credentials, invalid ports and query parameters", () => {
  assert.equal(normalizeServerUrl(" 192.168.1.1:8200/ "), "http://192.168.1.1:8200");
  assert.equal(normalizeServerUrl("https://[::1]:8200/app/"), "https://[::1]:8200/app");
  for (const raw of [
    "",
    "http://",
    "file:///data",
    "https://x?debug",
    "https://a:b@host",
    "host:99999",
    "host/path#foo",
  ])
    assert.throws(() => normalizeServerUrl(raw));
});

test("continue watching keeps unfinished videos in order, including history rows without file_type", () => {
  const rows = [
    {},
    { completed: true },
    { position: 120 },
    { position: 0 },
    { position: undefined },
    { library_id: 2 },
    { library_id: 3 },
    { library_id: 4, library_type: "tv", duration: 0 },
  ].map((row, i) => ({ media_id: i + 1, library_id: 1, position: 15, duration: 120, ...row }));
  const result = continueVideos(rows, [
    { id: 1, type: "movie" },
    { id: 2, type: "music" },
    { id: 3, type: "movie", enabled: 0 },
  ]);
  assert.deepEqual(
    result.map((item) => item.id),
    [1, 8],
  );
  assert.equal(result[0].position, 15);
});

test("gallery keeps the order within each month and puts undated images last", () => {
  const items = ["2025-03-01", null, "2026-02-15", "2026-02-14", "invalid"].map((photo_taken_at, id) => ({
    photo_taken_at,
    id,
  }));
  const groups = groupPhotos(items);
  assert.deepEqual(
    groups.map(([month]) => month),
    ["2026-02", "2025-03", ""],
  );
  assert.deepEqual(
    groups.flatMap(([, list]) => list.map((i) => i.id)),
    [2, 3, 0, 1, 4],
  );
  assert.equal(photoMasonryColumnCount(288), 2);
  assert.ok(photoMasonryColumnCount(740) > 2);
});

test("progress uses fractional percent and restores the format-specific position", () => {
  const pdf = viewerProgress({ type: "page", page: 3, pages: 12 });
  assert.deepEqual(pdf, { position: "page:3", percent: 0.25 });
  assert.equal(parseResumePage(pdf.position), 3);
  assert.equal(parseResumePage("bad"), 1);
  assert.equal(isOfficeDocumentFormat(normalizeDocumentFormat("", "Notes.DOCX")), true);
  assert.equal(viewerProgress({ type: "text", percent: 0.5 }).position, "scroll:0.500000");
  const position = "epubcfi(/6/2!/4/2:0)";
  assert.equal(viewerProgress({ type: "epub", position, percent: 0.7 }).position, position);
  assert.equal(viewerProgress({ type: "page", page: 5, pages: 4 }), null);
  assert.equal(viewerProgress({ type: "text", percent: 67 }), null);
});

test("previous restarts after three seconds, next stops at the queue end and stop removes the bar", () => {
  const state = music.getState;
  state().playQueue([{ mediaId: 1 }, { mediaId: 2 }], 1);
  assert.equal(state().canGoNext(), false);
  state().syncPlayback(4, 100);
  state().prev();
  assert.equal(state().mediaId, 2);
  assert.equal(state().position, 0);
  state().prev();
  assert.equal(state().mediaId, 1);
  state().onTrackEnded();
  assert.equal(state().mediaId, 2);
  state().onTrackEnded();
  assert.equal(state().playing, false);
  state().toggle();
  assert.equal(state().playing, true);
  state().stop();
  assert.equal(state().queue.length, 0);
  assert.equal(state().isBarVisible(), false);
});

test("preview hides without pausing, video resumes only music that was playing", () => {
  const state = music.getState;
  state().playQueue([{ mediaId: 2 }]);
  state().setPreviewBarHidden(true);
  assert.equal(state().playing, true);
  assert.equal(state().isBarVisible(), false);
  state().setPreviewBarHidden(false);
  for (const playing of [true, false]) {
    if (state().playing !== playing) state().toggle();
    state().pauseForVideo();
    assert.equal(state().playing, false);
    assert.equal(state().isBarVisible(), false);
    state().resumeAfterVideo();
    assert.equal(state().playing, playing);
    assert.equal(state().isBarVisible(), true);
  }
  state().stop();
});
test("large galleries keep the final photo addressable without rendering every thumbnail", () => {
  const items = Array.from({ length: 5000 }, (_, i) => ({
    id: i + 1,
    width: 120,
    height: i % 2 ? 100 : 200,
    photo_taken_at: i < 3100 ? "2026-02-01" : "2026-01-08",
  }));
  assert.equal(PHOTO_QUERY_LIMIT, items.length);
  const { photos, headings, height } = layoutPhotos(groupPhotos(items), 2, 120, new Map(), 48);
  assert.equal(photos.length, items.length);
  assert.equal(photos[2].left, 128);
  assert.ok(headings[1].top >= photos[3099].top + photos[3099].height);
  const first = visiblePhotos(photos, 0, 780);
  assert.ok(first.length < 80);
  assert.equal(first[0].item.id, 1);
  const end = visiblePhotos(photos, Math.floor((height - 780) / 780), 780);
  assert.equal(end.at(-1).item.id, 5000);
});
