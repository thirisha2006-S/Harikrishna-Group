export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const pad = (n: number, len = 2) => String(n).padStart(len, '0');
  const datePart = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `HKG-${datePart}-${rand}`;
}

export function generateReferralCode(name: string): string {
  const base = slugify(name).replace(/-/g, '').slice(0, 6).toUpperCase() || 'HKG';
  const rand = Math.floor(100 + Math.random() * 900);
  return `${base}${rand}`;
}