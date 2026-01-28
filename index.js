#!/usr/bin/env node

/**
 * 基金分析工具
 *
 * 使用方法:
 *   node index.js <基金代码>                     # 只分析基金
 *   node index.js <基金代码> -a <金额> -p <盈利率>  # 分析并给出操作建议
 *   node index.js -b <代码1,代码2,...>           # 批量分析多只基金
 *
 * 示例:
 *   node index.js 017193                        # 分析有色基金
 *   node index.js 017193 -a 13881 -p 12.09      # 分析有色基金，持仓13881元，盈利12.09%
 *   node index.js 012886 -a 18344 -p 9.77       # 分析光伏基金
 *   node index.js -b 017193,012886              # 批量分析
 */

import { Command } from 'commander';
import chalk from 'chalk';
import { fetchAllFundData } from './src/fetcher.js';
import { analyzeFund } from './src/analyzer.js';
import { printReport, printHoldings, printBatchSummary } from './src/reporter.js';

const program = new Command();

program
  .name('fund-analyzer')
  .description('基金分析工具 - 自动获取基金数据并给出操作建议')
  .version('1.0.0');

program
  .argument('[fundCode]', '基金代码')
  .option('-a, --amount <number>', '持仓金额（元）', parseFloat)
  .option('-p, --profit <number>', '盈利率（%）', parseFloat)
  .option('-c, --cost <number>', '持仓成本（元）', parseFloat)
  .option('-b, --batch <codes>', '批量分析多只基金，用逗号分隔')
  .option('-h, --holdings', '显示持仓明细')
  .option('-j, --json', '输出JSON格式')
  .option('-s, --simple', '简洁输出模式')
  .action(async (fundCode, options) => {
    try {
      // 批量分析模式
      if (options.batch) {
        const codes = options.batch.split(',').map(c => c.trim());
        await batchAnalyze(codes, options);
        return;
      }

      // 单只基金分析
      if (!fundCode) {
        console.log(chalk.yellow('请输入基金代码'));
        console.log(chalk.gray('示例: node index.js 017193'));
        console.log(chalk.gray('      node index.js 017193 -a 13881 -p 12.09'));
        program.help();
        return;
      }

      await analyzeSingleFund(fundCode, options);
    } catch (error) {
      console.error(chalk.red('错误:'), error.message);
      process.exit(1);
    }
  });

/**
 * 分析单只基金
 */
async function analyzeSingleFund(fundCode, options) {
  console.log(chalk.gray(`\n正在获取基金 ${fundCode} 数据...`));

  // 获取基金数据
  const fundData = await fetchAllFundData(fundCode);

  if (!fundData.success) {
    console.error(chalk.red(`获取基金数据失败: ${fundData.error || '未知错误'}`));
    return;
  }

  // 构建用户持仓信息
  let userPosition = null;
  if (options.amount) {
    userPosition = {
      amount: options.amount,
      profitRate: options.profit || 0,
      cost: options.cost || null
    };
  }

  // 分析基金
  const analysis = analyzeFund(fundData, userPosition);

  // 输出结果
  if (options.json) {
    console.log(JSON.stringify(analysis, null, 2));
  } else if (options.simple) {
    printSimpleResult(analysis);
  } else {
    printReport(analysis);
    if (options.holdings && fundData.holdings) {
      printHoldings(fundData.holdings);
    }
  }
}

/**
 * 批量分析多只基金
 */
async function batchAnalyze(codes, options) {
  console.log(chalk.gray(`\n正在分析 ${codes.length} 只基金...\n`));

  const analyses = [];

  for (const code of codes) {
    try {
      console.log(chalk.gray(`  获取 ${code}...`));
      const fundData = await fetchAllFundData(code);

      if (fundData.success) {
        const analysis = analyzeFund(fundData, null);
        analyses.push(analysis);
      } else {
        console.log(chalk.yellow(`  ${code} 获取失败，跳过`));
      }
    } catch (error) {
      console.log(chalk.yellow(`  ${code} 处理失败: ${error.message}`));
    }
  }

  if (options.json) {
    console.log(JSON.stringify(analyses, null, 2));
  } else {
    printBatchSummary(analyses);
  }
}

/**
 * 简洁输出
 */
function printSimpleResult(analysis) {
  const { fundName, fundCode, currentData, recommendation, positionAnalysis } = analysis;

  console.log(`\n${fundName} (${fundCode})`);
  console.log(`今日估值: ${currentData.estimateGrowth >= 0 ? '+' : ''}${currentData.estimateGrowth?.toFixed(2) || 0}%`);

  if (positionAnalysis) {
    console.log(`持仓盈利: ${positionAnalysis.profitRate >= 0 ? '+' : ''}${positionAnalysis.profitRate.toFixed(2)}%`);
  }

  const actionEmoji = {
    buy: '📈',
    partial_sell: '📉',
    sell: '🔴',
    hold: '⏸️',
    wait: '👀',
    consider_buy: '🤔',
    watch: '👁️'
  };

  console.log(`\n${actionEmoji[recommendation.action] || '📊'} ${recommendation.actionText}${recommendation.amount > 0 ? ` ${recommendation.amount}元` : ''}`);
  recommendation.reasons.forEach(r => console.log(`  • ${r}`));
  console.log('');
}

// 运行程序
program.parse();
