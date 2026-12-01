import { timingSafeEqual } from "node:crypto";
import { createClient } from "@supabase/supabase-js";
import { IS_DEMO, SUPABASE_URL } from "@/lib/env";
import { requireMember } from "@/lib/supabase/member";
import { supabaseServer } from "@/lib/supabase/server";
import { runSync } from "@/lib/openings/sync";
import { supabaseSyncStore } from "@/lib/openings/store";

export const maxDuration = 120;

const same = (a: string, b: string) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };

async function run(client: Parameters<typeof supabaseSyncStore>[0], backfillDays?: number) {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  const report = await runSync({
    store: supabaseSyncStore(client),
    backfillDays,
    sireneKey: process.env.INSEE_API_KEY || undefined,
    claude: apiKey ? { apiKey, model: process.env.ANTHROPIC_MODEL || undefined, baseUrl: process.env.ANTHROPIC_BASE_URL, timeoutMs: 60000 } : undefined,
  });
  return Response.json(report);
}

/** Tâche planifiée de Vercel (chaque matin) : Vercel envoie « Authorization: Bearer CRON_SECRET ». Écrit avec la clé de service, hors session. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET, service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret || !service) return Response.json({ error: "not_configured", message: "CRON_SECRET et SUPABASE_SERVICE_ROLE_KEY sont nécessaires pour la mise à jour automatique." }, { status: 503 });
  const given = (request.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!given || !same(given, secret)) return Response.json({ error: "Accès refusé." }, { status: 401 });
  return run(createClient(SUPABASE_URL, service, { auth: { persistSession: false, autoRefreshToken: false } }));
}

/** Bouton « Actualiser » : réservé aux membres de l'équipe, avec leurs droits (RLS). */
export async function POST(request: Request) {
  if (IS_DEMO) return Response.json({ error: "demo", message: "Mode démonstration : l'actualisation automatique n'est pas disponible." }, { status: 503 });
  const denied = await requireMember();
  if (denied) return denied;
  // Rattrapage à la demande : { "days": 60 } remonte à 60 jours (90 au plus).
  const body = (await request.json().catch(() => null)) as { days?: unknown } | null;
  const days = typeof body?.days === "number" && Number.isFinite(body.days) ? Math.min(90, Math.max(1, Math.round(body.days))) : undefined;
  return run(await supabaseServer(), days);
}
