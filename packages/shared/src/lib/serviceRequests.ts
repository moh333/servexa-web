/** The ten job types, in the order the forms list them. Each has a reference letter. */
export const JOB_TYPES = [
  'periodic_maintenance',
  'repair',
  'installation',
  'inspection',
  'connectivity',
  'upgrade',
  'training',
  'support',
  'workshop',
  'evaluation',
] as const;

export type JobType = (typeof JOB_TYPES)[number];

export const JOB_TYPE_LETTERS: Record<JobType, string> = {
  installation: 'I',
  periodic_maintenance: 'P',
  repair: 'R',
  connectivity: 'K',
  upgrade: 'U',
  training: 'T',
  support: 'S',
  workshop: 'W',
  evaluation: 'E',
  inspection: 'N',
};

/** Egypt's 27 governorates by the two-letter area code of a request reference. */
export const AREA_CODES = [
  'AX', 'AS', 'AY', 'BH', 'BS', 'CA', 'DK', 'DM', 'FY', 'GH', 'GI', 'IS', 'KS', 'LX',
  'MT', 'MN', 'MO', 'NS', 'PS', 'QL', 'QN', 'RS', 'SH', 'SO', 'SS', 'SZ', 'WJ',
] as const;

export type AreaCode = (typeof AREA_CODES)[number];

export function isAreaCode(value: unknown): value is AreaCode {
  return typeof value === 'string' && (AREA_CODES as readonly string[]).includes(value);
}

export type ServiceRequestStatus = 'open' | 'closed';

/** What the API reads from a reference such as P40626DK082. */
export interface ReferenceParts {
  type: JobType;
  type_letter: string;
  type_label: string;
  week: number;
  day: number;
  year: number;
  /** YYYY-MM-DD: the ISO week's day. */
  opened_on: string;
  area: AreaCode;
  area_label: string;
  sequence: number;
  /** The first ten characters, without the last digit: P40626DK08. */
  request_reference: string;
  visit_number: number | null;
}

export type ReferenceProblem =
  | 'format'
  | 'type'
  | 'area'
  | 'week'
  | 'day'
  | 'sequence'
  | 'visit_number'
  | 'in_use';

export interface ReferenceWarning {
  code: 'area_mismatch' | string;
  message: string;
  area?: string;
  customer_area?: string | null;
}

/** GET /service-requests/reference: the typed reference, read as it is typed. */
export interface ReferenceDescription {
  reference: string;
  parts: ReferenceParts | null;
  problems: ReferenceProblem[];
  warnings: ReferenceWarning[];
}

/** As the API normalises it: no spaces, dashes, underscores or slashes; upper case. */
export function normaliseReference(value: string): string {
  return value.replace(/[\s\-_/]+/g, '').toUpperCase();
}

/** One line beneath the field: "Repair · week 14, day 3 of 2026 · Cairo (CA) · sequence 01 · visit 1". */
export function describeReference(
  parts: ReferenceParts,
  template: string,
  formatNumber: (n: number) => string,
): string {
  const values: Record<string, string> = {
    type: parts.type_label,
    week: formatNumber(parts.week),
    day: formatNumber(parts.day),
    year: String(parts.year),
    area: `${parts.area_label} (${parts.area})`,
    sequence: String(parts.sequence).padStart(2, '0'),
    visit: parts.visit_number === null ? '' : formatNumber(parts.visit_number),
  };
  // Without a visit number, the template's last part, the one naming it, goes
  // (\u060C is the Arabic comma)
  const used =
    parts.visit_number === null
      ? template.replace(/[\s·\u060C,]*[^·\u060C,]*\{visit\}[^·\u060C,]*$/, '')
      : template;
  return used.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}

/**
 * A visit's full number from its request's. Periodic maintenance has one
 * visit, so the same number; otherwise the last digit is the visit's:
 * R40626DK081, visit 2 = R40626DK082.
 */
export function visitReference(requestReference: string | null, visitNumber: number): string | null {
  if (requestReference === null || requestReference.startsWith(JOB_TYPE_LETTERS.periodic_maintenance)) {
    return requestReference;
  }
  return `${requestReference.slice(0, 10)}${visitNumber}`;
}

/**
 * What to call a contract: its own number, else its certificate's, else its
 * id. A contract's reference is often empty now that Request Nos live on
 * service requests.
 */
export function contractLabel(contract: {
  id: number;
  reference: string | null;
  certificate_number?: string | null;
}): string {
  return contract.reference ?? contract.certificate_number ?? `#${contract.id}`;
}
