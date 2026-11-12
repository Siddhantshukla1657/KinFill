import { z } from 'zod';

export const AddressSchema = z.object({
  id: z.string(),
  label: z.string().min(1, 'Label is required'),
  line1: z.string().default(''),
  line2: z.string().default(''),
  landmark: z.string().optional().default(''),
  area: z.string().optional().default(''),
  city: z.string().default(''),
  district: z.string().optional().default(''),
  state: z.string().default(''),
  pincode: z.string().default(''),
  country: z.string().default('India'),
});

export type Address = z.infer<typeof AddressSchema>;

export const NameVariantSchema = z.object({
  id: z.string(),
  personId: z.string(),
  label: z.string().min(1, 'Variant label is required'),
  first: z.string().default(''),
  middle: z.string().optional().default(''),
  last: z.string().default(''),
});

export type NameVariant = z.infer<typeof NameVariantSchema>;

export const PersonSchema = z.object({
  id: z.string(),
  displayName: z.string().min(1, 'Display name is required'),
  relationship: z.string().default('Other'),
  isSelf: z.boolean().default(false),
  defaultAddressId: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export type Person = z.infer<typeof PersonSchema>;

export const FieldTypeSchema = z.enum([
  'text',
  'number',
  'date',
  'select',
  'phone',
  'email',
]);

export type FieldType = z.infer<typeof FieldTypeSchema>;

export const FieldDefSchema = z.object({
  id: z.string(),
  label: z.string().min(1),
  type: FieldTypeSchema.default('text'),
  scope: z.enum(['person', 'global']).default('person'),
  sensitive: z.boolean().default(false),
  keywords: z.array(z.string()).default([]),
  templateId: z.string().optional(),
  group: z.string().optional(),
});

export type FieldDef = z.infer<typeof FieldDefSchema>;

export const FieldValueSchema = z.object({
  personId: z.string(),
  fieldId: z.string(),
  value: z.string(),
});

export type FieldValue = z.infer<typeof FieldValueSchema>;

export const TemplateSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().default(''),
  fieldDefIds: z.array(z.string()),
});

export type Template = z.infer<typeof TemplateSchema>;

export const SettingsSchema = z.object({
  activePersonId: z.string().nullable().default(null),
  lockTimeoutMinutes: z.number().int().min(1).max(1440).default(15),
  previewDefault: z.boolean().default(true),
  theme: z.enum(['system', 'light', 'dark']).default('system'),
  allowedSensitiveDomains: z.array(z.string()).default([]),
});

export type Settings = z.infer<typeof SettingsSchema>;

export const SiteRuleSchema = z.object({
  id: z.string(),
  domain: z.string(),
  pathPattern: z.string().optional(),
  signature: z.string(),
  targetFieldId: z.string(),
  createdAt: z.string(),
});

export type SiteRule = z.infer<typeof SiteRuleSchema>;

export const AliasSchema = z.object({
  group: z.string(),
  canonical: z.string(),
  variants: z.array(z.string()),
});

export type Alias = z.infer<typeof AliasSchema>;

export const VaultDataSchema = z.object({
  schemaVersion: z.number().int().default(1),
  people: z.array(PersonSchema).default([]),
  addresses: z.array(AddressSchema).default([]),
  nameVariants: z.array(NameVariantSchema).default([]),
  fieldDefs: z.array(FieldDefSchema).default([]),
  fieldValues: z.array(FieldValueSchema).default([]),
  settings: SettingsSchema.default({
    activePersonId: null,
    lockTimeoutMinutes: 15,
    previewDefault: true,
    theme: 'system',
    allowedSensitiveDomains: [],
  }),
  rules: z.array(SiteRuleSchema).default([]),
  aliases: z.array(AliasSchema).default([]),
});

export type VaultData = z.infer<typeof VaultDataSchema>;

export const VaultEnvelopeSchema = z.object({
  version: z.number().int(),
  salt: z.string(), // base64
  iv: z.string(), // base64
  ciphertext: z.string(), // base64
  checksum: z.string(), // sha-256 base64
});

export type VaultEnvelope = z.infer<typeof VaultEnvelopeSchema>;

export const ExportDataSchema = z.object({
  format: z.literal('kinfill-export'),
  version: z.number().int(),
  exportedAt: z.string(),
  envelope: VaultEnvelopeSchema,
});

export type ExportData = z.infer<typeof ExportDataSchema>;
