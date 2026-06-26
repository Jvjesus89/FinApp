import DateTimePicker from '@react-native-community/datetimepicker';
import { ChevronDown, Edit3, Trash2 } from 'lucide-react-native';
import { useMemo, useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useTheme } from '../constants/theme';
import { CreditCard, Transaction } from '../types/transaction';

interface TransactionListProps {
  transactions: Transaction[];
  onDelete: (id: string) => void;
  onEdit: (transaction: Transaction) => void;
  creditCards: CreditCard[];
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

const categories = {
  entrada: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
  saida: ['Alimentação', 'Transporte', 'Aluguel', 'Contas', 'Lazer', 'Saúde', 'Educação', 'Cartão', 'Outros']
};

const months = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function TransactionList({ transactions, onDelete, onEdit, creditCards }: TransactionListProps) {
  const [filter, setFilter] = useState<'all' | 'entrada' | 'saida'>('all');
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editDescription, setEditDescription] = useState('');
  const [editAmount, setEditAmount] = useState('');
  const [editCategory, setEditCategory] = useState('');
  const [editDate, setEditDate] = useState(new Date());
  const [editCardId, setEditCardId] = useState<string | undefined>(undefined);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);
  const [editIsRecurring, setEditIsRecurring] = useState(false);
  const theme = useTheme();

  const filteredTransactions = useMemo(() => {
    let filtered = transactions.filter(t => {
      const [year, month] = t.date.split('-').map(Number);
      return (month - 1) === selectedMonth && year === selectedYear;
    });

    if (filter !== 'all') {
      filtered = filtered.filter(t => t.type === filter);
    }

    return filtered;
  }, [transactions, filter, selectedMonth, selectedYear]);

  const handleMonthSelect = (month: number, year: number) => {
    setSelectedMonth(month);
    setSelectedYear(year);
    setMonthPickerVisible(false);
  };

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

  const handleOpenEdit = (transaction: Transaction) => {
    setEditingTransaction(transaction);
    setEditDescription(transaction.description);
    setEditAmount(transaction.amount.toString());
    setEditCategory(transaction.category);
    setEditDate(new Date(transaction.date));
    setEditCardId(transaction.cardId);
    setEditIsRecurring(transaction.isRecurring || false);
    setEditModalVisible(true);
  };

  const handleSaveEdit = () => {
    if (!editingTransaction) return;

    if (!editDescription.trim()) {
      Alert.alert('Erro', 'Digite a descrição');
      return;
    }

    const amountNum = parseFloat(editAmount);
    if (!editAmount || isNaN(amountNum) || amountNum <= 0) {
      Alert.alert('Erro', 'Digite um valor válido');
      return;
    }

    if (!editCategory) {
      Alert.alert('Erro', 'Selecione uma categoria');
      return;
    }

    const dateStr = editDate.toISOString().split('T')[0];

    onEdit({
      ...editingTransaction,
      description: editDescription,
      amount: amountNum,
      category: editCategory,
      date: dateStr,
      cardId: editCardId,
      isRecurring: editIsRecurring,
    });

    setEditModalVisible(false);
    resetEditForm();
  };

  const resetEditForm = () => {
    setEditingTransaction(null);
    setEditDescription('');
    setEditAmount('');
    setEditCategory('');
    setEditDate(new Date());
    setEditCardId(undefined);
    setEditIsRecurring(false);
  };

  const formatDateForDisplay = (date: Date) => {
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  };

  const monthlyTransactions = useMemo(() => {
    return transactions.filter(t => {
      const [year, month] = t.date.split('-').map(Number);
      return (month - 1) === selectedMonth && year === selectedYear;
    });
  }, [transactions, selectedMonth, selectedYear]);

  const totalEntradas = useMemo(() => {
    return monthlyTransactions
      .filter(t => t.type === 'entrada')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [monthlyTransactions]);

  const totalSaidas = useMemo(() => {
    return monthlyTransactions
      .filter(t => t.type === 'saida')
      .reduce((sum, t) => sum + t.amount, 0);
  }, [monthlyTransactions]);

  const balance = totalEntradas - totalSaidas;
  const monthlyBalance = totalEntradas - totalSaidas;

  const capitalizedMonth = months[selectedMonth];

  return (
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
      {/* Header */}
      <View style={styles.headerSection}>
        <View style={styles.headerTop}>
          <Text style={[styles.headerTitle, { color: theme.text }]}>Transações</Text>
          <TouchableOpacity
            style={[styles.monthSelector, { backgroundColor: theme.backgroundTertiary }]}
            activeOpacity={0.7}
            onPress={() => setMonthPickerVisible(true)}
          >
            <Text style={[styles.monthText, { color: theme.textSecondary }]}>{capitalizedMonth} {selectedYear}</Text>
            <ChevronDown size={20} color={theme.textTertiary} />
          </TouchableOpacity>
        </View>
        <View style={styles.balanceSection}>
          <View style={styles.balanceItem}>
            <Text style={[styles.balanceLabel, { color: theme.textTertiary }]}>Saldo atual em contas</Text>
            <Text style={[styles.balanceValue, { color: theme.text }]}>R$ {balance.toFixed(2).replace('.', ',')}</Text>
          </View>
          <View style={styles.balanceItem}>
            <Text style={[styles.balanceLabel, { color: theme.textTertiary }]}>Balanço mensal</Text>
            <Text style={[styles.balanceValue, monthlyBalance >= 0 ? { color: theme.success } : { color: theme.danger }]}>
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
            { backgroundColor: filter === 'all' ? theme.primary : theme.backgroundTertiary }
          ]}
          onPress={() => setFilter('all')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            { color: filter === 'all' ? '#fff' : theme.textSecondary }
          ]}>Todas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            { backgroundColor: filter === 'entrada' ? theme.primary : theme.backgroundTertiary }
          ]}
          onPress={() => setFilter('entrada')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            { color: filter === 'entrada' ? '#fff' : theme.textSecondary }
          ]}>Entradas</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.filterButton,
            { backgroundColor: filter === 'saida' ? theme.primary : theme.backgroundTertiary }
          ]}
          onPress={() => setFilter('saida')}
          activeOpacity={0.7}
        >
          <Text style={[
            styles.filterButtonText,
            { color: filter === 'saida' ? '#fff' : theme.textSecondary }
          ]}>Saídas</Text>
        </TouchableOpacity>
      </View>

      {/* Transaction List Grouped by Date */}
      {groupedTransactions.length === 0 ? (
        <View style={[styles.emptyCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
          <Text style={[styles.emptyText, { color: theme.textMuted }]}>Nenhuma transação encontrada</Text>
        </View>
      ) : (
        <View style={styles.transactionsContainer}>
          {groupedTransactions.map((group, groupIndex) => (
            <View key={groupIndex} style={styles.dateGroup}>
              <Text style={[styles.dateHeader, { color: theme.textTertiary }]}>
                {group.dayName}, {group.date}
              </Text>
              {group.transactions.map(transaction => {
                const categoryColor = categoryColors[transaction.category] || '#6b7280';
                const categoryIcon = categoryIcons[transaction.category] || '📦';

                return (
                  <View key={transaction.id} style={[styles.transactionCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
                    <View style={styles.transactionContent}>
                      <View style={[styles.transactionIcon, { backgroundColor: `${categoryColor}20` }]}>
                        <Text style={styles.transactionIconText}>{categoryIcon}</Text>
                      </View>

                      <View style={styles.transactionInfo}>
                        <Text style={[styles.transactionDescription, { color: theme.text }]}>
                          {transaction.description}
                        </Text>
                        <Text style={[styles.transactionCategory, { color: theme.textTertiary }]}>
                          {transaction.category}
                        </Text>
                      </View>

                      <View style={styles.transactionRight}>
                        <Text style={[
                          styles.transactionAmount,
                          transaction.type === 'entrada' ? { color: theme.success } : { color: theme.danger }
                        ]}>
                          R$ {transaction.amount.toFixed(2).replace('.', ',')}
                        </Text>
                        <View style={styles.transactionActions}>
                          <TouchableOpacity
                            onPress={() => handleOpenEdit(transaction)}
                            style={styles.editButton}
                            activeOpacity={0.7}
                          >
                            <Edit3 size={16} color={theme.primary} />
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() => handleDelete(transaction.id)}
                            style={styles.deleteButton}
                            activeOpacity={0.7}
                          >
                            <Trash2 size={16} color={theme.danger} />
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

      {/* Edit Transaction Modal */}
      <Modal
        visible={editModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={[styles.modalOverlay, { backgroundColor: theme.modalOverlay }]}
        >
          <View style={[styles.modalContent, { backgroundColor: theme.modalBg }]}>
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={[styles.modalTitle, { color: theme.text }]}>Editar Transação</Text>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Descrição</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                  placeholder="Ex: Conta de luz"
                  value={editDescription}
                  onChangeText={setEditDescription}
                  placeholderTextColor={theme.textMuted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Valor</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                  placeholder="0.00"
                  value={editAmount}
                  onChangeText={setEditAmount}
                  keyboardType="decimal-pad"
                  placeholderTextColor={theme.textMuted}
                />
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Data</Text>
                <TouchableOpacity
                  style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}
                  onPress={() => setShowDatePicker(true)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.dateText, { color: theme.inputText }]}>{formatDateForDisplay(editDate)}</Text>
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={editDate}
                    mode="date"
                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                    onChange={(event, selectedDate) => {
                      setShowDatePicker(Platform.OS === 'ios');
                      if (selectedDate) {
                        setEditDate(selectedDate);
                      }
                    }}
                  />
                )}
              </View>

              <View style={styles.inputGroup}>
                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Categoria</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.categoryContainer}
                >
                  {editingTransaction && categories[editingTransaction.type].map((cat) => (
                    <TouchableOpacity
                      key={cat}
                      style={[
                        styles.categoryButton,
                        { backgroundColor: editCategory === cat ? theme.primary : theme.backgroundTertiary }
                      ]}
                      onPress={() => setEditCategory(cat)}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.categoryButtonText,
                        { color: editCategory === cat ? '#fff' : theme.textSecondary }
                      ]}>
                        {cat}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>

              {editingTransaction?.type === 'saida' && creditCards.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Cartão de Crédito (Opcional)</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                    <TouchableOpacity
                      style={[
                        styles.cardChip,
                        { backgroundColor: !editCardId ? theme.primary : theme.backgroundTertiary }
                      ]}
                      onPress={() => setEditCardId(undefined)}
                      activeOpacity={0.7}
                    >
                      <Text style={[
                        styles.cardChipText,
                        { color: !editCardId ? '#fff' : theme.textSecondary }
                      ]}>
                        Nenhum
                      </Text>
                    </TouchableOpacity>
                    {creditCards.map((card) => (
                      <TouchableOpacity
                        key={card.id}
                        style={[
                          styles.cardChip,
                          { backgroundColor: editCardId === card.id ? theme.primary : theme.backgroundTertiary }
                        ]}
                        onPress={() => setEditCardId(card.id)}
                        activeOpacity={0.7}
                      >
                        <Text style={[
                          styles.cardChipText,
                          { color: editCardId === card.id ? '#fff' : theme.textSecondary }
                        ]}>
                          {card.name}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </ScrollView>
                </View>
              )}

              {/* Recurrent Status */}
              <TouchableOpacity
                style={[styles.paidContainer, { backgroundColor: theme.recurringBg, borderColor: theme.recurringBorder, marginTop: 8 }]}
                onPress={() => setEditIsRecurring(!editIsRecurring)}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.checkbox,
                  { borderColor: theme.warning },
                  editIsRecurring && { backgroundColor: theme.warning }
                ]}>
                  {editIsRecurring && <View style={styles.checkboxInner} />}
                </View>
                <Text style={[styles.paidLabel, { color: theme.textSecondary }]}>
                  Recorrente
                </Text>
              </TouchableOpacity>

              <View style={styles.modalButtons}>
                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: theme.cancelBtnBg }]}
                  onPress={() => {
                    setEditModalVisible(false);
                    resetEditForm();
                  }}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.cancelButtonText, { color: theme.cancelBtnText }]}>Cancelar</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modalButton, { backgroundColor: theme.primary }]}
                  onPress={handleSaveEdit}
                  activeOpacity={0.7}
                >
                  <Text style={styles.saveButtonText}>Salvar</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Month Picker Modal */}
      <Modal
        visible={monthPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMonthPickerVisible(false)}
      >
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.modalBg }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Selecionar Mês</Text>
            <ScrollView style={styles.monthList} showsVerticalScrollIndicator={false}>
              {(() => {
                const availableDates = transactions.reduce((acc, t) => {
                  const [year, month] = t.date.split('-').map(Number);
                  const key = `${year}`;
                  if (!acc[key]) acc[key] = new Set<number>();
                  acc[key].add(month - 1);
                  return acc;
                }, {} as Record<string, Set<number>>);

                const currentY = new Date().getFullYear();
                const currentM = new Date().getMonth();
                if (!availableDates[currentY]) availableDates[currentY] = new Set<number>();
                availableDates[currentY].add(currentM);

                const years = Object.keys(availableDates).map(Number).sort((a, b) => b - a);

                return years.map(year => (
                  <View key={year}>
                    <Text style={[styles.yearLabel, { color: theme.text }]}>{year}</Text>
                    {Array.from(availableDates[year])
                      .sort((a, b) => a - b)
                      .map(monthIndex => (
                        <TouchableOpacity
                          key={`${year}-${monthIndex}`}
                          style={[
                            styles.monthOption,
                            selectedMonth === monthIndex && selectedYear === year && { backgroundColor: theme.primary }
                          ]}
                          onPress={() => handleMonthSelect(monthIndex, year)}
                          activeOpacity={0.7}
                        >
                          <Text style={[
                            styles.monthOptionText,
                            { color: theme.textSecondary },
                            selectedMonth === monthIndex && selectedYear === year && { color: '#fff', fontWeight: '600' }
                          ]}>
                            {months[monthIndex]}
                          </Text>
                        </TouchableOpacity>
                      ))}
                  </View>
                ));
              })()}
            </ScrollView>
            <TouchableOpacity
              style={[styles.closeButton, { backgroundColor: theme.primary }]}
              onPress={() => setMonthPickerVisible(false)}
              activeOpacity={0.7}
            >
              <Text style={styles.closeButtonText}>Fechar</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  },
  headerMonth: {
    fontSize: 16,
    fontWeight: '600',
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
    marginBottom: 4,
  },
  balanceValue: {
    fontSize: 18,
    fontWeight: 'bold',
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
    alignItems: 'center',
  },
  filterButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  emptyCard: {
    borderRadius: 16,
    padding: 48,
    alignItems: 'center',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  emptyText: {
    fontSize: 16,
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
    marginBottom: 12,
  },
  transactionCard: {
    borderRadius: 12,
    padding: 16,
    marginBottom: 8,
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
    marginBottom: 4,
  },
  transactionCategory: {
    fontSize: 14,
  },
  transactionRight: {
    alignItems: 'flex-end',
    gap: 8,
  },
  transactionAmount: {
    fontSize: 16,
    fontWeight: 'bold',
  },
  transactionActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editButton: {
    padding: 4,
  },
  deleteButton: {
    padding: 4,
  },
  // Modal styles
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
  },
  dateText: {
    fontSize: 16,
  },
  categoryContainer: {
    flexDirection: 'row',
    gap: 8,
  },
  categoryButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  categoryButtonText: {
    fontSize: 14,
  },
  cardChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    marginRight: 8,
  },
  cardChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  modalButton: {
    flex: 1,
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  monthText: {
    fontSize: 14,
    fontWeight: '600',
  },
  monthList: {
    maxHeight: 400,
  },
  yearLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 16,
    marginBottom: 8,
  },
  monthOption: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  monthOptionText: {
    fontSize: 16,
  },
  closeButton: {
    padding: 14,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: 16,
  },
  closeButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  paidContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginBottom: 16,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    backgroundColor: '#fff',
  },
  paidLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
  },
});
