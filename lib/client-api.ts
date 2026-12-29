"use client";

export type SharedReply<T> = { ok: boolean; status: number; data: T | null };

/**
 * Zahtevi koji su upravo u toku. Kad se strana otvori, isto pitanje postavi više
 * delova odjednom (meni, čuvar prijave, sama strana), pa svi dobiju jedan odgovor.
 * Gotov odgovor se ne pamti: sledeći poziv uvek pita server.
 */
const pending = new Map<string, Promise<SharedReply<unknown>>>();

export function sharedGet<T>(url: string): Promise<SharedReply<T>> {
  const running = pending.get(url);
  if (running) return running as Promise<SharedReply<T>>;

  const request: Promise<SharedReply<unknown>> = fetch(url, {
    cache: "no-store",
    credentials: "include",
  })
    .then(async (res) => ({
      ok: res.ok,
      status: res.status,
      data: (await res.json().catch(() => null)) as unknown,
    }))
    .finally(() => {
      if (pending.get(url) === request) pending.delete(url);
    });
  pending.set(url, request);
  return request as Promise<SharedReply<T>>;
}

/** Posle izmene sledeće čitanje ne sme da dobije odgovor koji je krenuo pre nje. */
export function forgetShared(url?: string) {
  if (url) pending.delete(url);
  else pending.clear();
}

/**
 * Poruka servera ako je ima. Prekid veze i odgovor koji nije JSON nemaju smislenu
 * poruku za korisnika, pa se tada prikazuje `fallback`.
 */
export function errorText(error: unknown, fallback: string): string {
  if (!(error instanceof Error)) return fallback;
  const technical =
    error instanceof TypeError ||
    error instanceof SyntaxError ||
    error.name === "ChunkLoadError" ||
    // Server je prosledio prekid veze sa bazom, npr. "connect ECONNREFUSED".
    /\bE(CONN|TIMEDOUT|PIPE|HOST|NET)[A-Z]*\b/.test(error.message);
  return technical ? fallback : error.message || fallback;
}
