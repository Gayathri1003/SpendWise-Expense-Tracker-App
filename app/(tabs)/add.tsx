import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Modal, KeyboardAvoidingView, Platform } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Category } from '@/types/database';
import { Wallet, Banknote, TrendingDown, TrendingUp, X } from 'lucide-react-native';
import { getCategoryIcon } from '@/lib/categoryIcons';

export default function AddTransactionScreen() {
  const { user } = useAuth();
  const { colors } = useTheme();
  const [amount, setAmount] = useState('');
  const [type, setType] = useState<'expense' | 'income'>('expense');
  const [category, setCategory] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'cash' | 'account'>('account');
  const [description, setDescription] = useState('');
  const [transactionDate, setTransactionDate] = useState(new Date().toISOString().split('T')[0]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCategoryModal, setShowCategoryModal] = useState(false);

  useEffect(() => { loadCategories(); }, [type]);

  const loadCategories = async () => {
    const { data } = await supabase.from('categories').select('*').eq('type', type).order('name');
    if (data) {
      setCategories(data);
      if (data.length > 0 && !category) setCategory(data[0].name);
    }
  };

  const handleAddTransaction = async () => {
    if (!amount || !category) { setError('Please fill required fields'); return; }
    const amountValue = parseFloat(amount);
    if (isNaN(amountValue) || amountValue <= 0) { setError('Please enter valid amount'); return; }

    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const { data: balanceData } = await supabase.from('user_balances').select('*').eq('user_id', user?.id).maybeSingle();
      let newAccountBalance = balanceData?.account_balance || 0;
      let newCashBalance = balanceData?.cash_balance || 0;

      if (type === 'expense') {
        if (paymentMethod === 'account') newAccountBalance -= amountValue;
        else newCashBalance -= amountValue;
      } else {
        if (paymentMethod === 'account') newAccountBalance += amountValue;
        else newCashBalance += amountValue;
      }

      const [transRes, balRes] = await Promise.all([
        supabase.from('transactions').insert({ user_id: user?.id, amount: amountValue, type, category, payment_method: paymentMethod, description, transaction_date: transactionDate }),
        supabase.from('user_balances').update({ account_balance: newAccountBalance, cash_balance: newCashBalance }).eq('user_id', user?.id),
      ]);

      if (transRes.error) throw transRes.error;
      if (balRes.error) throw balRes.error;

      setSuccess('Transaction added successfully!');
      setAmount('');
      setDescription('');
      setTransactionDate(new Date().toISOString().split('T')[0]);
      setTimeout(() => setSuccess(''), 3000);
    } catch (err: any) {
      setError(err.message || 'Failed to add transaction');
    } finally {
      setLoading(false);
    }
  };

  const selectedCategory = categories.find((c) => c.name === category);

  return (
    <KeyboardAvoidingView style={[styles.container, { backgroundColor: colors.background }]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.text }]}>Add Transaction</Text>
        </View>
        <ScrollView style={styles.innerContainer}>
      {error ? <Text style={[styles.errorText, { backgroundColor: colors.isDark ? '#7F1D1D' : '#FEE2E2', color: colors.danger }]}>{error}</Text> : null}
      {success ? <Text style={[styles.successText, { backgroundColor: colors.isDark ? '#064E3B' : '#D1FAE5', color: colors.success }]}>{success}</Text> : null}

      <View style={styles.typeSelector}>
        <TouchableOpacity style={[styles.typeButton, { backgroundColor: colors.card, borderColor: colors.border }, type === 'expense' && { backgroundColor: colors.danger, borderColor: colors.danger }]}
          onPress={() => { setType('expense'); setCategory(''); }}>
          <TrendingDown size={24} color={type === 'expense' ? '#FFFFFF' : colors.danger} />
          <Text style={[styles.typeButtonText, { color: type === 'expense' ? '#FFFFFF' : colors.textSecondary }]}>Expense</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.typeButton, { backgroundColor: colors.card, borderColor: colors.border }, type === 'income' && { backgroundColor: colors.success, borderColor: colors.success }]}
          onPress={() => { setType('income'); setCategory(''); }}>
          <TrendingUp size={24} color={type === 'income' ? '#FFFFFF' : colors.success} />
          <Text style={[styles.typeButtonText, { color: type === 'income' ? '#FFFFFF' : colors.textSecondary }]}>Income</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.form}>
        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Amount</Text>
          <TextInput style={[styles.amountInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} placeholder="0.00" placeholderTextColor={colors.textTertiary} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" editable={!loading} />
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Category</Text>
          <TouchableOpacity style={[styles.categoryButton, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={() => setShowCategoryModal(true)}>
            {selectedCategory && (
              <View style={styles.categoryIconContainer}>
                {getCategoryIcon(selectedCategory.name, 20, selectedCategory.color)}
              </View>
            )}
            <Text style={[styles.categoryButtonText, { color: colors.text }]}>{category || 'Select category'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Payment Method</Text>
          <View style={styles.paymentSelector}>
            <TouchableOpacity style={[styles.paymentButton, { backgroundColor: colors.card, borderColor: colors.border }, paymentMethod === 'account' && { backgroundColor: colors.primary, borderColor: colors.primary }]} onPress={() => setPaymentMethod('account')}>
              <Wallet size={20} color={paymentMethod === 'account' ? '#FFFFFF' : colors.primary} />
              <Text style={[styles.paymentButtonText, { color: paymentMethod === 'account' ? '#FFFFFF' : colors.textSecondary }]}>Account</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.paymentButton, { backgroundColor: colors.card, borderColor: colors.border }, paymentMethod === 'cash' && { backgroundColor: colors.success, borderColor: colors.success }]} onPress={() => setPaymentMethod('cash')}>
              <Banknote size={20} color={paymentMethod === 'cash' ? '#FFFFFF' : colors.success} />
              <Text style={[styles.paymentButtonText, { color: paymentMethod === 'cash' ? '#FFFFFF' : colors.textSecondary }]}>Cash</Text>
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Date</Text>
          <TextInput style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} placeholder="YYYY-MM-DD" placeholderTextColor={colors.textTertiary} value={transactionDate} onChangeText={setTransactionDate} editable={!loading} />
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Description (Optional)</Text>
          <TextInput style={[styles.input, styles.textArea, { backgroundColor: colors.card, borderColor: colors.border, color: colors.text }]} placeholder="Add a note..." placeholderTextColor={colors.textTertiary} value={description} onChangeText={setDescription} multiline numberOfLines={3} editable={!loading} />
        </View>

        <TouchableOpacity style={[styles.submitButton, { backgroundColor: colors.primary }, loading && styles.submitButtonDisabled]} onPress={handleAddTransaction} disabled={loading}>
          <Text style={styles.submitButtonText}>{loading ? 'Adding...' : 'Add Transaction'}</Text>
        </TouchableOpacity>
      </View>

      <Modal visible={showCategoryModal} animationType="slide" transparent={true} onRequestClose={() => setShowCategoryModal(false)}>
        <View style={[styles.modalContainer, { backgroundColor: colors.modalOverlay }]}>
          <View style={[styles.modalContent, { backgroundColor: colors.card }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryModal(false)}>
                <X size={24} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
            <ScrollView style={styles.categoriesList}>
              {categories.map((cat) => (
                <TouchableOpacity key={cat.id} style={[styles.categoryItem, { backgroundColor: colors.input }, category === cat.name && { backgroundColor: colors.isDark ? '#1E3A8A' : '#DBEAFE' }]}
                  onPress={() => { setCategory(cat.name); setShowCategoryModal(false); }}>
                  <View style={styles.categoryIconContainer}>
                    {getCategoryIcon(cat.name, 24, cat.color)}
                  </View>
                  <Text style={[styles.categoryItemText, { color: colors.text }]}>{cat.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      </Modal>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screen: { flex: 1 },
  innerContainer: { flex: 1 },
  header: { padding: 24, paddingTop: 60 },
  title: { fontSize: 32, fontWeight: '700' },
  typeSelector: { flexDirection: 'row', marginHorizontal: 24, marginBottom: 24, gap: 12 },
  typeButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 12, padding: 16, gap: 8 },
  typeButtonText: { fontSize: 16, fontWeight: '600' },
  form: { paddingHorizontal: 24 },
  inputContainer: { marginBottom: 20 },
  label: { fontSize: 14, fontWeight: '600', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16 },
  amountInput: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 32, fontWeight: '700' },
  textArea: { height: 80, textAlignVertical: 'top' },
  categoryButton: { borderWidth: 1, borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center' },
  categoryButtonText: { fontSize: 16, fontWeight: '600' },
  categoryIconContainer: { marginRight: 12 },
  paymentSelector: { flexDirection: 'row', gap: 12 },
  paymentButton: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderRadius: 12, padding: 16, gap: 8 },
  paymentButtonText: { fontSize: 14, fontWeight: '600' },
  submitButton: { borderRadius: 12, padding: 16, alignItems: 'center', marginTop: 8, marginBottom: 32 },
  submitButtonDisabled: { opacity: 0.6 },
  submitButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
  errorText: { fontSize: 14, marginHorizontal: 24, marginBottom: 16, textAlign: 'center', padding: 12, borderRadius: 8 },
  successText: { fontSize: 14, marginHorizontal: 24, marginBottom: 16, textAlign: 'center', padding: 12, borderRadius: 8 },
  modalContainer: { flex: 1, justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24, maxHeight: '70%' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  categoriesList: { paddingHorizontal: 24 },
  categoryItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8 },
  categoryItemText: { fontSize: 16, fontWeight: '600' },
});
