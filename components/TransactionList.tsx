import { Check, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Transaction } from '../types/transaction';

interface TransactionListProps {
  transactions: Transaction[];
  onDelete: (id: string) => void;
}

interface GroupedTransaction {
  date: string;
  dayName: string;
  transactions: Transaction[];
}

const categoryColors: { [key: string]: string } = {
  'Alimentação': '#ef4444',
  'Transporte': '#8262F4',
  'Aluguel': '#f59e0b',
  'Contas': '#8b5cf6',
  'Lazer': '#10b981',
  'Saúde': '#ec4899',
  'Educação': '#8262F4',
  'Pagamentos': '#ef4444',
  'Salário': '#10b981',
  'Freelance': '#10b981',
  'Investimentos': '#10b981',
  'Outros': '#6b7280',
};

const categoryIcons: { [key: string]: string } = {
  'Alimentação': '🍔',
  'Transporte': '🚗',
  'Aluguel': '🏠',
  'Contas': '💡',
  'Lazer': '🎮',
  'Saúde': '🏥',
  'Educação': '📚',
  'Pagamentos': '💳',
  'Salário': '💰',
  'Freelance': '💼',
  'Investimentos': '📈',
  'Outros': '📦',
};

export function TransactionList({ transactions, onDelete }: TransactionListProps) {
  const [filter, setFilter] = useState<'all' | 'entrada' | 'saida'>('all');

  const filteredTransactions = transactions.filter(t =>
    filter === 'all' ? true : t.type === filter
  );

  const groupedTransactions = useMemo(() => {
    const grouped: { [key: string]: GroupedTransaction } = {};

    filteredTransactions.forEach(transaction => {
      const date = new Date(transaction.date);
      const dateKey = date.toISOString().split('T')[0];
      const dayName = date.toLocaleDateString('pt-BR', { weekday: 'long' });
      const formattedDate = date.toLocaleDateString('pt-BR', { day: '2-digit' });
      const monthYear = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });

      if (!grouped[dateKey]) {
        grouped[dateKey] = {
          date: `${formattedDate} - ${monthYear.charAt(0).toUpperCase() + monthYear.slice(1)}`,
          dayName: dayName.charAt(0).toUpperCase() + dayName.slice(1),
          transactions: [],
        };
      }

      grouped[dateKey].transactions.push(transaction);
    });

    return Object.values(grouped).sort((a, b) => {
      return new Date(b.transactions[0].date).getTime() - new Date(a.transactions[0].date).getTime();
    });
  }, [filteredTransactions]);

  const handleDelete = (id: string) => {
    Alert.alert(
      'Confirmar exclusão',
      'Excluir esta transação?',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Excluir', style: 'destructive', onPress: () => onDelete(id) }
      ]
    );
  };

  const currentMonth = new Date().getMonth();
  const currentYear = new Date().getFullYear();
  const monthlyTransactions = transactions.filter(t => {
    const transactionDate = new Date(t.date);
    return transactionDate.getMonth() === currentMonth &&
      transactionDate.getFullYear() === currentYear;
  });

  const totalEntradas = monthlyTransactions
    .filter(t => t.type === 'entrada')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSaidas = monthlyTransactions
    .filter(t => t.type === 'saida')
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = totalEntradas - totalSaidas;
  const monthlyBalance = totalEntradas - totalSaidas;

  const monthName = new Date().toLocaleDateString('pt-BR', { month: 'long' });
  const capitalizedMonth = monthName.charAt(0).toUpperCase() + monthName.slice(1);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      {/* Header */}
      <View style={styles.headerSection}>
        <View style={styles.headerTop}>
          <Text style={styles.headerTitle}>Transações</Text>
          <Text style={styles.headerMonth}>{capitalizedMonth}</Text>
        </View>
        <View style={styles.balanceSection}>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceLabel}>Saldo atual em contas</Text>
            <Text style={styles.balanceValue}>R$ {balance.toFixed(2).replace('.', ',')}</Text>
          </View>
          <View style={styles.balanceItem}>
            <Text style={styles.balanceLabel}>Balanço mensal</Text>
            <Text style={[styles.balanceValue, monthlyBalance >= 0 ? styles.balancePositive : styles.balanceNegative]}>
              R$ {monthlyBalance.toFixed(2).replace('.', ',')}
            </Text>
          </View>
        </View>
      </View>

      {/* Filter Buttons */}
      <View style={styles.filterContainer}>
        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === 'all' && { backgroundColor: '#8262F4' }
          ]}
          onPress={() => setFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            filter === 'all' && { color: '#fff' }
          ]}>Todas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === 'entrada' && { backgroundColor: '#8262F4' }
          ]}
          onPress={() => setFilter('entrada')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            filter === 'entrada' && { color: '#fff' }
          ]}>Entradas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            filter === 'saida' && { backgroundColor: '#8262F4' }
          ]}
          onPress={() => setFilter('saida')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            filter === 'saida' && { color: '#fff' }
          ]}>Saídas</Text>
        </TouchableOpacity>
      </View>

      {/* Transaction List Grouped by Date */}
      {groupedTransactions.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyText}>Nenhuma transação encontrada</Text>
        </View>
      ) : (
        <View style={styles.transactionsContainer}>
          {groupedTransactions.map((group, groupIndex) => (
            <View key={groupIndex} style={styles.dateGroup}>
              <Text style={styles.dateHeader}>
                {group.dayName}, {group.date}
              </Text>
              {group.transactions.map(transaction => {
                const categoryColor = categoryColors[transaction.category] || '#6b7280';
                const categoryIcon = categoryIcons[transaction.category] || '📦';

                return (
                  <View key={transaction.id} style={styles.transactionCard}>
                    <View style={styles.transactionContent}>
                      <View style={[styles.transactionIcon, { backgroundColor: `${categoryColor}20` }]}>
                        <Text style={styles.transactionIconText}>{categoryIcon}</Text>
                      </View>

                      <View style={styles.transactionInfo}>
                        <Text style={styles.transactionDescription}>
                          {transaction.description}
                        </Text>
                        <Text style={styles.transactionCategory}>
                          {transaction.category}
                        </Text>
                      </View>

                      <View style={styles.transactionRight}>
                        <Text style={[
                          styles.transactionAmount,
                          transaction.type === 'entrada' ? styles.transactionAmountGreen : styles.transactionAmountRed
                        ]}>
                          R$ {transaction.amount.toFixed(2).replace('.', ',')}
                        </Text>
                        <View style={styles.transactionActions}>
                          <Check size={16} color="#10b981" />
                          <TouchableOpacity
                            onPress={() => handleDelete(transaction.id)}
                            style={styles.deleteButton}
                            activeOpacity={0.7}
                          >
                            <Trash2 size={16} color="#ef4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    </View>
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#ffffff',
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  headerSection: {
    marginBottom: 24,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  headerMonth: {
    fontSize: 16,
    fontWeight: '600',
    color: '#6b7280',
  },
  balanceSection: {
    flexDirection: 'row',
    gap: 16,
  },
  balanceItem: {
    flex: 1,
  },
  balanceLabel: {
    fontSize: 12,
    color: '#6b7280',
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  balancePositive: {
    color: '#10b981',
  },
  balanceNegative: {
    color: '#ef4444',
  },
  filterContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 24,
  },
  filterButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
  },
  filterButtonActive: {
    overflow: 'hidden',
  },
  filterButtonGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
  },
  filterButtonTextActive: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  emptyCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 48,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyText: {
    fontSize: 16,
    color: '#9ca3af',
  },
  transactionsContainer: {
    gap: 24,
  },
  dateGroup: {
    marginBottom: 8,
  },
  dateHeader: {
    fontSize: 14,
    fontWeight: '600',
    color: '#6b7280',
    marginBottom: 12,
  },
  transactionCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 2,
  },
  transactionContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  transactionIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  transactionIconText: {
    fontSize: 24,
  },
  transactionInfo: {
    flex: 1,
  },
  transactionDescription: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 4,
  },
  transactionCategory: {
    fontSize: 14,
    color: '#6b7280',
  },
  transactionRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  transactionAmountGreen: {
    color: '#10b981',
  },
  transactionAmountRed: {
    color: '#ef4444',
  },
  transactionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  deleteButton: {
    padding: 4,
  },
});
