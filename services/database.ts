import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { Transaction } from '../types/transaction';

// Use SQLite only on native platforms (Android/iOS)
// For web, fallback to AsyncStorage
const isNative = Platform.OS === 'android' || Platform.OS === 'ios';

let SQLite: any = null;
if (isNative) {
    SQLite = require('expo-sqlite');
}

const DATABASE_NAME = 'finapp.db';

// Singleton database instance
let dbInstance: any = null;

const getDatabase = async () => {
    if (!isNative || !SQLite) {
        return null;
    }

    if (!dbInstance) {
        dbInstance = await SQLite.openDatabaseAsync(DATABASE_NAME);
        // Initialize tables on first open
        await dbInstance.execAsync(`
      PRAGMA journal_mode = WAL;
      CREATE TABLE IF NOT EXISTS financial_records (
        id TEXT PRIMARY KEY NOT NULL,
        description TEXT NOT NULL,
        amount REAL NOT NULL,
        type TEXT NOT NULL,
        category TEXT NOT NULL,
        date TEXT NOT NULL,
        isPaid INTEGER NOT NULL DEFAULT 0,
        isRecurring INTEGER NOT NULL DEFAULT 0,
        user TEXT NOT NULL,
        cardId TEXT
      );
      CREATE TABLE IF NOT EXISTS accounts (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        type TEXT NOT NULL,
        balance REAL NOT NULL,
        user TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS credit_cards (
        id TEXT PRIMARY KEY NOT NULL,
        name TEXT NOT NULL,
        dueDay INTEGER NOT NULL,
        user TEXT NOT NULL,
        accountId TEXT
      );
    `);
    }

    return dbInstance;
};

export const initDatabase = async () => {
    return await getDatabase();
};

export const databaseService = {
    // Get all financial records (transactions)
    getTransactions: async (username: string): Promise<Transaction[]> => {
        const db = await getDatabase();

        if (db) {
            // Native: Use SQLite
            const result = await db.getAllAsync(
                'SELECT * FROM financial_records WHERE user = ? ORDER BY date DESC',
                [username]
            );
            return result.map((r: any) => ({ ...r, isPaid: r.isPaid === 1, isRecurring: r.isRecurring === 1 }));
        } else {
            // Web: Use AsyncStorage
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    return JSON.parse(stored);
                }
                return [];
            } catch (error) {
                console.error('Erro ao carregar registros financeiros:', error);
                return [];
            }
        }
    },

    addTransaction: async (transaction: Transaction, username: string) => {
        const db = await getDatabase();

        if (db) {
            // Native: Use SQLite
            await db.runAsync(
                'INSERT INTO financial_records (id, description, amount, type, category, date, isPaid, isRecurring, user, cardId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                [
                    transaction.id,
                    transaction.description,
                    transaction.amount,
                    transaction.type,
                    transaction.category,
                    transaction.date,
                    transaction.isPaid ? 1 : 0,
                    transaction.isRecurring ? 1 : 0,
                    username,
                    transaction.cardId || null,
                ]
            );
        } else {
            // Web: Use AsyncStorage
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                const records = stored ? JSON.parse(stored) : [];
                records.unshift(transaction);
                await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(records));
            } catch (error) {
                console.error('Erro ao adicionar registro financeiro:', error);
            }
        }
    },

    deleteTransaction: async (id: string, username: string) => {
        const db = await getDatabase();

        if (db) {
            // Native: Use SQLite
            await db.runAsync('DELETE FROM financial_records WHERE id = ?', [id]);
        } else {
            // Web: Use AsyncStorage
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    const records = JSON.parse(stored);
                    const filtered = records.filter((t: Transaction) => t.id !== id);
                    await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(filtered));
                }
            } catch (error) {
                console.error('Erro ao excluir registro financeiro:', error);
            }
        }
    },

    updateTransaction: async (transaction: Transaction, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'UPDATE financial_records SET description = ?, amount = ?, type = ?, category = ?, date = ?, isPaid = ?, isRecurring = ?, cardId = ? WHERE id = ? AND user = ?',
                [transaction.description, transaction.amount, transaction.type, transaction.category, transaction.date, transaction.isPaid ? 1 : 0, transaction.isRecurring ? 1 : 0, transaction.cardId || null, transaction.id, username]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    const records = JSON.parse(stored);
                    const index = records.findIndex((t: any) => t.id === transaction.id);
                    if (index !== -1) {
                        records[index] = transaction;
                        await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(records));
                    }
                }
            } catch (error) {
                console.error('Erro ao atualizar transação:', error);
            }
        }
    },

    // Credit Cards
    getCreditCards: async (username: string) => {
        const db = await getDatabase();

        if (db) {
            const result = await db.getAllAsync(
                'SELECT * FROM credit_cards WHERE user = ? ORDER BY name',
                [username]
            );
            return result;
        } else {
            try {
                const stored = await AsyncStorage.getItem(`credit_cards_${username}`);
                if (stored) {
                    return JSON.parse(stored);
                }
                return [];
            } catch (error) {
                console.error('Erro ao carregar cartões:', error);
                return [];
            }
        }
    },

    addCreditCard: async (card: any, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'INSERT INTO credit_cards (id, name, dueDay, user, accountId) VALUES (?, ?, ?, ?, ?)',
                [card.id, card.name, card.dueDay, username, card.accountId || null]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`credit_cards_${username}`);
                const cards = stored ? JSON.parse(stored) : [];
                cards.push(card);
                await AsyncStorage.setItem(`credit_cards_${username}`, JSON.stringify(cards));
            } catch (error) {
                console.error('Erro ao adicionar cartão:', error);
            }
        }
    },

    updateCreditCard: async (card: any, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'UPDATE credit_cards SET name = ?, dueDay = ?, accountId = ? WHERE id = ? AND user = ?',
                [card.name, card.dueDay, card.accountId || null, card.id, username]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`credit_cards_${username}`);
                if (stored) {
                    const cards = JSON.parse(stored);
                    const index = cards.findIndex((c: any) => c.id === card.id);
                    if (index !== -1) {
                        cards[index] = card;
                        await AsyncStorage.setItem(`credit_cards_${username}`, JSON.stringify(cards));
                    }
                }
            } catch (error) {
                console.error('Erro ao atualizar cartão:', error);
            }
        }
    },

    deleteCreditCard: async (id: string, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync('DELETE FROM credit_cards WHERE id = ?', [id]);
        } else {
            try {
                const stored = await AsyncStorage.getItem(`credit_cards_${username}`);
                if (stored) {
                    const cards = JSON.parse(stored);
                    const filtered = cards.filter((c: any) => c.id !== id);
                    await AsyncStorage.setItem(`credit_cards_${username}`, JSON.stringify(filtered));
                }
            } catch (error) {
                console.error('Erro ao excluir cartão:', error);
            }
        }
    },

    // Payments (filtered view of financial records - only 'saida' type)
    getPayments: async (username: string) => {
        const db = await getDatabase();

        if (db) {
            const result = await db.getAllAsync(
                'SELECT * FROM financial_records WHERE user = ? AND type = "saida" ORDER BY date',
                [username]
            );
            return result.map((p: any) => ({ ...p, isPaid: p.isPaid === 1, isRecurring: p.isRecurring === 1 }));
        } else {
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    const records = JSON.parse(stored);
                    return records.filter((r: any) => r.type === 'saida');
                }
                return [];
            } catch (error) {
                console.error('Erro ao carregar pagamentos:', error);
                return [];
            }
        }
    },

    addPayment: async (payment: any, username: string) => {
        // Use the same method as addTransaction
        return databaseService.addTransaction({ ...payment, type: 'saida' }, username);
    },

    updatePayment: async (payment: any, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'UPDATE financial_records SET description = ?, amount = ?, date = ?, isPaid = ?, category = ?, cardId = ? WHERE id = ? AND user = ?',
                [payment.description, payment.amount, payment.date, payment.isPaid ? 1 : 0, payment.category, payment.cardId || null, payment.id, username]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    const records = JSON.parse(stored);
                    const index = records.findIndex((p: any) => p.id === payment.id);
                    if (index !== -1) {
                        records[index] = payment;
                        await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(records));
                    }
                }
            } catch (error) {
                console.error('Erro ao atualizar pagamento:', error);
            }
        }
    },

    deletePayment: async (id: string, username: string) => {
        // Use the same method as deleteTransaction
        return databaseService.deleteTransaction(id, username);
    },

    togglePaymentStatus: async (id: string, username: string) => {
        const db = await getDatabase();

        if (db) {
            const result = await db.getAllAsync('SELECT isPaid FROM financial_records WHERE id = ?', [id]);
            if (result.length > 0) {
                const currentStatus = (result[0] as any).isPaid;
                await db.runAsync('UPDATE financial_records SET isPaid = ? WHERE id = ?', [currentStatus === 1 ? 0 : 1, id]);
            }
        } else {
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    const records = JSON.parse(stored);
                    const record = records.find((p: any) => p.id === id);
                    if (record) {
                        record.isPaid = !record.isPaid;
                        await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(records));
                    }
                }
            } catch (error) {
                console.error('Erro ao alterar status do pagamento:', error);
            }
        }
    },

    // Accounts
    getAccounts: async (username: string) => {
        const db = await getDatabase();

        if (db) {
            const result = await db.getAllAsync(
                'SELECT * FROM accounts WHERE user = ? ORDER BY name',
                [username]
            );
            return result;
        } else {
            try {
                const stored = await AsyncStorage.getItem(`accounts_${username}`);
                if (stored) {
                    return JSON.parse(stored);
                }
                return [];
            } catch (error) {
                console.error('Erro ao carregar contas:', error);
                return [];
            }
        }
    },

    addAccount: async (account: any, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'INSERT INTO accounts (id, name, type, balance, user) VALUES (?, ?, ?, ?, ?)',
                [account.id, account.name, account.type, account.balance, username]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`accounts_${username}`);
                const accounts = stored ? JSON.parse(stored) : [];
                accounts.push(account);
                await AsyncStorage.setItem(`accounts_${username}`, JSON.stringify(accounts));
            } catch (error) {
                console.error('Erro ao adicionar conta:', error);
            }
        }
    },

    updateAccount: async (account: any, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync(
                'UPDATE accounts SET name = ?, type = ?, balance = ? WHERE id = ? AND user = ?',
                [account.name, account.type, account.balance, account.id, username]
            );
        } else {
            try {
                const stored = await AsyncStorage.getItem(`accounts_${username}`);
                if (stored) {
                    const accounts = JSON.parse(stored);
                    const index = accounts.findIndex((a: any) => a.id === account.id);
                    if (index !== -1) {
                        accounts[index] = account;
                        await AsyncStorage.setItem(`accounts_${username}`, JSON.stringify(accounts));
                    }
                }
            } catch (error) {
                console.error('Erro ao atualizar conta:', error);
            }
        }
    },

    deleteAccount: async (id: string, username: string) => {
        const db = await getDatabase();

        if (db) {
            await db.runAsync('DELETE FROM accounts WHERE id = ?', [id]);
        } else {
            try {
                const stored = await AsyncStorage.getItem(`accounts_${username}`);
                if (stored) {
                    const accounts = JSON.parse(stored);
                    const filtered = accounts.filter((a: any) => a.id !== id);
                    await AsyncStorage.setItem(`accounts_${username}`, JSON.stringify(filtered));
                }
            } catch (error) {
                console.error('Erro ao excluir conta:', error);
            }
        }
    },

    // Recurrence Automation
    processRecurringTransactions: async (username: string) => {
        const db = await getDatabase();
        let transactions: Transaction[] = [];

        // 1. Fetch all transactions
        if (db) {
            const result = await db.getAllAsync(
                'SELECT * FROM financial_records WHERE user = ? ORDER BY date DESC',
                [username]
            );
            transactions = result.map((r: any) => ({ ...r, isPaid: r.isPaid === 1, isRecurring: r.isRecurring === 1 }));
        } else {
            try {
                const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                if (stored) {
                    transactions = JSON.parse(stored);
                }
            } catch (error) {
                console.error('Erro ao carregar registros para recorrência:', error);
                return 0;
            }
        }

        const newTransactions: Transaction[] = [];
        const today = new Date();
        const currentYear = today.getFullYear();
        const currentMonth = today.getMonth(); // 0-11

        // Filter recurring transactions
        const recurring = transactions.filter(t => t.isRecurring);

        for (const t of recurring) {
            // Parse date manually YYYY-MM-DD
            const [tYear, tMonth, tDay] = t.date.split('-').map(Number);

            // Start checking from the next month of the transaction
            // Note: Date constructor uses 0-indexed month. 
            // tMonth is 1-indexed from split. So (tMonth - 1) is 0-indexed.
            // We want next month, so (tMonth - 1) + 1 = tMonth.
            let nextDate = new Date(tYear, tMonth, tDay);

            // Prevent infinite loop if something is wrong with date, or if it's too far in future
            if (nextDate.getFullYear() > currentYear + 1) continue;

            // Iterate until we reach the end of the current month
            // We want to generate for the current month too if it's missing
            const limitDate = new Date(currentYear, currentMonth + 1, 0);

            while (nextDate <= limitDate) {
                const targetMonth = nextDate.getMonth(); // 0-11
                const targetYear = nextDate.getFullYear();

                // Check if a similar transaction already exists in the target month
                const exists = transactions.find(existing => {
                    const [eYear, eMonth] = existing.date.split('-').map(Number);
                    return existing.description === t.description &&
                        existing.amount === t.amount &&
                        existing.type === t.type &&
                        (eMonth - 1) === targetMonth &&
                        eYear === targetYear;
                }) || newTransactions.find(newT => {
                    const [nYear, nMonth] = newT.date.split('-').map(Number);
                    return newT.description === t.description &&
                        newT.amount === t.amount &&
                        newT.type === t.type &&
                        (nMonth - 1) === targetMonth &&
                        nYear === targetYear;
                });

                if (!exists) {
                    const newT: Transaction = {
                        ...t,
                        id: Date.now().toString() + Math.random().toString().slice(2, 8), // Unique ID
                        date: nextDate.toISOString().split('T')[0], // YYYY-MM-DD
                        isPaid: t.type === 'entrada', // Entradas are already received, Saidas are pending
                        isRecurring: true // Propagate recurrence
                    };
                    newTransactions.push(newT);
                }

                // Advance to next month
                nextDate.setMonth(nextDate.getMonth() + 1);
            }
        }

        // Batch insert new transactions
        if (newTransactions.length > 0) {
            if (db) {
                for (const t of newTransactions) {
                    await db.runAsync(
                        'INSERT INTO financial_records (id, description, amount, type, category, date, isPaid, isRecurring, user, cardId) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                        [
                            t.id,
                            t.description,
                            t.amount,
                            t.type,
                            t.category,
                            t.date,
                            t.isPaid ? 1 : 0,
                            t.isRecurring ? 1 : 0,
                            username,
                            t.cardId || null,
                        ]
                    );
                }
            } else {
                try {
                    const stored = await AsyncStorage.getItem(`financial_records_${username}`);
                    const records = stored ? JSON.parse(stored) : [];
                    records.unshift(...newTransactions);
                    await AsyncStorage.setItem(`financial_records_${username}`, JSON.stringify(records));
                } catch (error) {
                    console.error('Erro ao salvar transações recorrentes:', error);
                }
            }
        }

        return newTransactions.length;
    }
};
