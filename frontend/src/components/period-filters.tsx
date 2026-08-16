import { Field, Select } from "@/components/ui";
import type { CategoryGroup, CreditCard } from "@/lib/types";
import { monthLabel } from "@/lib/utils";

export type PeriodFilterValue = {
  month: string;
  cardId: string;
  groupId: string;
};

export function PeriodFilters({
  month,
  cardId,
  groupId,
  months,
  cards,
  groups,
  onMonthChange,
  onCardChange,
  onGroupChange,
}: {
  month: string;
  cardId: string;
  groupId: string;
  months: string[];
  cards: CreditCard[];
  groups: CategoryGroup[];
  onMonthChange: (value: string) => void;
  onCardChange: (value: string) => void;
  onGroupChange: (value: string) => void;
}) {
  return (
    <div className="mb-6 grid gap-3 md:grid-cols-3">
      <Field label="Mês">
        <Select value={month} onChange={(e) => onMonthChange(e.target.value)}>
          {months.map((item) => (
            <option key={item} value={item}>
              {monthLabel(item)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Cartão">
        <Select value={cardId} onChange={(e) => onCardChange(e.target.value)}>
          <option value="all">Todos</option>
          {cards.map((card) => (
            <option key={card.id} value={card.id}>
              {card.name}
            </option>
          ))}
        </Select>
      </Field>
      <Field label="Grupo">
        <Select value={groupId} onChange={(e) => onGroupChange(e.target.value)}>
          <option value="all">Todos</option>
          {groups.map((group) => (
            <option key={group.id} value={group.id}>
              {group.name}
            </option>
          ))}
        </Select>
      </Field>
    </div>
  );
}

export function matchesCardAndGroup(
  cardId: string,
  groupId: string,
  itemCardId: string | null | undefined,
  itemGroupId: string | null | undefined,
) {
  if (cardId !== "all" && itemCardId !== cardId) return false;
  if (groupId !== "all" && itemGroupId !== groupId) return false;
  return true;
}
