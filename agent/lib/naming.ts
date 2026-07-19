const TYPE_SLUG: Record<string, string> = {
  arzt_rechnung: "arzt-rechnung",
  medikament: "medikament",
  ueberweisung: "ueberweisung",
  rezept: "rezept",
  hilfsmittel: "hilfsmittel",
  heilpraktiker: "heilpraktiker",
  erstattung_pdf: "nuernberger-erstattung",
  sonstiges: "sonstiges",
};

function slugify(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

/** Build YYMMDD-anbieter-typ basename (without extension). */
export function buildBelegBasename(args: {
  date: string; // YYYY-MM-DD
  provider: string;
  type: string;
  collisionIndex?: number;
}): string {
  const d = args.date.replace(/-/g, "");
  if (!/^\d{8}$/.test(d)) {
    throw new Error(`Ungültiges Datum für Dateiname: ${args.date}`);
  }
  const yymmdd = d.slice(2);
  const provider = slugify(args.provider) || "unbekannt";
  const type = TYPE_SLUG[args.type] ?? (slugify(args.type) || "beleg");
  const base = `${yymmdd}-${provider}-${type}`;
  if (args.collisionIndex && args.collisionIndex > 1) {
    return `${base}-${args.collisionIndex}`;
  }
  return base;
}

export function suggestGroupId(args: {
  date: string;
  kind: string;
}): string {
  const d = args.date.replace(/-/g, "").slice(2);
  return `${slugify(args.kind)}-${d}`;
}
