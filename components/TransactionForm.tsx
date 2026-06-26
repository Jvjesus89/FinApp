import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownCircle, ArrowUpCircle, Check, CreditCard } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CreditCard as CreditCardType, Transaction } from '../types/transaction';

interface TransactionFormProps {
  onAdd: (transaction: Omit<Transaction, 'id'>) => void;
  onCancel: () => void;
  creditCards: CreditCardType[];
}

const categories = {
  entrada: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
  saida: ['Alimentação', 'Transporte', 'Aluguel', 'Contas', 'Lazer', 'Saúde', 'Educação', 'Outros']
};

export function TransactionForm({ onAdd, onCancel, creditCards }: TransactionFormProps) {
  const [type, setType] = useState<'entrada' | 'saida'>('saida');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [date, setDate] = useState(new Date());
  const [isRecurring, setIsRecurring] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [cardId, setCardId] = useState<string | undefined>(undefined);

  const handleSubmit = () => {
    if (!description || !amount || !category) {
      Alert.alert('Erro', 'Por favor, preencha todos os campos');
      return;
    }

    onAdd({
      type,
      description,
      amount: parseFloat(amount),
      category,
      date: date.toISOString().split('T')[0],
      isRecurring,
      cardId,
      isPaid: true,
    });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.formCard}>
        <Text style={styles.title}>Nova Transação</Text>

        {/* Type Selection */}
        <View style={styles.typeContainer}>
          <TouchableOpacity
            style={[
              styles.typeButton,
              type === 'entrada' && styles.typeButtonActive
            ]}
            onPress={() => {
              setType('entrada');
              setCategory('');
            }}
            activeOpacity={0.8}
          >
            {type === 'entrada' ? (
              <LinearGradient
                colors={['#10b981', '#059669']}
                style={styles.typeButtonGradient}
              >
                <ArrowUpCircle size={24} color="#fff" />
                <Text style={styles.typeButtonTextActive}>Entrada</Text>
              </LinearGradient>
            ) : (
              <>
                <ArrowUpCircle size={24} color="#4b5563" />
                <Text style={styles.typeButtonText}>Entrada</Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              styles.typeButton,
              type === 'saida' && styles.typeButtonActive
            ]}
            onPress={() => {
              setType('saida');
              setCategory('');
            }}
            activeOpacity={0.8}
          >
            {type === 'saida' ? (
              <LinearGradient
                colors={['#ef4444', '#dc2626']}
                style={styles.typeButtonGradient}
              >
                <ArrowDownCircle size={24} color="#fff" />
                <Text style={styles.typeButtonTextActive}>Saída</Text>
              </LinearGradient>
            ) : (
              <>
                <ArrowDownCircle size={24} color="#4b5563" />
                <Text style={styles.typeButtonText}>Saída</Text>
              </>
            )}
          </TouchableOpacity>
        </View>

        {/* Amount */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Valor</Text>
          <View style={styles.amountContainer}>
            <Text style={styles.currencySymbol}>R$</Text>
            <TextInput
              style={styles.amountInput}
              value={amount}
              onChangeText={setAmount}
              placeholder="0,00"
              placeholderTextColor="#9ca3af"
              keyboardType="decimal-pad"
            />
          </View>
        </View>

        {/* Description */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Descrição</Text>
          <TextInput
            style={styles.input}
            value={description}
            onChangeText={setDescription}
            placeholder="Ex: Conta de luz"
            placeholderTextColor="#9ca3af"
          />
        </View>

        {/* Category */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Categoria</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
            {categories[type].map(cat => (
              <TouchableOpacity
                key={cat}
                style={[
                  styles.categoryChip,
                  category === cat && styles.categoryChipActive
                ]}
                onPress={() => setCategory(cat)}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.categoryChipText,
                  category === cat && styles.categoryChipTextActive
                ]}>
                  {cat}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Date */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Data</Text>
          <TouchableOpacity
            style={styles.dateButton}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Text style={styles.dateButtonText}>{formatDate(date)}</Text>
          </TouchableOpacity>
          {showDatePicker && (
            <DateTimePicker
              value={date}
              mode="date"
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={(event, selectedDate) => {
                setShowDatePicker(Platform.OS === 'ios');
                if (selectedDate) {
                  setDate(selectedDate);
                }
              }}
            />
          )}
        </View>

        {/* Credit Card Selection (only for saida/expenses) */}
        {type === 'saida' && creditCards.length > 0 && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Cartão de Crédito (Opcional)</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll}>
              <TouchableOpacity
                style={[
                  styles.cardChip,
                  !cardId && styles.cardChipActive
                ]}
                onPress={() => setCardId(undefined)}
                activeOpacity={0.7}
              >
                <Text style={[
                  styles.cardChipText,
                  !cardId && styles.cardChipTextActive
                ]}>
                  Nenhum
                </Text>
              </TouchableOpacity>
              {creditCards.map((card) => (
                <TouchableOpacity
                  key={card.id}
                  style={[
                    styles.cardChip,
                    cardId === card.id && styles.cardChipActive
                  ]}
                  onPress={() => setCardId(card.id)}
                  activeOpacity={0.7}
                >
                  <CreditCard size={14} color={cardId === card.id ? '#fff' : '#4b5563'} />
                  <Text style={[
                    styles.cardChipText,
                    cardId === card.id && styles.cardChipTextActive
                  ]}>
                    {card.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Recurring Checkbox */}
        <TouchableOpacity
          style={styles.recurringContainer}
          onPress={() => setIsRecurring(!isRecurring)}
          activeOpacity={0.7}
        >
          <View style={[
            styles.checkbox,
            isRecurring && styles.checkboxChecked
          ]}>
            {isRecurring && <View style={styles.checkboxInner} />}
          </View>
          <Text style={styles.recurringLabel}>
            Transação recorrente (Ex: {type === 'entrada' ? 'salário, aluguel recebido' : 'aluguel, conta mensal'})
          </Text>
        </TouchableOpacity>

        {/* Buttons */}
        <View style={styles.buttonContainer}>
          <TouchableOpacity
            style={styles.cancelButton}
            onPress={onCancel}
            activeOpacity={0.7}
          >
            <Text style={styles.cancelButtonText}>Cancelar</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.submitButton}
            onPress={handleSubmit}
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={['#8262F4', '#6d48e5']}
              style={styles.buttonGradient}
            >
              <Check size={20} color="#fff" />
              <Text style={styles.submitButtonText}>Adicionar</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </ScrollView>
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
  formCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  title: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#1f2937',
    marginBottom: 24,
    textAlign: 'center',
  },
  typeContainer: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 20,
  },
  typeButton: {
    flex: 1,
    padding: 16,
    borderRadius: 12,
    backgroundColor: '#f3f4f6',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  typeButtonActive: {
    overflow: 'hidden',
  },
  typeButtonGradient: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    position: 'absolute',
  },
  typeButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#4b5563',
  },
  typeButtonTextActive: {
    fontSize: 14,
    fontWeight: '600',
    color: '#fff',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  amountContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    paddingLeft: 16,
  },
  currencySymbol: {
    fontSize: 18,
    fontWeight: '600',
    color: '#6b7280',
    marginRight: 8,
  },
  amountInput: {
    flex: 1,
    padding: 12,
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  input: {
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
    fontSize: 16,
    color: '#1f2937',
  },
  categoryScroll: {
    marginTop: 8,
  },
  categoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
  },
  categoryChipActive: {
    backgroundColor: '#2563eb',
  },
  categoryChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4b5563',
  },
  categoryChipTextActive: {
    color: '#fff',
  },
  cardChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#f3f4f6',
    marginRight: 8,
  },
  cardChipActive: {
    backgroundColor: '#8262F4',
  },
  cardChipText: {
    fontSize: 14,
    fontWeight: '500',
    color: '#4b5563',
  },
  cardChipTextActive: {
    color: '#fff',
  },
  dateButton: {
    borderWidth: 2,
    borderColor: '#e5e7eb',
    borderRadius: 12,
    padding: 12,
  },
  dateButtonText: {
    fontSize: 16,
    color: '#1f2937',
  },
  recurringContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    backgroundColor: '#fff7ed',
    borderRadius: 12,
    borderWidth: 2,
    borderColor: '#fed7aa',
    marginBottom: 20,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#f97316',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxChecked: {
    backgroundColor: '#f97316',
  },
  checkboxInner: {
    width: 12,
    height: 12,
    borderRadius: 2,
    borderColor: '#8262F4',
    backgroundColor: '#f5f3ff',
  },
  recurringLabel: {
    flex: 1,
    fontSize: 14,
    fontWeight: '500',
    color: '#374151',
  },
  buttonContainer: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  cancelButton: {
    flex: 1,
    backgroundColor: '#f3f4f6',
    padding: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  cancelButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#374151',
  },
  submitButton: {
    flex: 1,
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 12,
    gap: 8,
  },
  submitButtonText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
});
