import DateTimePicker from '@react-native-community/datetimepicker';
import { AlertCircle, CheckCircle, ChevronDown, Circle, FileText, Trash2 } from 'lucide-react-native';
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

    const filteredPayments = useMemo(() => {
        let filtered = payments.filter(p => {
            // Parse date manually to avoid timezone issues (YYYY-MM-DD)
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
        } else {
            setEditingPayment(null);
            setDescription('');
            setAmount('');
            setDueDate(new Date());
            setCategory(categories[0]);
            setCardId(undefined);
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
            });
        } else {
            onAdd({
                description,
                amount: amountNum,
                date: dueDateStr,
                category,
                cardId,
                type: 'saida',
                isPaid: false,
                isRecurring: false,
            });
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
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <FileText size={28} color="#8262F4" />
                    <Text style={styles.headerTitle}>Pagamentos</Text>
                </View>
                <TouchableOpacity
                    style={styles.monthSelector}
                    activeOpacity={0.7}
                    onPress={() => setMonthPickerVisible(true)}
                >
                    <Text style={styles.monthText}>{months[selectedMonth]} {selectedYear}</Text>
                    <ChevronDown size={20} color="#6b7280" />
                </TouchableOpacity>
            </View>

            {/* Summary */}
            <View style={styles.summaryCard}>
                <Text style={styles.summaryLabel}>Total a pagar</Text>
                <Text style={styles.summaryAmount}>R$ {totalUnpaid.toFixed(2).replace('.', ',')}</Text>
            </View>



            {/* Filter Buttons */}
            <View style={styles.filterContainer}>
                <TouchableOpacity
                    style={[styles.filterButton, filter === 'all' && styles.filterButtonActive]}
                    onPress={() => setFilter('all')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, filter === 'all' && styles.filterButtonTextActive]}>
                        Todas
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterButton, filter === 'unpaid' && styles.filterButtonActive]}
                    onPress={() => setFilter('unpaid')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, filter === 'unpaid' && styles.filterButtonTextActive]}>
                        Não Pagas
                    </Text>
                </TouchableOpacity>
                <TouchableOpacity
                    style={[styles.filterButton, filter === 'paid' && styles.filterButtonActive]}
                    onPress={() => setFilter('paid')}
                    activeOpacity={0.7}
                >
                    <Text style={[styles.filterButtonText, filter === 'paid' && styles.filterButtonTextActive]}>
                        Pagas
                    </Text>
                </TouchableOpacity>
            </View>

            {/* Payments List */}
            {filteredPayments.length === 0 ? (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Nenhum pagamento encontrado</Text>
                </View>
            ) : (
                <View style={styles.paymentsList}>
                    {filteredPayments.map((payment) => {
                        const overdue = isOverdue(payment.date, payment.isPaid);
                        return (
                            <View key={payment.id} style={styles.paymentItem}>
                                <TouchableOpacity
                                    onPress={() => onToggleStatus(payment.id)}
                                    style={styles.checkboxContainer}
                                    activeOpacity={0.7}
                                >
                                    {payment.isPaid ? (
                                        <CheckCircle size={24} color="#10b981" />
                                    ) : (
                                        <Circle size={24} color="#9ca3af" />
                                    )}
                                </TouchableOpacity>

                                <View style={styles.paymentInfo}>
                                    <View style={styles.paymentHeader}>
                                        <Text style={[
                                            styles.paymentDescription,
                                            payment.isPaid && styles.paymentDescriptionPaid
                                        ]}>
                                            {payment.description}
                                        </Text>
                                        {overdue && (
                                            <AlertCircle size={16} color="#ef4444" />
                                        )}
                                    </View>
                                    <Text style={styles.paymentCategory}>{payment.category}</Text>
                                    <Text style={[
                                        styles.paymentDueDate,
                                        overdue && styles.paymentOverdue
                                    ]}>
                                        Vencimento: {formatDate(payment.date)}
                                    </Text>
                                </View>

                                <View style={styles.paymentRight}>
                                    <Text style={[
                                        styles.paymentAmount,
                                        payment.isPaid && styles.paymentAmountPaid
                                    ]}>
                                        R$ {payment.amount.toFixed(2).replace('.', ',')}
                                    </Text>
                                    <TouchableOpacity
                                        onPress={() => handleDelete(payment.id, payment.description)}
                                        style={styles.deleteButton}
                                        activeOpacity={0.7}
                                    >
                                        <Trash2 size={16} color="#ef4444" />
                                    </TouchableOpacity>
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
                    style={styles.modalOverlay}
                >
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {editingPayment ? 'Editar Pagamento' : 'Novo Pagamento'}
                        </Text>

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

                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Data de Vencimento</Text>
                            <TouchableOpacity
                                style={styles.input}
                                onPress={() => setShowDatePicker(true)}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.dateText}>{formatDateForDisplay(dueDate)}</Text>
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

                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Categoria</Text>
                            <View style={styles.categoryContainer}>
                                {categories.map((cat) => (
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
                            </View>
                        </View>

                        {/* Credit Card Selection */}
                        {creditCards.length > 0 && (
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Cartão de Crédito (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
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

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => {
                                    setModalVisible(false);
                                    resetForm();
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
                <View style={styles.modalOverlay}>
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>Selecionar Mês</Text>
                        <ScrollView style={styles.monthList}>
                            {(() => {
                                // Get unique years/months from payments
                                const availableDates = payments.reduce((acc, p) => {
                                    const [year, month] = p.date.split('-').map(Number);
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
        </ScrollView >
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
        backgroundColor: '#f3f4f6',
        paddingVertical: 8,
        paddingHorizontal: 12,
        borderRadius: 8,
        alignSelf: 'flex-start',
    },
    monthText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#6b7280',
    },
    summaryCard: {
        backgroundColor: '#8262F4',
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
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#8262F4',
        padding: 16,
        borderRadius: 12,
        marginBottom: 16,
        gap: 8,
    },
    addButtonText: {
        color: '#fff',
        fontSize: 16,
        fontWeight: '600',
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
        backgroundColor: '#f3f4f6',
        alignItems: 'center',
    },
    filterButtonActive: {
        backgroundColor: '#8262F4',
    },
    filterButtonText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#374151',
    },
    filterButtonTextActive: {
        color: '#fff',
    },
    emptyCard: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 48,
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 8,
        elevation: 4,
    },
    emptyText: {
        fontSize: 16,
        color: '#9ca3af',
    },
    paymentsList: {
        gap: 12,
    },
    paymentItem: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#fff',
        borderRadius: 12,
        padding: 16,
        shadowColor: '#000',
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
        color: '#1f2937',
    },
    paymentDescriptionPaid: {
        textDecorationLine: 'line-through',
        color: '#9ca3af',
    },
    paymentCategory: {
        fontSize: 14,
        color: '#6b7280',
        marginBottom: 2,
    },
    paymentDueDate: {
        fontSize: 12,
        color: '#6b7280',
    },
    paymentOverdue: {
        color: '#ef4444',
        fontWeight: '600',
    },
    paymentRight: {
        alignItems: 'flex-end',
        gap: 8,
    },
    paymentAmount: {
        fontSize: 16,
        fontWeight: 'bold',
        color: '#1f2937',
    },
    paymentAmountPaid: {
        color: '#9ca3af',
    },
    deleteButton: {
        padding: 4,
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
        marginBottom: 20,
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
    categoryContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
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
    dateText: {
        fontSize: 16,
        color: '#1f2937',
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
