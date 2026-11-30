// Display helpers for numeric API enums on read-only pages
export const genderLabel = (v: number | null | undefined) => (v === 0 ? 'Male' : v === 1 ? 'Female' : null);
export const religionLabel = (v: number | null | undefined) => (v == null ? null : ['Christianity', 'Islam', 'Traditional', 'Others'][v] ?? null);
export const verificationStatusLabel = (v: number | null | undefined) => (v == null ? null : ['Pending', 'Approved', 'Canceled'][v] ?? null);
export const subjectTypeLabel = (v: number | string | null | undefined) =>
  v == null ? null : typeof v === 'string' && isNaN(+v) ? v : ({ 1: 'Main', 2: 'Psychomotor Skill', 3: 'Affective Area', 4: 'Comment', 5: 'Attendance' } as Record<number, string>)[+v] ?? String(v);
export const fullName = (r: any) => [r?.firstName, r?.middleName, r?.lastName].filter(Boolean).join(' ') || null;
export const className = (c: any) => (c ? [c.classLevel?.programmeType?.name, c.classLevel?.level, c.name].filter(Boolean).join(' ') : null);
