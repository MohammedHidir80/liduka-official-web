"use client";
// hooks/useHideBalance.js — "hide my wallet balance" switch. Remembered on this device and shared by every place that shows the balance
// (top bar, wallet pages), so turning it off in one place hides it everywhere.
import { useCallback, useEffect, useState } from "react";

const KEY = "liduka:hideBalance";
const EVT = "liduka:hideBalance";
export const MASK = "*****";

const read = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };

export default function useHideBalance() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    const sync = () => setHidden(read());
    sync();
    window.addEventListener(EVT, sync);
    window.addEventListener("storage", sync);
    return () => { window.removeEventListener(EVT, sync); window.removeEventListener("storage", sync); };
  }, []);
  const toggle = useCallback(() => {
    try { localStorage.setItem(KEY, read() ? "0" : "1"); } catch { /* private mode: not remembered */ }
    window.dispatchEvent(new Event(EVT));
  }, []);
  return { hidden, toggle };
}