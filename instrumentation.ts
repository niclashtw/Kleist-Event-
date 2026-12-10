/**
 * Wird einmal beim Start des Next.js-Servers ausgefuehrt.
 * Sorgt dafuer, dass die vereinbarten Gewerke auch ohne Seed-Daten verfuegbar sind.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  try {
    const { ensureGewerke } = await import("./lib/gewerke");
    await ensureGewerke();
  } catch (error) {
    // Die App soll auch dann starten, wenn die Datenbank (noch) nicht migriert ist.
    console.warn("Gewerke konnten beim Start nicht initialisiert werden:", error);
  }
}
