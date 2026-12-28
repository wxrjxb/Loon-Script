# 咪咕悦看「福利中心」任务逆向 + 自动签到

逆向分析咪咕悦看（中国移动咪咕阅读，iOS `CMREAD_iPhone_V12.15.3`）福利中心的任务体系，并交付自动签到工具。

> 仅作技术研究。抓包对象为本人账号，脚本仅供学习 Loon 脚本开发与协议分析。

## 逆向结论（一句话）

看剧/看书/签到/抽奖/碎片 里，**只有「签到」能自动化**：

| 任务 | 卡点 | 能否自动化 |
|---|---|---|
| 签到（7 日阶梯 AI 豆） | 防盗链 t token（短时效） | ✅ Loon http-response 拦截即可 |
| 碎片领取 / 抽奖 | `dSDaipTi` 原生签名（URL 绑定 + 过期） | ❌ |
| 看剧/看书赚时长 | 真实行为 + portalapi 加密心跳 + 广告归因 | ❌ |

两层原生风控：`iszIdvaqC1gOP/OO` 轮换指纹 Cookie + `dSDaipTi` 签名，均在原生二进制生成，不在 WebView JS。

## 文件结构

```
migu-yuekan.plugin     Loon 插件配置（自动签到主入口）
migu_capture.js        http-request 抓 Cookie / UA / dSDaipTi
migu_autosign.js       http-response 拦截签到日历接口 → 立即自动签到
migu_sign.js           cron / 手动兜底签到
migu_monitor.js        状态监控播报（可选）
migu_yuekan_task.md    完整逆向文档（接口清单 / 签名分析 / 验证记录）
ql_migu-yuekan.js      青龙面板定时监控（JS）
ql_migu_yuekan.py      青龙面板定时监控（Python）
migu_yuekan_monitor.py 独立监控脚本（Python）
```

## Loon 插件部署

1. Loon → 配置 → 插件 → 添加插件，导入 `migu-yuekan.plugin`（`.js` 与插件文件放同一目录）
2. 开启 MITM，hostname 含 `n.cmread.com`，安装并信任 Loon CA 证书
3. 插件「功能权限」授权脚本 + 通知
4. 重启 VPN → 打开咪咕悦看 → 进福利中心 → 自动签到弹通知

工作流程：打开 App → `migu_capture` 抓凭证 → App 进福利中心发 `queryUserCurrencyClock.json` → `migu_autosign` 拦截响应拿到 executeUrl（含新鲜 t token）→ 立即 GET 签到 → 通知结果。

## 青龙面板部署（仅基础监控）

1. 环境变量 `MIGU_COOKIE` = 完整 Cookie 串
2. 定时任务 `task ql_migu-yuekan.js`，cron 每 30 分钟
3. 通知自动走 `sendNotify` / `notify.py`

注意：抽奖次数/任务列表依赖新鲜指纹，几十分钟失效，脚本会在数据为空时提示需重新抓包。

## 关键接口

| 接口 | 类型 | 说明 |
|---|---|---|
| `nap/ftl/welfare_daily_sign.acq` | 查询 | 签到状态 + 抽奖信息 |
| `nap/ftl/task_check_in.acq` | 查询 | 任务中心全量 mission |
| `nap/f/ms.activity.currencyClockService/queryUserCurrencyClock.json` | 查询 | 签到日历 → executeUrl |
| `nap/a/ms.activity.currencyClockService/userExecuteCurrencyClock.json` | 领取 | 签到执行（防盗链 t token） |
| `nap/a/ms.activity.chipService/receiveUserChipAction.json` | 领取 | 碎片（dSDaipTi） |
| `nap/a/ms.activity.activityService/getRaffleResult.json` | 领取 | 抽奖（dSDaipTi） |

鉴权：Cookie（`_authtoken` / `_at` / `JSESSIONID` / `cm` / `cookieId`）+ 风控指纹 `iszIdvaqC1gOP/OO` + 查询签名 `dSDaipTi`。
