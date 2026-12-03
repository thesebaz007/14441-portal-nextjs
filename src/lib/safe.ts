export type Result<T> = { ok: true; data: T } | { ok: false; error: string; hint?: string };

/** Wraps a GitHub read so one failing view does not take down the page. */
export async function safe<T>(p: Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, data: await p };
  } catch (e) {
    const err = e as { status?: number; message?: string; errors?: { type?: string; message?: string }[] };
    const message = err.errors?.[0]?.message ?? err.message ?? String(e);
    let hint: string | undefined;
    if (err.status === 403 || /not accessible by integration|FORBIDDEN|Resource not accessible/i.test(message)) {
      hint = "La GitHub App no tiene el permiso necesario para esta vista. Revisa Estado del portal.";
    } else if (/no configurada/i.test(message)) {
      hint = "Configura las variables de la GitHub App o activa PORTAL_DEMO=1 en local.";
    }
    return { ok: false, error: message, hint };
  }
}
