import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import { UserBalance, Transaction } from '@/types/database';
import { Wallet, Banknote } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';
import { getCategoryIcon } from '@/lib/categoryIcons';

export default function HomeScreen() {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [balance, setBalance] = useState<UserBalance | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(React.useCallback(() => { loadData(); }, []));

  const loadData = async () => {
    if (!user) return;
    try {
      const [balRes, transRes] = await Promise.all([
        supabase.from('user_balances').select('*').eq('user_id', user.id).maybeSingle(),
        supabase.from('transactions').select('*').eq('user_id', user.id)
          .order('transaction_date', { ascending: false }).limit(10),
      ]);
      if (balRes.data) setBalance(balRes.data);
      if (transRes.data) setTransactions(transRes.data);
    } catch (error) { console.error('Error:', error); }
    finally { setRefreshing(false); }
  };

  const formatCurrency = (n: number) => `₹${n.toFixed(2)}`;
  const formatDate = (d: string) => {
    const date = new Date(d);
    const today = new Date();
    if (date.toDateString() === today.toDateString()) return 'Today';
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  };

  const totalBalance = (balance?.account_balance || 0) + (balance?.cash_balance || 0);

  const dynamicStyles = StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background },
    greeting: { fontSize: 32, fontWeight: '700', color: colors.text },
    subGreeting: { fontSize: 16, color: colors.textSecondary, marginTop: 4 },
    balanceCard: { backgroundColor: isDark ? '#1E40AF' : '#3B82F6', marginHorizontal: 24, borderRadius: 20, padding: 24, marginBottom: 24 },
    balanceLabel: { fontSize: 14, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
    balanceAmount: { fontSize: 40, fontWeight: '700', color: '#FFFFFF', marginTop: 8 },
    balanceItem: { flex: 1, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center' },
    balanceItemLabel: { fontSize: 12, color: 'rgba(255,255,255,0.8)', fontWeight: '600' },
    balanceItemAmount: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginTop: 4 },
    sectionTitle: { fontSize: 20, fontWeight: '700', color: colors.text, marginBottom: 16 },
    transactionCard: { backgroundColor: colors.card, borderRadius: 12, padding: 16, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    transactionCategory: { fontSize: 16, fontWeight: '600', color: colors.text },
    transactionDate: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
    transactionDescription: { fontSize: 12, color: colors.textTertiary, marginTop: 2 },
    expenseAmount: { color: colors.danger },
    incomeAmount: { color: colors.success },
    emptyState: { backgroundColor: colors.card, borderRadius: 12, padding: 32, alignItems: 'center' },
    emptyStateText: { fontSize: 16, fontWeight: '600', color: colors.textSecondary },
    emptyStateSubtext: { fontSize: 14, color: colors.textTertiary, marginTop: 8, textAlign: 'center' },
  });

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={dynamicStyles.greeting}>Hello!</Text>
        <Text style={dynamicStyles.subGreeting}>Track your expenses</Text>
      </View>
      <ScrollView
        style={dynamicStyles.container}
        contentContainerStyle={{ paddingBottom: 100 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); loadData(); }} />}>
      <View style={dynamicStyles.balanceCard}>
        <Text style={dynamicStyles.balanceLabel}>Total Balance</Text>
        <Text style={dynamicStyles.balanceAmount}>{formatCurrency(totalBalance)}</Text>
        <View style={styles.balanceBreakdown}>
          <View style={dynamicStyles.balanceItem}>
            <Wallet size={20} color="#FFFFFF" />
            <View style={styles.balanceItemText}>
              <Text style={dynamicStyles.balanceItemLabel}>Account</Text>
              <Text style={dynamicStyles.balanceItemAmount}>{formatCurrency(balance?.account_balance || 0)}</Text>
            </View>
          </View>
          <View style={dynamicStyles.balanceItem}>
            <Banknote size={20} color="#FFFFFF" />
            <View style={styles.balanceItemText}>
              <Text style={dynamicStyles.balanceItemLabel}>Cash</Text>
              <Text style={dynamicStyles.balanceItemAmount}>{formatCurrency(balance?.cash_balance || 0)}</Text>
            </View>
          </View>
        </View>
      </View>

      <View style={styles.section}>
        <Text style={dynamicStyles.sectionTitle}>Recent Transactions</Text>
        {transactions.length === 0 ? (
          <View style={dynamicStyles.emptyState}>
            <Text style={dynamicStyles.emptyStateText}>No transactions yet</Text>
            <Text style={dynamicStyles.emptyStateSubtext}>Start tracking by adding your first transaction</Text>
          </View>
        ) : (
          transactions.map((t) => (
            <View key={t.id} style={dynamicStyles.transactionCard}>
              <View style={styles.transactionLeft}>
                <View style={[styles.transactionIcon, t.type === 'expense' ? styles.expenseIcon : styles.incomeIcon]}>
                  {getCategoryIcon(t.category, 20, '#FFFFFF')}
                </View>
                <View style={styles.transactionInfo}>
                  <Text style={dynamicStyles.transactionCategory}>{t.category}</Text>
                  <Text style={dynamicStyles.transactionDate}>{formatDate(t.transaction_date)} • {t.payment_method === 'cash' ? 'Cash' : 'Account'}</Text>
                  {t.description ? <Text style={dynamicStyles.transactionDescription}>{t.description}</Text> : null}
                </View>
              </View>
              <Text style={[styles.transactionAmount, t.type === 'expense' ? dynamicStyles.expenseAmount : dynamicStyles.incomeAmount]}>
                {t.type === 'expense' ? '-' : '+'}{formatCurrency(t.amount)}
              </Text>
            </View>
          ))
        )}
      </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { padding: 24, paddingTop: 60 },
  balanceBreakdown: { flexDirection: 'row', marginTop: 24, gap: 16 },
  balanceItemText: { marginLeft: 12 },
  section: { paddingHorizontal: 24, marginBottom: 24 },
  transactionLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  transactionIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  expenseIcon: { backgroundColor: '#EF4444' },
  incomeIcon: { backgroundColor: '#10B981' },
  transactionInfo: { marginLeft: 12, flex: 1 },
  transactionAmount: { fontSize: 16, fontWeight: '700' },
});
