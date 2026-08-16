export type Kind = "expense" | "income";
export type PaymentMethod = "credit_card" | "debit" | "pix" | "cash" | "transfer";

export type CreditCard = {
  id: string;
  user_id: string;
  name: string;
  bank_name: string;
  brand: string | null;
  last_four: string | null;
  credit_limit: number | null;
  closing_day: number | null;
  due_day: number | null;
};

export type CategoryGroup = {
  id: string;
  user_id: string | null;
  name: string;
  kind: Kind;
  color: string;
};

export type Category = {
  id: string;
  user_id: string | null;
  group_id: string;
  name: string;
  kind: Kind;
  legacy_key: string | null;
  category_groups?: CategoryGroup | null;
};

export type Transaction = {
  id: string;
  user_id: string;
  credit_card_id: string | null;
  category_id: string;
  invoice_id: string | null;
  type: Kind;
  payment_method: PaymentMethod;
  transaction_date: string;
  description: string;
  amount: number;
  current_installment: number;
  total_installments: number;
  statement_month: string;
  source: "manual" | "invoice_import" | "recurring";
  recurring_item_id?: string | null;
  categories?: Category | null;
  credit_cards?: CreditCard | null;
};

export type RecurringItem = {
  id: string;
  user_id: string;
  type: Kind;
  description: string;
  amount: number;
  category_id: string;
  payment_method: PaymentMethod;
  credit_card_id: string | null;
  frequency: "monthly";
  day_of_month: number;
  start_month: string;
  end_month: string | null;
  active: boolean;
  categories?: Category | null;
  credit_cards?: CreditCard | null;
};

export type PreviewItem = {
  transaction_date: string;
  description: string;
  amount: number;
  current_installment: number;
  total_installments: number;
  statement_month: string;
  legacy_key?: string | null;
  category_id?: string | null;
  category_name?: string | null;
  group_id?: string | null;
  group_name?: string | null;
};
