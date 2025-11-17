import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal, TextInput } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Transaction } from '@/types/database';
import { ChevronLeft, ChevronRight, TrendingDown, TrendingUp, X, Trash2, Edit, Calendar as CalendarIcon } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';

export default function CalendarScreen() {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [currentDate, setCurrentDate] = useState(new Date());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [yearTransactions, setYearTransactions] = useState<Transaction[]>([]);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showYearModal, setShowYearModal] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [editAmount, setEditAmount] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [loading, setLoading] = useState(false);

  useFocusEffect(React.useCallback(() => { 
    loadTransactions(); 
    loadYearTransactions();
  }, [currentDate]));

  const loadTransactions = async () => {
    if (!user) return;
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).toISOString().split('T')[0];
    const lastDay = new Date(year, month + 1, 0).toISOString().split('T')[0];
    const { data } = await supabase.from('transactions').select('*').eq('user_id', user.id)
      .gte('transaction_date', firstDay).lte('transaction_date', lastDay).order('transaction_date', { ascending: false });
    if (data) setTransactions(data);
  };

  const loadYearTransactions = async () => {
    if (!user) return;
    const year = currentDate.getFullYear();
    const firstDay = `${year}-01-01`;
    const lastDay = `${year}-12-31`;
    const { data } = await supabase.from('transactions').select('*').eq('user_id', user.id)
      .gte('transaction_date', firstDay).lte('transaction_date', lastDay).order('transaction_date', { ascending: false });
    if (data) setYearTransactions(data);
  };

  const getDaysInMonth = () => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const days = [];
    for (let i = 0; i < firstDay; i++) days.push(null);
    for (let i = 1; i <= daysInMonth; i++) days.push(i);
    return days;
  };

  const getTransactionsForDate = (day: number) => {
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return transactions.filter((t) => t.transaction_date === dateStr);
  };

  const getDaySummary = (dateStr: string) => {
    const dayTrans = transactions.filter((t) => t.transaction_date === dateStr);
    const totalExpense = dayTrans.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = dayTrans.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    return { totalExpense, totalIncome };
  };

  const getMonthSummary = (month: number) => {
    const year = currentDate.getFullYear();
    const monthTrans = yearTransactions.filter((t) => {
      const tDate = new Date(t.transaction_date);
      return tDate.getFullYear() === year && tDate.getMonth() === month;
    });
    const totalExpense = monthTrans.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = monthTrans.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    return { totalExpense, totalIncome };
  };

  const getYearSummary = () => {
    const totalExpense = yearTransactions.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = yearTransactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    return { totalExpense, totalIncome };
  };

  const handleYearSelect = (year: number) => {
    setCurrentDate(new Date(year, currentDate.getMonth(), 1));
    setShowYearModal(false);
    setSelectedMonth(null);
    setSelectedDate(null);
  };

  const handleDeleteTransaction = async (transaction: Transaction) => {
    setLoading(true);
    try {
      const { data: balanceData } = await supabase.from('user_balances').select('*').eq('user_id', user?.id).maybeSingle();
      let newAccountBalance = balanceData?.account_balance || 0;
      let newCashBalance = balanceData?.cash_balance || 0;

      if (transaction.type === 'expense') {
        if (transaction.payment_method === 'account') newAccountBalance += transaction.amount;
        else newCashBalance += transaction.amount;
      } else {
        if (transaction.payment_method === 'account') newAccountBalance -= transaction.amount;
        else newCashBalance -= transaction.amount;
      }

      await Promise.all([
        supabase.from('transactions').delete().eq('id', transaction.id),
        supabase.from('user_balances').update({ account_balance: newAccountBalance, cash_balance: newCashBalance }).eq('user_id', user?.id),
      ]);
      loadTransactions();
      setSelectedDate(null);
    } catch (error) { console.error('Error:', error); }
    finally { setLoading(false); }
  };

  const handleUpdateTransaction = async () => {
    if (!editingTransaction) return;
    const amountValue = parseFloat(editAmount);
    if (isNaN(amountValue) || amountValue <= 0) return;
    setLoading(true);
    try {
      const { data: balanceData } = await supabase.from('user_balances').select('*').eq('user_id', user?.id).maybeSingle();
      let newAccountBalance = balanceData?.account_balance || 0;
      let newCashBalance = balanceData?.cash_balance || 0;
      const amountDiff = amountValue - editingTransaction.amount;

      if (editingTransaction.type === 'expense') {
        if (editingTransaction.payment_method === 'account') newAccountBalance -= amountDiff;
        else newCashBalance -= amountDiff;
      } else {
        if (editingTransaction.payment_method === 'account') newAccountBalance += amountDiff;
        else newCashBalance += amountDiff;
      }

      await Promise.all([
        supabase.from('transactions').update({ amount: amountValue, description: editDescription }).eq('id', editingTransaction.id),
        supabase.from('user_balances').update({ account_balance: newAccountBalance, cash_balance: newCashBalance }).eq('user_id', user?.id),
      ]);
      setShowEditModal(false);
      loadTransactions();
    } catch (error) { console.error('Error:', error); }
    finally { setLoading(false); }
  };

  const days = getDaysInMonth();
  const monthYear = currentDate.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
  const selectedDateTransactions = selectedDate ? transactions.filter((t) => t.transaction_date === selectedDate) : [];
  const formatCurrency = (n: number) => `₹${n.toFixed(2)}`;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Calendar</Text>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={styles.calendarHeader}>
        <TouchableOpacity onPress={() => {
          setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1));
          setSelectedMonth(null);
          setSelectedDate(null);
        }}>
          <ChevronLeft size={24} color={colors.primary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setShowYearModal(true)} style={styles.yearSelector}>
          <Text style={[styles.monthYear, { color: colors.text }]}>{monthYear}</Text>
          <CalendarIcon size={18} color={colors.primary} style={{ marginLeft: 8 }} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => {
          setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1));
          setSelectedMonth(null);
          setSelectedDate(null);
        }}>
          <ChevronRight size={24} color={colors.primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.yearSummaryContainer}>
        <Text style={[styles.yearSummaryTitle, { color: colors.text }]}>
          {currentDate.getFullYear()} Summary
        </Text>
        <View style={styles.yearSummaryCards}>
          <View style={[styles.yearSummaryCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.yearSummaryLabel, { color: colors.textSecondary }]}>Total Expenses</Text>
            <Text style={[styles.yearSummaryExpense, { color: colors.danger }]}>{formatCurrency(getYearSummary().totalExpense)}</Text>
          </View>
          <View style={[styles.yearSummaryCard, { backgroundColor: colors.card }]}>
            <Text style={[styles.yearSummaryLabel, { color: colors.textSecondary }]}>Total Income</Text>
            <Text style={[styles.yearSummaryIncome, { color: colors.success }]}>{formatCurrency(getYearSummary().totalIncome)}</Text>
          </View>
        </View>
      </View>

      {selectedMonth !== null && selectedDate === null && (
        <View style={styles.monthSummaryContainer}>
          <Text style={[styles.monthSummaryTitle, { color: colors.text }]}>
            {new Date(currentDate.getFullYear(), selectedMonth, 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })} Summary
          </Text>
          <View style={styles.monthSummaryCards}>
            <View style={[styles.monthSummaryCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.monthSummaryLabel, { color: colors.textSecondary }]}>Total Expenses</Text>
              <Text style={[styles.monthSummaryExpense, { color: colors.danger }]}>{formatCurrency(getMonthSummary(selectedMonth).totalExpense)}</Text>
            </View>
            <View style={[styles.monthSummaryCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.monthSummaryLabel, { color: colors.textSecondary }]}>Total Income</Text>
              <Text style={[styles.monthSummaryIncome, { color: colors.success }]}>{formatCurrency(getMonthSummary(selectedMonth).totalIncome)}</Text>
            </View>
          </View>
        </View>
      )}

      <View style={styles.weekDays}>
        {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
          <Text key={day} style={[styles.weekDay, { color: colors.textSecondary }]}>{day}</Text>
        ))}
      </View>

      <View style={styles.calendar}>
        {days.map((day, idx) => {
          if (day === null) return <View key={`e-${idx}`} style={styles.dayCell} />;
          const dayTrans = getTransactionsForDate(day);
          const hasTrans = dayTrans.length > 0;
          return (
            <TouchableOpacity key={idx} style={[styles.dayCell, hasTrans && { backgroundColor: isDark ? '#3B82F6' : '#DBEAFE', borderRadius: 8 }]}
              onPress={() => { 
                const year = currentDate.getFullYear(); 
                const month = currentDate.getMonth(); 
                const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`; 
                setSelectedDate(dateStr);
                setSelectedMonth(null);
              }}
              onLongPress={() => {
                const year = currentDate.getFullYear();
                const month = currentDate.getMonth();
                setSelectedMonth(month);
                setSelectedDate(null);
              }}>
              <Text style={[styles.dayNumber, { color: colors.text }]}>{day}</Text>
              {hasTrans && (
                <View style={styles.transactionDots}>
                  {dayTrans.some(t => t.type === 'expense') && <View style={styles.expenseDot} />}
                  {dayTrans.some(t => t.type === 'income') && <View style={styles.incomeDot} />}
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>

      {selectedDate && (
        <>
          <Text style={[styles.transactionsTitle, { color: colors.text }]}>
            Transactions for {new Date(selectedDate + 'T00:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}
          </Text>
          {selectedDateTransactions.length === 0 ? (
            <Text style={[styles.noTransactions, { color: colors.textTertiary }]}>No transactions</Text>
          ) : (
            <>
              <View style={styles.summaryContainer}>
                <View style={[styles.summaryCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Expenses</Text>
                  <Text style={[styles.expenseTotal, { color: colors.danger }]}>{formatCurrency(getDaySummary(selectedDate).totalExpense)}</Text>
                </View>
                <View style={[styles.summaryCard, { backgroundColor: colors.card }]}>
                  <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Income</Text>
                  <Text style={[styles.incomeTotal, { color: colors.success }]}>{formatCurrency(getDaySummary(selectedDate).totalIncome)}</Text>
                </View>
              </View>
              {selectedDateTransactions.map((t) => (
                <View key={t.id} style={[styles.transactionCard, { backgroundColor: colors.card }]}>
                  <View style={styles.transactionLeft}>
                    <View style={[styles.transactionIcon, t.type === 'expense' ? styles.expenseIcon : styles.incomeIcon]}>
                      {t.type === 'expense' ? <TrendingDown size={20} color="#FFFFFF" /> : <TrendingUp size={20} color="#FFFFFF" />}
                    </View>
                    <View style={styles.transactionInfo}>
                      <Text style={[styles.transactionCategory, { color: colors.text }]}>{t.category}</Text>
                      <Text style={[styles.transactionPayment, { color: colors.textSecondary }]}>{t.payment_method === 'cash' ? 'Cash' : 'Account'}</Text>
                      {t.description ? <Text style={[styles.transactionDescription, { color: colors.textTertiary }]}>{t.description}</Text> : null}
                    </View>
                  </View>
                  <View style={styles.transactionRight}>
                    <Text style={[styles.transactionAmount, { color: t.type === 'expense' ? colors.danger : colors.success }]}>
                      {t.type === 'expense' ? '-' : '+'}{formatCurrency(t.amount)}
                    </Text>
                    <View style={styles.transactionActions}>
                      <TouchableOpacity onPress={() => { setEditingTransaction(t); setEditAmount(t.amount.toString()); setEditDescription(t.description); setShowEditModal(true); }}>
                        <Edit size={16} color={colors.primary} />
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => handleDeleteTransaction(t)}>
                        <Trash2 size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </>
          )}
        </>
      )}
      </ScrollView>

      <Modal visible={showYearModal} animationType="slide" transparent={true} onRequestClose={() => setShowYearModal(false)}>
        <View style={[styles.modalContainer, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Select Year</Text>
              <TouchableOpacity onPress={() => setShowYearModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.yearList}>
              {Array.from({ length: 10 }, (_, i) => {
                const year = new Date().getFullYear() - 5 + i;
                return (
                  <TouchableOpacity
                    key={year}
                    style={[styles.yearItem, { backgroundColor: colors.input }, currentDate.getFullYear() === year && { backgroundColor: isDark ? '#1E3A8A' : '#DBEAFE' }]}
                    onPress={() => handleYearSelect(year)}>
                    <Text style={[styles.yearItemText, { color: colors.text }, currentDate.getFullYear() === year && { color: colors.primary }]}>
                      {year}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={showEditModal} animationType="slide" transparent={true} onRequestClose={() => setShowEditModal(false)}>
        <View style={[styles.modalContainer, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Edit Transaction</Text>
              <TouchableOpacity onPress={() => setShowEditModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <View style={styles.modalForm}>
              <View style={styles.inputContainer}>
                <Text style={[styles.label, { color: colors.text }]}>Amount</Text>
                <TextInput style={[styles.input, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]} value={editAmount} onChangeText={setEditAmount} keyboardType="decimal-pad" editable={!loading} />
              </View>
              <View style={styles.inputContainer}>
                <Text style={[styles.label, { color: colors.text }]}>Description</Text>
                <TextInput style={[styles.input, styles.textArea, { backgroundColor: colors.input, borderColor: colors.border, color: colors.text }]} value={editDescription} onChangeText={setEditDescription} multiline numberOfLines={3} editable={!loading} />
              </View>
              <TouchableOpacity style={[styles.submitButton, { backgroundColor: colors.primary }, loading && styles.submitButtonDisabled]} onPress={handleUpdateTransaction} disabled={loading}>
                <Text style={styles.submitButtonText}>{loading ? 'Updating...' : 'Update'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
  header: { padding: 24, paddingTop: 60, paddingBottom: 16 },
  title: { fontSize: 32, fontWeight: '700' },
  calendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, marginBottom: 16 },
  yearSelector: { flexDirection: 'row', alignItems: 'center' },
  monthYear: { fontSize: 18, fontWeight: '600' },
  yearSummaryContainer: { paddingHorizontal: 24, marginBottom: 16 },
  yearSummaryTitle: { fontSize: 18, fontWeight: '700', marginBottom: 12 },
  yearSummaryCards: { flexDirection: 'row', gap: 12 },
  yearSummaryCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  yearSummaryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  yearSummaryExpense: { fontSize: 22, fontWeight: '700' },
  yearSummaryIncome: { fontSize: 22, fontWeight: '700' },
  monthSummaryContainer: { paddingHorizontal: 24, marginBottom: 16 },
  monthSummaryTitle: { fontSize: 16, fontWeight: '600', marginBottom: 12 },
  monthSummaryCards: { flexDirection: 'row', gap: 12 },
  monthSummaryCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  monthSummaryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  monthSummaryExpense: { fontSize: 20, fontWeight: '700' },
  monthSummaryIncome: { fontSize: 20, fontWeight: '700' },
  weekDays: { flexDirection: 'row', paddingHorizontal: 24, marginBottom: 8 },
  weekDay: { flex: 1, textAlign: 'center', fontSize: 12, fontWeight: '600' },
  calendar: { flexDirection: 'row', flexWrap: 'wrap', paddingHorizontal: 24 },
  dayCell: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', padding: 4 },
  dayNumber: { fontSize: 14, fontWeight: '600' },
  transactionDots: { flexDirection: 'row', marginTop: 2, gap: 2 },
  expenseDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#EF4444' },
  incomeDot: { width: 4, height: 4, borderRadius: 2, backgroundColor: '#10B981' },
  transactionsTitle: { fontSize: 16, fontWeight: '600', marginTop: 24, marginBottom: 16, paddingHorizontal: 24 },
  summaryContainer: { flexDirection: 'row', gap: 12, marginBottom: 16, paddingHorizontal: 24 },
  summaryCard: { flex: 1, borderRadius: 12, padding: 16, alignItems: 'center' },
  summaryLabel: { fontSize: 12, fontWeight: '600', marginBottom: 8 },
  expenseTotal: { fontSize: 20, fontWeight: '700' },
  incomeTotal: { fontSize: 20, fontWeight: '700' },
  noTransactions: { textAlign: 'center', fontSize: 14, marginTop: 20, paddingHorizontal: 24 },
  transactionCard: { borderRadius: 12, padding: 16, marginBottom: 8, marginHorizontal: 24, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  transactionLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  transactionIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  expenseIcon: { backgroundColor: '#EF4444' },
  incomeIcon: { backgroundColor: '#10B981' },
  transactionInfo: { marginLeft: 12, flex: 1 },
  transactionCategory: { fontSize: 16, fontWeight: '600' },
  transactionPayment: { fontSize: 12, marginTop: 2 },
  transactionDescription: { fontSize: 12, marginTop: 2 },
  transactionRight: { alignItems: 'flex-end' },
  transactionAmount: { fontSize: 16, fontWeight: '700' },
  transactionActions: { flexDirection: 'row', marginTop: 8, gap: 12 },
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  modalForm: { paddingHorizontal: 24, paddingBottom: 32 },
  inputContainer: { marginBottom: 16 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16 },
  textArea: { height: 80, textAlignVertical: 'top' },
  submitButton: { borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  yearList: { paddingHorizontal: 24, paddingBottom: 32 },
  yearItem: { padding: 16, borderRadius: 12, marginBottom: 8 },
  yearItemText: { fontSize: 16, fontWeight: '600' },
});
