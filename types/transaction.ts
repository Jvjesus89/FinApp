// Unified financial record - replaces Transaction and Payment
export interface FinancialRecord {
  id: string;
  type: 'entrada' | 'saida'; // entrada = a receber, saida = a pagar
  description: string;
  amount: number;
  category: string;
  date: string; // Data da transação ou vencimento
  isPaid: boolean; // Se já foi pago/recebido
  isRecurring: boolean; // Se é recorrente
  cardId?: string; // ID do cartão de crédito (opcional)
}

export interface Account {
  id: string;
  name: string;
  type: 'corrente' | 'poupanca' | 'investimento';
  balance: number;
}

export interface CreditCard {
  id: string;
  name: string;
  dueDay: number; // Dia do vencimento da fatura (1-31)
  accountId?: string; // ID da conta vinculada (opcional)
}

// Legacy types for backward compatibility
export type Transaction = FinancialRecord;
export type Payment = FinancialRecord;

export type View = 'dashboard' | 'add' | 'list' | 'charts' | 'cards' | 'payments' | 'accounts';
