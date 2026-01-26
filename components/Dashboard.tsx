import { ChevronDown, CreditCard, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { Dimensions, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Transaction } from '../types/transaction';
import { Charts } from './Charts';

interface DashboardProps {
  transactions: Transaction[];
  username: string;
}

const screenWidth = Dimensions.get('window').width;

const months = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function Dashboard({ transactions, username }: DashboardProps) {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [monthPickerVisible, setMonthPickerVisible] = useState(false);

  const monthlyTransactions = transactions.filter(t => {
    // Parse date manually to avoid timezone issues (YYYY-MM-DD)
    const [year, month] = t.date.split('-').map(Number);
    // Month in Date object is 0-indexed (0=Jan), but string is 1-indexed (01=Jan)
    return (month - 1) === selectedMonth && year === selectedYear;
  });

  const totalEntradas = monthlyTransactions
    .filter(t => t.type === 'entrada')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSaidas = monthlyTransactions
    .filter(t => t.type === 'saida')
    .reduce((sum, t) => sum + t.amount, 0);

  // Calculate total credit card expenses (Monthly)
  const totalCreditCards = monthlyTransactions
    .filter(t => t.type === 'saida' && t.category === 'Cartão')
    .reduce((sum, t) => sum + t.amount, 0);

  const balance = totalEntradas - totalSaidas;

  const capitalizedMonth = months[selectedMonth];

  const handleMonthSelect = (month: number, year: number) => {
    setSelectedMonth(month);
    setSelectedYear(year);
    setMonthPickerVisible(false);
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.welcomeMessage}>
        <Text style={styles.welcomeMessageText}>Seja bem vindo, {username}!</Text>
      </View>
      {/* Header with Month and Balance */}
      <View style={styles.summaryGrid}>
        <View style={styles.summaryCard}>
          <View style={styles.headerSection}>
            <TouchableOpacity
              style={styles.monthSelector}
              activeOpacity={0.7}
              onPress={() => setMonthPickerVisible(true)}
            >
              <Text style={styles.monthText}>{capitalizedMonth} {selectedYear}</Text>
              <ChevronDown size={20} color="#1f2937" />
            </TouchableOpacity>
            <Text style={styles.balanceText}>R$ {balance.toFixed(2).replace('.', ',')}</Text>
          </View>
        </View>
      </View>

      {/* Income/Expense Summary Cards */}
      <View style={styles.summaryGrid}>
        <View style={styles.summaryCard}>
          <View style={styles.summaryCardContent}>
            <TrendingUp size={24} color="#10b981" />
            <View style={styles.summaryCardText}>
              <Text style={styles.summaryLabel}>Receitas</Text>
              <Text style={styles.summaryAmount}>R$ {totalEntradas.toFixed(2).replace('.', ',')}</Text>
            </View>
          </View>
        </View>

        <View style={styles.summaryCard}>
          <View style={styles.summaryCardContent}>
            <TrendingDown size={24} color="#ef4444" />
            <View style={styles.summaryCardText}>
              <Text style={styles.summaryLabel}>Despesas</Text>
              <Text style={styles.summaryAmount}>R$ {totalSaidas.toFixed(2).replace('.', ',')}</Text>
            </View>
          </View>
        </View>
      </View>



      {/* Credit Cards Section */}
      <View style={styles.creditCardSection}>
        <View style={styles.creditCardHeader}>
          <CreditCard size={20} color="#1f2937" />
          <Text style={styles.creditCardTitle}>Cartões de crédito</Text>
        </View>
        <Text style={styles.creditCardLabel}>Total de gastos em cartão</Text>
        <Text style={styles.creditCardAmount}>R$ {totalCreditCards.toFixed(2).replace('.', ',')}</Text>
      </View>

      {/* Charts Section */}
      <Charts
        transactions={transactions}
        scrollEnabled={false}
        targetMonth={selectedMonth}
        targetYear={selectedYear}
      />

      {/* Month Picker Modal */}
      <Modal
        visible={monthPickerVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setMonthPickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Text style={styles.modalTitle}>Selecionar Mês</Text>
            <ScrollView style={styles.monthList}>
              {(() => {
                // Get unique years/months from transactions
                const availableDates = transactions.reduce((acc, t) => {
                  const [year, month] = t.date.split('-').map(Number);
                  const key = `${year}`;
                  if (!acc[key]) acc[key] = new Set<number>();
                  acc[key].add(month - 1); // Store 0-indexed month
                  return acc;
                }, {} as Record<string, Set<number>>);

                // Ensure current month/year is always available
                const currentY = new Date().getFullYear();
                const currentM = new Date().getMonth();
                if (!availableDates[currentY]) availableDates[currentY] = new Set<number>();
                availableDates[currentY].add(currentM);

                // Sort years descending
                const years = Object.keys(availableDates).map(Number).sort((a, b) => b - a);

                return years.map(year => (
                  <View key={year}>
                    <Text style={styles.yearLabel}>{year}</Text>
                    {Array.from(availableDates[year])
                      .sort((a, b) => a - b) // Sort months ascending
                      .map(monthIndex => (
                        <TouchableOpacity
                          key={`${year}-${monthIndex}`}
                          style={[
                            styles.monthOption,
                            selectedMonth === monthIndex && selectedYear === year && styles.monthOptionSelected
                          ]}
                          onPress={() => handleMonthSelect(monthIndex, year)}
                          activeOpacity={0.7}
                        >
                          <Text style={[
                            styles.monthOptionText,
                            selectedMonth === monthIndex && selectedYear === year && styles.monthOptionTextSelected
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
              style={styles.closeButton}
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
    backgroundColor: '#ffffff',
  },
  contentContainer: {
    padding: 20,
    paddingBottom: 100,
  },
  headerSection: {
    marginBottom: 24,
    padding: 12,
    borderRadius: 12,
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    textAlign: 'center',
    textTransform: 'uppercase',
    letterSpacing: 1,
    textShadowColor: '#000',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  balanceText: {
    fontSize: 36,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  summaryCard: {
    flex: 1,
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  summaryCardContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  summaryCardText: {
    flex: 1,
  },
  summaryLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  chartCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  chartTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 16,
  },
  chartWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  chartContainer: {
    flex: 1,
  },
  chart: {
    marginRight: 16,
  },
  legendContainer: {
    flex: 1,
    gap: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  legendTextContainer: {
    flex: 1,
  },
  legendName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
  },
  legendValue: {
    fontSize: 12,
    color: '#6b7280',
  },
  creditCardSection: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
    marginBottom: 24,
  },
  creditCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  creditCardTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
  },
  creditCardLabel: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 4,
  },
  creditCardAmount: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  welcomeMessage: {
    backgroundColor: '#8262F4',
    padding: 12,
    borderRadius: 12,
    marginBottom: 24,
  },
  welcomeMessageText: {
    fontSize: 24,
    fontWeight: 'bold',
    textAlign: 'center',
    color: '#fff',
    letterSpacing: 1,
    textShadowColor: '#000',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#fff',
    borderRadius: 16,
    padding: 24,
    width: '100%',
    maxWidth: 400,
    maxHeight: '80%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 16,
  },
  monthList: {
    maxHeight: 400,
  },
  yearLabel: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
    marginTop: 16,
    marginBottom: 8,
  },
  monthOption: {
    padding: 12,
    borderRadius: 8,
    marginBottom: 4,
  },
  monthOptionSelected: {
    backgroundColor: '#8262F4',
  },
  monthOptionText: {
    fontSize: 16,
    color: '#374151',
  },
  monthOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
  },
  closeButton: {
    backgroundColor: '#8262F4',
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
});
