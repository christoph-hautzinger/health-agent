import { z } from "zod";
import {
  BelegTypeSchema,
  PaymentStatusSchema,
  PAYMENT_TRACKED_TYPES,
} from "./beleg_schema";

export const VorgangStatusSchema = z.enum([
  "geplant",
  "aktiv",
  "wartend_auf_ueberweisung",
  "bereit_zur_einreichung",
  "eingereicht",
  "abgeschlossen",
  "abgebrochen",
]);
export type VorgangStatus = z.infer<typeof VorgangStatusSchema>;

export const TerminStatusSchema = z.enum([
  "offen",
  "vereinbart",
  "wahrgenommen",
  "ausgefallen",
]);
export type TerminStatus = z.infer<typeof TerminStatusSchema>;

export const RechnungStatusSchema = z.enum([
  "erfasst",
  "zugeordnet",
  "einreichbar",
  "eingereicht",
  "erstattet",
]);
export type RechnungStatus = z.infer<typeof RechnungStatusSchema>;

export const LueckeStatusSchema = z.enum(["open", "resolved"]);
export type LueckeStatus = z.infer<typeof LueckeStatusSchema>;

export const EinreichungStatusSchema = z.enum([
  "entwurf",
  "freigegeben",
  "eingereicht",
  "erstattet",
]);
export type EinreichungStatus = z.infer<typeof EinreichungStatusSchema>;

export const PlanregelSchema = z.object({
  id: z.string(),
  name: z.string(),
  cadenceMonths: z.number().int().positive(),
  fachrichtung: z.string(),
  aktiv: z.boolean().default(true),
  leadDays: z.number().int().nonnegative().default(30),
  hintBrauchtUeberweisung: z.boolean().optional(),
});
export type Planregel = z.infer<typeof PlanregelSchema>;

export const VorgangSchema = z.object({
  id: z.string(),
  title: z.string(),
  status: VorgangStatusSchema,
  planregelId: z.string().optional(),
  faelligVon: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  faelligBis: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  jahr: z.number().int(),
  notes: z.string().optional(),
});
export type Vorgang = z.infer<typeof VorgangSchema>;

export const TerminSchema = z.object({
  id: z.string(),
  vorgangId: z.string(),
  status: TerminStatusSchema,
  datum: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  anbieter: z.string().optional(),
  notes: z.string().optional(),
});
export type Termin = z.infer<typeof TerminSchema>;

export const BelegRecordSchema = z.object({
  id: z.string(),
  type: BelegTypeSchema,
  driveFileId: z.string(),
  drivePath: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string(),
  specialty: z.string().optional(),
  isHausarztPrimary: z.boolean().optional(),
  vorgangId: z.string().optional(),
  needsInput: z.string().optional(),
  notes: z.string().optional(),
});
export type BelegRecord = z.infer<typeof BelegRecordSchema>;

export const RechnungSchema = z.object({
  id: z.string(),
  belegId: z.string(),
  terminIds: z.array(z.string()).default([]),
  amountEur: z.number().nonnegative().optional(),
  status: RechnungStatusSchema,
  paymentStatus: PaymentStatusSchema.optional(),
  paidAt: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  paidAmountEur: z.number().nonnegative().optional(),
  expectedReimbursementEur: z.number().nonnegative().optional(),
  reimbursedEur: z.number().nonnegative().optional(),
  isGenerikum: z.boolean().optional(),
  specialty: z.string().optional(),
  isHausarztPrimary: z.boolean().optional(),
  provider: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  type: BelegTypeSchema.optional(),
});
export type Rechnung = z.infer<typeof RechnungSchema>;

export const UeberweisungRecordSchema = z.object({
  id: z.string(),
  belegId: z.string().optional(),
  vorgangId: z.string().optional(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  provider: z.string().optional(),
});
export type UeberweisungRecord = z.infer<typeof UeberweisungRecordSchema>;

export const LueckeSchema = z.object({
  id: z.string(),
  gapType: z.string(),
  message: z.string(),
  status: LueckeStatusSchema,
  vorgangId: z.string().optional(),
  belegId: z.string().optional(),
  rechnungId: z.string().optional(),
});
export type Luecke = z.infer<typeof LueckeSchema>;

export const EinreichungSchema = z.object({
  id: z.string(),
  batchDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  status: EinreichungStatusSchema,
  rechnungIds: z.array(z.string()).default([]),
  anschreibenDriveFileId: z.string().optional(),
  checklisteDriveFileId: z.string().optional(),
  folderDrivePath: z.string().optional(),
});
export type Einreichung = z.infer<typeof EinreichungSchema>;

export const TarifJahrSchema = z.object({
  id: z.string(),
  year: z.number().int(),
  heilpraktikerYtdEur: z.number().nonnegative().default(0),
  selbstbehaltVerbrauchtEur: z.number().nonnegative().default(0),
  updatedAt: z.string().optional(),
});
export type TarifJahr = z.infer<typeof TarifJahrSchema>;

export { BelegTypeSchema, PaymentStatusSchema, PAYMENT_TRACKED_TYPES };
