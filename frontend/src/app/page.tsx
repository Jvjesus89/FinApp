"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/app-shell";
import { PeriodFilters } from "@/components/period-filters";
import { Card, PageHeader } from "@/components/ui";
import { apiFetch } from "@/lib/api";
import { ensureRecurringTransactions } from "@/lib/recurring";
import { useSupabase } from "@/lib/supabase/use-supabase";
import type { CategoryGroup, CreditCard, Transaction } from "@/lib/types";
import { currentMonth, formatBRL, lastMonths, monthLabel } from "@/lib/utils";

const COLORS = ["#0f766e", "#7c3aed", "#b45309", "#15803d", "#0369a1", "#be123c", "#4338ca", "#64748b"];

type Insights = {
  savings_opportunities?: string[];
  category_limits?: Record<string, number>;
};

export default function DashboardPage() {
  const supabase = useSupabase();
  const [month, setMonth] = useState(currentMonth());
  const [cardId, setCardId] = useState("all");
  const [groupId, setGroupId] = useState("all");
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [groups, setGroups] = useState<CategoryGroup[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [insights, setInsights] = useState<Insights | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void Promise.all([
      supabase.from("credit_cards").select("*").order("name"),
      supabase.from("category_groups").select("*").eq("kind", "expense").not("user_id", "is", null),
    ]).then(([cardRes, groupRes]) => {
      setCards((cardRes.data as CreditCard[]) || []);
      setGroups((groupRes.data as CategoryGroup[]) || []);
    });
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    void ensureRecurringTransactions(supabase).then(() =>
      supabase
        .from("transactions")
        .select("*, categories(*, category_groups(*)), credit_cards(*)")
        .then(({ data }) => setTransactions((data as Transaction[]) || [])),
    );
  }, [supabase]);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(async ({ data }) => {
      const token = data.session?.access_token;
      if (!token) return;
      try {
        const result = await apiFetch<{ insights: Insights }>("/analytics/insights", token);
        setInsights(result.insights);
      } catch {
        setInsights(null);
      }
    });
  }, [supabase]);

  const filtered = useMemo(() => {
    return transactions.filter((item) => {
      if (item.statement_month !== month) return false;
      if (cardId !== "all" && item.credit_card_id !== cardId) return false;
      if (groupId !== "all" && item.categories?.category_groups?.id !== groupId) return false;
      return true;
    });
  }, [transactions, month, cardId, groupId]);

  const income = filtered.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0);
  const expense = filtered.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0);

  const byCategory = useMemo(() => {
    const map = new Map<string, number>();
    filtered
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        const name = item.categories?.name || "Outros";
        map.set(name, (map.get(name) || 0) + Number(item.amount));
      });
    return [...map.entries()].map(([name, value]) => ({ name, value }));
  }, [filtered]);

  const byGroup = useMemo(() => {
    const map = new Map<string, { value: number; color: string }>();
    filtered
      .filter((item) => item.type === "expense")
      .forEach((item) => {
        const name = item.categories?.category_groups?.name || "Outros";
        const color = item.categories?.category_groups?.color || "#64748b";
        const current = map.get(name) || { value: 0, color };
        map.set(name, { value: current.value + Number(item.amount), color });
      });
    return [...map.entries()].map(([name, item]) => ({ name, value: item.value, color: item.color }));
  }, [filtered]);

  const trend = useMemo(() => {
    return lastMonths(6).map((key) => {
      const monthRows = transactions.filter((item) => {
        if (item.statement_month !== key) return false;
        if (cardId !== "all" && item.credit_card_id !== cardId) return false;
        if (groupId !== "all" && item.categories?.category_groups?.id !== groupId) return false;
        return true;
      });
      return {
        month: monthLabel(key),
        receitas: monthRows.filter((item) => item.type === "income").reduce((sum, item) => sum + Number(item.amount), 0),
        despesas: monthRows.filter((item) => item.type === "expense").reduce((sum, item) => sum + Number(item.amount), 0),
      };
    });
  }, [transactions, cardId, groupId]);

  const months = useMemo(() => {
    const keys = new Set(transactions.map((item) => item.statement_month));
    keys.add(currentMonth());
    return [...keys].sort().reverse();
  }, [transactions]);

  return (
    <AppShell>
      <PageHeader title="Dashboard" subtitle="Acompanhe gastos por categoria, grupo e evolução mensal." />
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

      <div className="mb-6 grid gap-4 md:grid-cols-3">
        <Card>
          <p className="text-sm text-muted">Receitas</p>
          <p className="mt-2 text-2xl font-semibold text-income">{formatBRL(income)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Despesas</p>
          <p className="mt-2 text-2xl font-semibold">{formatBRL(expense)}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Saldo</p>
          <p className={`mt-2 text-2xl font-semibold ${income - expense >= 0 ? "text-income" : "text-danger"}`}>
            {formatBRL(income - expense)}
          </p>
        </Card>
      </div>

      <div className="mb-6 grid gap-6 xl:grid-cols-2">
        <Card>
          <h2 className="mb-4 text-sm font-semibold">Gastos por categoria</h2>
          {byCategory.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Sem despesas neste filtro.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={byCategory} dataKey="value" nameKey="name" innerRadius={55} outerRadius={95}>
                    {byCategory.map((entry, index) => (
                      <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatBRL(Number(value ?? 0))} />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
        <Card>
          <h2 className="mb-4 text-sm font-semibold">Gastos por grupo</h2>
          {byGroup.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted">Sem despesas neste filtro.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={byGroup}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e7e0d4" />
                  <XAxis dataKey="name" />
                  <YAxis />
                  <Tooltip formatter={(value) => formatBRL(Number(value ?? 0))} />
                  <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                    {byGroup.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      <Card className="mb-6">
        <h2 className="mb-4 text-sm font-semibold">Receitas vs despesas (6 meses)</h2>
        <div className="h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={trend}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e7e0d4" />
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip formatter={(value) => formatBRL(Number(value ?? 0))} />
              <Legend />
              <Line type="monotone" dataKey="receitas" stroke="#15803d" strokeWidth={2} />
              <Line type="monotone" dataKey="despesas" stroke="#b45309" strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </Card>

      {insights?.savings_opportunities?.length ? (
        <Card>
          <h2 className="mb-3 text-sm font-semibold">Sugestões de orçamento</h2>
          <ul className="space-y-2 text-sm text-muted">
            {insights.savings_opportunities.map((item) => (
              <li key={item}>• {item}</li>
            ))}
          </ul>
        </Card>
      ) : null}
    </AppShell>
  );
}
