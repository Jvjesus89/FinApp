"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { PeriodFilters, matchesCardAndGroup } from "@/components/period-filters";
import { Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, Select } from "@/components/ui";
import { ensureRecurringTransactions } from "@/lib/recurring";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { Category, CategoryGroup, CreditCard, Kind, PaymentMethod, Transaction } from "@/lib/types";
import { PAYMENT_LABELS, currentMonth, formatBRL, monthFromDate } from "@/lib/utils";

type FormState = {
  id?: string;
  transaction_date: string;
  description: string;
  amount: string;
  category_id: string;
  payment_method: PaymentMethod;
  credit_card_id: string;
};

const emptyForm = (): FormState => ({
  transaction_date: new Date().toISOString().slice(0, 10),
  description: "",
  amount: "",
  category_id: "",
  payment_method: "pix",
  credit_card_id: "",
});

export function TransactionPage({
  kind,
  title,
  subtitle,
}: {
  kind: Kind;
  title: string;
  subtitle: string;
}) {
  const supabase = useSupabase();
  const [items, setItems] = useState<Transaction[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [month, setMonth] = useState(currentMonth());
  const [cardId, setCardId] = useState("all");
  const [groupId, setGroupId] = useState("all");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    if (!supabase) return;
    await ensureRecurringTransactions(supabase);
    const [{ data: txs }, { data: cats }, { data: cardRows }, { data: groupRows }] = await Promise.all([
      supabase
        .from("transactions")
        .select("*, categories(*, category_groups(*)), credit_cards(*)")
        .eq("type", kind)
        .order("transaction_date", { ascending: false }),
      supabase.from("categories").select("*, category_groups(*)").eq("kind", kind).not("user_id", "is", null),
      supabase.from("credit_cards").select("*").order("name"),
      supabase.from("category_groups").select("*").eq("kind", kind).not("user_id", "is", null).order("name"),
    ]);
    setItems((txs as Transaction[]) || []);
    setCategories((cats as Category[]) || []);
    setCards((cardRows as CreditCard[]) || []);
    setGroups((groupRows as CategoryGroup[]) || []);
    setForm((prev) => ({
      ...prev,
      category_id: prev.category_id || cats?.[0]?.id || "",
    }));
  }

  useEffect(() => {
    if (!supabase) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [kind, supabase]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    if (!supabase) return;
    const { data: userData } = await supabase.auth.getUser();
    const userId = userData.user?.id;
    if (!userId) {
      setError("Sessão expirada.");
      setSaving(false);
      return;
    }

    const payload = {
      user_id: userId,
      type: kind,
      transaction_date: form.transaction_date,
      description: form.description,
      amount: Number(form.amount),
      category_id: form.category_id,
      payment_method: form.payment_method,
      credit_card_id: form.payment_method === "credit_card" ? form.credit_card_id || null : null,
      statement_month: monthFromDate(form.transaction_date),
      source: "manual" as const,
      current_installment: 1,
      total_installments: 1,
    };

    const query = form.id
      ? supabase.from("transactions").update(payload).eq("id", form.id)
      : supabase.from("transactions").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setForm(emptyForm());
    await load();
  }

  async function remove(id: string) {
    if (!supabase) return;
    await supabase.from("transactions").delete().eq("id", id);
    await load();
  }

  const months = useMemo(() => {
    const keys = new Set(items.map((item) => item.statement_month));
    keys.add(currentMonth());
    return [...keys].sort().reverse();
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (item.statement_month !== month) return false;
      return matchesCardAndGroup(cardId, groupId, item.credit_card_id, item.categories?.category_groups?.id);
    });
  }, [items, month, cardId, groupId]);

  const filteredTotal = filtered.reduce((sum, item) => sum + Number(item.amount), 0);

  return (
    <AppShell>
      <PageHeader title={title} subtitle={subtitle} />
      <PeriodFilters
        month={month}
        cardId={cardId}
        groupId={groupId}
        months={months}
        cards={cards}
        groups={groups}
        onMonthChange={setMonth}
        onCardChange={setCardId}
        onGroupChange={setGroupId}
      />
      <div className="grid gap-6 xl:grid-cols-[360px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold">{form.id ? "Editar lançamento" : "Novo lançamento"}</h2>
          <form className="space-y-3" onSubmit={onSubmit}>
            <Field label="Data">
              <Input
                type="date"
                required
                value={form.transaction_date}
                onChange={(e) => setForm({ ...form, transaction_date: e.target.value })}
              />
            </Field>
            <Field label="Descrição">
              <Input
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <Field label="Valor">
              <Input
                type="number"
                min="0"
                step="0.01"
                required
                value={form.amount}
                onChange={(e) => setForm({ ...form, amount: e.target.value })}
              />
            </Field>
            <Field label="Categoria">
              <Select
                required
                value={form.category_id}
                onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              >
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Forma de pagamento">
              <Select
                value={form.payment_method}
                onChange={(e) => setForm({ ...form, payment_method: e.target.value as PaymentMethod })}
              >
                {Object.entries(PAYMENT_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </Select>
            </Field>
            {form.payment_method === "credit_card" ? (
              <Field label="Cartão">
                <Select
                  required
                  value={form.credit_card_id}
                  onChange={(e) => setForm({ ...form, credit_card_id: e.target.value })}
                >
                  <option value="">Selecione</option>
                  {cards.map((card) => (
                    <option key={card.id} value={card.id}>
                      {card.name}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : null}
            <ErrorText>{error}</ErrorText>
            <div className="flex gap-2">
              <Button type="submit" disabled={saving}>
                {saving ? "Salvando..." : form.id ? "Atualizar" : "Adicionar"}
              </Button>
              {form.id ? (
                <Button type="button" variant="secondary" onClick={() => setForm(emptyForm())}>
                  Cancelar
                </Button>
              ) : null}
            </div>
          </form>
        </Card>
        <Card>
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="text-sm font-semibold">Lançamentos</h2>
            <p className={`text-sm font-medium ${kind === "income" ? "text-income" : ""}`}>
              Total {formatBRL(filteredTotal)}
            </p>
          </div>
          {filtered.length === 0 ? (
            <EmptyState>Nenhum lançamento neste filtro.</EmptyState>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="text-left text-muted">
                  <tr>
                    <th className="pb-3 font-medium">Data</th>
                    <th className="pb-3 font-medium">Descrição</th>
                    <th className="pb-3 font-medium">Categoria</th>
                    <th className="pb-3 font-medium">Valor</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((item) => (
                    <tr key={item.id} className="border-t border-line">
                      <td className="py-3 whitespace-nowrap">{item.transaction_date}</td>
                      <td className="py-3">
                        {item.description}
                        {item.source === "recurring" ? (
                          <span className="ml-2 rounded-full bg-accent-soft px-2 py-0.5 text-xs text-accent">
                            Recorrente
                          </span>
                        ) : null}
                      </td>
                      <td className="py-3">{item.categories?.name ?? "—"}</td>
                      <td className={`py-3 font-medium ${kind === "income" ? "text-income" : ""}`}>
                        {formatBRL(Number(item.amount))}
                      </td>
                      <td className="py-3 text-right">
                        <Button
                          type="button"
                          variant="ghost"
                          onClick={() =>
                            setForm({
                              id: item.id,
                              transaction_date: item.transaction_date,
                              description: item.description,
                              amount: String(item.amount),
                              category_id: item.category_id,
                              payment_method: item.payment_method,
                              credit_card_id: item.credit_card_id || "",
                            })
                          }
                        >
                          Editar
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => remove(item.id)}>
                          Excluir
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
