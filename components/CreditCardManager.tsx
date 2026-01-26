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
        <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
            {/* Header */}
            <View style={styles.header}>
                <View style={styles.headerTop}>
                    <CreditCard size={28} color="#8262F4" />
                    <Text style={styles.headerTitle}>Meus Cartões</Text>
                </View>
                <Text style={styles.headerSubtitle}>
                    Gerencie seus cartões de crédito
                </Text>
            </View>

            {/* Add Button */}
            <TouchableOpacity
                style={styles.addButton}
                onPress={() => handleOpenModal()}
                activeOpacity={0.7}
            >
                <Plus size={20} color="#fff" />
                <Text style={styles.addButtonText}>Adicionar Cartão</Text>
            </TouchableOpacity>

            {/* Cards List */}
            {cards.length === 0 ? (
                <View style={styles.emptyCard}>
                    <Text style={styles.emptyText}>Nenhum cartão cadastrado</Text>
                </View>
            ) : (
                <View style={styles.cardsList}>
                    {cards.map((card) => (
                        <View key={card.id} style={styles.cardItem}>
                            <View style={styles.cardIcon}>
                                <CreditCard size={24} color="#8262F4" />
                            </View>
                            <View style={styles.cardInfo}>
                                <Text style={styles.cardName}>{card.name}</Text>
                                <Text style={styles.cardDueDay}>
                                    Vencimento: dia {card.dueDay}
                                </Text>
                            </View>
                            <View style={styles.cardActions}>
                                <TouchableOpacity
                                    onPress={() => handleOpenModal(card)}
                                    style={styles.actionButton}
                                    activeOpacity={0.7}
                                >
                                    <Edit size={18} color="#8262F4" />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    onPress={() => handleDelete(card.id, card.name)}
                                    style={styles.actionButton}
                                    activeOpacity={0.7}
                                >
                                    <Trash2 size={18} color="#ef4444" />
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
                    style={styles.modalOverlay}
                >
                    <View style={styles.modalContent}>
                        <Text style={styles.modalTitle}>
                            {editingCard ? 'Editar Cartão' : 'Novo Cartão'}
                        </Text>

                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Nome do Cartão</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="Ex: Nubank, Itaú..."
                                value={cardName}
                                onChangeText={setCardName}
                                placeholderTextColor="#9ca3af"
                            />
                        </View>

                        <View style={styles.inputGroup}>
                            <Text style={styles.inputLabel}>Dia do Vencimento</Text>
                            <TextInput
                                style={styles.input}
                                placeholder="1-31"
                                value={dueDay}
                                onChangeText={setDueDay}
                                keyboardType="number-pad"
                                maxLength={2}
                                placeholderTextColor="#9ca3af"
                            />
                        </View>

                        {/* Account Selection */}
                        {accounts.length > 0 && (
                            <View style={styles.inputGroup}>
                                <Text style={styles.inputLabel}>Conta Vinculada (Opcional)</Text>
                                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 8 }}>
                                    <TouchableOpacity
                                        style={[
                                            styles.accountChip,
                                            !accountId && styles.accountChipActive
                                        ]}
                                        onPress={() => setAccountId(undefined)}
                                        activeOpacity={0.7}
                                    >
                                        <Text style={[
                                            styles.accountChipText,
                                            !accountId && styles.accountChipTextActive
                                        ]}>
                                            Nenhuma
                                        </Text>
                                    </TouchableOpacity>
                                    {accounts.map((account) => (
                                        <TouchableOpacity
                                            key={account.id}
                                            style={[
                                                styles.accountChip,
                                                accountId === account.id && styles.accountChipActive
                                            ]}
                                            onPress={() => setAccountId(account.id)}
                                            activeOpacity={0.7}
                                        >
                                            <Text style={[
                                                styles.accountChipText,
                                                accountId === account.id && styles.accountChipTextActive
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
                                style={[styles.modalButton, styles.cancelButton]}
                                onPress={() => setModalVisible(false)}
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
        </ScrollView>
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
        color: '#1f2937',
    },
    headerSubtitle: {
        fontSize: 14,
        color: '#6b7280',
    },
    addButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: '#8262F4',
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
    cardsList: {
        gap: 12,
    },
    cardItem: {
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
        borderWidth: 1,
        borderColor: '#f3f4f6',
    },
    cardIcon: {
        width: 48,
        height: 48,
        borderRadius: 24,
        backgroundColor: '#8262F420',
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
        color: '#1f2937',
        marginBottom: 4,
    },
    cardDueDay: {
        fontSize: 14,
        color: '#6b7280',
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
    accountChip: {
        paddingHorizontal: 16,
        paddingVertical: 8,
        borderRadius: 20,
        backgroundColor: '#f3f4f6',
        marginRight: 8,
    },
    accountChipActive: {
        backgroundColor: '#8262F4',
    },
    accountChipText: {
        fontSize: 14,
        fontWeight: '500',
        color: '#4b5563',
    },
    accountChipTextActive: {
        color: '#fff',
    },
});
