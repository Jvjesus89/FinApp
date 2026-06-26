import DateTimePicker from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowDownCircle, ArrowUpCircle } from 'lucide-react-native';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../constants/theme';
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
    const [installments, setInstallments] = useState('1');
    const theme = useTheme();

    const resetForm = () => {
        setType('saida');
        setDescription('');
        setAmount('');
        setCategory('');
        setDate(new Date());
        setIsPaid(false);
        setIsRecurring(false);
        setCardId(undefined);
        setInstallments('1');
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

        const numInstallments = parseInt(installments) || 1;
        if (type === 'saida' && numInstallments > 1) {
            const [year, month, day] = dateStr.split('-').map(Number);
            for (let i = 1; i <= numInstallments; i++) {
                const instDate = new Date(year, (month - 1) + (i - 1), day);
                const instDateStr = instDate.toISOString().split('T')[0];
                onSave({
                    type,
                    description: `${description} (${i}/${numInstallments})`,
                    amount: amountNum,
                    category,
                    date: instDateStr,
                    isPaid: isPaid,
                    isRecurring: isRecurring,
                    cardId,
                });
            }
        } else {
            onSave({
                type,
                description,
                amount: amountNum,
                category,
                date: dateStr,
                isPaid: type === 'entrada' ? true : isPaid,
                isRecurring: isRecurring,
                cardId,
            });
        }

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
                style={[styles.modalOverlay, { backgroundColor: theme.modalOverlay }]}
            >
                <View style={[styles.modalContent, { backgroundColor: theme.modalBg }]}>
                    <ScrollView showsVerticalScrollIndicator={false}>
                        <Text style={[styles.modalTitle, { color: theme.text }]}>Nova Movimentação</Text>

                        {/* Type Selection */}
                        <View style={styles.typeContainer}>
                            <TouchableOpacity
                                style={[
                                    styles.typeButton,
                                    { backgroundColor: theme.backgroundTertiary },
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
                                        <ArrowUpCircle size={24} color={theme.textSecondary} />
                                        <Text style={[styles.typeButtonText, { color: theme.textSecondary }]}>Entrada</Text>
                                    </View>
                                )}
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[
                                    styles.typeButton,
                                    { backgroundColor: theme.backgroundTertiary },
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
                                        <ArrowDownCircle size={24} color={theme.textSecondary} />
                                        <Text style={[styles.typeButtonText, { color: theme.textSecondary }]}>Saída</Text>
                                    </View>
                                )}
                            </TouchableOpacity>
                        </View>

                        {/* Description */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Descrição</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                                placeholder="Ex: Conta de luz"
                                value={description}
                                onChangeText={setDescription}
                                placeholderTextColor={theme.textMuted}
                            />
                        </View>

                        {/* Amount */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Valor</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                                placeholder="0.00"
                                value={amount}
                                onChangeText={setAmount}
                                keyboardType="decimal-pad"
                                placeholderTextColor={theme.textMuted}
                            />
                        </View>

                        {/* Date */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Data {type === 'saida' ? 'de Vencimento' : ''}</Text>
                            <TouchableOpacity
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }, cardId && { opacity: 0.6 }]}
                                onPress={() => !cardId && setShowDatePicker(true)}
                                activeOpacity={cardId ? 1 : 0.7}
                            >
                                <Text style={[styles.dateText, { color: cardId ? theme.textMuted : theme.inputText }]}>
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

                        {/* Installments (only for saida/expense) */}
                        {type === 'saida' && (
                            <View style={styles.inputGroup}>
                                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Número de Parcelas (Opcional)</Text>
                                <TextInput
                                    style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                                    placeholder="Ex: 1"
                                    value={installments}
                                    onChangeText={setInstallments}
                                    keyboardType="number-pad"
                                    placeholderTextColor={theme.textMuted}
                                />
                            </View>
                        )}

                        {/* Category */}
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Categoria</Text>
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
                                            { backgroundColor: category === cat ? theme.primary : theme.backgroundTertiary }
                                        ]}
                                        onPress={() => setCategory(cat)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[
                                            styles.categoryButtonText,
                                            { color: category === cat ? '#fff' : theme.textSecondary }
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
                                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Cartão de Crédito (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                                    <TouchableOpacity
                                        style={[
                                            styles.cardChip,
                                            { backgroundColor: !cardId ? theme.primary : theme.backgroundTertiary }
                                        ]}
                                        onPress={() => handleCardSelection(undefined)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[
                                            styles.cardChipText,
                                            { color: !cardId ? '#fff' : theme.textSecondary }
                                        ]}>
                                            Nenhum
                                        </Text>
                                    </TouchableOpacity>
                                    {creditCards.map((card) => (
                                        <TouchableOpacity
                                            key={card.id}
                                            style={[
                                                styles.cardChip,
                                                { backgroundColor: cardId === card.id ? theme.primary : theme.backgroundTertiary }
                                            ]}
                                            onPress={() => handleCardSelection(card)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[
                                                styles.cardChipText,
                                                { color: cardId === card.id ? '#fff' : theme.textSecondary }
                                            ]}>
                                                {card.name}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        {/* Status Checkboxes */}
                        <View style={{ gap: 8, marginBottom: 16 }}>
                            {type === 'saida' && (
                                <TouchableOpacity
                                    style={[styles.paidContainer, { backgroundColor: theme.paidBg, borderColor: theme.paidBorder, marginBottom: 0 }]}
                                    onPress={() => setIsPaid(!isPaid)}
                                    activeOpacity={0.7}
                                >
                                    <View style={[
                                        styles.checkbox,
                                        { borderColor: theme.success },
                                        isPaid && { backgroundColor: theme.success }
                                    ]}>
                                        {isPaid && <View style={styles.checkboxInner} />}
                                    </View>
                                    <Text style={[styles.paidLabel, { color: theme.textSecondary }]}>
                                        Já pago
                                    </Text>
                                </TouchableOpacity>
                            )}

                            <TouchableOpacity
                                style={[styles.paidContainer, { backgroundColor: theme.recurringBg, borderColor: theme.recurringBorder, marginBottom: 0 }]}
                                onPress={() => setIsRecurring(!isRecurring)}
                                activeOpacity={0.7}
                            >
                                <View style={[
                                    styles.checkbox,
                                    { borderColor: theme.warning },
                                    isRecurring && { backgroundColor: theme.warning }
                                ]}>
                                    {isRecurring && <View style={styles.checkboxInner} />}
                                </View>
                                <Text style={[styles.paidLabel, { color: theme.textSecondary }]}>
                                    Recorrente
                                </Text>
                            </TouchableOpacity>
                        </View>

                        {/* Buttons */}
                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, { backgroundColor: theme.cancelBtnBg }]}
                                onPress={() => {
                                    resetForm();
                                    onClose();
                                }}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.cancelButtonText, { color: theme.cancelBtnText }]}>Cancelar</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.modalButton, { backgroundColor: theme.primary }]}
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
    typeContainer: {
        flexDirection: 'row',
        gap: 12,
        marginBottom: 16,
    },
    typeButton: {
        flex: 1,
        borderRadius: 12,
        overflow: 'hidden',
    },
    typeButtonActive: {
        // Active state handled by gradient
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
});
