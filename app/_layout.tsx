import { Stack, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import GlobalMusicEngine from "@/components/player/GlobalMusicEngine";
import FloatingMusicBar from "@/components/player/FloatingMusicBar";
import { colors } from "@/constants/theme";
import { useAuthStore } from "@/store/auth";
import { useConfigStore } from "@/store/config";
import { useMusicPlayerStore } from "@/store/musicPlayer";
import { useT } from "@/i18n";

function Routes() {
  const router = useRouter();
  const section = useSegments()[0];
  const token = useAuthStore((s) => s.token);
  const server = useConfigStore((s) => s.serverUrl);
  const t = useT();
  useEffect(() => {
    if (!token && useMusicPlayerStore.getState().active) useMusicPlayerStore.getState().stop();
    if (!section || section === "setup") return;
    if (!server) router.replace("/setup");
    else if (!token && section !== "login") {
      if (router.canDismiss()) router.dismissAll();
      router.replace("/login");
    } else if (token && section === "login") router.replace("/(tabs)");
  }, [token, server, section, router]);

  return (
    <>
      <GlobalMusicEngine />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.header },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          headerBackTitle: t("common.back"),
          headerTitleStyle: { fontWeight: "600" },
          contentStyle: { backgroundColor: colors.background },
          animation: "slide_from_right",
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="setup" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="library/[id]" options={{ title: "" }} />
        <Stack.Screen name="media/[id]" options={{ title: t("media.details") }} />
        <Stack.Screen name="player/[id]" options={{ headerShown: false, orientation: "landscape" }} />
        <Stack.Screen name="reader/[id]" options={{ title: t("common.read") }} />
        <Stack.Screen name="photo/[id]" options={{ headerShown: false, presentation: "fullScreenModal" }} />
      </Stack>
      <FloatingMusicBar />
    </>
  );
}

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const stores = [useAuthStore.persist, useConfigStore.persist];
    const check = () => {
      if (stores.every((store) => store.hasHydrated())) setReady(true);
    };
    const unsubscribe = stores.map((store) => store.onFinishHydration(check));
    check();
    // A storage failure must not leave the launch screen stuck.
    const timer = setTimeout(() => setReady(true), 3000);
    return () => {
      clearTimeout(timer);
      unsubscribe.forEach((fn) => fn());
    };
  }, []);
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.background }}>
      <StatusBar style="light" />
      {ready && <Routes />}
    </SafeAreaProvider>
  );
}
