/**
 * 咪咕悦看「福利中心」青龙面板定时脚本
 *
 * 用法（青龙）：
 *   1. 在青龙「环境变量」新建：MIGU_COOKIE = <完整 Cookie 串>（从 Loon 抓包复制）
 *   2. 在「定时任务」新建：task migu-yuekan.js，cron 建议每 30 分钟一次
 *   3. 通知：脚本优先用青龙内置 sendNotify，没有就只 console.log
 *
 * 说明：
 *   - 只调 .acq 查询接口（仅需 Cookie，不需要 dSDaipTi 签名）
 *   - 完整数据（抽奖次数/任务列表）需新鲜 iszIdva 指纹，几十分钟失效；
 *     脚本会标注「数据已过期」，此时需要重新抓包更新 Cookie
 *   - 领取动作（签到/抽奖/碎片）走 .json + 原生签名，本脚本不涉及
 */

const UA = 'CMREAD_iPhone_Appstore_1206*2622_V12.15.3(1206*2622;Apple;iPhone18,3;iOS 26.7.3;OS 26_7_3;zh_CN;JSBridge=1.0;https;normalTextMode)';
const BASE = 'https://n.cmread.com';

// 任务类型对照
const MT = {
  '54': '看剧/看书时长',
  '59': '看视频',
  '56': '阅读任务',
  '33': '阅读任务',
  '72': '任务',
  '73': '任务',
};

const cookie = process.env.MIGU_COOKIE || '';

function httpGet(url) {
  return new Promise((resolve) => {
    const headers = {
      'User-Agent': UA,
      'Cookie': cookie,
      'x-requested-with': 'XMLHttpRequest',
      'Referer': BASE + '/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1',
    };
    const h = require('https');
    const req = h.get(url, { headers, timeout: 15000 }, (res) => {
      let data = '';
      res.on('data', (c) => (data += c));
      res.on('end', () => resolve({ status: res.statusCode, data }));
    });
    req.on('timeout', () => { req.destroy(); resolve({ status: -1, data: 'timeout' }); });
    req.on('error', (e) => resolve({ status: -1, data: String(e) }));
  });
}

async function main() {
  if (!cookie) {
    console.log('❌ 未配置 MIGU_COOKIE 环境变量，请先在青龙面板添加');
    return;
  }

  const lines = [];
  const sign = await httpGet(BASE + '/nap/ftl/welfare_daily_sign.acq');
  if (sign.status === 200) {
    try {
      const d = JSON.parse(sign.data).data || {};
      const ui = (d.userInfo && d.userInfo.fusionMemberProfile) || {};
      const lt = d.userLottery || {};
      lines.push('【会员】isMember=' + (ui.isMember ?? '?') + ' 剩余 ' + (ui.endDays ?? '?') + ' 天');
      if (lt.lotteryNum !== undefined) {
        lines.push('【抽奖】剩余 ' + lt.lotteryNum + ' 次 / 已抽 ' + lt.drawedTimes + ' / 今日 ' + lt.dayDrawNum);
      } else {
        lines.push('【抽奖】数据为空 → 指纹 Cookie 已过期，需重新抓包');
      }
      if (d.currentTime) lines.push('服务器时间：' + d.currentTime);
    } catch (e) {
      lines.push('签到数据解析失败');
    }
  } else {
    lines.push('签到查询失败 status=' + sign.status + '（Cookie 可能过期）');
  }

  const task = await httpGet(BASE + '/nap/ftl/task_check_in.acq');
  if (task.status === 200) {
    try {
      const d = JSON.parse(task.data).data || {};
      const infos = d.activityInfos || {};
      const keys = Object.keys(infos);
      if (keys.length > 0) {
        let doing = 0;
        keys.forEach((aid) => {
          const em = infos[aid].ereadMissions || {};
          const n = parseInt(em.cycleFinishedNumbers || '0', 10);
          if (n > 0) doing++;
        });
        lines.push('【任务】共 ' + keys.length + ' 个活动，进行中 ' + doing + ' 个');
      } else {
        lines.push('【任务】列表为空 → 指纹 Cookie 已过期');
      }
    } catch (e) {
      lines.push('任务数据解析失败');
    }
  } else {
    lines.push('任务查询失败 status=' + task.status);
  }

  const msg = lines.join('\n');
  console.log('========== 咪咕悦看监控 ==========');
  console.log(msg);
  console.log('==================================');

  // 通知（青龙内置 sendNotify，若存在）
  try {
    const notify = require(process.env.SEND_NOTIFY_JS || './sendNotify');
    await notify.sendNotify('咪咕悦看监控', msg);
  } catch (e) {
    // 无 sendNotify，仅 console
  }
}

main().catch((e) => console.log('执行异常：', e));
