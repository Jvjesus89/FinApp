"use client";

import { useEffect, useMemo, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { PeriodFilters, matchesCardAndGroup } from "@/components/period-filters";
import { Button, Card, EmptyState, ErrorText, Field, Input, PageHeader, Select } from "@/components/ui";
import { ensureRecurringTransactions } from "@/lib/recurring";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { Category, CategoryGroup, CreditCard, Kind, PaymentMethod, RecurringItem } from "@/lib/types";
import { PAYMENT_LABELS, currentMonth, formatBRL, monthsBetween } from "@/lib/utils";

type FormState = {
  id?: string;
  type: Kind;
  description: string;
  amount: string;
  category_id: string;
  payment_method: PaymentMethod;
  credit_card_id: string;
  day_of_month: string;
  start_month: string;
  end_month: string;
  active: boolean;
};

const emptyForm = (): FormState => ({
  type: "expense",
  description: "",
  amount: "",
  category_id: "",
  payment_method: "pix",
  credit_card_id: "",
  day_of_month: "5",
  start_month: currentMonth(),
  end_month: "",
  active: true,
});

const TEMPLATES = [
  { label: "Salário", type: "income" as const, description: "Salário", day: "5", categoryNames: ["Salário"] },
  { label: "Aluguel", type: "expense" as const, description: "Aluguel", day: "10", categoryNames: ["Aluguel", "Moradia"] },
  { label: "Luz", type: "expense" as const, description: "Conta de luz", day: "15", categoryNames: ["Luz", "Moradia"] },
];

export default function RecorrentesPage() {
  const supabase = useSupabase();
  const [items, setItems] = useState<RecurringItem[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [month, setMonth] = useState(currentMonth());
  const [cardId, setCardId] = useState("all");
  const [groupId, setGroupId] = useState("all");
  const [form, setForm] = useState<FormState>(emptyForm);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const visibleCategories = categories.filter((cat) => cat.kind === form.type);

  async function load() {
    if (!supabase) return;
    await ensureRecurringTransactions(supabase);
    const [{ data: rows }, { data: cats }, { data: cardRows }, { data: groupRows }] = await Promise.all([
      supabase
        .from("recurring_items")
        .select("*, categories(*, category_groups(*)), credit_cards(*)")
        .order("type")
        .order("description"),
      supabase.from("categories").select("*, category_groups(*)").not("user_id", "is", null),
      supabase.from("credit_cards").select("*").order("name"),
      supabase.from("category_groups").select("*").not("user_id", "is", null).order("kind").order("name"),
    ]);
    setItems((rows as RecurringItem[]) || []);
    setCategories((cats as Category[]) || []);
    setCards((cardRows as CreditCard[]) || []);
    setGroups((groupRows as CategoryGroup[]) || []);
    setForm((prev) => {
      const match = (cats as Category[] | null)?.find((cat) => cat.kind === prev.type);
      return { ...prev, category_id: prev.category_id || match?.id || "" };
    });
  }

  useEffect(() => {
    if (!supabase) return;
    void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase]);

  function applyTemplate(template: (typeof TEMPLATES)[number]) {
    const category = categories.find(
      (cat) => cat.kind === template.type && template.categoryNames.includes(cat.name),
    );
    setForm({
      ...emptyForm(),
      type: template.type,
      description: template.description,
      day_of_month: template.day,
      category_id: category?.id || "",
    });
  }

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
      type: form.type,
      description: form.description,
      amount: Number(form.amount),
      category_id: form.category_id,
      payment_method: form.payment_method,
      credit_card_id: form.payment_method === "credit_card" ? form.credit_card_id || null : null,
      frequency: "monthly" as const,
      day_of_month: Number(form.day_of_month),
      start_month: form.start_month,
      end_month: form.end_month || null,
      active: form.active,
    };

    const query = form.id
      ? supabase.from("recurring_items").update(payload).eq("id", form.id)
      : supabase.from("recurring_items").insert(payload);
    const { error: saveError } = await query;
    setSaving(false);
    if (saveError) {
      setError(saveError.message);
      return;
    }
    setForm(emptyForm());
    await load();
  }

  async function toggleActive(item: RecurringItem) {
    if (!supabase) return;
    await supabase.from("recurring_items").update({ active: !item.active }).eq("id", item.id);
    await load();
  }

  async function remove(id: string) {
    if (!supabase) return;
    await supabase.from("recurring_items").delete().eq("id", id);
    await load();
  }

  const months = useMemo(() => {
    const keys = new Set<string>([currentMonth()]);
    items.forEach((item) => {
      const end = item.end_month && item.end_month < currentMonth() ? item.end_month : currentMonth();
      monthsBetween(item.start_month, end).forEach((value) => keys.add(value));
    });
    return [...keys].sort().reverse();
  }, [items]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (item.start_month > month) return false;
      if (item.end_month && item.end_month < month) return false;
      return matchesCardAndGroup(cardId, groupId, item.credit_card_id, item.categories?.category_groups?.id);
    });
  }, [items, month, cardId, groupId]);

  const filteredTotal = filtered.reduce((sum, item) => sum + Number(item.amount), 0);

  return (
    <AppShell>
      <PageHeader
        title="Recorrentes"
        subtitle="Salário, aluguel, luz e outros lançamentos que se repetem todo mês."
      />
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
      <div className="mb-6 flex flex-wrap gap-2">
        {TEMPLATES.map((template) => (
          <Button key={template.label} type="button" variant="secondary" onClick={() => applyTemplate(template)}>
            Usar {template.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-[380px_1fr]">
        <Card>
          <h2 className="mb-4 text-sm font-semibold">{form.id ? "Editar recorrência" : "Nova recorrência"}</h2>
          <form className="space-y-3" onSubmit={onSubmit}>
            <Field label="Tipo">
              <Select
                value={form.type}
                onChange={(e) => {
                  const type = e.target.value as Kind;
                  const first = categories.find((cat) => cat.kind === type);
                  setForm({ ...form, type, category_id: first?.id || "" });
                }}
              >
                <option value="income">Receita</option>
                <option value="expense">Despesa / pagamento</option>
              </Select>
            </Field>
            <Field label="Descrição">
              <Input
                required
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </Field>
            <Field label="Valor mensal">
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
                {visibleCategories.map((cat) => (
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
            <Field label="Dia do mês">
              <Input
                type="number"
                min="1"
                max="31"
                required
                value={form.day_of_month}
                onChange={(e) => setForm({ ...form, day_of_month: e.target.value })}
              />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Começa em">
                <Input
                  type="month"
                  required
                  value={form.start_month}
                  onChange={(e) => setForm({ ...form, start_month: e.target.value })}
                />
              </Field>
              <Field label="Termina em (opcional)">
                <Input
                  type="month"
                  value={form.end_month}
                  onChange={(e) => setForm({ ...form, end_month: e.target.value })}
                />
              </Field>
            </div>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={form.active}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />
              Ativa
            </label>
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
        <div className="space-y-3">
          <div className="flex items-center justify-between px-1">
            <p className="text-sm text-muted">{filtered.length} no filtro</p>
            <p className="text-sm font-medium">Total {formatBRL(filteredTotal)}</p>
          </div>
          {filtered.length === 0 ? (
            <Card>
              <EmptyState>
                {items.length === 0
                  ? "Nenhuma recorrência. Use os atalhos de Salário, Aluguel ou Luz para começar."
                  : "Nenhuma recorrência neste filtro."}
              </EmptyState>
            </Card>
          ) : (
            filtered.map((item) => (
              <Card key={item.id}>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{item.description}</p>
                    <p className="text-sm text-muted">
                      {item.type === "income" ? "Receita" : "Pagamento"} · todo dia {item.day_of_month} ·{" "}
                      {item.categories?.name ?? "Sem categoria"}
                    </p>
                    <p className="mt-1 text-sm text-muted">
                      Desde {item.start_month}
                      {item.end_month ? ` até ${item.end_month}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className={`text-lg font-semibold ${item.type === "income" ? "text-income" : ""}`}>
                      {formatBRL(Number(item.amount))}
                    </p>
                    <span
                      className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs ${
                        item.active ? "bg-accent-soft text-accent" : "bg-background text-muted"
                      }`}
                    >
                      {item.active ? "Ativa" : "Pausada"}
                    </span>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() =>
                      setForm({
                        id: item.id,
                        type: item.type,
                        description: item.description,
                        amount: String(item.amount),
                        category_id: item.category_id,
                        payment_method: item.payment_method,
                        credit_card_id: item.credit_card_id || "",
                        day_of_month: String(item.day_of_month),
                        start_month: item.start_month,
                        end_month: item.end_month || "",
                        active: item.active,
                      })
                    }
                  >
                    Editar
                  </Button>
                  <Button type="button" variant="secondary" onClick={() => toggleActive(item)}>
                    {item.active ? "Pausar" : "Reativar"}
                  </Button>
                  <Button type="button" variant="ghost" onClick={() => remove(item.id)}>
                    Excluir
                  </Button>
                </div>
              </Card>
            ))
          )}
        </div>
      </div>
    </AppShell>
  );
}
