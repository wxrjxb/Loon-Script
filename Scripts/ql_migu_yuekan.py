#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
咪咕悦看「福利中心」青龙面板定时脚本（Python 版）

用法（青龙）：
  1. 环境变量新建：MIGU_COOKIE = <完整 Cookie 串>（Loon 抓包复制）
  2. 定时任务：task migu_yuekan_ql.py，cron 建议 */30 * * * *
  3. 通知：优先青龙 notify.py 的 send()，没有就 print

只调 .acq 查询接口（仅 Cookie，无需 dSDaipTi 签名）。
完整数据（抽奖/任务）需新鲜 iszIdva 指纹，几十分钟失效。
"""
import os, json, sys
import urllib.request

UA = ('CMREAD_iPhone_Appstore_1206*2622_V12.15.3(1206*2622;Apple;iPhone18,3;'
      'iOS 26.7.3;OS 26_7_3;zh_CN;JSBridge=1.0;https;normalTextMode)')
BASE = 'https://n.cmread.com'
COOKIE = os.environ.get('MIGU_COOKIE', '')

MT = {'54': '看剧/看书时长', '59': '看视频', '56': '阅读', '33': '阅读',
      '72': '任务', '73': '任务'}


def http_get(url):
    req = urllib.request.Request(url)
    req.add_header('User-Agent', UA)
    req.add_header('Cookie', COOKIE)
    req.add_header('x-requested-with', 'XMLHttpRequest')
    req.add_header('Referer', BASE + '/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1')
    try:
        with urllib.request.urlopen(req, timeout=15) as r:
            return r.status, r.read().decode('utf-8')
    except Exception as e:
        return -1, str(e)


def main():
    if not COOKIE:
        print('未配置 MIGU_COOKIE 环境变量')
        return

    lines = []
    st, data = http_get(BASE + '/nap/ftl/welfare_daily_sign.acq')
    if st == 200:
        try:
            d = json.loads(data).get('data', {})
            ui = (d.get('userInfo') or {}).get('fusionMemberProfile', {})
            lt = d.get('userLottery', {})
            lines.append('【会员】isMember=%s 剩余 %s 天' % (ui.get('isMember', '?'), ui.get('endDays', '?')))
            if lt.get('lotteryNum') is not None:
                lines.append('【抽奖】剩余 %s 次 / 已抽 %s / 今日 %s' % (
                    lt.get('lotteryNum'), lt.get('drawedTimes'), lt.get('dayDrawNum')))
            else:
                lines.append('【抽奖】数据为空 → 指纹 Cookie 已过期，需重新抓包')
            if d.get('currentTime'):
                lines.append('服务器时间：' + d['currentTime'])
        except Exception:
            lines.append('签到数据解析失败')
    else:
        lines.append('签到查询失败 status=%s（Cookie 可能过期）' % st)

    st, data = http_get(BASE + '/nap/ftl/task_check_in.acq')
    if st == 200:
        try:
            infos = json.loads(data).get('data', {}).get('activityInfos', {})
            keys = list(infos.keys())
            if keys:
                doing = sum(1 for a in infos.values()
                            if int((a.get('ereadMissions') or {}).get('cycleFinishedNumbers', '0') or 0) > 0)
                lines.append('【任务】共 %s 个活动，进行中 %s 个' % (len(keys), doing))
            else:
                lines.append('【任务】列表为空 → 指纹 Cookie 已过期')
        except Exception:
            lines.append('任务数据解析失败')
    else:
        lines.append('任务查询失败 status=%s' % st)

    msg = '\n'.join(lines)
    print('========== 咪咕悦看监控 ==========')
    print(msg)
    print('==================================')

    try:
        from notify import send
        send('咪咕悦看监控', msg)
    except Exception:
        pass


if __name__ == '__main__':
    main()
