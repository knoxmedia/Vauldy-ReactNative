import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { forbidden } from "@/api/client";

// Use a stable loader. A focus refresh must leave the mounted list and scroll position intact.
export function useResource<T>(load: () => Promise<T>, refreshOnFocus = true) {
  const [data, setData] = useState<T>();
  const [error, setError] = useState<"error.network" | "error.forbidden">();
  const seq = useRef(0);
  const reload = useCallback(async () => {
    const request = ++seq.current;
    try {
      const next = await load();
      if (request === seq.current) {
        setData(next);
        setError(undefined);
      }
    } catch (e) {
      if (request === seq.current) setError(forbidden(e) ? "error.forbidden" : "error.network");
    }
  }, [load]);
  useEffect(() => {
    setData(undefined);
    setError(undefined);
    if (!refreshOnFocus) void reload();
    return () => {
      seq.current++;
    };
  }, [reload, refreshOnFocus]);
  useFocusEffect(
    useCallback(() => {
      if (refreshOnFocus) void reload();
    }, [reload, refreshOnFocus]),
  );
  return { data, error, loading: data === undefined && !error, reload };
}
