import DateTimePicker from '@react-native-community/datetimepicker';
import { AlertCircle, CheckCircle, ChevronDown, Circle, Edit3, FileText, Trash2 } from 'lucide-react-native';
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
import { CreditCard, Payment } from '../types/transaction';

interface PaymentManagerProps {
    payments: Payment[];
    creditCards: CreditCard[];
    onAdd: (payment: Omit<Payment, 'id'>) => void;
    onUpdate: (payment: Payment) => void;
    onDelete: (id: string) => void;
    onToggleStatus: (id: string) => void;
}

const categories = [
    'Aluguel',
    'Contas',
    'Alimentação',
    'Transporte',
    'Saúde',
    'Educação',
    'Outros',
];

const months = [
    'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export function PaymentManager({ payments, creditCards, onAdd, onUpdate, onDelete, onToggleStatus }: PaymentManagerProps) {
    const [filter, setFilter] = useState<'all' | 'paid' | 'unpaid'>('all');
    const [modalVisible, setModalVisible] = useState(false);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
    const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
    const [monthPickerVisible, setMonthPickerVisible] = useState(false);
    const [editingPayment, setEditingPayment] = useState<Payment | null>(null);
    const [description, setDescription] = useState('');
    const [amount, setAmount] = useState('');
    const [dueDate, setDueDate] = useState(new Date());
    const [showDatePicker, setShowDatePicker] = useState(false);
    const [category, setCategory] = useState(categories[0]);
    const [cardId, setCardId] = useState<string | undefined>(undefined);
    const [isRecurring, setIsRecurring] = useState(false);
    const [installments, setInstallments] = useState('1');
    const theme = useTheme();

    const filteredPayments = useMemo(() => {
        let filtered = payments.filter(p => {
            const [year, month] = p.date.split('-').map(Number);
            return (month - 1) === selectedMonth && year === selectedYear;
        });

        if (filter === 'paid') {
            filtered = filtered.filter(p => p.isPaid);
        } else if (filter === 'unpaid') {
            filtered = filtered.filter(p => !p.isPaid);
        }
        return filtered.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    }, [payments, filter, selectedMonth, selectedYear]);

    const handleMonthSelect = (month: number, year: number) => {
        setSelectedMonth(month);
        setSelectedYear(year);
        setMonthPickerVisible(false);
    };

    const handleOpenModal = (payment?: Payment) => {
        if (payment) {
            setEditingPayment(payment);
            setDescription(payment.description);
            setAmount(payment.amount.toString());
            setDueDate(new Date(payment.date));
            setCategory(payment.category);
            setCardId(payment.cardId);
            setIsRecurring(payment.isRecurring || false);
            setInstallments('1');
        } else {
            setEditingPayment(null);
            setDescription('');
            setAmount('');
            setDueDate(new Date());
            setCategory(categories[0]);
            setCardId(undefined);
            setIsRecurring(false);
            setInstallments('1');
        }
        setModalVisible(true);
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

        const dueDateStr = dueDate.toISOString().split('T')[0];

        if (editingPayment) {
            onUpdate({
                ...editingPayment,
                description,
                amount: amountNum,
                date: dueDateStr,
                category,
                cardId,
                isRecurring: isRecurring,
            });
        } else {
            const numInstallments = parseInt(installments) || 1;
            if (numInstallments > 1) {
                const [year, month, day] = dueDateStr.split('-').map(Number);
                for (let i = 1; i <= numInstallments; i++) {
                    const instDate = new Date(year, (month - 1) + (i - 1), day);
                    const instDateStr = instDate.toISOString().split('T')[0];
                    onAdd({
                        description: `${description} (${i}/${numInstallments})`,
                        amount: amountNum,
                        date: instDateStr,
                        category,
                        cardId,
                        type: 'saida',
                        isPaid: false,
                        isRecurring: isRecurring,
                    });
                }
            } else {
                onAdd({
                    description,
                    amount: amountNum,
                    date: dueDateStr,
                    category,
                    cardId,
                    type: 'saida',
                    isPaid: false,
                    isRecurring: isRecurring,
                });
            }
        }

        setModalVisible(false);
        resetForm();
    };

    const resetForm = () => {
        setDescription('');
        setAmount('');
        setDueDate(new Date());
        setCategory(categories[0]);
        setCardId(undefined);
        setEditingPayment(null);
        setIsRecurring(false);
        setInstallments('1');
    };

    const handleDelete = (id: string, desc: string) => {
        Alert.alert(
            'Confirmar exclusão',
            `Excluir "${desc}"?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Excluir', style: 'destructive', onPress: () => onDelete(id) }
            ]
        );
    };

    const isOverdue = (date: string, isPaid: boolean) => {
        if (isPaid) return false;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const due = new Date(date);
        due.setHours(0, 0, 0, 0);
        return due < today;
    };

    const formatDate = (dateString: string) => {
        const date = new Date(dateString);
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
    };

    const formatDateForDisplay = (date: Date) => {
        return date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit' });
    };

    const totalUnpaid = payments
        .filter(p => {
            const [year, month] = p.date.split('-').map(Number);
            return !p.isPaid && (month - 1) === selectedMonth && year === selectedYear;
        })
        .reduce((sum, p) => sum + p.amount, 0);

    return (
        <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <FileText size={28} color={theme.primary} />
                    <Text style={[styles.headerTitle, { color: theme.text }]}>Pagamentos</Text>
                </View>
                <TouchableOpacity
                    style={[styles.monthSelector, { backgroundColor: theme.backgroundTertiary }]}
                    activeOpacity={0.7}
                    onPress={() => setMonthPickerVisible(true)}
                >
                    <Text style={[styles.monthText, { color: theme.textSecondary }]}>{months[selectedMonth]} {selectedYear}</Text>
                    <ChevronDown size={20} color={theme.textTertiary} />
                </TouchableOpacity>
            </View>

            {/* Summary */}
            <View style={[styles.summaryCard, { backgroundColor: theme.primary }]}>
                <Text style={styles.summaryLabel}>Total a pagar</Text>
                <Text style={styles.summaryAmount}>R$ {totalUnpaid.toFixed(2).replace('.', ',')}</Text>
            </View>

            {/* Filter Buttons */}
            <View style={styles.filterContainer}>
                <TouchableOpacity
                    style={[styles.filterButton, { backgroundColor: filter === 'all' ? theme.primary : theme.backgroundTertiary }]}
                    onPress={() => setFilter('all')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, { color: filter === 'all' ? '#fff' : theme.textSecondary }]}>
                        Todas
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterButton, { backgroundColor: filter === 'unpaid' ? theme.primary : theme.backgroundTertiary }]}
                    onPress={() => setFilter('unpaid')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, { color: filter === 'unpaid' ? '#fff' : theme.textSecondary }]}>
                        Não Pagas
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterButton, { backgroundColor: filter === 'paid' ? theme.primary : theme.backgroundTertiary }]}
                    onPress={() => setFilter('paid')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, { color: filter === 'paid' ? '#fff' : theme.textSecondary }]}>
                        Pagas
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Payments List */}
            {filteredPayments.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
                    <Text style={[styles.emptyText, { color: theme.textMuted }]}>Nenhum pagamento encontrado</Text>
                </View>
            ) : (
                <View style={styles.paymentsList}>
                    {filteredPayments.map((payment) => {
                        const overdue = isOverdue(payment.date, payment.isPaid);
                        return (
                            <View key={payment.id} style={[styles.paymentItem, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
                                <TouchableOpacity
                                    onPress={() => onToggleStatus(payment.id)}
                                    style={styles.checkboxContainer}
                                    activeOpacity={0.7}
                                >
                                    {payment.isPaid ? (
                                        <CheckCircle size={24} color={theme.success} />
                                    ) : (
                                        <Circle size={24} color={theme.textMuted} />
                                    )}
                                </TouchableOpacity>

                                <View style={styles.paymentInfo}>
                                    <View style={styles.paymentHeader}>
                                        <Text style={[
                                            styles.paymentDescription,
                                            { color: theme.text },
                                            payment.isPaid && { textDecorationLine: 'line-through', color: theme.textMuted }
                                        ]}>
                                            {payment.description}
                                        </Text>
                                        {overdue && (
                                            <AlertCircle size={16} color={theme.danger} />
                                        )}
                                    </View>
                                    <Text style={[styles.paymentCategory, { color: theme.textTertiary }]}>{payment.category}</Text>
                                    <Text style={[
                                        styles.paymentDueDate,
                                        { color: theme.textTertiary },
                                        overdue && { color: theme.danger, fontWeight: '600' }
                                    ]}>
                                        Vencimento: {formatDate(payment.date)}
                                    </Text>
                                </View>

                                <View style={styles.paymentRight}>
                                    <Text style={[
                                        styles.paymentAmount,
                                        { color: theme.text },
                                        payment.isPaid && { color: theme.textMuted }
                                    ]}>
                                        R$ {payment.amount.toFixed(2).replace('.', ',')}
                                    </Text>
                                    <View style={styles.actionButtons}>
                                        {!payment.isPaid && (
                                            <TouchableOpacity
                                                onPress={() => handleOpenModal(payment)}
                                                style={styles.editButton}
                                                activeOpacity={0.7}
                                            >
                                                <Edit3 size={16} color={theme.primary} />
                                            </TouchableOpacity>
                                        )}
                                        <TouchableOpacity
                                            onPress={() => handleDelete(payment.id, payment.description)}
                                            style={styles.deleteButton}
                                            activeOpacity={0.7}
                                        >
                                            <Trash2 size={16} color={theme.danger} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                            </View>
                        );
                    })}
                </View>
            )}

            {/* Modal */}
            <Modal
                visible={modalVisible}
                transparent
                animationType="slide"
                onRequestClose={() => setModalVisible(false)}
            >
                <KeyboardAvoidingView
                    behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                    style={[styles.modalOverlay, { backgroundColor: theme.modalOverlay }]}
                >
                    <View style={[styles.modalContent, { backgroundColor: theme.modalBg }]}>
                        <Text style={[styles.modalTitle, { color: theme.text }]}>
                            {editingPayment ? 'Editar Pagamento' : 'Novo Pagamento'}
                        </Text>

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

                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Data de Vencimento</Text>
                            <TouchableOpacity
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder }]}
                                onPress={() => setShowDatePicker(true)}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.dateText, { color: theme.inputText }]}>{formatDateForDisplay(dueDate)}</Text>
                            </TouchableOpacity>
                            {showDatePicker && (
                                <DateTimePicker
                                    value={dueDate}
                                    mode="date"
                                    display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                                    onChange={(event, selectedDate) => {
                                        setShowDatePicker(Platform.OS === 'ios');
                                        if (selectedDate) {
                                            setDueDate(selectedDate);
                                        }
                                    }}
                                />
                            )}
                        </View>

                        {!editingPayment && (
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

                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Categoria</Text>
                            <View style={styles.categoryContainer}>
                                {categories.map((cat) => (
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
                            </View>
                        </View>

                        {/* Credit Card Selection */}
                        {creditCards.length > 0 && (
                            <View style={styles.inputGroup}>
                                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Cartão de Crédito (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                                    <TouchableOpacity
                                        style={[
                                            styles.cardChip,
                                            { backgroundColor: !cardId ? theme.primary : theme.backgroundTertiary }
                                        ]}
                                        onPress={() => setCardId(undefined)}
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
                                            onPress={() => setCardId(card.id)}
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

                        {/* Recurrent Status */}
                        <TouchableOpacity
                            style={[styles.paidContainer, { backgroundColor: theme.recurringBg, borderColor: theme.recurringBorder, marginTop: 8 }]}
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

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, { backgroundColor: theme.cancelBtnBg }]}
                                onPress={() => {
                                    setModalVisible(false);
                                    resetForm();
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
                        <ScrollView style={styles.monthList}>
                            {(() => {
                                const availableDates = payments.reduce((acc, p) => {
                                    const [year, month] = p.date.split('-').map(Number);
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
        </ScrollView >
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
    header: {
        marginBottom: 16,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    monthSelector: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    monthText: {
        fontSize: 14,
        fontWeight: '600',
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
    },
    summaryCard: {
        borderRadius: 12,
        padding: 16,
        marginBottom: 16,
    },
    summaryLabel: {
        fontSize: 14,
        color: '#fff',
        opacity: 0.9,
        marginBottom: 4,
    },
    summaryAmount: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#fff',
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
    paymentsList: {
        gap: 12,
    },
    paymentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        padding: 16,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
    },
    checkboxContainer: {
        marginRight: 12,
    },
    paymentInfo: {
        flex: 1,
    },
    paymentHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 4,
    },
    paymentDescription: {
        fontSize: 16,
        fontWeight: '600',
    },
    paymentCategory: {
        fontSize: 14,
        marginBottom: 2,
    },
    paymentDueDate: {
        fontSize: 12,
    },
    paymentRight: {
        alignItems: 'flex-end',
        gap: 8,
    },
    paymentAmount: {
        fontSize: 16,
        fontWeight: 'bold',
    },
    actionButtons: {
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
    categoryContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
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
    dateText: {
        fontSize: 16,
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
