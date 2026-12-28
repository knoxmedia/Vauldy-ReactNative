import { useCallback, useEffect, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { AppState } from "react-native";
import { saveReadProgress } from "@/api/client";
import type { ReadProgress } from "@/api/types";
import { useAuthStore } from "@/store/auth";

// Serialize writes for a document so a slow page save cannot overwrite a later one.
export function useReadProgress(id: number) {
  const [failed, setFailed] = useState(false);
  const last = useRef<ReadProgress>();
  const flush = useRef(() => {});
  const update = useRef<(p: ReadProgress) => void>(() => {});
  useEffect(() => {
    const token = useAuthStore.getState().token;
    let alive = true,
      writing = false,
      dirty = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let pending: ReadProgress | undefined;
    last.current = undefined;
    setFailed(false);
    const save = async () => {
      if (writing || !dirty || !pending || !token || token !== useAuthStore.getState().token) return;
      const value = pending;
      writing = true;
      dirty = false;
      try {
        await saveReadProgress(id, value.position, value.percent);
        if (alive) setFailed(false);
      } catch {
        if (alive) setFailed(true);
        if (pending === value) {
          dirty = true;
          return;
        }
      } finally {
        writing = false;
      }
      if (dirty) void save();
    };
    flush.current = () => void save();
    update.current = (value) => {
      last.current = value;
      pending = value;
      dirty = true;
      if (!timer)
        timer = setTimeout(() => {
          timer = undefined;
          void save();
        }, 1200);
    };
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") void save();
    });
    return () => {
      alive = false;
      sub.remove();
      clearTimeout(timer);
      void save();
    };
  }, [id]);
  useFocusEffect(useCallback(() => () => flush.current(), []));
  const retry = useCallback(() => flush.current(), []);
  return { last, update, failed, retry };
}
