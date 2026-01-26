import { TrendingUp } from 'lucide-react-native';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { Transaction } from '../types/transaction';

interface ChartsProps {
  transactions: Transaction[];
  scrollEnabled?: boolean;
  targetMonth?: number;
  targetYear?: number;
}

const screenWidth = Dimensions.get('window').width;

export function Charts({ transactions, scrollEnabled = true, targetMonth, targetYear }: ChartsProps) {
  const currentMonth = targetMonth !== undefined ? targetMonth : new Date().getMonth();
  const currentYear = targetYear !== undefined ? targetYear : new Date().getFullYear();

  const monthlyTransactions = transactions.filter(t => {
    // Parse date manually to avoid timezone issues (YYYY-MM-DD)
    const [year, month] = t.date.split('-').map(Number);
    // Month in Date object is 0-indexed (0=Jan), but string is 1-indexed (01=Jan)
    return (month - 1) === currentMonth && year === currentYear;
  });

  // Category spending data for pie chart
  const categoryData = monthlyTransactions
    .filter(t => t.type === 'saida')
    .reduce((acc, t) => {
      const existing = acc.find(item => item.name === t.category);
      if (existing) {
        existing.value += t.amount;
      } else {
        acc.push({ name: t.category, value: t.amount });
      }
      return acc;
    }, [] as { name: string; value: number }[]);

  // Monthly trend data (last 6 months)
  const monthlyTrend = [];
  for (let i = 5; i >= 0; i--) {
    const date = new Date(currentYear, currentMonth - i, 1);
    const month = date.getMonth();
    const year = date.getFullYear();

    const monthTransactions = transactions.filter(t => {
      // Parse date manually to avoid timezone issues
      const [tYear, tMonth] = t.date.split('-').map(Number);
      return (tMonth - 1) === month && tYear === year;
    });

    const entradas = monthTransactions
      .filter(t => t.type === 'entrada')
      .reduce((sum, t) => sum + t.amount, 0);

    const saidas = monthTransactions
      .filter(t => t.type === 'saida')
      .reduce((sum, t) => sum + t.amount, 0);

    monthlyTrend.push({
      month: date.toLocaleDateString('pt-BR', { month: 'short' }),
      Entradas: entradas,
      Saídas: saidas,
    });
  }

  const COLORS = ['#3b82f6', '#ef4444', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4', '#84cc16'];

  const totalGastos = categoryData.reduce((sum, item) => sum + item.value, 0);

  // Prepare data for charts - Entradas
  const entradasData = {
    labels: monthlyTrend.map(item => item.month),
    datasets: [
      {
        data: monthlyTrend.map(item => item.Entradas),
      },
    ],
  };

  // Prepare data for charts - Saídas
  const saidasData = {
    labels: monthlyTrend.map(item => item.month),
    datasets: [
      {
        data: monthlyTrend.map(item => item.Saídas),
      },
    ],
  };

  const pieData = categoryData.map((item, index) => ({
    name: item.name,
    value: item.value,
    color: COLORS[index % COLORS.length],
    legendFontColor: '#1f2937',
    legendFontSize: 12,
  }));

  const chartConfig = {
    backgroundColor: '#ffffff',
    backgroundGradientFrom: '#ffffff',
    backgroundGradientTo: '#ffffff',
    decimalPlaces: 2,
    color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    style: {
      borderRadius: 16,
    },
    propsForDots: {
      r: '6',
      strokeWidth: '2',
      stroke: '#10b981',
    },
  };

  const Container = scrollEnabled ? ScrollView : View;

  return (
    <Container style={styles.container} contentContainerStyle={scrollEnabled ? styles.contentContainer : undefined}>
      {/* Monthly Trend Chart */}
      <View style={styles.chartCard}>
        <View style={styles.chartHeader}>
          <View style={styles.chartIconContainer}>
            <TrendingUp size={20} color="#2563eb" />
          </View>
          <Text style={styles.chartTitle}>Tendência Mensal</Text>
        </View>
        {monthlyTrend.length > 0 && monthlyTrend.some(item => item.Entradas > 0 || item.Saídas > 0) ? (
          <View>
            <View style={styles.chartRow}>
              <Text style={styles.chartLabel}>Entradas</Text>
              <LineChart
                data={entradasData}
                width={screenWidth - 64}
                height={120}
                chartConfig={chartConfig}
                bezier
                style={styles.chart}
                withInnerLines={false}
                withOuterLines={false}
                withVerticalLabels={true}
                withHorizontalLabels={true}
                yAxisLabel="R$ "
                yAxisSuffix=""
              />
            </View>
            <View style={styles.chartRow}>
              <Text style={[styles.chartLabel, { color: '#ef4444' }]}>Saídas</Text>
              <LineChart
                data={saidasData}
                width={screenWidth - 64}
                height={120}
                chartConfig={{
                  ...chartConfig,
                  color: (opacity = 1) => `rgba(239, 68, 68, ${opacity})`,
                }}
                bezier
                style={styles.chart}
                withInnerLines={false}
                withOuterLines={false}
                withVerticalLabels={true}
                withHorizontalLabels={true}
                yAxisLabel="R$ "
                yAxisSuffix=""
              />
            </View>
          </View>
        ) : (
          <View style={styles.emptyChart}>
            <Text style={styles.emptyChartText}>Sem dados para exibir</Text>
          </View>
        )}
      </View>

      {/* Category Distribution */}
      <View style={styles.chartCard}>
        <Text style={styles.chartTitle}>Gastos por Categoria</Text>
        <Text style={styles.chartSubtitle}>Mês Atual</Text>

        {categoryData.length === 0 ? (
          <View style={styles.emptyChart}>
            <Text style={styles.emptyChartText}>Nenhuma despesa registrada este mês</Text>
          </View>
        ) : (
          <>
            <PieChart
              data={pieData}
              width={screenWidth - 80}
              height={220}
              chartConfig={chartConfig}
              accessor="value"
              backgroundColor="transparent"
              paddingLeft="15"
              center={[10, 0]}
              style={styles.chart}
            />

            {/* Category List */}
            <View style={styles.categoryList}>
              {categoryData.map((item, index) => {
                const percentage = (item.value / totalGastos) * 100;
                return (
                  <View key={item.name} style={styles.categoryItem}>
                    <View style={styles.categoryItemHeader}>
                      <View style={styles.categoryItemLeft}>
                        <View
                          style={[
                            styles.categoryColorDot,
                            { backgroundColor: COLORS[index % COLORS.length] }
                          ]}
                        />
                        <Text style={styles.categoryItemName}>{item.name}</Text>
                      </View>
                      <Text style={styles.categoryItemValue}>
                        R$ {item.value.toFixed(2)}
                      </Text>
                    </View>
                    <View style={styles.progressBarContainer}>
                      <View
                        style={[
                          styles.progressBar,
                          {
                            width: `${percentage}%`,
                            backgroundColor: COLORS[index % COLORS.length]
                          }
                        ]}
                      />
                    </View>
                    <Text style={styles.categoryPercentage}>
                      {percentage.toFixed(1)}% do total
                    </Text>
                  </View>
                );
              })}
            </View>
          </>
        )}
      </View>
    </Container>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  contentContainer: {
    padding: 16,
    paddingBottom: 100,
  },
  chartCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  chartHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  chartIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#dbeafe',
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  chartSubtitle: {
    fontSize: 14,
    color: '#6b7280',
    marginBottom: 16,
  },
  chart: {
    marginVertical: 8,
    borderRadius: 16,
  },
  emptyChart: {
    alignItems: 'center',
    paddingVertical: 48,
  },
  emptyChartText: {
    fontSize: 16,
    color: '#9ca3af',
  },
  categoryList: {
    marginTop: 16,
    gap: 8,
  },
  categoryItem: {
    backgroundColor: '#f9fafb',
    borderRadius: 12,
    padding: 12,
  },
  categoryItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryItemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  categoryColorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  categoryItemName: {
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  categoryItemValue: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#1f2937',
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    backgroundColor: '#e5e7eb',
    borderRadius: 4,
    marginBottom: 4,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  categoryPercentage: {
    fontSize: 12,
    color: '#6b7280',
  },
  chartRow: {
    marginBottom: 16,
  },
  chartLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#10b981',
    marginBottom: 8,
  },
});
