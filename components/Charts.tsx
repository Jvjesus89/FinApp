import { TrendingUp } from 'lucide-react-native';
import { Dimensions, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LineChart, PieChart } from 'react-native-chart-kit';
import { useTheme } from '../constants/theme';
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
  const theme = useTheme();

  const monthlyTransactions = transactions.filter(t => {
    const [year, month] = t.date.split('-').map(Number);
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
    legendFontColor: theme.legendFontColor,
    legendFontSize: 12,
  }));

  const chartConfig = {
    backgroundColor: theme.chartBg,
    backgroundGradientFrom: theme.chartBg,
    backgroundGradientTo: theme.chartBg,
    decimalPlaces: 2,
    color: (opacity = 1) => `rgba(16, 185, 129, ${opacity})`,
    labelColor: theme.chartLabelColor,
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
      <View style={[styles.chartCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
        <View style={styles.chartHeader}>
          <View style={[styles.chartIconContainer, { backgroundColor: theme.chartIconBg }]}>
            <TrendingUp size={20} color="#2563eb" />
          </View>
          <Text style={[styles.chartTitle, { color: theme.text }]}>Tendência Mensal</Text>
        </View>
        {monthlyTrend.length > 0 && monthlyTrend.some(item => item.Entradas > 0 || item.Saídas > 0) ? (
          <View>
            <View style={styles.chartRow}>
              <Text style={[styles.chartLabel, { color: theme.success }]}>Entradas</Text>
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
              <Text style={[styles.chartLabel, { color: theme.danger }]}>Saídas</Text>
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
            <Text style={[styles.emptyChartText, { color: theme.textMuted }]}>Sem dados para exibir</Text>
          </View>
        )}
      </View>

      {/* Category Distribution */}
      <View style={[styles.chartCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
        <Text style={[styles.chartTitle, { color: theme.text }]}>Gastos por Categoria</Text>
        <Text style={[styles.chartSubtitle, { color: theme.textTertiary }]}>Mês Atual</Text>

        {categoryData.length === 0 ? (
          <View style={styles.emptyChart}>
            <Text style={[styles.emptyChartText, { color: theme.textMuted }]}>Nenhuma despesa registrada este mês</Text>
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
                  <View key={item.name} style={[styles.categoryItem, { backgroundColor: theme.backgroundSecondary }]}>
                    <View style={styles.categoryItemHeader}>
                      <View style={styles.categoryItemLeft}>
                        <View
                          style={[
                            styles.categoryColorDot,
                            { backgroundColor: COLORS[index % COLORS.length] }
                          ]}
                        />
                        <Text style={[styles.categoryItemName, { color: theme.textSecondary }]}>{item.name}</Text>
                      </View>
                      <Text style={[styles.categoryItemValue, { color: theme.text }]}>
                        R$ {item.value.toFixed(2)}
                      </Text>
                    </View>
                    <View style={[styles.progressBarContainer, { backgroundColor: theme.progressBarBg }]}>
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
                    <Text style={[styles.categoryPercentage, { color: theme.textTertiary }]}>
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
    borderRadius: 24,
    padding: 20,
    marginBottom: 16,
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
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartTitle: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  chartSubtitle: {
    fontSize: 14,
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
  },
  categoryList: {
    marginTop: 16,
    gap: 8,
  },
  categoryItem: {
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
  },
  categoryItemValue: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  progressBarContainer: {
    width: '100%',
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
  },
  categoryPercentage: {
    fontSize: 12,
  },
  chartRow: {
    marginBottom: 16,
  },
  chartLabel: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },
});
