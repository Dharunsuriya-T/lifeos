import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import Svg, { Circle, Rect, G } from 'react-native-svg';
import { calculateAnalyticsData } from '../utils/calculators';
import { useTheme } from '../hooks/ThemeContext';

interface Props {
  sync: any;
  navigation: any;
}

export default function AnalyticsScreen({ sync, navigation }: Props) {
  const { goals, roadmaps, roadmapNodes, tasks, projects, projectMilestones, habits, habitLogs, journals, horizonGoals } = sync;
  const { colors } = useTheme();

  const data = calculateAnalyticsData(
    goals,
    roadmaps,
    roadmapNodes,
    tasks,
    projects,
    projectMilestones,
    habits,
    habitLogs,
    journals,
    horizonGoals
  );

  const radius = 55;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (data.growthScore / 100) * circumference;

  // Custom SVG Bar Chart calculation
  const chartHeight = 100;
  const barWidth = 24;
  const gap = 16;
  const totalChartWidth = (barWidth + gap) * data.growthTrends.length - gap;

  const getInsightCategory = (text: string) => {
    const lower = text.toLowerCase();
    if (lower.includes('growth')) return 'Growth';
    if (lower.includes('habit')) return 'Habit';
    if (lower.includes('journal') || lower.includes('reflection')) return 'Reflection';
    if (lower.includes('mood')) return 'Mindset';
    return 'Insight';
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.bg }]}>
      {/* Header */}
      <View style={[styles.header, { backgroundColor: colors.surface, borderBottomColor: colors.surfaceBorder }]}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Text style={[styles.backBtnText, { color: colors.primary }]}>Back</Text>
        </TouchableOpacity>
        <Text style={[styles.title, { color: colors.text }]}>Growth Analytics</Text>
        <View style={{ width: 60 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Growth Score Dial */}
        <View style={[styles.dialCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.cardLabel, { color: colors.primary }]}>Composite Growth Score</Text>
          <View style={styles.dialWrapper}>
            <Svg width="150" height="150" viewBox="0 0 150 150">
              <Circle
                cx="75"
                cy="75"
                r={radius}
                stroke={colors.surfaceBorder}
                strokeWidth={strokeWidth}
                fill="transparent"
              />
              <G transform="rotate(-90 75 75)">
                <Circle
                  cx="75"
                  cy="75"
                  r={radius}
                  stroke={colors.primary}
                  strokeWidth={strokeWidth}
                  fill="transparent"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                  strokeLinecap="round"
                />
              </G>
            </Svg>
            <View style={styles.dialTextWrapper}>
              <Text style={[styles.dialNumber, { color: colors.text }]}>{data.growthScore}%</Text>
              <Text style={[styles.dialSub, { color: colors.textMuted }]}>This Week</Text>
            </View>
          </View>
        </View>

        {/* Weekly Trend Charts */}
        <View style={[styles.chartCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.cardLabel, { color: colors.primary }]}>6-Week Growth Trend</Text>
          <View style={styles.chartWrapper}>
            <Svg width={totalChartWidth} height={chartHeight + 20}>
              {data.growthTrends.map((trend, idx) => {
                const barHeight = (trend.score / 100) * chartHeight;
                const x = idx * (barWidth + gap);
                const y = chartHeight - barHeight;

                return (
                  <G key={idx}>
                    <Rect
                      x={x}
                      y={0}
                      width={barWidth}
                      height={chartHeight}
                      rx="4"
                      fill={colors.bg}
                    />
                    <Rect
                      x={x}
                      y={y}
                      width={barWidth}
                      height={barHeight}
                      rx="4"
                      fill={colors.primary}
                    />
                  </G>
                );
              })}
            </Svg>
          </View>
          <View style={[styles.labelsRow, { width: totalChartWidth, alignSelf: 'center' }]}>
            {data.growthTrends.map((trend, idx) => (
              <Text key={idx} style={[styles.trendLabel, { width: barWidth, textAlign: 'center', color: colors.textMuted }]}>
                {trend.weekLabel.split(' ')[0]}
              </Text>
            ))}
          </View>
          <View style={[styles.labelsRow, { width: totalChartWidth, alignSelf: 'center', marginTop: 4 }]}>
            {data.growthTrends.map((trend, idx) => (
              <Text key={idx} style={[styles.trendScore, { width: barWidth, textAlign: 'center', color: colors.text }]}>
                {trend.score}%
              </Text>
            ))}
          </View>
        </View>

        {/* Reflection Insights */}
        <View style={[styles.insightsCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.cardLabel, { color: colors.primary }]}>Personal Reflection Insights</Text>
          <View style={styles.insightsList}>
            {data.reflectionInsights.map((insight, idx) => (
              <View key={idx} style={[styles.insightItem, { backgroundColor: colors.bg, borderColor: colors.surfaceBorder }]}>
                <View style={[styles.badgeContainer, { backgroundColor: colors.primaryLight }]}>
                  <Text style={[styles.insightCategoryText, { color: colors.primary }]}>
                    {getInsightCategory(insight).toUpperCase()}
                  </Text>
                </View>
                <Text style={[styles.insightText, { color: colors.text }]}>{insight}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Goal Velocity Estimator */}
        <View style={[styles.velocityCard, { backgroundColor: colors.surface, borderColor: colors.surfaceBorder }]}>
          <Text style={[styles.cardLabel, { color: colors.primary }]}>Goal Velocity Forecasts</Text>
          {Object.keys(data.goalEstimatedCompletionDays).length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textMuted }]}>Add tasks to your active goals to generate estimates.</Text>
          ) : (
            Object.entries(data.goalEstimatedCompletionDays).map(([title, days], idx) => (
              <View key={idx} style={[styles.velocityItem, { borderBottomColor: colors.surfaceBorder }]}>
                <Text style={[styles.goalTitle, { color: colors.text }]} numberOfLines={1}>Goal: {title}</Text>
                <Text style={[styles.daysValue, days <= 15 ? { color: colors.success } : { color: colors.warning }]}>
                  {days === 0 ? 'Completed' : `Est. ${days} days`}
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
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    paddingTop: 48,
    borderBottomWidth: 1,
  },
  backBtn: {
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: 'bold',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  scrollContent: {
    padding: 20,
    gap: 16,
  },
  dialCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 10,
    alignSelf: 'flex-start',
  },
  dialWrapper: {
    width: 150,
    height: 150,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  dialTextWrapper: {
    position: 'absolute',
    justifyContent: 'center',
    alignItems: 'center',
  },
  dialNumber: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  dialSub: {
    fontSize: 10,
    marginTop: 2,
  },
  chartCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  chartWrapper: {
    alignItems: 'center',
    marginVertical: 12,
  },
  labelsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  trendLabel: {
    fontSize: 9,
    fontWeight: 'bold',
  },
  trendScore: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  insightsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
  },
  insightsList: {
    gap: 12,
    marginTop: 8,
  },
  insightItem: {
    flexDirection: 'column',
    gap: 6,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  badgeContainer: {
    paddingVertical: 2,
    paddingHorizontal: 6,
    borderRadius: 4,
    alignSelf: 'flex-start',
  },
  insightCategoryText: {
    fontSize: 8.5,
    fontWeight: 'bold',
  },
  insightText: {
    fontSize: 12.5,
    lineHeight: 18,
  },
  velocityCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 10,
  },
  velocityItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
  },
  goalTitle: {
    flex: 1,
    fontSize: 13.5,
    fontWeight: '600',
  },
  daysValue: {
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyText: {
    fontSize: 12.5,
    textAlign: 'center',
    paddingVertical: 10,
  },
});
