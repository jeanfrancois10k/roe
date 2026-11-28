export interface Env {
  // Variables d'environnement si necessaire
}

const BACKEND_URL = "https://roe-bolet-backend-v2.fly.dev";

function getHaitiTime(): { dateStr: string; hour: number; minute: number } {
  const now = new Date();
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Port-au-Prince",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    second: "2-digit",
  });
  const parts = formatter.formatToParts(now);
  const hour = parseInt(parts.find((p) => p.type === "hour")?.value || "0", 10);
  const minute = parseInt(parts.find((p) => p.type === "minute")?.value || "0", 10);
  const dateStr = formatter.format(now);
  return { dateStr, hour, minute };
}

async function pingBackend(isMorningKickoff = false) {
  const startTime = Date.now();
  const results: Record<string, any> = {
    timestamp: new Date().toISOString(),
    haitiTime: getHaitiTime().dateStr,
  };

  try {
    // 1. Ping Principal /api/v1/health
    const healthRes = await fetch(`${BACKEND_URL}/api/v1/health`, {
      method: "GET",
      headers: {
        "User-Agent": "ROE-BOLET-KeepAlive-Cloudflare/1.0",
        "Accept": "application/json",
      },
    });

    results.healthStatusCode = healthRes.status;
    results.latencyMs = Date.now() - startTime;

    if (healthRes.ok) {
      try {
        const body: any = await healthRes.json();
        results.backendStatus = body.status || "HEALTHY";
        results.uptimeSeconds = body.uptimeSeconds;
        results.dbStatus = body.database?.status || "UP";
        results.dbLatencyMs = body.database?.latencyMs;
      } catch {
        results.backendStatus = "OK";
      }
    } else {
      results.backendStatus = `HTTP_${healthRes.status}`;
    }

    // 2. Pre-chauffage du pool de connexion et des tirages au reveil du matin (06h00 Haiti)
    if (isMorningKickoff) {
      const warmupRes = await fetch(`${BACKEND_URL}/api/v1/games`, {
        method: "GET",
        headers: { "User-Agent": "ROE-BOLET-KeepAlive-Cloudflare/1.0" },
      });
      results.morningWarmupStatus = warmupRes.status;
    }

    return results;
  } catch (err: any) {
    return {
      timestamp: new Date().toISOString(),
      haitiTime: getHaitiTime().dateStr,
      error: err.message || String(err),
      latencyMs: Date.now() - startTime,
      backendStatus: "UNREACHABLE",
    };
  }
}

export default {
  // Declencheur Cron Automatique (Toutes les 4 minutes)
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    const { hour, minute } = getHaitiTime();
    
    // Le tirage du matin et les ventes commencent des 06h00 en Haiti
    // Si c'est entre 06h00 et 06h15, declencher le 'Morning Kickoff' complet (chauffe Prisma + cache)
    const isMorningKickoff = hour === 6 && minute <= 15;

    console.log(`[KeepAlive] Ping déclenché. Heure Haïti: ${hour}h${minute.toString().padStart(2, "0")} (Kickoff matin: ${isMorningKickoff})`);

    const result = await pingBackend(isMorningKickoff);
    console.log(`[KeepAlive] Résultat:`, JSON.stringify(result));
  },

  // Consultation HTTP manuelle / Moniteur direct dans le navigateur
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const { hour, minute, dateStr } = getHaitiTime();
    const url = new URL(request.url);

    const isKickoff = url.searchParams.get("warmup") === "true" || (hour === 6 && minute <= 15);
    const pingResult = await pingBackend(isKickoff);

    const responseData = {
      service: "ROE BOLET - Cloudflare Keep-Alive Sentinel",
      status: "RUNNING",
      haitiTime: dateStr,
      haitiHour: hour,
      scheduleRule: "Ping toutes les 4 minutes 24h/24 avec pré-chauffage prioritaire à partir de 06h00 du matin (Heure Haïti)",
      target: BACKEND_URL,
      latestPing: pingResult,
    };

    return new Response(JSON.stringify(responseData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    });
  },
};
