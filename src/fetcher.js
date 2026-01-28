/**
 * 基金数据获取模块
 * 从天天基金网获取基金详细信息
 */

import axios from 'axios';
import * as cheerio from 'cheerio';

// 设置请求头，模拟浏览器
const headers = {
  'User-Agent': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
  'Referer': 'http://fund.eastmoney.com/',
  'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/webp,*/*;q=0.8',
};

/**
 * 获取基金基本信息和净值数据
 */
export async function fetchFundInfo(fundCode) {
  const url = `http://fund.eastmoney.com/${fundCode}.html`;

  try {
    const response = await axios.get(url, { headers, timeout: 10000 });
    const $ = cheerio.load(response.data);

    // 基金名称
    const fundName = $('div.fundDetail-tit').text().trim().split('(')[0].trim();

    // 基金类型和风险等级
    const typeInfo = $('div.infoOfFund td').first().text();

    // 单位净值
    const netValue = $('dl.dataItem02 dd.dataNums span.ui-font-large').first().text().trim();

    // 日涨跌幅
    const dayGrowth = $('dl.dataItem02 dd.dataNums span.ui-font-middle').first().text().trim();

    // 净值日期
    const netValueDate = $('dl.dataItem02 dt span').first().text().match(/\d{4}-\d{2}-\d{2}/)?.[0] || '';

    // 估算净值和涨跌
    const estimateText = $('span#gz_gsz').text().trim();
    const estimateGrowth = $('span#gz_gszzl').text().trim();

    // 阶段涨幅数据
    const stageData = {};
    const stageLabels = ['近1周', '近1月', '近3月', '近6月', '今年来', '近1年', '近2年', '近3年'];
    $('div.dataOfFund ul.ui-tab-content li[data-1]').first().find('td').each((i, el) => {
      if (i > 0 && i <= stageLabels.length) {
        stageData[stageLabels[i - 1]] = $(el).text().trim();
      }
    });

    // 从页面提取阶段涨幅
    const rows = $('table.ui-table-hover tbody tr');
    if (rows.length > 0) {
      const cells = $(rows[0]).find('td');
      stageLabels.forEach((label, idx) => {
        if (cells[idx]) {
          stageData[label] = $(cells[idx]).text().trim();
        }
      });
    }

    // 基金规模
    const scale = $('div.infoOfFund td').filter((i, el) => $(el).text().includes('规模')).text().match(/[\d.]+亿/)?.[0] || '';

    // 基金经理
    const manager = $('div.infoOfFund td a').filter((i, el) => $(el).attr('href')?.includes('manager')).first().text().trim();

    // 成立日期
    const establishDate = $('div.infoOfFund td').filter((i, el) => $(el).text().includes('成立日')).text().match(/\d{4}-\d{2}-\d{2}/)?.[0] || '';

    return {
      code: fundCode,
      name: fundName,
      netValue: parseFloat(netValue) || 0,
      netValueDate,
      dayGrowth: parseGrowth(dayGrowth),
      estimateValue: parseFloat(estimateText) || 0,
      estimateGrowth: parseGrowth(estimateGrowth),
      scale,
      manager,
      establishDate,
      stageData,
      success: true
    };
  } catch (error) {
    console.error(`获取基金 ${fundCode} 信息失败:`, error.message);
    return { code: fundCode, success: false, error: error.message };
  }
}

/**
 * 获取基金阶段涨幅详细数据 (通过 API)
 */
export async function fetchStageData(fundCode) {
  // 使用东方财富的 API 获取数据
  const apiUrl = `http://api.fund.eastmoney.com/f10/jjjz?fundCode=${fundCode}&pageIndex=1&pageSize=1&callback=jQuery`;

  try {
    // 尝试从阶段涨幅页面获取数据
    const url = `http://fundf10.eastmoney.com/jdzf_${fundCode}.html`;
    const response = await axios.get(url, { headers, timeout: 10000 });
    const $ = cheerio.load(response.data);

    const stageData = {};
    const rankData = {};

    // 解析阶段涨幅表格 - 适配不同的表格结构
    const tables = $('table');
    let targetTable = null;

    tables.each((i, table) => {
      const text = $(table).text();
      if (text.includes('近1周') && text.includes('近1月') && text.includes('阶段涨幅')) {
        targetTable = $(table);
        return false;
      }
    });

    if (targetTable) {
      const rows = targetTable.find('tr');
      const stageLabels = ['近1周', '近1月', '近3月', '近6月', '今年来', '近1年', '近2年', '近3年'];

      rows.each((i, row) => {
        const cells = $(row).find('td');
        const firstCell = $(cells[0]).text().trim();

        if (firstCell === '阶段涨幅') {
          cells.each((j, cell) => {
            if (j > 0 && j <= stageLabels.length) {
              stageData[stageLabels[j - 1]] = $(cell).text().trim();
            }
          });
        } else if (firstCell === '同类排名') {
          cells.each((j, cell) => {
            if (j > 0 && j <= stageLabels.length) {
              rankData[stageLabels[j - 1]] = $(cell).text().trim();
            }
          });
        }
      });
    }

    // 如果表格解析失败，尝试备用方法
    if (Object.keys(stageData).length === 0) {
      // 尝试从基金首页获取阶段涨幅
      const mainUrl = `http://fund.eastmoney.com/${fundCode}.html`;
      const mainResponse = await axios.get(mainUrl, { headers, timeout: 10000 });
      const $main = cheerio.load(mainResponse.data);

      // 解析阶段涨幅区域
      const stageLabels = ['近1周', '近1月', '近3月', '近6月', '今年来', '近1年', '近2年', '近3年'];
      const stageSection = $main('div.dataOfFund');

      // 获取文本并解析
      const pageText = $main('body').text();

      // 使用正则匹配阶段涨幅数据
      stageLabels.forEach(label => {
        const regex = new RegExp(label + '[\\s\\S]*?([\\-\\+]?\\d+\\.?\\d*)%', 'i');
        const match = pageText.match(regex);
        if (match) {
          stageData[label] = match[1] + '%';
        }
      });
    }

    return { stageData, rankData, success: Object.keys(stageData).length > 0 };
  } catch (error) {
    return { stageData: {}, rankData: {}, success: false };
  }
}

/**
 * 获取基金持仓数据
 */
export async function fetchHoldings(fundCode) {
  const url = `http://fundf10.eastmoney.com/ccmx_${fundCode}.html`;

  try {
    const response = await axios.get(url, { headers, timeout: 10000 });
    const $ = cheerio.load(response.data);

    const holdings = [];

    // 获取最新一期的持仓
    const table = $('table.w782').first();
    const rows = table.find('tbody tr');

    rows.each((i, row) => {
      if (i >= 10) return; // 只取前10大持仓

      const cells = $(row).find('td');
      const stockCode = $(cells[1]).text().trim();
      const stockName = $(cells[2]).text().trim();
      const ratio = $(cells[6]).text().trim();
      const currentPrice = $(cells[3]).text().trim();
      const dayChange = $(cells[4]).text().trim();

      if (stockCode && stockName) {
        holdings.push({
          code: stockCode,
          name: stockName,
          ratio,
          currentPrice,
          dayChange
        });
      }
    });

    return { holdings, success: true };
  } catch (error) {
    return { holdings: [], success: false };
  }
}

/**
 * 获取实时估值数据
 */
export async function fetchEstimate(fundCode) {
  const url = `http://fundgz.1234567.com.cn/js/${fundCode}.js`;

  try {
    const response = await axios.get(url, {
      headers: { ...headers, 'Referer': `http://fund.eastmoney.com/${fundCode}.html` },
      timeout: 5000
    });

    const match = response.data.match(/jsonpgz\((.*)\)/);
    if (match) {
      const data = JSON.parse(match[1]);
      return {
        fundCode: data.fundcode,
        name: data.name,
        netValue: parseFloat(data.dwjz),          // 单位净值
        estimateValue: parseFloat(data.gsz),       // 估算净值
        estimateGrowth: parseFloat(data.gszzl),    // 估算涨跌幅
        estimateTime: data.gztime,                 // 估算时间
        success: true
      };
    }
    return { success: false };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

/**
 * 解析涨跌幅字符串为数字
 */
function parseGrowth(str) {
  if (!str) return 0;
  const num = parseFloat(str.replace('%', ''));
  return isNaN(num) ? 0 : num;
}

/**
 * 综合获取基金所有数据
 */
export async function fetchAllFundData(fundCode) {
  const [basicInfo, stageInfo, holdings, estimate] = await Promise.all([
    fetchFundInfo(fundCode),
    fetchStageData(fundCode),
    fetchHoldings(fundCode),
    fetchEstimate(fundCode)
  ]);

  // 合并数据
  const result = {
    ...basicInfo,
    stageData: stageInfo.stageData || basicInfo.stageData || {},
    rankData: stageInfo.rankData || {},
    holdings: holdings.holdings || [],
  };

  // 优先使用实时估值数据
  if (estimate.success) {
    result.estimateValue = estimate.estimateValue;
    result.estimateGrowth = estimate.estimateGrowth;
    result.estimateTime = estimate.estimateTime;
  }

  return result;
}
