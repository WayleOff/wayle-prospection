import type { SupabaseClient } from "@supabase/supabase-js";
import type { SyncStore } from "./sync";
import type { OpeningCandidate } from "./types";

/** Enregistrement des ouvertures et des réglages dans Supabase (client connecté, ou clé de service pour la tâche du matin). */
export function supabaseSyncStore(sb: SupabaseClient): SyncStore {
  return {
    async getSetting<T>(key: string) {
      const { data, error } = await sb.from("settings").select("value").eq("key", key).maybeSingle();
      if (error) throw new Error(error.message);
      return ((data as { value: T } | null)?.value ?? null) as T | null;
    },
    async setSetting(key, value) {
      const { error } = await sb.from("settings").upsert({ key, value }, { onConflict: "key" });
      if (error) throw new Error(error.message);
    },
    async knownIds(ids: string[]) {
      const known = new Set<string>();
      for (let i = 0; i < ids.length; i += 200) {
        const { data, error } = await sb.from("openings").select("external_id").in("external_id", ids.slice(i, i + 200));
        if (error) throw new Error(error.message);
        for (const r of (data ?? []) as { external_id: string }[]) known.add(r.external_id);
      }
      return known;
    },
    async insertNew(rows: OpeningCandidate[]) {
      let created = 0;
      for (let i = 0; i < rows.length; i += 200) {
        const { data, error } = await sb.from("openings").upsert(rows.slice(i, i + 200), { onConflict: "external_id", ignoreDuplicates: true }).select("id");
        if (error) throw new Error(error.message.includes("openings") ? "La table des ouvertures n'existe pas encore : applique la migration SQL (voir la page Ouvertures)." : error.message);
        created += data?.length ?? 0;
      }
      return created;
    },
  };
}
