#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
咪咕悦看「福利中心」状态监控脚本
只调 .acq 查询接口（仅需 Cookie，不需要 dSDaipTi 签名），可重放。
领取动作（签到/抽奖/碎片）走 .json 网关 + 原生签名，本脚本无法伪造。

用法:
  python3 migu_yuekan_monitor.py            # 默认读 CONFIG 里 Cookie
  python3 migu_yuekan_monitor.py --cookie "..."  # 传入完整 Cookie 串
"""
import json, sys, time, argparse
import urllib.request

# 从 Loon 抓包里重抓后替换（_authtoken/_at/_ts 会过期）
CONFIG = {
    "cookie": "_clientid=BA11B1408EA2D5E65DF8C18B73B994D9; JSESSIONID=614B7BD985FCFEB0929FDF41FB39F676; _at=7wQMWBbGp/baSyQIs7k36xlwsEkY7FflUwALm2dp2yP911D2Ew==; _authtoken=cloud80b2885d94ce4c1bacf2269ed8b2dadb; _ts=1798454644898; cm=M8030001; cookieId=DDTucFvYPdwuAXwkb7kV1kfQO3Hz5J31798102764055",
    "ua": "CMREAD_iPhone_Appstore_1206*2622_V12.15.3(1206*2622;Apple;iPhone18,3;iOS 26.7.3;OS 26_7_3;zh_CN;JSBridge=1.0;https;normalTextMode)",
    "base": "https://n.cmread.com",
}

# 任务类型对照
MISSION_TYPE = {
    "54": "看剧/看书时长",
    "59": "看视频",
    "56": "阅读任务",
    "33": "阅读任务",
    "72": "任务",
    "73": "任务",
}

def get(url, cookie, ua):
    req = urllib.request.Request(url)
    req.add_header("User-Agent", ua)
    req.add_header("Cookie", cookie)
    req.add_header("x-requested-with", "XMLHttpRequest")
    req.add_header("Referer", "https://n.cmread.com/nap/p/qdnew.jsp?hideAllTitleBar=1&titleTransparent=3&welfareIndex=1")
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.loads(r.read().decode("utf-8"))

def show_sign(data):
    d = data.get("data", {})
    print("── 每日签到 / 会员 ──")
    ui = d.get("userInfo", {}).get("fusionMemberProfile", {})
    print(f"  会员: isMember={ui.get('isMember')} memberType={ui.get('memberType')} endDays={ui.get('endDays')} (到期 {ui.get('endTime')})")
    bq = d.get("bqQueryEreadMissions", {})
    print(f"  补签卡任务: {bq.get('displayName')} (missionType {bq.get('missionType')}, 已完成 {bq.get('cyclefinishedNumbers')})")
    lt = d.get("userLottery", {})
    print("── 抽奖 ──")
    print(f"  剩余抽奖次数: {lt.get('lotteryNum')} | 已抽: {lt.get('drawedTimes')} | 今日已抽: {lt.get('dayDrawNum')} | 单日上限: {lt.get('userDrawDayLimit')}")
    print(f"  lotteryActionUrl: {lt.get('lotteryActionUrl','')[:80]}...")

def show_tasks(data):
    d = data.get("data", {})
    infos = d.get("activityInfos", {})
    print(f"── 任务中心（{len(infos)} 个活动）──")
    for aid, a in infos.items():
        em = a.get("ereadMissions", {})
        mt = str(em.get("missionType", ""))
        done = em.get("cycleFinishedNumbers", "")
        label = MISSION_TYPE.get(mt, f"type {mt}")
        print(f"  activity {aid}: {label} (missionType {mt}) 已完成轮数 = {done}")

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--cookie", default=CONFIG["cookie"])
    args = ap.parse_args()
    cookie, ua, base = args.cookie, CONFIG["ua"], CONFIG["base"]

    for name, path in [
        ("welfare_daily_sign", "/nap/ftl/welfare_daily_sign.acq"),
        ("task_check_in", "/nap/ftl/task_check_in.acq"),
    ]:
        url = base + path
        try:
            r = get(url, cookie, ua)
            print("=" * 60)
            print(f"[{name}] {url}")
            if name == "welfare_daily_sign":
                show_sign(r)
            else:
                show_tasks(r)
        except Exception as e:
            print(f"[{name}] 失败: {e}")

if __name__ == "__main__":
    main()
