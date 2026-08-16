import type { RecurringItem } from "./types";
import type { createClient } from "./supabase/client";
import { currentMonth, monthsBetween, occurrenceDate } from "./utils";

export async function ensureRecurringTransactions(supabase: ReturnType<typeof createClient>) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return 0;

  const { data: rules, error } = await supabase
    .from("recurring_items")
    .select("*")
    .eq("user_id", user.id)
    .eq("active", true);

  if (error || !rules?.length) return 0;

  const until = currentMonth();
  const rows = [];

  for (const rule of rules as RecurringItem[]) {
    const end = rule.end_month && rule.end_month < until ? rule.end_month : until;
    if (end < rule.start_month) continue;

    const { data: existing } = await supabase
      .from("transactions")
      .select("statement_month")
      .eq("recurring_item_id", rule.id);

    const already = new Set((existing || []).map((item) => item.statement_month));

    for (const month of monthsBetween(rule.start_month, end)) {
      if (already.has(month)) continue;
      rows.push({
        user_id: user.id,
        credit_card_id: rule.payment_method === "credit_card" ? rule.credit_card_id : null,
        category_id: rule.category_id,
        type: rule.type,
        payment_method: rule.payment_method,
        transaction_date: occurrenceDate(month, rule.day_of_month),
        description: rule.description,
        amount: Number(rule.amount),
        current_installment: 1,
        total_installments: 1,
        statement_month: month,
        source: "recurring",
        recurring_item_id: rule.id,
      });
    }
  }

  if (!rows.length) return 0;

  const { error: insertError } = await supabase.from("transactions").insert(rows);
  if (insertError) {
    let inserted = 0;
    for (const row of rows) {
      const { error: oneError } = await supabase.from("transactions").insert(row);
      if (!oneError) inserted += 1;
    }
    return inserted;
  }

  return rows.length;
}
