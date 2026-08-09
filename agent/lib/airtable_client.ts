/**
 * Low-level Airtable REST client. Not exposed to the model —
 * only typed repository helpers / defineTool wrappers call this.
 */

export type AirtableRecord = {
  id: string;
  fields: Record<string, unknown>;
  createdTime?: string;
};

type ListResponse = {
  records: AirtableRecord[];
  offset?: string;
};

function requireEnv(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(`${name} fehlt. Bitte in Vercel Env / .env.local setzen.`);
  }
  return v;
}

function baseUrl(table: string): string {
  const baseId = requireEnv("AIRTABLE_BASE_ID");
  return `https://api.airtable.com/v0/${baseId}/${encodeURIComponent(table)}`;
}

function authHeaders(): HeadersInit {
  return {
    Authorization: `Bearer ${requireEnv("AIRTABLE_API_KEY")}`,
    "Content-Type": "application/json",
  };
}

async function airtableFetch(
  url: string,
  init: RequestInit = {},
): Promise<Response> {
  const res = await fetch(url, {
    ...init,
    headers: {
      ...authHeaders(),
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`Airtable ${res.status}: ${body}`);
  }
  return res;
}

export async function listRecords(
  table: string,
  opts: {
    filterByFormula?: string;
    maxRecords?: number;
  } = {},
): Promise<AirtableRecord[]> {
  const out: AirtableRecord[] = [];
  let offset: string | undefined;
  do {
    const params = new URLSearchParams();
    if (opts.filterByFormula) {
      params.set("filterByFormula", opts.filterByFormula);
    }
    if (opts.maxRecords) {
      params.set("maxRecords", String(opts.maxRecords));
    }
    if (offset) params.set("offset", offset);
    const qs = params.toString();
    const res = await airtableFetch(
      `${baseUrl(table)}${qs ? `?${qs}` : ""}`,
    );
    const json = (await res.json()) as ListResponse;
    out.push(...(json.records ?? []));
    offset = json.offset;
    if (opts.maxRecords && out.length >= opts.maxRecords) break;
  } while (offset);
  return out;
}

export async function getRecord(
  table: string,
  id: string,
): Promise<AirtableRecord> {
  const res = await airtableFetch(`${baseUrl(table)}/${id}`);
  return (await res.json()) as AirtableRecord;
}

export async function createRecord(
  table: string,
  fields: Record<string, unknown>,
): Promise<AirtableRecord> {
  const res = await airtableFetch(baseUrl(table), {
    method: "POST",
    body: JSON.stringify({ fields, typecast: true }),
  });
  return (await res.json()) as AirtableRecord;
}

export async function updateRecord(
  table: string,
  id: string,
  fields: Record<string, unknown>,
): Promise<AirtableRecord> {
  const res = await airtableFetch(`${baseUrl(table)}/${id}`, {
    method: "PATCH",
    body: JSON.stringify({ fields, typecast: true }),
  });
  return (await res.json()) as AirtableRecord;
}

export function linkIds(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.filter((v): v is string => typeof v === "string");
}

export function firstLink(value: unknown): string | undefined {
  const ids = linkIds(value);
  return ids[0];
}

export function asString(value: unknown): string | undefined {
  if (typeof value === "string" && value.length > 0) return value;
  if (typeof value === "number") return String(value);
  return undefined;
}

export function asNumber(value: unknown): number | undefined {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return undefined;
}

export function asBoolean(value: unknown): boolean | undefined {
  if (typeof value === "boolean") return value;
  return undefined;
}

/** Escape a string for Airtable formula literals. */
export function formulaString(value: string): string {
  return `'${value.replace(/'/g, "\\'")}'`;
}
