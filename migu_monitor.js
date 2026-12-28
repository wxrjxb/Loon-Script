// 咪咕悦看 - 状态监控（cron）
// 用抓到的 Cookie 调 .acq 查询接口，播报签到/抽奖/任务状态。
// 注意：完整数据（抽奖次数/任务列表）需新鲜 iszIdva 指纹 Cookie；
// 静态 Cookie 只能拿到会员基础信息。领取动作需原生签名，此处只播报不领取。

const PREFIX = 'migu_yuekan_';
const UA = 'CMREAD_iPhone_Appstore_1206*2622_V12.15.3(1206*2622;Apple;iPhone18,3;iOS 26.7.3;OS 26_7_3;zh_CN;JSBridge=1.0;https;normalTextMode)';
const BASE = 'https://n.cmread.com';

function get(url, cb) {
  $httpClient.get({
    url: url,
    headers: {
      'User-Agent': UA,
      'Cookie': $persistentStore.read(PREFIX + 'cookie') || '',
      'x-requested-with': 'XMLHttpRequest',
      'Referer': 'https://n.cmread.com/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1'
    },
    timeout: 15
  }, cb);
}

function main() {
  const cookie = $persistentStore.read(PREFIX + 'cookie');
  if (!cookie) {
    $done({ title: '咪咕悦看监控', content: '未抓到 Cookie，先打开咪咕悦看刷一下福利中心页面' });
    return;
  }

  get(BASE + '/nap/ftl/welfare_daily_sign.acq', function (err, resp, data) {
    let lines = [];
    if (!err && resp && resp.status === 200) {
      try {
        const j = JSON.parse(data);
        const d = (j.data || {});
        const ui = (d.userInfo && d.userInfo.fusionMemberProfile) || {};
        const lt = d.userLottery || {};
        lines.push('会员: isMember=' + (ui.isMember || '?') + ' 剩余' + (ui.endDays || '?') + '天');
        if (lt.lotteryNum !== undefined) {
          lines.push('抽奖: 剩余' + lt.lotteryNum + '次 / 已抽' + lt.drawedTimes + ' / 今日' + lt.dayDrawNum);
        } else {
          lines.push('抽奖: 数据为空(需新鲜指纹Cookie，请打开App后再跑)');
        }
      } catch (e) {
        lines.push('解析失败: ' + data.slice(0, 80));
      }
    } else {
      lines.push('查询失败: ' + (err || (resp && resp.status)));
    }
    $done({ title: '咪咕悦看监控', content: lines.join('\n') });
  });
}

main();
