import type { ReactNode } from "react";
import { View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { create } from "zustand";
import { colors, spacing } from "@/constants/theme";
import { useMusicPlayerStore } from "@/store/musicPlayer";

export const tabHeight = (bottom: number) => 62 + Math.max(6, bottom);
export const useBarHeight = create<{ height: number }>(() => ({ height: 112 }));

export default function Screen({
  children,
  style,
  padded = true,
  area = "stack",
}: {
  children: ReactNode;
  style?: ViewStyle;
  padded?: boolean;
  area?: "tabs" | "stack" | "reader";
}) {
  // A background screen keeps its own insets while another route is open.
  const onTabs = area === "tabs";
  const active = useMusicPlayerStore((s) => s.active);
  const height = useBarHeight((s) => s.height);
  return (
    <SafeAreaView
      edges={onTabs ? ["top", "left", "right"] : ["left", "right", "bottom"]}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={[
          {
            flex: 1,
            paddingHorizontal: padded ? spacing.md : 0,
            marginBottom: active && area !== "reader" ? height : 0,
          },
          style,
        ]}
      >
        {children}
      </View>
    </SafeAreaView>
  );
}
