export function formatUZS(amount: number): string {
  const num = Math.round(Number(amount) || 0);
  const formatted = Math.abs(num)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${num < 0 ? '-' : ''}${formatted} so'm`;
}

export function formatNumber(value: number): string {
  const num = Number(value) || 0;
  return num.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
}

export function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${dd}.${mm}.${yyyy} ${hh}:${min}`;
  } catch {
    return iso;
  }
}

export function formatShortDate(iso: string): string {
  try {
    const d = new Date(iso);
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    return `${dd}.${mm}`;
  } catch {
    return iso;
  }
}

export function generateEan13(): string {
  const prefix = '478';
  let body = prefix;
  for (let i = 0; i < 9; i++) {
    body += Math.floor(Math.random() * 10).toString();
  }
  let sum = 0;
  for (let i = 0; i < 12; i++) {
    const digit = Number(body[i]);
    sum += i % 2 === 0 ? digit : digit * 3;
  }
  const check = (10 - (sum % 10)) % 10;
  return body + check.toString();
}

export function buildBarcodeBars(code: string): number[] {
  const bars: number[] = [];
  const seed = code || '4780000000000';
  for (let i = 0; i < seed.length; i++) {
    const ch = seed.charCodeAt(i);
    bars.push(((ch * 7 + i * 3) % 3) + 1);
    bars.push(((ch * 5 + i) % 2) + 1);
    bars.push(((ch * 11 + i * 2) % 3) + 1);
  }
  return bars;
}
