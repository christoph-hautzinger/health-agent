import {
  asBoolean,
  asNumber,
  asString,
  createRecord,
  firstLink,
  formulaString,
  linkIds,
  listRecords,
  updateRecord,
  type AirtableRecord,
} from "./airtable_client";
import {
  BelegTypeSchema,
  PaymentStatusSchema,
  type BelegRecord,
  type Einreichung,
  type EinreichungStatus,
  type Luecke,
  type LueckeStatus,
  type Planregel,
  type Rechnung,
  type RechnungStatus,
  type TarifJahr,
  type Termin,
  type TerminStatus,
  type UeberweisungRecord,
  type Vorgang,
  type VorgangStatus,
} from "./domain";
import { BelegTypeSchema as BT } from "./beleg_schema";

const T = {
  Planregel: "Planregel",
  Vorgang: "Vorgang",
  Termin: "Termin",
  Beleg: "Beleg",
  Rechnung: "Rechnung",
  Ueberweisung: "Ueberweisung",
  Luecke: "Luecke",
  Einreichung: "Einreichung",
  TarifJahr: "TarifJahr",
} as const;

function mapPlanregel(r: AirtableRecord): Planregel {
  const f = r.fields;
  return {
    id: r.id,
    name: asString(f.Name) ?? "Unbenannt",
    cadenceMonths: asNumber(f.CadenceMonths) ?? 12,
    fachrichtung: asString(f.Fachrichtung) ?? "sonstiges",
    aktiv: asBoolean(f.Aktiv) ?? true,
    leadDays: asNumber(f.LeadDays) ?? 30,
    hintBrauchtUeberweisung: asBoolean(f.HintBrauchtUeberweisung),
  };
}

function mapVorgang(r: AirtableRecord): Vorgang {
  const f = r.fields;
  return {
    id: r.id,
    title: asString(f.Title) ?? "Vorgang",
    status: (asString(f.Status) as VorgangStatus) ?? "geplant",
    planregelId: firstLink(f.Planregel),
    faelligVon: asString(f.FaelligVon) ?? "1970-01-01",
    faelligBis: asString(f.FaelligBis) ?? "1970-01-01",
    jahr: asNumber(f.Jahr) ?? new Date().getFullYear(),
    notes: asString(f.Notes),
  };
}

function mapTermin(r: AirtableRecord): Termin {
  const f = r.fields;
  return {
    id: r.id,
    vorgangId: firstLink(f.Vorgang) ?? "",
    status: (asString(f.Status) as TerminStatus) ?? "offen",
    datum: asString(f.Datum),
    anbieter: asString(f.Anbieter),
    notes: asString(f.Notes),
  };
}

function mapBeleg(r: AirtableRecord): BelegRecord {
  const f = r.fields;
  const typeRaw = asString(f.Type) ?? "sonstiges";
  const type = BT.safeParse(typeRaw).success
    ? (typeRaw as BelegRecord["type"])
    : "sonstiges";
  return {
    id: r.id,
    type,
    driveFileId: asString(f.DriveFileId) ?? "",
    drivePath: asString(f.DrivePath),
    date: asString(f.Date) ?? "1970-01-01",
    provider: asString(f.Provider) ?? "unbekannt",
    specialty: asString(f.Specialty),
    isHausarztPrimary: asBoolean(f.IsHausarztPrimary),
    vorgangId: firstLink(f.Vorgang),
    needsInput: asString(f.NeedsInput),
    notes: asString(f.Notes),
  };
}

function mapRechnung(r: AirtableRecord): Rechnung {
  const f = r.fields;
  const typeRaw = asString(f.Type);
  const type = typeRaw && BT.safeParse(typeRaw).success
    ? (typeRaw as Rechnung["type"])
    : undefined;
  return {
    id: r.id,
    belegId: firstLink(f.Beleg) ?? "",
    terminIds: linkIds(f.Termine),
    amountEur: asNumber(f.AmountEur),
    status: (asString(f.Status) as RechnungStatus) ?? "erfasst",
    paymentStatus: (() => {
      const p = asString(f.PaymentStatus);
      return p && PaymentStatusSchema.safeParse(p).success
        ? (p as Rechnung["paymentStatus"])
        : undefined;
    })(),
    paidAt: asString(f.PaidAt),
    paidAmountEur: asNumber(f.PaidAmountEur),
    expectedReimbursementEur: asNumber(f.ExpectedReimbursementEur),
    reimbursedEur: asNumber(f.ReimbursedEur),
    isGenerikum: asBoolean(f.IsGenerikum),
    specialty: asString(f.Specialty),
    isHausarztPrimary: asBoolean(f.IsHausarztPrimary),
    provider: asString(f.Provider),
    date: asString(f.Date),
    type,
  };
}

function mapUeberweisung(r: AirtableRecord): UeberweisungRecord {
  const f = r.fields;
  return {
    id: r.id,
    belegId: firstLink(f.Beleg),
    vorgangId: firstLink(f.Vorgang),
    date: asString(f.Date),
    provider: asString(f.Provider),
  };
}

function mapLuecke(r: AirtableRecord): Luecke {
  const f = r.fields;
  return {
    id: r.id,
    gapType: asString(f.GapType) ?? "sonstiges",
    message: asString(f.Message) ?? "",
    status: (asString(f.Status) as LueckeStatus) ?? "open",
    vorgangId: firstLink(f.Vorgang),
    belegId: firstLink(f.Beleg),
    rechnungId: firstLink(f.Rechnung),
  };
}

function mapEinreichung(r: AirtableRecord): Einreichung {
  const f = r.fields;
  return {
    id: r.id,
    batchDate: asString(f.BatchDate) ?? "1970-01-01",
    status: (asString(f.Status) as EinreichungStatus) ?? "entwurf",
    rechnungIds: linkIds(f.Rechnungen),
    anschreibenDriveFileId: asString(f.AnschreibenDriveFileId),
    checklisteDriveFileId: asString(f.ChecklisteDriveFileId),
    folderDrivePath: asString(f.FolderDrivePath),
  };
}

function mapTarifJahr(r: AirtableRecord): TarifJahr {
  const f = r.fields;
  return {
    id: r.id,
    year: asNumber(f.Year) ?? new Date().getFullYear(),
    heilpraktikerYtdEur: asNumber(f.HeilpraktikerYtdEur) ?? 0,
    selbstbehaltVerbrauchtEur: asNumber(f.SelbstbehaltVerbrauchtEur) ?? 0,
    updatedAt: asString(f.UpdatedAt),
  };
}

// --- Planregel ---

export async function listPlanregeln(aktivOnly = true): Promise<Planregel[]> {
  const records = await listRecords(T.Planregel);
  const mapped = records.map(mapPlanregel);
  return aktivOnly ? mapped.filter((p) => p.aktiv) : mapped;
}

// --- Vorgang ---

export async function listVorgaenge(filter?: {
  status?: VorgangStatus;
  jahr?: number;
}): Promise<Vorgang[]> {
  const parts: string[] = [];
  if (filter?.status) {
    parts.push(`{Status} = ${formulaString(filter.status)}`);
  }
  if (filter?.jahr !== undefined) {
    parts.push(`{Jahr} = ${filter.jahr}`);
  }
  const records = await listRecords(T.Vorgang, {
    filterByFormula: parts.length ? `AND(${parts.join(",")})` : undefined,
  });
  return records.map(mapVorgang);
}

export async function createVorgang(input: {
  title: string;
  status?: VorgangStatus;
  planregelId?: string;
  faelligVon: string;
  faelligBis: string;
  jahr: number;
  notes?: string;
}): Promise<Vorgang> {
  const fields: Record<string, unknown> = {
    Title: input.title,
    Status: input.status ?? "geplant",
    FaelligVon: input.faelligVon,
    FaelligBis: input.faelligBis,
    Jahr: input.jahr,
  };
  if (input.planregelId) fields.Planregel = [input.planregelId];
  if (input.notes) fields.Notes = input.notes;
  return mapVorgang(await createRecord(T.Vorgang, fields));
}

export async function setVorgangStatus(
  id: string,
  status: VorgangStatus,
): Promise<Vorgang> {
  return mapVorgang(await updateRecord(T.Vorgang, id, { Status: status }));
}

export async function findVorgangByPlanregelWindow(
  planregelId: string,
  faelligVon: string,
  faelligBis: string,
): Promise<Vorgang | null> {
  // Link-field equality is unreliable in formulas; scan mapped records.
  const all = await listRecords(T.Vorgang);
  const match = all
    .map(mapVorgang)
    .find(
      (v) =>
        v.planregelId === planregelId &&
        v.faelligVon === faelligVon &&
        v.faelligBis === faelligBis,
    );
  return match ?? null;
}

// --- Termin ---

export async function listTermine(vorgangId?: string): Promise<Termin[]> {
  const records = await listRecords(T.Termin);
  const mapped = records.map(mapTermin);
  return vorgangId
    ? mapped.filter((t) => t.vorgangId === vorgangId)
    : mapped;
}

export async function createTermin(input: {
  vorgangId: string;
  status?: TerminStatus;
  datum?: string;
  anbieter?: string;
  notes?: string;
}): Promise<Termin> {
  const fields: Record<string, unknown> = {
    Vorgang: [input.vorgangId],
    Status: input.status ?? "offen",
  };
  if (input.datum) fields.Datum = input.datum;
  if (input.anbieter) fields.Anbieter = input.anbieter;
  if (input.notes) fields.Notes = input.notes;
  return mapTermin(await createRecord(T.Termin, fields));
}

export async function setTerminStatus(
  id: string,
  status: TerminStatus,
  patch: { datum?: string; anbieter?: string; notes?: string } = {},
): Promise<Termin> {
  const fields: Record<string, unknown> = { Status: status };
  if (patch.datum) fields.Datum = patch.datum;
  if (patch.anbieter) fields.Anbieter = patch.anbieter;
  if (patch.notes) fields.Notes = patch.notes;
  return mapTermin(await updateRecord(T.Termin, id, fields));
}

// --- Beleg ---

export async function listBelegeRecords(): Promise<BelegRecord[]> {
  return (await listRecords(T.Beleg)).map(mapBeleg);
}

export async function createBeleg(input: {
  type: BelegRecord["type"];
  driveFileId: string;
  drivePath?: string;
  date: string;
  provider: string;
  specialty?: string;
  isHausarztPrimary?: boolean;
  vorgangId?: string;
  needsInput?: string;
  notes?: string;
}): Promise<BelegRecord> {
  BelegTypeSchema.parse(input.type);
  const fields: Record<string, unknown> = {
    Type: input.type,
    DriveFileId: input.driveFileId,
    Date: input.date,
    Provider: input.provider,
  };
  if (input.drivePath) fields.DrivePath = input.drivePath;
  if (input.specialty) fields.Specialty = input.specialty;
  if (input.isHausarztPrimary !== undefined) {
    fields.IsHausarztPrimary = input.isHausarztPrimary;
  }
  if (input.vorgangId) fields.Vorgang = [input.vorgangId];
  if (input.needsInput) fields.NeedsInput = input.needsInput;
  if (input.notes) fields.Notes = input.notes;
  return mapBeleg(await createRecord(T.Beleg, fields));
}

export async function attachBelegToVorgang(
  belegId: string,
  vorgangId: string,
): Promise<BelegRecord> {
  return mapBeleg(
    await updateRecord(T.Beleg, belegId, { Vorgang: [vorgangId] }),
  );
}

export async function updateBelegMeta(
  belegId: string,
  patch: Partial<{
    type: BelegRecord["type"];
    date: string;
    provider: string;
    specialty: string;
    isHausarztPrimary: boolean;
    needsInput: string;
    notes: string;
    drivePath: string;
  }>,
): Promise<BelegRecord> {
  const fields: Record<string, unknown> = {};
  if (patch.type) fields.Type = patch.type;
  if (patch.date) fields.Date = patch.date;
  if (patch.provider) fields.Provider = patch.provider;
  if (patch.specialty !== undefined) fields.Specialty = patch.specialty;
  if (patch.isHausarztPrimary !== undefined) {
    fields.IsHausarztPrimary = patch.isHausarztPrimary;
  }
  if (patch.needsInput !== undefined) fields.NeedsInput = patch.needsInput;
  if (patch.notes !== undefined) fields.Notes = patch.notes;
  if (patch.drivePath !== undefined) fields.DrivePath = patch.drivePath;
  return mapBeleg(await updateRecord(T.Beleg, belegId, fields));
}

// --- Rechnung ---

export async function listRechnungen(): Promise<Rechnung[]> {
  return (await listRecords(T.Rechnung)).map(mapRechnung);
}

export async function createRechnungForBeleg(input: {
  belegId: string;
  amountEur?: number;
  status?: RechnungStatus;
  paymentStatus?: Rechnung["paymentStatus"];
  type?: Rechnung["type"];
  date?: string;
  provider?: string;
  specialty?: string;
  isHausarztPrimary?: boolean;
  isGenerikum?: boolean;
  terminIds?: string[];
}): Promise<Rechnung> {
  const fields: Record<string, unknown> = {
    Beleg: [input.belegId],
    Status: input.status ?? "erfasst",
  };
  if (input.amountEur !== undefined) fields.AmountEur = input.amountEur;
  if (input.paymentStatus) fields.PaymentStatus = input.paymentStatus;
  if (input.type) fields.Type = input.type;
  if (input.date) fields.Date = input.date;
  if (input.provider) fields.Provider = input.provider;
  if (input.specialty) fields.Specialty = input.specialty;
  if (input.isHausarztPrimary !== undefined) {
    fields.IsHausarztPrimary = input.isHausarztPrimary;
  }
  if (input.isGenerikum !== undefined) fields.IsGenerikum = input.isGenerikum;
  if (input.terminIds?.length) fields.Termine = input.terminIds;
  return mapRechnung(await createRecord(T.Rechnung, fields));
}

export async function linkRechnungToTermine(
  rechnungId: string,
  terminIds: string[],
): Promise<Rechnung> {
  return mapRechnung(
    await updateRecord(T.Rechnung, rechnungId, {
      Termine: terminIds,
      Status: terminIds.length > 0 ? "zugeordnet" : "erfasst",
    }),
  );
}

export async function updateRechnung(
  id: string,
  fields: Record<string, unknown>,
): Promise<Rechnung> {
  return mapRechnung(await updateRecord(T.Rechnung, id, fields));
}

export async function markRechnungPaid(input: {
  rechnungId: string;
  paidAt?: string;
  paidAmountEur?: number;
}): Promise<Rechnung> {
  const fields: Record<string, unknown> = {
    PaymentStatus: "paid",
    PaidAt: input.paidAt ?? new Date().toISOString().slice(0, 10),
  };
  if (input.paidAmountEur !== undefined) {
    fields.PaidAmountEur = input.paidAmountEur;
  }
  return mapRechnung(await updateRecord(T.Rechnung, input.rechnungId, fields));
}

// --- Ueberweisung ---

export async function listUeberweisungen(): Promise<UeberweisungRecord[]> {
  return (await listRecords(T.Ueberweisung)).map(mapUeberweisung);
}

export async function createUeberweisung(input: {
  belegId?: string;
  vorgangId?: string;
  date?: string;
  provider?: string;
}): Promise<UeberweisungRecord> {
  const fields: Record<string, unknown> = {};
  if (input.belegId) fields.Beleg = [input.belegId];
  if (input.vorgangId) fields.Vorgang = [input.vorgangId];
  if (input.date) fields.Date = input.date;
  if (input.provider) fields.Provider = input.provider;
  return mapUeberweisung(await createRecord(T.Ueberweisung, fields));
}

// --- Luecke ---

export async function listOpenLuecken(): Promise<Luecke[]> {
  const records = await listRecords(T.Luecke);
  return records.map(mapLuecke).filter((l) => l.status === "open");
}

export async function createLuecke(input: {
  gapType: string;
  message: string;
  vorgangId?: string;
  belegId?: string;
  rechnungId?: string;
}): Promise<Luecke> {
  const fields: Record<string, unknown> = {
    GapType: input.gapType,
    Message: input.message,
    Status: "open",
  };
  if (input.vorgangId) fields.Vorgang = [input.vorgangId];
  if (input.belegId) fields.Beleg = [input.belegId];
  if (input.rechnungId) fields.Rechnung = [input.rechnungId];
  return mapLuecke(await createRecord(T.Luecke, fields));
}

export async function resolveLuecke(id: string): Promise<Luecke> {
  return mapLuecke(
    await updateRecord(T.Luecke, id, { Status: "resolved" }),
  );
}

/** Replace open gaps for a rechnung: resolve old open ones of same type, create new. */
export async function recordComplianceGaps(input: {
  gaps: Array<{
    gapType: string;
    message: string;
    vorgangId?: string;
    belegId?: string;
    rechnungId?: string;
  }>;
  rechnungId?: string;
  belegId?: string;
}): Promise<{ created: Luecke[]; resolved: string[] }> {
  const open = await listOpenLuecken();
  const relevant = open.filter(
    (l) =>
      (input.rechnungId && l.rechnungId === input.rechnungId) ||
      (input.belegId && l.belegId === input.belegId),
  );
  const resolved: string[] = [];
  for (const l of relevant) {
    await resolveLuecke(l.id);
    resolved.push(l.id);
  }
  const created: Luecke[] = [];
  for (const g of input.gaps) {
    created.push(await createLuecke(g));
  }
  return { created, resolved };
}

// --- Einreichung ---

export async function createEinreichung(input: {
  batchDate: string;
  rechnungIds: string[];
  folderDrivePath?: string;
  anschreibenDriveFileId?: string;
  checklisteDriveFileId?: string;
  status?: EinreichungStatus;
}): Promise<Einreichung> {
  const fields: Record<string, unknown> = {
    BatchDate: input.batchDate,
    Status: input.status ?? "entwurf",
    Rechnungen: input.rechnungIds,
  };
  if (input.folderDrivePath) fields.FolderDrivePath = input.folderDrivePath;
  if (input.anschreibenDriveFileId) {
    fields.AnschreibenDriveFileId = input.anschreibenDriveFileId;
  }
  if (input.checklisteDriveFileId) {
    fields.ChecklisteDriveFileId = input.checklisteDriveFileId;
  }
  return mapEinreichung(await createRecord(T.Einreichung, fields));
}

export async function updateEinreichung(
  id: string,
  fields: Record<string, unknown>,
): Promise<Einreichung> {
  return mapEinreichung(await updateRecord(T.Einreichung, id, fields));
}

export async function listEinreichungen(): Promise<Einreichung[]> {
  return (await listRecords(T.Einreichung)).map(mapEinreichung);
}

// --- TarifJahr ---

export async function getOrCreateTarifJahr(year: number): Promise<TarifJahr> {
  const records = await listRecords(T.TarifJahr);
  const existing = records.map(mapTarifJahr).find((t) => t.year === year);
  if (existing) return existing;
  return mapTarifJahr(
    await createRecord(T.TarifJahr, {
      Year: year,
      HeilpraktikerYtdEur: 0,
      SelbstbehaltVerbrauchtEur: 0,
      UpdatedAt: new Date().toISOString(),
    }),
  );
}

export async function updateTarifJahr(
  id: string,
  patch: {
    heilpraktikerYtdEur?: number;
    selbstbehaltVerbrauchtEur?: number;
  },
): Promise<TarifJahr> {
  const fields: Record<string, unknown> = {
    UpdatedAt: new Date().toISOString(),
  };
  if (patch.heilpraktikerYtdEur !== undefined) {
    fields.HeilpraktikerYtdEur = patch.heilpraktikerYtdEur;
  }
  if (patch.selbstbehaltVerbrauchtEur !== undefined) {
    fields.SelbstbehaltVerbrauchtEur = patch.selbstbehaltVerbrauchtEur;
  }
  return mapTarifJahr(await updateRecord(T.TarifJahr, id, fields));
}
