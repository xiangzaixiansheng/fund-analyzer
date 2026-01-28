/**
 * 报告生成模块
 * 生成格式化的分析报告
 */

import chalk from 'chalk';
import Table from 'cli-table3';

/**
 * 打印基金分析报告
 */
export function printReport(analysis) {
  const { fundCode, fundName, currentData, stagePerformance, recommendation, positionAnalysis } = analysis;

  console.log('\n' + '='.repeat(60));
  console.log(chalk.bold.cyan(`  ${fundName} (${fundCode})`));
  console.log('='.repeat(60));

  // 当前数据
  printCurrentData(currentData);

  // 阶段涨幅
  printStagePerformance(stagePerformance);

  // 持仓分析（如果有）
  if (positionAnalysis) {
    printPositionAnalysis(positionAnalysis);
  }

  // 操作建议
  printRecommendation(recommendation);

  console.log('='.repeat(60) + '\n');
}

/**
 * 打印当前数据
 */
function printCurrentData(data) {
  console.log('\n' + chalk.bold('📊 当前数据'));
  console.log('-'.repeat(40));

  const table = new Table({
    chars: { 'mid': '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    style: { head: [], border: [] }
  });

  table.push(
    ['单位净值', `${data.netValue} (${data.netValueDate})`],
    ['今日估值', formatGrowth(data.estimateGrowth) + (data.estimateTime ? ` (${data.estimateTime})` : '')],
    ['基金规模', data.scale || '-'],
    ['基金经理', data.manager || '-']
  );

  console.log(table.toString());
}

/**
 * 打印阶段涨幅
 */
function printStagePerformance(performance) {
  console.log('\n' + chalk.bold('📈 阶段涨幅'));
  console.log('-'.repeat(40));

  const table = new Table({
    head: ['周期', '涨幅', '排名', '评级'],
    style: { head: ['cyan'] }
  });

  const stages = ['近1周', '近1月', '近3月', '近6月', '近1年'];
  stages.forEach(stage => {
    const data = performance[stage];
    if (data) {
      table.push([
        stage,
        formatGrowth(data.growth),
        data.rank || '-',
        formatRating(data.rating)
      ]);
    }
  });

  console.log(table.toString());
}

/**
 * 打印持仓分析
 */
function printPositionAnalysis(analysis) {
  console.log('\n' + chalk.bold('💰 持仓分析'));
  console.log('-'.repeat(40));

  const table = new Table({
    chars: { 'mid': '', 'left-mid': '', 'mid-mid': '', 'right-mid': '' },
    style: { head: [], border: [] }
  });

  const profitColor = analysis.profit >= 0 ? chalk.green : chalk.red;
  const todayColor = analysis.todayEstimateChange >= 0 ? chalk.green : chalk.red;

  table.push(
    ['持仓金额', `${analysis.currentAmount.toFixed(2)} 元`],
    ['持仓成本', `${analysis.cost.toFixed(2)} 元`],
    ['累计盈亏', profitColor(`${analysis.profit >= 0 ? '+' : ''}${analysis.profit.toFixed(2)} 元 (${analysis.profitRate >= 0 ? '+' : ''}${analysis.profitRate.toFixed(2)}%)`)],
    ['今日估算', todayColor(`${analysis.todayEstimateChange >= 0 ? '+' : ''}${analysis.todayEstimateChange.toFixed(2)} 元`)],
    ['安全边际', `${analysis.safetyMargin.toFixed(2)}%`]
  );

  console.log(table.toString());
}

/**
 * 打印操作建议
 */
function printRecommendation(recommendation) {
  console.log('\n' + chalk.bold('🎯 操作建议'));
  console.log('-'.repeat(40));

  // 操作建议
  const actionColor = getActionColor(recommendation.action);
  let actionText = `${recommendation.actionText}`;
  if (recommendation.amount > 0) {
    actionText += ` ${recommendation.amount} 元`;
  }

  const confidenceText = {
    high: chalk.green('强烈推荐'),
    medium: chalk.yellow('适中'),
    low: chalk.gray('谨慎参考')
  };

  console.log(`\n${chalk.bold('建议:')} ${actionColor(actionText)} (${confidenceText[recommendation.confidence]})`);

  // 理由
  if (recommendation.reasons.length > 0) {
    console.log(`\n${chalk.bold('理由:')}`);
    recommendation.reasons.forEach((reason, i) => {
      console.log(`  ${i + 1}. ${reason}`);
    });
  }

  // 风险提示
  if (recommendation.warnings && recommendation.warnings.length > 0) {
    console.log(`\n${chalk.bold.yellow('⚠️ 风险提示:')}`);
    recommendation.warnings.forEach(warning => {
      console.log(`  • ${chalk.yellow(warning)}`);
    });
  }
}

/**
 * 格式化涨跌幅
 */
function formatGrowth(value) {
  if (value === undefined || value === null) return '-';
  const num = parseFloat(value);
  if (isNaN(num)) return '-';

  const formatted = `${num >= 0 ? '+' : ''}${num.toFixed(2)}%`;
  if (num > 0) return chalk.red(formatted);   // 中国股市：红涨绿跌
  if (num < 0) return chalk.green(formatted);
  return formatted;
}

/**
 * 格式化评级
 */
function formatRating(rating) {
  const colors = {
    '优秀': chalk.red.bold,
    '良好': chalk.yellow,
    '中等': chalk.white,
    '偏弱': chalk.gray,
    '较差': chalk.green,  // 绿色表示差
    '一般': chalk.gray
  };
  const colorFn = colors[rating] || chalk.white;
  return colorFn(rating);
}

/**
 * 获取操作建议颜色
 */
function getActionColor(action) {
  const colors = {
    buy: chalk.red.bold,
    partial_sell: chalk.green.bold,
    sell: chalk.green.bold,
    hold: chalk.yellow,
    wait: chalk.gray,
    consider_buy: chalk.cyan,
    watch: chalk.gray
  };
  return colors[action] || chalk.white;
}

/**
 * 打印持仓列表
 */
export function printHoldings(holdings) {
  if (!holdings || holdings.length === 0) {
    console.log(chalk.gray('  暂无持仓数据'));
    return;
  }

  console.log('\n' + chalk.bold('📋 前十大持仓'));
  console.log('-'.repeat(40));

  const table = new Table({
    head: ['序号', '股票名称', '占比', '今日涨跌'],
    style: { head: ['cyan'] }
  });

  holdings.forEach((holding, i) => {
    table.push([
      i + 1,
      holding.name,
      holding.ratio,
      formatGrowth(parseFloat(holding.dayChange?.replace('%', '') || 0))
    ]);
  });

  console.log(table.toString());
}

/**
 * 打印多只基金的汇总
 */
export function printBatchSummary(analyses) {
  console.log('\n' + '='.repeat(60));
  console.log(chalk.bold.cyan('  📊 基金操作建议汇总'));
  console.log('='.repeat(60) + '\n');

  const table = new Table({
    head: ['基金名称', '今日估值', '持仓盈利', '操作建议', '建议金额'],
    style: { head: ['cyan'] },
    colWidths: [25, 12, 12, 15, 12]
  });

  analyses.forEach(analysis => {
    const { fundName, currentData, positionAnalysis, recommendation } = analysis;

    table.push([
      fundName?.substring(0, 20) || '-',
      formatGrowth(currentData?.estimateGrowth),
      positionAnalysis ? formatGrowth(positionAnalysis.profitRate) : '-',
      recommendation?.actionText || '-',
      recommendation?.amount > 0 ? `${recommendation.amount}元` : '-'
    ]);
  });

  console.log(table.toString());

  // 分类统计
  const actions = analyses.map(a => a.recommendation?.action).filter(Boolean);
  const buyCount = actions.filter(a => ['buy', 'consider_buy'].includes(a)).length;
  const sellCount = actions.filter(a => ['sell', 'partial_sell'].includes(a)).length;
  const holdCount = actions.filter(a => ['hold', 'wait', 'watch'].includes(a)).length;

  console.log(`\n${chalk.bold('统计:')} 建议买入: ${chalk.red(buyCount)} | 建议卖出: ${chalk.green(sellCount)} | 持有观望: ${chalk.yellow(holdCount)}`);
  console.log('='.repeat(60) + '\n');
}
