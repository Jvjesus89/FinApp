import { ChevronDown, CreditCard, TrendingDown, TrendingUp } from 'lucide-react-native';
import { useState } from 'react';
import { Dimensions, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../constants/theme';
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
  const theme = useTheme();

  const monthlyTransactions = transactions.filter(t => {
    const [year, month] = t.date.split('-').map(Number);
    return (month - 1) === selectedMonth && year === selectedYear;
  });

  const totalEntradas = monthlyTransactions
    .filter(t => t.type === 'entrada')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalSaidas = monthlyTransactions
    .filter(t => t.type === 'saida')
    .reduce((sum, t) => sum + t.amount, 0);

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
    <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
      <View style={styles.welcomeMessage}>
        <Text style={styles.welcomeMessageText}>Seja bem vindo, {username}!</Text>
      </View>
      {/* Header with Month and Balance */}
      <View style={styles.summaryGrid}>
        <View style={[styles.summaryCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
          <View style={styles.headerSection}>
            <TouchableOpacity
              style={[styles.monthSelector, { backgroundColor: theme.backgroundTertiary }]}
              activeOpacity={0.7}
              onPress={() => setMonthPickerVisible(true)}
            >
              <Text style={[styles.monthText, { color: theme.text }]}>{capitalizedMonth} {selectedYear}</Text>
              <ChevronDown size={20} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.balanceText, { color: theme.text }]}>R$ {balance.toFixed(2).replace('.', ',')}</Text>
          </View>
        </View>
      </View>

      {/* Income/Expense Summary Cards */}
      <View style={styles.summaryGrid}>
        <View style={[styles.summaryCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
          <View style={styles.summaryCardContent}>
            <TrendingUp size={24} color={theme.success} />
            <View style={styles.summaryCardText}>
              <Text style={[styles.summaryLabel, { color: theme.textTertiary }]}>Receitas</Text>
              <Text style={[styles.summaryAmount, { color: theme.text }]}>R$ {totalEntradas.toFixed(2).replace('.', ',')}</Text>
            </View>
          </View>
        </View>

        <View style={[styles.summaryCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
          <View style={styles.summaryCardContent}>
            <TrendingDown size={24} color={theme.danger} />
            <View style={styles.summaryCardText}>
              <Text style={[styles.summaryLabel, { color: theme.textTertiary }]}>Despesas</Text>
              <Text style={[styles.summaryAmount, { color: theme.text }]}>R$ {totalSaidas.toFixed(2).replace('.', ',')}</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Credit Cards Section */}
      <View style={[styles.creditCardSection, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
        <View style={styles.creditCardHeader}>
          <CreditCard size={20} color={theme.text} />
          <Text style={[styles.creditCardTitle, { color: theme.text }]}>Cartões de crédito</Text>
        </View>
        <Text style={[styles.creditCardLabel, { color: theme.textTertiary }]}>Total de gastos em cartão</Text>
        <Text style={[styles.creditCardAmount, { color: theme.text }]}>R$ {totalCreditCards.toFixed(2).replace('.', ',')}</Text>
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
        <View style={[styles.modalOverlay, { backgroundColor: theme.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: theme.modalBg }]}>
            <Text style={[styles.modalTitle, { color: theme.text }]}>Selecionar Mês</Text>
            <ScrollView style={styles.monthList}>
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
    padding: 12,
    borderRadius: 12,
  },
  monthSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  monthText: {
    fontSize: 18,
    fontWeight: '600',
  },
  balanceText: {
    fontSize: 36,
    fontWeight: 'bold',
  },
  summaryGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 24,
  },
  summaryCard: {
    flex: 1,
    borderRadius: 16,
    padding: 16,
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
    marginBottom: 4,
  },
  summaryAmount: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  creditCardSection: {
    borderRadius: 16,
    padding: 20,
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
  },
  creditCardLabel: {
    fontSize: 14,
    marginBottom: 4,
  },
  creditCardAmount: {
    fontSize: 24,
    fontWeight: 'bold',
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
    marginBottom: 16,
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
  monthOptionTextSelected: {
    color: '#fff',
    fontWeight: '600',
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
});
