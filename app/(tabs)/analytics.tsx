import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Modal } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { useTheme } from '@/contexts/ThemeContext';
import { supabase } from '@/lib/supabase';
import { Transaction } from '@/types/database';
import { BarChart3, TrendingUp, TrendingDown, X, Calendar as CalendarIcon } from 'lucide-react-native';
import { useFocusEffect } from '@react-navigation/native';

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [showYearModal, setShowYearModal] = useState(false);
  const [monthlyData, setMonthlyData] = useState<Array<{ month: number; expense: number; income: number }>>([]);
  const [categoryData, setCategoryData] = useState<Array<{ category: string; amount: number }>>([]);

  useFocusEffect(React.useCallback(() => {
    loadAnalytics();
  }, [selectedYear]));

  const loadAnalytics = async () => {
    if (!user) return;
    const firstDay = `${selectedYear}-01-01`;
    const lastDay = `${selectedYear}-12-31`;
    const { data } = await supabase.from('transactions').select('*').eq('user_id', user.id)
      .gte('transaction_date', firstDay).lte('transaction_date', lastDay).order('transaction_date', { ascending: false });
    
    if (data) {
      setTransactions(data);
      calculateMonthlyData(data);
      calculateCategoryData(data);
    }
  };

  const calculateMonthlyData = (trans: Transaction[]) => {
    const monthly = Array.from({ length: 12 }, (_, i) => ({ month: i, expense: 0, income: 0 }));
    trans.forEach((t) => {
      const date = new Date(t.transaction_date);
      const month = date.getMonth();
      if (t.type === 'expense') {
        monthly[month].expense += t.amount;
      } else {
        monthly[month].income += t.amount;
      }
    });
    setMonthlyData(monthly);
  };

  const calculateCategoryData = (trans: Transaction[]) => {
    const categoryMap = new Map<string, number>();
    trans.filter(t => t.type === 'expense').forEach((t) => {
      const current = categoryMap.get(t.category) || 0;
      categoryMap.set(t.category, current + t.amount);
    });
    const sorted = Array.from(categoryMap.entries())
      .map(([category, amount]) => ({ category, amount }))
      .sort((a, b) => b.amount - a.amount);
    setCategoryData(sorted);
  };

  const getYearSummary = () => {
    const totalExpense = transactions.filter((t) => t.type === 'expense').reduce((sum, t) => sum + t.amount, 0);
    const totalIncome = transactions.filter((t) => t.type === 'income').reduce((sum, t) => sum + t.amount, 0);
    return { totalExpense, totalIncome, netBalance: totalIncome - totalExpense };
  };

  const getMaxValue = () => {
    const maxExpense = Math.max(...monthlyData.map(m => m.expense), 0);
    const maxIncome = Math.max(...monthlyData.map(m => m.income), 0);
    return Math.max(maxExpense, maxIncome, 1);
  };

  const formatCurrency = (n: number) => `₹${n.toFixed(2)}`;
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const summary = getYearSummary();
  const maxValue = getMaxValue();
  const CHART_HEIGHT = 200;
  const POINT_SPACING = 60;
  const BAR_WIDTH = 28;
  const chartWidth = Math.max(monthlyData.length * POINT_SPACING, POINT_SPACING);
  const getBarHeight = (value: number) => (maxValue > 0 ? (value / maxValue) * CHART_HEIGHT : 0);
  const getBarLeft = (idx: number) => idx * POINT_SPACING + (POINT_SPACING - BAR_WIDTH) / 2;
  const getXPosition = (idx: number) => getBarLeft(idx) + BAR_WIDTH / 2;
  const getYPosition = (value: number) => CHART_HEIGHT - getBarHeight(value);

  const dynamicStyles = StyleSheet.create({
    ratioBarContainer: { height: 24, borderRadius: 12, backgroundColor: colors.input, overflow: 'hidden', marginBottom: 12 },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Analytics</Text>
        <TouchableOpacity onPress={() => setShowYearModal(true)} style={[styles.yearButton, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <CalendarIcon size={18} color={colors.primary} />
          <Text style={[styles.yearButtonText, { color: colors.text }]}>{selectedYear}</Text>
        </TouchableOpacity>
      </View>

      <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 120 }}>
      <View style={[styles.summaryCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.summaryTitle, { color: colors.text }]}>{selectedYear} Overview</Text>
        <View style={styles.summaryGrid}>
          <View style={styles.summaryItem}>
            <TrendingDown size={24} color={colors.danger} />
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Expenses</Text>
            <Text style={[styles.summaryValue, { color: colors.danger }]}>{formatCurrency(summary.totalExpense)}</Text>
          </View>
          <View style={styles.summaryItem}>
            <TrendingUp size={24} color={colors.success} />
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Total Income</Text>
            <Text style={[styles.summaryValue, { color: colors.success }]}>{formatCurrency(summary.totalIncome)}</Text>
          </View>
          <View style={styles.summaryItem}>
            <BarChart3 size={24} color={summary.netBalance >= 0 ? colors.success : colors.danger} />
            <Text style={[styles.summaryLabel, { color: colors.textSecondary }]}>Net Balance</Text>
            <Text style={[styles.summaryValue, { color: summary.netBalance >= 0 ? colors.success : colors.danger }]}>
              {formatCurrency(summary.netBalance)}
            </Text>
          </View>
        </View>
      </View>

      <View style={[styles.chartCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.chartTitle, { color: colors.text }]}>Monthly Trends</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chartScrollView}>
          <View style={styles.chartContainer}>
            <View style={styles.yAxisContainer}>
              {[100, 75, 50, 25, 0].map((percent) => (
                <View key={percent} style={styles.yAxisLine}>
                  <Text style={[styles.yAxisLabel, { color: colors.textSecondary }]}>
                    {maxValue > 0 ? formatCurrency((maxValue * percent) / 100) : '₹0'}
                  </Text>
                  <View style={[styles.yAxisGridLine, { backgroundColor: colors.border }]} />
                </View>
              ))}
            </View>
            <View style={styles.chartArea}>
              <View style={[styles.lineChartContainer, { width: chartWidth }]}>
                <View style={styles.barsLayer}>
                  {monthlyData.map((data, idx) => (
                    <View
                      key={`bar-${idx}`}
                      style={[
                        styles.expenseBar,
                        {
                          left: getBarLeft(idx),
                          height: getBarHeight(data.expense),
                          backgroundColor: colors.danger,
                        },
                      ]}
                    />
                  ))}
                </View>
                <View style={styles.linePath}>
                  {monthlyData.map((data, idx) => {
                    if (idx === 0) return null;
                    const prevData = monthlyData[idx - 1];
                    const x1 = getXPosition(idx - 1);
                    const y1 = getYPosition(prevData.income);
                    const x2 = getXPosition(idx);
                    const y2 = getYPosition(data.income);
                    const length = Math.sqrt(Math.pow(x2 - x1, 2) + Math.pow(y2 - y1, 2));
                    const angle = Math.atan2(y2 - y1, x2 - x1) * (180 / Math.PI);
                    return (
                      <View
                        key={`income-line-${idx}`}
                        style={[
                          styles.lineSegment,
                          {
                            width: length,
                            left: x1,
                            top: y1,
                            transform: [{ rotate: `${angle}deg` }],
                            backgroundColor: colors.success,
                          },
                        ]}
                      />
                    );
                  })}
                </View>
                {monthlyData.map((data, idx) => (
                  <View key={`income-point-${idx}`} style={styles.dataPointContainer}>
                    <View
                      style={[
                        styles.dataPoint,
                        {
                          left: getXPosition(idx) - 4,
                          top: getYPosition(data.income) - 4,
                          backgroundColor: colors.success,
                        },
                      ]}
                    />
                    <Text style={[styles.monthLabel, { left: idx * POINT_SPACING, width: POINT_SPACING, color: colors.textSecondary }]}>
                      {monthNames[data.month]}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </View>
        </ScrollView>
        <View style={[styles.legend, { borderTopColor: colors.border }]}>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: colors.danger }]} />
            <Text style={[styles.legendText, { color: colors.text }]}>Expense</Text>
          </View>
          <View style={styles.legendItem}>
            <View style={[styles.legendColor, { backgroundColor: colors.success }]} />
            <Text style={[styles.legendText, { color: colors.text }]}>Income</Text>
          </View>
        </View>
      </View>

      {categoryData.length > 0 && (
        <View style={[styles.chartCard, { backgroundColor: colors.card }]}>
          <Text style={[styles.chartTitle, { color: colors.text }]}>Category Breakdown</Text>
          <View style={styles.categoryList}>
            {categoryData.map((item, idx) => {
              const total = categoryData.reduce((sum, cat) => sum + cat.amount, 0);
              const percentage = (item.amount / total) * 100;
              return (
                <View key={idx} style={styles.categoryItem}>
                  <View style={styles.categoryHeader}>
                    <Text style={[styles.categoryName, { color: colors.text }]}>{item.category}</Text>
                    <Text style={[styles.categoryAmount, { color: colors.danger }]}>{formatCurrency(item.amount)}</Text>
                  </View>
                  <View style={[styles.progressBarContainer, { backgroundColor: colors.input }]}>
                    <View style={[styles.progressBar, { 
                      width: `${percentage}%`, 
                      backgroundColor: colors.danger 
                    }]} />
                  </View>
                  <Text style={[styles.categoryPercentage, { color: colors.textSecondary }]}>{percentage.toFixed(1)}% of total</Text>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <View style={[styles.chartCard, { backgroundColor: colors.card }]}>
        <Text style={[styles.chartTitle, { color: colors.text }]}>Spending Ratio</Text>
        {summary.totalIncome > 0 ? (
          <>
            <View style={styles.ratioContainer}>
              <View style={[dynamicStyles.ratioBarContainer, { backgroundColor: colors.input }]}>
                <View style={[styles.ratioBar, { 
                  width: `${Math.min((summary.totalExpense / summary.totalIncome) * 100, 100)}%`,
                  backgroundColor: (summary.totalExpense / summary.totalIncome) > 0.8 ? colors.danger : colors.success
                }]} />
              </View>
              <Text style={[styles.ratioText, { color: colors.text }]}>
                {((summary.totalExpense / summary.totalIncome) * 100).toFixed(1)}% of income spent
              </Text>
            </View>
            <View style={styles.ratioStats}>
              <View style={styles.ratioStatItem}>
                <Text style={[styles.ratioStatLabel, { color: colors.textSecondary }]}>Expense</Text>
                <Text style={[styles.ratioStatValue, { color: colors.danger }]}>{formatCurrency(summary.totalExpense)}</Text>
              </View>
              <View style={styles.ratioStatItem}>
                <Text style={[styles.ratioStatLabel, { color: colors.textSecondary }]}>Income</Text>
                <Text style={[styles.ratioStatValue, { color: colors.success }]}>{formatCurrency(summary.totalIncome)}</Text>
              </View>
            </View>
          </>
        ) : (
          <Text style={[styles.noDataText, { color: colors.textTertiary }]}>No income data available</Text>
        )}
      </View>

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
                    style={[styles.yearItem, { backgroundColor: colors.input }, selectedYear === year && { backgroundColor: isDark ? '#1E3A8A' : '#DBEAFE' }]}
                    onPress={() => { setSelectedYear(year); setShowYearModal(false); }}>
                    <Text style={[styles.yearItemText, { color: colors.text }, selectedYear === year && { color: colors.primary }]}>
                      {year}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { flex: 1 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, paddingTop: 60 },
  title: { fontSize: 32, fontWeight: '700' },
  yearButton: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 12, borderWidth: 1, gap: 8 },
  yearButtonText: { fontSize: 16, fontWeight: '600' },
  summaryCard: { marginHorizontal: 24, borderRadius: 16, padding: 20, marginBottom: 24 },
  summaryTitle: { fontSize: 20, fontWeight: '700', marginBottom: 16 },
  summaryGrid: { flexDirection: 'row', gap: 12 },
  summaryItem: { flex: 1, alignItems: 'center' },
  summaryLabel: { fontSize: 12, fontWeight: '600', marginTop: 8 },
  summaryValue: { fontSize: 18, fontWeight: '700', marginTop: 4 },
  chartCard: { marginHorizontal: 24, borderRadius: 16, padding: 20, marginBottom: 24 },
  chartTitle: { fontSize: 20, fontWeight: '700', marginBottom: 20 },
  chartScrollView: { marginTop: 8 },
  chartContainer: { flexDirection: 'row', height: 240, paddingRight: 16 },
  yAxisContainer: { width: 60, justifyContent: 'space-between', paddingRight: 8 },
  yAxisLine: { flexDirection: 'row', alignItems: 'center', height: '25%' },
  yAxisLabel: { fontSize: 10, fontWeight: '600', width: 50 },
  yAxisGridLine: { flex: 1, height: 1, marginLeft: 4 },
  chartArea: { flex: 1, position: 'relative', height: 240 },
  lineChartContainer: { height: 200, position: 'relative', marginTop: 8 },
  barsLayer: { position: 'absolute', bottom: 0, left: 0, right: 0, height: 200 },
  expenseBar: { position: 'absolute', bottom: 0, width: 28, borderRadius: 12 },
  linePath: { position: 'absolute', width: '100%', height: 200 },
  lineSegment: { position: 'absolute', height: 2 },
  dataPointContainer: { position: 'absolute', width: '100%', height: 200 },
  dataPoint: { position: 'absolute', width: 8, height: 8, borderRadius: 4 },
  monthLabel: { position: 'absolute', top: 208, fontSize: 11, fontWeight: '600', textAlign: 'center' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 24, paddingTop: 16, borderTopWidth: 1 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  legendColor: { width: 16, height: 16, borderRadius: 4 },
  legendText: { fontSize: 14, fontWeight: '600' },
  categoryList: { marginTop: 8 },
  categoryItem: { marginBottom: 20 },
  categoryHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  categoryName: { fontSize: 16, fontWeight: '600' },
  categoryAmount: { fontSize: 16, fontWeight: '700' },
  progressBarContainer: { height: 12, borderRadius: 6, overflow: 'hidden', marginBottom: 4 },
  progressBar: { height: '100%', borderRadius: 6 },
  categoryPercentage: { fontSize: 12, fontWeight: '600' },
  ratioContainer: { marginTop: 8 },
  ratioBar: { height: '100%', borderRadius: 12 },
  ratioText: { fontSize: 16, fontWeight: '600', textAlign: 'center', marginBottom: 16 },
  ratioStats: { flexDirection: 'row', gap: 16 },
  ratioStatItem: { flex: 1 },
  ratioStatLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  ratioStatValue: { fontSize: 18, fontWeight: '700' },
  noDataText: { textAlign: 'center', fontSize: 14, padding: 20 },
  modalContainer: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.5)' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingTop: 24 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingBottom: 16 },
  modalTitle: { fontSize: 20, fontWeight: '700' },
  yearList: { paddingHorizontal: 24, paddingBottom: 32 },
  yearItem: { padding: 16, borderRadius: 12, marginBottom: 8 },
  yearItemText: { fontSize: 16, fontWeight: '600' },
});

