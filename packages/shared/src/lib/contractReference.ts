/** What the API reads from a reference such as P40626DM259; null when it does not follow the format. */
export interface ReferenceParts {
  type: string;
  type_label: string;
  week: number;
  day: number;
  year: number;
  area: string;
  area_label: string;
  sequence: string;
  visit_number: number;
}

/** One line under the reference: "Preventive · week 40, day 6 of 2026 · …", in the locale's template. */
export function describeReference(parts: ReferenceParts, template: string, formatNumber: (n: number) => string): string {
  const values: Record<string, string> = {
    type: parts.type_label,
    week: formatNumber(parts.week),
    day: formatNumber(parts.day),
    year: String(parts.year),
    area: `${parts.area_label} (${parts.area})`,
    sequence: parts.sequence,
    visit: formatNumber(parts.visit_number),
  };
  return template.replace(/\{(\w+)\}/g, (match, key: string) => values[key] ?? match);
}
