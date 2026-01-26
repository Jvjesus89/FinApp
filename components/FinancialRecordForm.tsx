import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownCircle, ArrowUpCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { CreditCard, FinancialRecord } from '../types/transaction';

interface FinancialRecordFormProps {
    visible: boolean;
    onClose: () => void;
    onSave: (record: Omit<FinancialRecord, 'id'>) => void;
    creditCards: CreditCard[];
}

const categories = {
    entrada: ['Salário', 'Freelance', 'Investimentos', 'Outros'],
    saida: ['Alimentação', 'Transporte', 'Aluguel', 'Contas', 'Lazer', 'Saúde', 'Educação', 'Cartão', 'Outros']
};

export function FinancialRecordForm({ visible, onClose, onSave, creditCards }: FinancialRecordFormProps) {
    const [type, setType] = useState<'entrada' | 'saida'>('saida');
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [category, setCategory] = useState('');
    const [date, setDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [isPaid, setIsPaid] = useState(false);
    const [isRecurring, setIsRecurring] = useState(false);
    const [cardId, setCardId] = useState<string | undefined>(undefined);

    const resetForm = () => {
        setType('saida');
        setDescription('');
        setAmount('');
        setCategory('');
        setDate(new Date());
        setIsPaid(false);
        setIsRecurring(false);
        setCardId(undefined);
    };

    const calculateNextDueDate = (day: number) => {
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth();

        let dueDate = new Date(currentYear, currentMonth, day);

        if (dueDate < today) {
            dueDate = new Date(currentYear, currentMonth + 1, day);
        }

        return dueDate;
    };

    const handleCardSelection = (card?: CreditCard) => {
        if (card) {
            setCardId(card.id);
            setDescription(card.name);
            setDate(calculateNextDueDate(card.dueDay));
            setCategory('Cartão');
        } else {
            setCardId(undefined);
            setDescription('');
            setDate(new Date());
            setCategory('');
        }
    };

    const handleSave = () => {
        if (!description.trim()) {
            Alert.alert('Erro', 'Digite a descrição');
            return;
        }

        const amountNum = parseFloat(amount);
        if (!amount || isNaN(amountNum) || amountNum <= 0) {
            Alert.alert('Erro', 'Digite um valor válido');
            return;
        }

        if (!category) {
            Alert.alert('Erro', 'Selecione uma categoria');
            return;
        }

        const dateStr = date.toISOString().split('T')[0];

        onSave({
            type,
            description,
            amount: amountNum,
            category,
            date: dateStr,
            isPaid: type === 'entrada' ? true : isPaid, // Default incomes to 'received' if hiding the option
            isRecurring: type === 'entrada' ? isRecurring : false,
            cardId,
        });

        resetForm();
        onClose();
    };

    const formatDateForDisplay = (date: Date) => {
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={onClose}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.modalOverlay}
            >
                <View style={styles.modalContent}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Text style={styles.modalTitle}>Nova Movimentação</Text>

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
                                activeOpacity={0.7}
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
                                    <View style={styles.typeButtonContent}>
                                        <ArrowUpCircle size={24} color="#4b5563" />
                                        <Text style={styles.typeButtonText}>Entrada</Text>
                                    </View>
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
                                activeOpacity={0.7}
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
                                    <View style={styles.typeButtonContent}>
                                        <ArrowDownCircle size={24} color="#4b5563" />
                                        <Text style={styles.typeButtonText}>Saída</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>

                        {/* Description */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Descrição</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Ex: Conta de luz"
                                value={description}
                                onChangeText={setDescription}
                                placeholderTextColor="#9ca3af"
                            />
                        </View>

                        {/* Amount */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Valor</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="0.00"
                                value={amount}
                                onChangeText={setAmount}
                                keyboardType="decimal-pad"
                                placeholderTextColor="#9ca3af"
                            />
                        </View>

                        {/* Date */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Data {type === 'saida' ? 'de Vencimento' : ''}</Text>
                            <TouchableOpacity
                                style={[styles.input, cardId && styles.inputDisabled]}
                                onPress={() => !cardId && setShowDatePicker(true)}
                                activeOpacity={cardId ? 1 : 0.7}
                            >
                                <Text style={[styles.dateText, cardId && styles.dateTextDisabled]}>
                                    {formatDateForDisplay(date)}
                                </Text>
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

                        {/* Category */}
                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Categoria</Text>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                contentContainerStyle={styles.categoryContainer}
                            >
                                {categories[type].map((cat) => (
                                    <TouchableOpacity
                                        key={cat}
                                        style={[
                                            styles.categoryButton,
                                            category === cat && styles.categoryButtonActive
                                        ]}
                                        onPress={() => setCategory(cat)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[
                                            styles.categoryButtonText,
                                            category === cat && styles.categoryButtonTextActive
                                        ]}>
                                            {cat}
                                        </Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>

                        {/* Credit Card Selection (only for saida) */}
                        {type === 'saida' && creditCards.length > 0 && (
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Cartão de Crédito (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                                    <TouchableOpacity
                                        style={[
                                            styles.cardChip,
                                            !cardId && styles.cardChipActive
                                        ]}
                                        onPress={() => handleCardSelection(undefined)}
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
                                            onPress={() => handleCardSelection(card)}
                                            activeOpacity={0.7}
                                        >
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

                        {/* Paid Status */}
                        <TouchableOpacity
                            style={styles.paidContainer}
                            onPress={() => type === 'entrada' ? setIsRecurring(!isRecurring) : setIsPaid(!isPaid)}
                            activeOpacity={0.7}
                        >
                            <View style={[
                                styles.checkbox,
                                (type === 'entrada' ? isRecurring : isPaid) && styles.checkboxChecked
                            ]}>
                                {(type === 'entrada' ? isRecurring : isPaid) && <View style={styles.checkboxInner} />}
                            </View>
                            <Text style={styles.paidLabel}>
                                {type === 'entrada' ? 'Recorrente' : 'Já pago'}
                            </Text>
                        </TouchableOpacity>

                        {/* Buttons */}
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => {
                                    resetForm();
                                    onClose();
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.cancelButtonText}>Cancelar</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.saveButton]}
                                onPress={handleSave}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.saveButtonText}>Salvar</Text>
                            </TouchableOpacity>
                        </View>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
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
        marginBottom: 20,
        textAlign: 'center',
    },
    typeContainer: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    typeButton: {
        flex: 1,
        borderRadius: 12,
        backgroundColor: '#f3f4f6',
        overflow: 'hidden',
    },
    typeButtonActive: {
        // Active state specific styles if needed
    },
    typeButtonGradient: {
        width: '100%',
        padding: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    typeButtonContent: {
        width: '100%',
        padding: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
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
        marginBottom: 16,
    },
    inputLabel: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
        marginBottom: 8,
    },
    input: {
        borderWidth: 1,
        borderColor: '#e5e7eb',
        borderRadius: 12,
        padding: 16,
        fontSize: 16,
        color: '#1f2937',
        backgroundColor: '#f9fafb',
    },
    inputDisabled: {
        backgroundColor: '#f3f4f6',
        borderColor: '#e5e7eb',
    },
    dateText: {
        fontSize: 16,
        color: '#1f2937',
    },
    dateTextDisabled: {
        color: '#9ca3af',
    },
    categoryContainer: {
        flexDirection: 'row',
        gap: 8,
    },
    categoryButton: {
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        backgroundColor: '#f3f4f6',
    },
    categoryButtonActive: {
        backgroundColor: '#8262F4',
    },
    categoryButtonText: {
        fontSize: 14,
        color: '#374151',
    },
    categoryButtonTextActive: {
        color: '#fff',
    },
    cardChip: {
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
    paidContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 12,
        backgroundColor: '#f0fdf4',
        borderRadius: 8,
        borderWidth: 1,
        borderColor: '#86efac',
        marginBottom: 16,
    },
    checkbox: {
        width: 20,
        height: 20,
        borderRadius: 4,
        borderWidth: 2,
        borderColor: '#10b981',
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkboxChecked: {
        backgroundColor: '#10b981',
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
        color: '#374151',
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
    cancelButton: {
        backgroundColor: '#f3f4f6',
    },
    cancelButtonText: {
        color: '#374151',
        fontSize: 16,
        fontWeight: '600',
    },
    saveButton: {
        backgroundColor: '#8262F4',
    },
    saveButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
    },
});
