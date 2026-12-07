import { supabaseAnon } from "@/lib/supabase/anon";
import type { MedForm } from "./types";

/** One row of `medicine_catalog`, trimmed to what the name search shows. */
export type CatalogMedicine = {
  id: number;
  name: string;
  nameBn: string | null;
  generic: string | null;
  strength: string | null;
  form: string | null;
  company: string | null;
};

const COLUMNS = "id,name,name_bn,generic,strength,form,company";
const LIMIT = 8;
/** Generic names only join in once the text is long enough to mean one. */
const GENERIC_FROM = 3;

/**
 * What the person typed, made safe to drop into a PostgREST filter: the
 * characters that are filter syntax or LIKE wildcards are removed.
 */
export function catalogQuery(text: string): string {
  return text.replace(/[%_*,()\\"]/g, " ").replace(/\s+/g, " ").trim().slice(0, 40);
}

/**
 * The catalog's free-text form ("Powder for Suspension", "iv_infusion",
 * "soft_gel_capsule") as one of the four shapes the app draws. Null means
 * the catalog does not say, or it is none of the four (a cream, an inhaler):
 * the form already picked stays as it is.
 */
export function catalogForm(form: string | null): MedForm | null {
  const text = (form ?? "").toLowerCase().replace(/_/g, " ");
  if (!text) return null;
  if (/inject|infusion|ampoule|syringe|insulin|vaccine/.test(text) && !/oral/.test(text)) return "injection";
  if (/capsule|softgel/.test(text) && !/inhal/.test(text)) return "capsule";
  if (/tablet|bolus/.test(text)) return "tablet";
  if (/syrup|suspension|oral solution|elixir|liquid|drop|emulsion/.test(text) && !/eye|ear|nasal|ophthalmic|nebuli|respirator/.test(text)) {
    return "liquid";
  }
  return null;
}

/** The grey line under a suggestion: what it is, how strong, what shape. */
export function catalogDetail(item: CatalogMedicine): string {
  const form = item.form ? item.form.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase()) : null;
  return [item.generic, item.strength, form].filter(Boolean).join(" · ");
}

/** The same rule the database search uses, for narrowing rows already on screen. */
export function catalogMatches(item: CatalogMedicine, query: string): boolean {
  const q = query.toLowerCase();
  const starts = (value: string | null) => !!value && value.toLowerCase().startsWith(q);
  return starts(item.name) || starts(item.nameBn) || (q.length >= GENERIC_FROM && starts(item.generic));
}

function fromRow(row: Record<string, unknown>): CatalogMedicine {
  const text = (value: unknown) => (typeof value === "string" && value.trim() ? value.trim() : null);
  return {
    id: Number(row.id),
    name: text(row.name) ?? "",
    nameBn: text(row.name_bn),
    generic: text(row.generic),
    strength: text(row.strength),
    form: text(row.form),
    company: text(row.company),
  };
}

const cache = new Map<string, CatalogMedicine[]>();

/**
 * Medicines whose brand name (English or Bangla) starts with the text, then,
 * for three letters or more, ones whose generic name does. It works from the
 * first character. Runs in the browser with the public key; the table is
 * readable by everyone. Throws on a network or database error.
 */
export async function searchCatalog(text: string, signal?: AbortSignal): Promise<CatalogMedicine[]> {
  const q = catalogQuery(text);
  if (!q) return [];
  const key = q.toLowerCase();
  const hit = cache.get(key);
  if (hit) return hit;

  const table = () => {
    const query = supabaseAnon().from("medicine_catalog").select(COLUMNS).eq("active", true);
    return signal ? query.abortSignal(signal) : query;
  };
  const [byName, byGeneric] = await Promise.all([
    table().or(`name.ilike.${q}%,name_bn.ilike.${q}%`).order("name").limit(LIMIT),
    q.length >= GENERIC_FROM
      ? table().ilike("generic", `${q}%`).order("name").limit(LIMIT)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (byName.error) throw new Error(byName.error.message);
  if (byGeneric.error) throw new Error(byGeneric.error.message);

  const seen = new Set<number>();
  const found: CatalogMedicine[] = [];
  for (const row of [...(byName.data ?? []), ...(byGeneric.data ?? [])]) {
    const item = fromRow(row as Record<string, unknown>);
    if (!item.name || seen.has(item.id)) continue;
    seen.add(item.id);
    found.push(item);
    if (found.length === LIMIT) break;
  }
  if (cache.size > 200) cache.clear();
  cache.set(key, found);
  return found;
}
