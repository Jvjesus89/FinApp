import type { PaymentMethod } from "./types";

export function formatBRL(value: number) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value || 0);
}

export function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function monthFromDate(date: string) {
  return date.slice(0, 7);
}

export function monthLabel(month: string) {
  const [year, mm] = month.split("-");
  const names = [
    "Jan", "Fev", "Mar", "Abr", "Mai", "Jun",
    "Jul", "Ago", "Set", "Out", "Nov", "Dez",
  ];
  return `${names[Number(mm) - 1] ?? mm}/${year}`;
}

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  credit_card: "Cartão de crédito",
  debit: "Débito",
  pix: "Pix",
  cash: "Dinheiro",
  transfer: "Transferência",
};

export const BANKS = ["Nubank", "Inter", "Itaú", "Bradesco", "C6", "Santander", "Outro"];
export const BRANDS = ["Mastercard", "Visa", "Elo", "Amex", "Outra"];

export function clampDayOfMonth(year: number, month: number, day: number) {
  const lastDay = new Date(year, month, 0).getDate();
  return Math.min(Math.max(day, 1), lastDay);
}

export function occurrenceDate(month: string, day: number) {
  const [year, mm] = month.split("-").map(Number);
  const clamped = clampDayOfMonth(year, mm, day);
  return `${year}-${String(mm).padStart(2, "0")}-${String(clamped).padStart(2, "0")}`;
}

export function monthsBetween(startMonth: string, endMonth: string) {
  const result: string[] = [];
  const [startYear, startMm] = startMonth.split("-").map(Number);
  const [endYear, endMm] = endMonth.split("-").map(Number);
  let year = startYear;
  let month = startMm;
  while (year < endYear || (year === endYear && month <= endMm)) {
    result.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }
  return result;
}

export function lastMonths(count = 6) {
  const items: string[] = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    items.push(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`);
  }
  return items;
}
