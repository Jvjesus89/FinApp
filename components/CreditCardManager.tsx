import { CreditCard, Edit, Plus, Trash2 } from 'lucide-react-native';
import { useState } from 'react';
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
import { Account } from '../types/transaction';

interface CreditCardManagerProps {
    cards: any[];
    accounts: Account[];
    onAdd: (card: { name: string; dueDay: number; accountId?: string }) => void;
    onUpdate: (card: any) => void;
    onDelete: (id: string) => void;
}

export function CreditCardManager({ cards, accounts, onAdd, onUpdate, onDelete }: CreditCardManagerProps) {
    const [modalVisible, setModalVisible] = useState(false);
    const [editingCard, setEditingCard] = useState<any>(null);
    const [cardName, setCardName] = useState('');
    const [dueDay, setDueDay] = useState('');
    const [accountId, setAccountId] = useState<string | undefined>(undefined);
    const theme = useTheme();

    const handleOpenModal = (card?: any) => {
        if (card) {
            setEditingCard(card);
            setCardName(card.name);
            setDueDay(card.dueDay.toString());
            setAccountId(card.accountId);
        } else {
            setEditingCard(null);
            setCardName('');
            setDueDay('');
            setAccountId(undefined);
        }
        setModalVisible(true);
    };

    const handleSave = () => {
        if (!cardName.trim()) {
            Alert.alert('Erro', 'Digite o nome do cartão');
            return;
        }

        const dueDayNum = parseInt(dueDay);
        if (!dueDay || dueDayNum < 1 || dueDayNum > 31) {
            Alert.alert('Erro', 'Digite um dia de vencimento válido (1-31)');
            return;
        }

        if (editingCard) {
            onUpdate({ ...editingCard, name: cardName, dueDay: dueDayNum, accountId });
        } else {
            onAdd({ name: cardName, dueDay: dueDayNum, accountId });
        }

        setModalVisible(false);
        setCardName('');
        setDueDay('');
        setAccountId(undefined);
        setEditingCard(null);
    };

    const handleDelete = (id: string, name: string) => {
        Alert.alert(
            'Confirmar exclusão',
            `Excluir o cartão "${name}"?`,
            [
                { text: 'Cancelar', style: 'cancel' },
                { text: 'Excluir', style: 'destructive', onPress: () => onDelete(id) }
            ]
        );
    };

    return (
        <ScrollView style={[styles.container, { backgroundColor: theme.background }]} contentContainerStyle={styles.contentContainer}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <CreditCard size={28} color={theme.primary} />
                    <Text style={[styles.headerTitle, { color: theme.text }]}>Meus Cartões</Text>
                </View>
                <Text style={[styles.headerSubtitle, { color: theme.textTertiary }]}>
                    Gerencie seus cartões de crédito
                </Text>
            </View>

            {/* Add Button */}
            <TouchableOpacity
                style={[styles.addButton, { backgroundColor: theme.primary }]}
                onPress={() => handleOpenModal()}
                activeOpacity={0.7}
            >
                <Plus size={20} color="#fff" />
                <Text style={styles.addButtonText}>Adicionar Cartão</Text>
            </TouchableOpacity>

            {/* Cards List */}
            {cards.length === 0 ? (
                <View style={[styles.emptyCard, { backgroundColor: theme.card, shadowColor: theme.shadowColor }]}>
                    <Text style={[styles.emptyText, { color: theme.textMuted }]}>Nenhum cartão cadastrado</Text>
                </View>
            ) : (
                <View style={styles.cardsList}>
                    {cards.map((card) => (
                        <View key={card.id} style={[styles.cardItem, { backgroundColor: theme.card, shadowColor: theme.shadowColor, borderColor: theme.cardBorder }]}>
                            <View style={[styles.cardIcon, { backgroundColor: theme.primaryLight }]}>
                                <CreditCard size={24} color={theme.primary} />
                            </View>
                            <View style={styles.cardInfo}>
                                <Text style={[styles.cardName, { color: theme.text }]}>{card.name}</Text>
                                <Text style={[styles.cardDueDay, { color: theme.textTertiary }]}>
                                    Vencimento: dia {card.dueDay}
                                </Text>
                            </View>
                            <View style={styles.cardActions}>
                                <TouchableOpacity
                                    onPress={() => handleOpenModal(card)}
                                    style={styles.actionButton}
                                    activeOpacity={0.7}
                                >
                                    <Edit size={18} color={theme.primary} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={() => handleDelete(card.id, card.name)}
                                    style={styles.actionButton}
                                    activeOpacity={0.7}
                                >
                                    <Trash2 size={18} color={theme.danger} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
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
                            {editingCard ? 'Editar Cartão' : 'Novo Cartão'}
                        </Text>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Nome do Cartão</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                                placeholder="Ex: Nubank, Itaú..."
                                value={cardName}
                                onChangeText={setCardName}
                                placeholderTextColor={theme.textMuted}
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Dia do Vencimento</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.inputBorder, color: theme.inputText }]}
                                placeholder="1-31"
                                value={dueDay}
                                onChangeText={setDueDay}
                                keyboardType="number-pad"
                                maxLength={2}
                                placeholderTextColor={theme.textMuted}
                            />
                        </View>

                        {/* Account Selection */}
                        {accounts.length > 0 && (
                            <View style={styles.inputGroup}>
                                <Text style={[styles.inputLabel, { color: theme.textSecondary }]}>Conta Vinculada (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                                    <TouchableOpacity
                                        style={[
                                            styles.accountChip,
                                            { backgroundColor: !accountId ? theme.primary : theme.backgroundTertiary }
                                        ]}
                                        onPress={() => setAccountId(undefined)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[
                                            styles.accountChipText,
                                            { color: !accountId ? '#fff' : theme.textSecondary }
                                        ]}>
                                            Nenhuma
                                        </Text>
                                    </TouchableOpacity>
                                    {accounts.map((account) => (
                                        <TouchableOpacity
                                            key={account.id}
                                            style={[
                                                styles.accountChip,
                                                { backgroundColor: accountId === account.id ? theme.primary : theme.backgroundTertiary }
                                            ]}
                                            onPress={() => setAccountId(account.id)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[
                                                styles.accountChipText,
                                                { color: accountId === account.id ? '#fff' : theme.textSecondary }
                                            ]}>
                                                {account.name}
                                            </Text>
                                        </TouchableOpacity>
                                    ))}
                                </ScrollView>
                            </View>
                        )}

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, { backgroundColor: theme.cancelBtnBg }]}
                                onPress={() => setModalVisible(false)}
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
    header: {
        marginBottom: 24,
    },
    headerTop: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 8,
    },
    headerTitle: {
        fontSize: 28,
        fontWeight: 'bold',
    },
    headerSubtitle: {
        fontSize: 14,
    },
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 16,
        borderRadius: 12,
        marginBottom: 24,
        gap: 8,
    },
    addButtonText: {
        color: '#fff',
        fontSize: 16,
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
    cardsList: {
        gap: 12,
    },
    cardItem: {
        flexDirection: 'row',
        alignItems: 'center',
        borderRadius: 12,
        padding: 16,
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.05,
        shadowRadius: 4,
        elevation: 2,
        borderWidth: 1,
    },
    cardIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginRight: 12,
    },
    cardInfo: {
        flex: 1,
    },
    cardName: {
        fontSize: 16,
        fontWeight: '600',
        marginBottom: 4,
    },
    cardDueDay: {
        fontSize: 14,
    },
    cardActions: {
        flexDirection: 'row',
        gap: 8,
    },
    actionButton: {
        padding: 8,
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
    accountChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        marginRight: 8,
    },
    accountChipText: {
        fontSize: 14,
        fontWeight: '500',
    },
});
