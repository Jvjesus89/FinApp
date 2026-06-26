import AsyncStorage from '@react-native-async-storage/async-storage';
import { LinearGradient } from 'expo-linear-gradient';
import * as NavigationBar from 'expo-navigation-bar';
import { StatusBar } from 'expo-status-bar';
import { CreditCard, FileText, Home, List, PlusCircle } from 'lucide-react-native';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, Text, TouchableOpacity, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Charts } from './components/Charts';
import { CreditCardManager } from './components/CreditCardManager';
import { Dashboard } from './components/Dashboard';
import { FinancialRecordForm } from './components/FinancialRecordForm';
import { LoginScreen } from './components/LoginScreen';
import { PaymentManager } from './components/PaymentManager';
import { TransactionList } from './components/TransactionList';
import { useTheme } from './constants/theme';
import { databaseService, initDatabase } from './services/database';
import { notificationService } from './services/notifications';
import { Account, CreditCard as CreditCardType, Payment, Transaction, View as ViewType } from './types/transaction';

export default function App() {
  const [currentUser, setCurrentUser] = useState<string | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [creditCards, setCreditCards] = useState<CreditCardType[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [currentView, setCurrentView] = useState<ViewType>('dashboard');
  const [showAddModal, setShowAddModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const theme = useTheme();
  const colorScheme = useColorScheme();

  useEffect(() => {
    const setup = async () => {
      await initDatabase();
      await loadUser();

      // Configure fullscreen for Android
      if (Platform.OS === 'android') {
        await NavigationBar.setVisibilityAsync('hidden');
        await NavigationBar.setBehaviorAsync('overlay-swipe');
      }
    };
    setup();

    // Notification Initial Setup
    notificationService.setupLocalNotifications().then(granted => {
      if (!granted) {
        console.log('Notification permissions not granted or not supported');
      }
    }).catch(err => console.log('Notification setup failed:', err));
  }, []);

  useEffect(() => {
    if (currentUser) {
      loadTransactions();
      loadCreditCards();
      loadPayments();
      loadAccounts();
    }
  }, [currentUser]);

  const loadUser = async () => {
    try {
      const user = await AsyncStorage.getItem('currentUser');
      if (user) {
        setCurrentUser(user);
      }
    } catch (error) {
      console.error('Erro ao carregar usuário:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const loadTransactions = async () => {
    if (!currentUser) return;
    try {
      // First, create recurring transactions if needed
      await databaseService.processRecurringTransactions(currentUser);

      const data = await databaseService.getTransactions(currentUser);
      setTransactions(data);
    } catch (error) {
      console.error('Erro ao carregar transações:', error);
    }
  };

  const loadCreditCards = async () => {
    if (!currentUser) return;
    try {
      const data = await databaseService.getCreditCards(currentUser);
      setCreditCards(data as CreditCardType[]);
    } catch (error) {
      console.error('Erro ao carregar cartões:', error);
    }
  };

  const loadPayments = async () => {
    if (!currentUser) return;
    try {
      const data = await databaseService.getPayments(currentUser);
      setPayments(data as Payment[]);
    } catch (error) {
      console.error('Erro ao carregar pagamentos:', error);
    }
  };

  const loadAccounts = async () => {
    if (!currentUser) return;
    try {
      const data = await databaseService.getAccounts(currentUser);
      setAccounts(data as Account[]);
    } catch (error) {
      console.error('Erro ao carregar contas:', error);
    }
  };

  const handleLogin = async (username: string) => {
    try {
      setCurrentUser(username);
      await AsyncStorage.setItem('currentUser', username);
    } catch (error) {
      console.error('Erro ao fazer login:', error);
    }
  };

  const handleLogout = async () => {
    try {
      setCurrentUser(null);
      await AsyncStorage.removeItem('currentUser');
      setTransactions([]);
      setCurrentView('dashboard');
    } catch (error) {
      console.error('Erro ao fazer logout:', error);
    }
  };

  const addTransaction = async (transaction: Omit<Transaction, 'id'>) => {
    if (!currentUser) return;
    const newTransaction: Transaction = {
      ...transaction,
      id: Date.now().toString() + Math.random().toString().slice(2, 8),
      isPaid: transaction.isPaid !== undefined ? transaction.isPaid : true, // Default to paid for regular transactions
    };

    try {
      await databaseService.addTransaction(newTransaction, currentUser);
      setTransactions([newTransaction, ...transactions]);

      // Also update payments if it's an expense (saida)
      if (newTransaction.type === 'saida') {
        const newPayment = { ...newTransaction, isPaid: newTransaction.isPaid || false };
        setPayments([newPayment, ...payments]);

        // Schedule notification for unpaid expense
        if (!newTransaction.isPaid) {
          const [year, month, day] = newTransaction.date.split('-').map(Number);
          const dueDate = new Date(year, month - 1, day);
          dueDate.setHours(9, 0, 0, 0); // Alert at 9 AM

          await notificationService.scheduleNotification(
            'Conta próxima do vencimento',
            `A conta "${newTransaction.description}" vence hoje/amanhã!`,
            dueDate,
            newTransaction.id
          );
        }
      }

      setCurrentView('dashboard');
    } catch (error) {
      console.error('Erro ao adicionar transação:', error);
    }
  };

  const deleteTransaction = async (id: string) => {
    if (!currentUser) return;
    try {
      await databaseService.deleteTransaction(id, currentUser);
      setTransactions(transactions.filter(t => t.id !== id));
      setPayments(payments.filter(p => p.id !== id));
      await notificationService.cancelNotification(id);
    } catch (error) {
      console.error('Erro ao excluir transação:', error);
    }
  };

  const updateTransaction = async (transaction: Transaction) => {
    if (!currentUser) return;
    try {
      await databaseService.updateTransaction(transaction, currentUser);
      setTransactions(transactions.map(t => t.id === transaction.id ? transaction : t));
      // Also update payments if it's a saida
      if (transaction.type === 'saida') {
        setPayments(payments.map(p => p.id === transaction.id ? transaction : p));
      }
    } catch (error) {
      console.error('Erro ao atualizar transação:', error);
    }
  };

  // Credit Card handlers
  const addCreditCard = async (card: Omit<CreditCardType, 'id'>) => {
    if (!currentUser) return;
    const newCard: CreditCardType = {
      ...card,
      id: Date.now().toString(),
    };
    try {
      await databaseService.addCreditCard(newCard, currentUser);
      setCreditCards([...creditCards, newCard]);
    } catch (error) {
      console.error('Erro ao adicionar cartão:', error);
    }
  };

  const updateCreditCard = async (card: CreditCardType) => {
    if (!currentUser) return;
    try {
      await databaseService.updateCreditCard(card, currentUser);
      setCreditCards(creditCards.map(c => c.id === card.id ? card : c));
    } catch (error) {
      console.error('Erro ao atualizar cartão:', error);
    }
  };

  const deleteCreditCard = async (id: string) => {
    if (!currentUser) return;
    try {
      await databaseService.deleteCreditCard(id, currentUser);
      setCreditCards(creditCards.filter(c => c.id !== id));
    } catch (error) {
      console.error('Erro ao excluir cartão:', error);
    }
  };

  // Payment handlers
  const addPayment = async (payment: Omit<Payment, 'id'>) => {
    if (!currentUser) return;
    const newPayment: Payment = {
      ...payment,
      id: Date.now().toString() + Math.random().toString().slice(2, 8),
    };
    try {
      await databaseService.addPayment(newPayment, currentUser);
      setPayments([...payments, newPayment]);

      // Schedule notification
      if (!newPayment.isPaid) {
        const [year, month, day] = newPayment.date.split('-').map(Number);
        const dueDate = new Date(year, month - 1, day);
        dueDate.setHours(9, 0, 0, 0);

        await notificationService.scheduleNotification(
          'Conta próxima do vencimento',
          `A conta "${newPayment.description}" vence hoje/amanhã!`,
          dueDate,
          newPayment.id
        );
      }
    } catch (error) {
      console.error('Erro ao adicionar pagamento:', error);
    }
  };

  const updatePayment = async (payment: Payment) => {
    if (!currentUser) return;
    try {
      await databaseService.updatePayment(payment, currentUser);
      setPayments(payments.map(p => p.id === payment.id ? payment : p));

      // Update notification
      if (payment.isPaid) {
        await notificationService.cancelNotification(payment.id);
      } else {
        const [year, month, day] = payment.date.split('-').map(Number);
        const dueDate = new Date(year, month - 1, day);
        dueDate.setHours(9, 0, 0, 0);

        await notificationService.scheduleNotification(
          'Conta próxima do vencimento',
          `A conta "${payment.description}" vence hoje/amanhã!`,
          dueDate,
          payment.id
        );
      }
    } catch (error) {
      console.error('Erro ao atualizar pagamento:', error);
    }
  };

  const deletePayment = async (id: string) => {
    if (!currentUser) return;
    try {
      await databaseService.deletePayment(id, currentUser);
      setPayments(payments.filter(p => p.id !== id));
      await notificationService.cancelNotification(id);
    } catch (error) {
      console.error('Erro ao excluir pagamento:', error);
    }
  };

  const togglePaymentStatus = async (id: string) => {
    if (!currentUser) return;
    try {
      await databaseService.togglePaymentStatus(id, currentUser);
      const updatedPayments = payments.map(p => {
        if (p.id === id) {
          const newStatus = !p.isPaid;
          // Handle notification based on new status
          if (newStatus) {
            notificationService.cancelNotification(id);
          } else {
            const [year, month, day] = p.date.split('-').map(Number);
            const dueDate = new Date(year, month - 1, day);
            dueDate.setHours(9, 0, 0, 0);
            notificationService.scheduleNotification(
              'Conta próxima do vencimento',
              `A conta "${p.description}" vence hoje/amanhã!`,
              dueDate,
              id
            );
          }
          return { ...p, isPaid: newStatus };
        }
        return p;
      });
      setPayments(updatedPayments);
    } catch (error) {
      console.error('Erro ao alterar status do pagamento:', error);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: theme.background }]}>
        <Text style={[styles.loadingText, { color: theme.textTertiary }]}>Carregando...</Text>
      </View>
    );
  }

  if (!currentUser) {
    return <LoginScreen onLogin={handleLogin} />;
  }

  const renderView = () => {
    switch (currentView) {
      case 'dashboard':
        return <Dashboard transactions={transactions} username={currentUser} />;
      case 'list':
        return <TransactionList transactions={transactions} onDelete={deleteTransaction} onEdit={updateTransaction} creditCards={creditCards} />;
      case 'charts':
        return <Charts transactions={transactions} />;
      case 'cards':
        return (
          <CreditCardManager
            cards={creditCards}
            accounts={accounts}
            onAdd={addCreditCard}
            onUpdate={updateCreditCard}
            onDelete={deleteCreditCard}
          />
        );
      case 'payments':
        return (
          <PaymentManager
            payments={payments}
            creditCards={creditCards}
            onAdd={addPayment}
            onUpdate={updatePayment}
            onDelete={deletePayment}
            onToggleStatus={togglePaymentStatus}
          />
        );
      default:
        return <Dashboard transactions={transactions} username={currentUser} />;
    }
  };

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: theme.background }]}>
      <StatusBar style={colorScheme === 'dark' ? 'light' : 'dark'} hidden={Platform.OS === 'android'} />
      <View style={[styles.gradient, { backgroundColor: theme.background }]}>
        {/* Content */}
        <View style={styles.content}>
          {renderView()}
        </View>

        {/* Bottom Navigation */}
        <View style={[styles.bottomNav, { backgroundColor: theme.navBg, borderTopColor: theme.navBorder }]}>
          <TouchableOpacity
            onPress={() => setCurrentView('dashboard')}
            style={styles.navButton}
            activeOpacity={0.7}
          >
            <Home size={24} color={currentView === 'dashboard' ? theme.primary : theme.navInactive} />
            <Text style={[
              styles.navLabel,
              { color: currentView === 'dashboard' ? theme.primary : theme.navInactive },
              currentView === 'dashboard' && styles.navLabelActive
            ]}>
              Início
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCurrentView('payments')}
            style={styles.navButton}
            activeOpacity={0.7}
          >
            <FileText size={24} color={currentView === 'payments' ? theme.primary : theme.navInactive} />
            <Text style={[
              styles.navLabel,
              { color: currentView === 'payments' ? theme.primary : theme.navInactive },
              currentView === 'payments' && styles.navLabelActive
            ]}>
              Pagamentos
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setShowAddModal(true)}
            style={styles.addButton}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#8262F4', '#6d48e5']}
              style={styles.addButtonGradient}
            >
              <PlusCircle size={32} color="#fff" />
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCurrentView('list')}
            style={styles.navButton}
            activeOpacity={0.7}
          >
            <List size={24} color={currentView === 'list' ? theme.primary : theme.navInactive} />
            <Text style={[
              styles.navLabel,
              { color: currentView === 'list' ? theme.primary : theme.navInactive },
              currentView === 'list' && styles.navLabelActive
            ]}>
              Transações
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setCurrentView('cards')}
            style={styles.navButton}
            activeOpacity={0.7}
          >
            <CreditCard size={24} color={currentView === 'cards' ? theme.primary : theme.navInactive} />
            <Text style={[
              styles.navLabel,
              { color: currentView === 'cards' ? theme.primary : theme.navInactive },
              currentView === 'cards' && styles.navLabelActive
            ]}>
              Cartões
            </Text>
          </TouchableOpacity>
        </View>

        {/* Financial Record Form Modal */}
        <FinancialRecordForm
          visible={showAddModal}
          onClose={() => setShowAddModal(false)}
          onSave={addTransaction}
          creditCards={creditCards}
        />
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  gradient: {
    flex: 1,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    fontSize: 16,
  },
  content: {
    flex: 1,
  },
  bottomNav: {
    flexDirection: 'row',
    borderTopWidth: 1,
    paddingTop: 8,
    paddingBottom: 8,
    paddingHorizontal: 8,
    alignItems: 'center',
    justifyContent: 'space-around',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 8,
  },
  navButton: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
    minWidth: 60,
  },
  navLabel: {
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  navLabelActive: {
    fontWeight: '600',
  },
  addButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginHorizontal: 8,
    marginTop: -28,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  addButtonGradient: {
    width: '100%',
    height: '100%',
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
