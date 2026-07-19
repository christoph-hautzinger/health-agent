import { z } from "zod";

export const BelegTypeSchema = z.enum([
  "arzt_rechnung",
  "medikament",
  "ueberweisung",
  "rezept",
  "hilfsmittel",
  "heilpraktiker",
  "erstattung_pdf",
  "sonstiges",
]);

export type BelegType = z.infer<typeof BelegTypeSchema>;

export const BelegStatusSchema = z.enum([
  "inbox",
  "blocked",
  "ready",
  "submitted",
  "reimbursed",
  "archived",
]);

export type BelegStatus = z.infer<typeof BelegStatusSchema>;

export const BelegSidecarSchema = z.object({
  type: BelegTypeSchema,
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  provider: z.string().min(1),
  amount_eur: z.number().nonnegative().optional(),
  specialty: z.string().optional(),
  is_hausarzt_primary: z.boolean().optional(),
  is_generikum: z.boolean().optional(),
  group_id: z.string().optional(),
  status: BelegStatusSchema,
  needs_input: z.string().optional(),
  expected_reimbursement_eur: z.number().nonnegative().optional(),
  reimbursed_eur: z.number().nonnegative().optional(),
  gaps: z.array(z.string()).default([]),
  links: z
    .object({
      ueberweisung: z.string().optional(),
      rezept: z.string().optional(),
      erstattung: z.string().optional(),
    })
    .optional(),
  notes: z.string().optional(),
});

export type BelegSidecar = z.infer<typeof BelegSidecarSchema>;

export const YtdSchema = z.object({
  year: z.number().int(),
  heilpraktiker_rechnungsbetrag_eur: z.number().nonnegative().default(0),
  selbstbehalt_verbraucht_eur: z.number().nonnegative().default(0),
  updated_at: z.string().optional(),
});

export type YtdState = z.infer<typeof YtdSchema>;
