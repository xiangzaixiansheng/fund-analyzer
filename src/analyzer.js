/**
 * 基金分析模块
 * 根据基金数据和用户持仓信息，给出操作建议
 */

/**
 * 分析基金并给出操作建议
 * @param {Object} fundData - 基金数据
 * @param {Object} userPosition - 用户持仓信息 { amount, profitRate, cost }
 */
export function analyzeFund(fundData, userPosition = null) {
  const analysis = {
    fundCode: fundData.code,
    fundName: fundData.name,
    currentData: extractCurrentData(fundData),
    stagePerformance: analyzeStagePerformance(fundData),
    riskLevel: assessRiskLevel(fundData),
    recommendation: null,
    reasons: [],
    warnings: []
  };

  // 根据是否有持仓信息，给出不同的建议
  if (userPosition && userPosition.amount > 0) {
    analysis.positionAnalysis = analyzePosition(fundData, userPosition);
    analysis.recommendation = generateRecommendationWithPosition(fundData, userPosition, analysis);
  } else {
    analysis.recommendation = generateRecommendationNoPosition(fundData, analysis);
  }

  return analysis;
}

/**
 * 提取当前数据
 */
function extractCurrentData(fundData) {
  return {
    netValue: fundData.netValue,
    netValueDate: fundData.netValueDate,
    dayGrowth: fundData.dayGrowth,
    estimateGrowth: fundData.estimateGrowth,
    estimateTime: fundData.estimateTime,
    scale: fundData.scale,
    manager: fundData.manager
  };
}

/**
 * 分析阶段表现
 */
function analyzeStagePerformance(fundData) {
  const stageData = fundData.stageData || {};
  const rankData = fundData.rankData || {};

  const performance = {};
  const stages = ['近1周', '近1月', '近3月', '近6月', '今年来', '近1年'];

  stages.forEach(stage => {
    const growth = parseFloat(stageData[stage]?.replace('%', '') || 0);
    const rank = rankData[stage] || '';
    const [current, total] = rank.split('|').map(s => parseInt(s.trim()) || 0);

    let rating = '一般';
    if (total > 0) {
      const percentile = current / total;
      if (percentile <= 0.1) rating = '优秀';
      else if (percentile <= 0.25) rating = '良好';
      else if (percentile <= 0.5) rating = '中等';
      else if (percentile <= 0.75) rating = '偏弱';
      else rating = '较差';
    }

    performance[stage] = { growth, rank, rating };
  });

  return performance;
}

/**
 * 评估风险等级
 */
function assessRiskLevel(fundData) {
  const stages = fundData.stageData || {};
  const week = parseFloat(stages['近1周']?.replace('%', '') || 0);
  const month = parseFloat(stages['近1月']?.replace('%', '') || 0);

  // 计算波动性
  const volatility = Math.abs(week) + Math.abs(month - week * 4);

  if (volatility > 30) return { level: '高', score: 3, description: '短期波动剧烈' };
  if (volatility > 15) return { level: '中高', score: 2.5, description: '波动较大' };
  if (volatility > 8) return { level: '中', score: 2, description: '波动适中' };
  return { level: '中低', score: 1.5, description: '相对平稳' };
}

/**
 * 分析用户持仓
 */
function analyzePosition(fundData, userPosition) {
  const { amount, profitRate, cost } = userPosition;

  // 计算成本和盈利
  const calculatedCost = cost || (amount / (1 + profitRate / 100));
  const profit = amount - calculatedCost;

  // 今日估算盈亏
  const todayEstimateChange = amount * (fundData.estimateGrowth || 0) / 100;

  // 如果按今日估值，收盘后的盈利率
  const afterTodayProfitRate = profitRate + (fundData.estimateGrowth || 0);

  return {
    currentAmount: amount,
    cost: calculatedCost,
    profit,
    profitRate,
    todayEstimateChange,
    afterTodayProfitRate,
    // 安全边际：盈利能承受多少下跌
    safetyMargin: profitRate > 0 ? profitRate : 0
  };
}

/**
 * 有持仓时的建议
 */
function generateRecommendationWithPosition(fundData, userPosition, analysis) {
  const { estimateGrowth = 0 } = fundData;
  const { profitRate, amount } = userPosition;
  const stageData = fundData.stageData || {};

  const week = parseFloat(stageData['近1周']?.replace('%', '') || 0);
  const month = parseFloat(stageData['近1月']?.replace('%', '') || 0);

  let action = 'hold'; // hold, buy, sell, partial_sell
  let actionAmount = 0;
  let confidence = 'medium'; // high, medium, low
  const reasons = [];
  const warnings = [];

  // 场景1：今日大涨（>3%）且有盈利
  if (estimateGrowth > 3 && profitRate > 5) {
    action = 'partial_sell';
    actionAmount = Math.round(amount * 0.2); // 卖出20%
    confidence = 'high';
    reasons.push(`今日大涨 ${estimateGrowth.toFixed(2)}%，短期涨幅过快`);
    reasons.push(`已盈利 ${profitRate.toFixed(2)}%，建议落袋为安部分利润`);
    if (week > 8) {
      reasons.push(`近1周涨幅 ${week.toFixed(2)}%，累积涨幅较大`);
    }
  }
  // 场景2：今日大涨但盈利不多
  else if (estimateGrowth > 3 && profitRate <= 5 && profitRate > 0) {
    action = 'hold';
    confidence = 'medium';
    reasons.push(`今日大涨 ${estimateGrowth.toFixed(2)}%，但总盈利仅 ${profitRate.toFixed(2)}%`);
    reasons.push('建议继续持有，等待更好的止盈时机');
    warnings.push('如果近期继续上涨，可考虑部分止盈');
  }
  // 场景3：今日下跌（<-1%）但有盈利安全垫
  else if (estimateGrowth < -1 && profitRate > Math.abs(estimateGrowth) + 2) {
    action = 'buy';
    actionAmount = Math.min(1000, Math.round(amount * 0.1));
    confidence = 'medium';
    reasons.push(`今日回调 ${estimateGrowth.toFixed(2)}%，但仍有 ${profitRate.toFixed(2)}% 盈利`);
    reasons.push('回调是加仓机会，可小额补仓摊低成本');
    if (month > 10) {
      reasons.push(`近1月涨幅 ${month.toFixed(2)}%，整体趋势向好`);
    }
  }
  // 场景4：今日下跌且盈利较少或亏损
  else if (estimateGrowth < -1 && profitRate < 3) {
    action = 'hold';
    confidence = 'low';
    reasons.push(`今日下跌 ${estimateGrowth.toFixed(2)}%，盈利安全垫不足`);
    reasons.push('建议观望，不建议追跌加仓');
    if (profitRate < 0) {
      warnings.push(`当前亏损 ${Math.abs(profitRate).toFixed(2)}%，需耐心等待反弹`);
    }
  }
  // 场景5：今日涨幅适中（0-3%）且有盈利
  else if (estimateGrowth > 0 && estimateGrowth <= 3 && profitRate > 10) {
    action = 'partial_sell';
    actionAmount = Math.round(amount * 0.1); // 卖出10%
    confidence = 'medium';
    reasons.push(`已盈利 ${profitRate.toFixed(2)}%，可考虑小额止盈`);
    reasons.push(`今日涨 ${estimateGrowth.toFixed(2)}%，趋势仍在`);
  }
  // 场景6：震荡行情
  else {
    action = 'hold';
    confidence = 'medium';
    reasons.push('当前行情震荡，建议持有观望');
    if (profitRate > 0) {
      reasons.push(`当前盈利 ${profitRate.toFixed(2)}%，保持持有`);
    }
  }

  // 添加通用警告
  if (month > 20) {
    warnings.push(`近1月涨幅 ${month.toFixed(2)}%，短期涨幅较大，注意风险`);
  }
  if (week > 10) {
    warnings.push(`近1周涨幅 ${week.toFixed(2)}%，短期可能有回调压力`);
  }

  return {
    action,
    actionText: getActionText(action),
    amount: actionAmount,
    confidence,
    reasons,
    warnings
  };
}

/**
 * 无持仓时的建议
 */
function generateRecommendationNoPosition(fundData, analysis) {
  const { estimateGrowth = 0 } = fundData;
  const stageData = fundData.stageData || {};

  const week = parseFloat(stageData['近1周']?.replace('%', '') || 0);
  const month = parseFloat(stageData['近1月']?.replace('%', '') || 0);
  const threeMonth = parseFloat(stageData['近3月']?.replace('%', '') || 0);

  let action = 'wait';
  let confidence = 'medium';
  const reasons = [];
  const warnings = [];

  // 趋势判断
  const isUpTrend = month > 5 && threeMonth > 10;
  const isHot = week > 5 && month > 15;
  const isOverheated = week > 8 && month > 25;

  // 场景1：过热，不建议追高
  if (isOverheated) {
    action = 'wait';
    confidence = 'high';
    reasons.push(`近1周涨 ${week.toFixed(2)}%，近1月涨 ${month.toFixed(2)}%`);
    reasons.push('短期涨幅过大，不建议追高买入');
    warnings.push('等待回调后再考虑入场');
  }
  // 场景2：今日回调，可以关注
  else if (estimateGrowth < -2 && isUpTrend) {
    action = 'consider_buy';
    confidence = 'medium';
    reasons.push(`今日回调 ${estimateGrowth.toFixed(2)}%，整体趋势向上`);
    reasons.push(`近1月涨 ${month.toFixed(2)}%，近3月涨 ${threeMonth.toFixed(2)}%`);
    reasons.push('可考虑小额建仓试探');
  }
  // 场景3：温和上涨，可以关注
  else if (estimateGrowth > 0 && estimateGrowth < 3 && !isHot) {
    action = 'consider_buy';
    confidence = 'low';
    reasons.push('当前行情温和，可考虑建仓');
    reasons.push('建议分批买入，控制风险');
  }
  // 场景4：今日大涨，观望
  else if (estimateGrowth > 3) {
    action = 'wait';
    confidence = 'medium';
    reasons.push(`今日大涨 ${estimateGrowth.toFixed(2)}%，不建议追涨`);
    reasons.push('等待回调后再入场');
  }
  // 默认
  else {
    action = 'watch';
    confidence = 'low';
    reasons.push('行情不明朗，建议观望');
  }

  return {
    action,
    actionText: getActionText(action),
    amount: 0,
    confidence,
    reasons,
    warnings
  };
}

/**
 * 获取操作文本
 */
function getActionText(action) {
  const texts = {
    hold: '持有观望',
    buy: '建议加仓',
    sell: '建议卖出',
    partial_sell: '建议部分止盈',
    wait: '等待观望',
    consider_buy: '可考虑买入',
    watch: '持续关注'
  };
  return texts[action] || '观望';
}

/**
 * 生成操作摘要
 */
export function generateSummary(analysis) {
  const { recommendation, currentData, positionAnalysis } = analysis;

  let summary = `【${analysis.fundName}】\n`;
  summary += `今日估值: ${currentData.estimateGrowth >= 0 ? '+' : ''}${currentData.estimateGrowth?.toFixed(2) || 0}%\n`;

  if (positionAnalysis) {
    summary += `持仓盈利: ${positionAnalysis.profitRate >= 0 ? '+' : ''}${positionAnalysis.profitRate?.toFixed(2)}%\n`;
    summary += `今日盈亏: ${positionAnalysis.todayEstimateChange >= 0 ? '+' : ''}${positionAnalysis.todayEstimateChange?.toFixed(0)}元\n`;
  }

  summary += `\n操作建议: ${recommendation.actionText}`;
  if (recommendation.amount > 0) {
    summary += ` ${recommendation.amount}元`;
  }
  summary += ` (${recommendation.confidence === 'high' ? '强烈' : recommendation.confidence === 'medium' ? '适中' : '谨慎'})\n`;

  summary += `\n理由:\n`;
  recommendation.reasons.forEach((r, i) => {
    summary += `${i + 1}. ${r}\n`;
  });

  if (recommendation.warnings.length > 0) {
    summary += `\n风险提示:\n`;
    recommendation.warnings.forEach((w, i) => {
      summary += `⚠️ ${w}\n`;
    });
  }

  return summary;
}
