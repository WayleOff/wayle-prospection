"use client";
import { useCallback, useEffect, useSyncExternalStore } from "react";
import { getRepo } from "@/lib/repo";
import { SETTING_EXCLUDED, SETTING_SYNC, type Opening, type OpeningStatus, type SyncReport } from "@/lib/openings/types";
import { DEFAULT_EXCLUDED } from "@/lib/openings/naf";

/** État partagé entre la page « Ouvertures » et la pastille du menu : une seule lecture de la base pour les deux. */
interface State { list: Opening[]; ready: boolean; available: boolean; report: SyncReport | null; excluded: string[]; syncing: boolean }
let state: State = { list: [], ready: false, available: true, report: null, excluded: DEFAULT_EXCLUDED, syncing: false };
let started = false;
const listeners = new Set<() => void>();
const set = (patch: Partial<State>) => { state = { ...state, ...patch }; listeners.forEach((l) => l()); };
const subscribe = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

async function load() {
  const repo = getRepo();
  try {
    if (!(await repo.hasOpenings())) { set({ available: false, ready: true }); return; }
    const [list, report, excluded] = await Promise.all([repo.listOpenings(), repo.getSetting<SyncReport>(SETTING_SYNC), repo.getSetting<string[]>(SETTING_EXCLUDED)]);
    set({ list, report, excluded: excluded ?? DEFAULT_EXCLUDED, available: true, ready: true });
  } catch { set({ ready: true }); }
}

export function useOpenings() {
  const s = useSyncExternalStore(subscribe, () => state, () => state);
  useEffect(() => { if (!started) { started = true; void load(); } }, []);

  const setStatus = useCallback(async (ids: string[], status: OpeningStatus, prospect_id?: string | null) => {
    const patch = prospect_id === undefined ? { status } : { status, prospect_id };
    const before = state.list;
    const idset = new Set(ids);
    set({ list: before.map((o) => (idset.has(o.id) ? { ...o, ...patch } : o)) });
    try { await getRepo().updateOpenings(ids, patch); return true; }
    catch { set({ list: before }); return false; }
  }, []);

  const saveExcluded = useCallback(async (excluded: string[]) => {
    const before = state.excluded;
    set({ excluded });
    try { await getRepo().setSetting(SETTING_EXCLUDED, excluded); return true; } catch { set({ excluded: before }); return false; }
  }, []);

  const refresh = useCallback(async (days?: number): Promise<{ ok: boolean; message?: string }> => {
    set({ syncing: true });
    try {
      const res = await fetch("/api/openings/sync", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(days ? { days } : {}) });
      const json = (await res.json().catch(() => null)) as (SyncReport & { message?: string; error?: string }) | null;
      if (!res.ok || !json) return { ok: false, message: json?.message ?? json?.error ?? "L'actualisation a échoué." };
      await load();
      return { ok: true };
    } catch { return { ok: false, message: "L'actualisation a échoué (réseau)." }; }
    finally { set({ syncing: false }); }
  }, []);

  return { ...s, newCount: s.list.filter((o) => o.status === "new").length, setStatus, saveExcluded, refresh };
}
