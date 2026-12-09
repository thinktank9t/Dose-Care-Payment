/** Stable dev site. Preview *.vercel.app names send people here. */
export const DEV_SITE_ORIGIN = "https://dev.dose-care.com";

/**
 * On a Vercel preview deployment, the automatic *.vercel.app hostname is
 * another name for the same build. Send it to the dev domain and keep the
 * path. Production and the dev domain itself are left alone.
 */
export function previewVercelRedirectUrl(
  vercelEnv: string | undefined,
  hostHeader: string | null,
  pathAndQuery: string,
): string | null {
  if (vercelEnv !== "preview") return null;
  const host = (hostHeader ?? "").split(",")[0].trim().toLowerCase();
  const hostname = host.replace(/:\d+$/, "");
  if (!hostname.endsWith(".vercel.app")) return null;
  const path = pathAndQuery.startsWith("/") ? pathAndQuery : `/${pathAndQuery}`;
  return `${DEV_SITE_ORIGIN}${path}`;
}
