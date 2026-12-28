# Loon-Script

咪咕悦看（中国移动咪咕阅读，iOS `CMREAD_iPhone_V12.15.3`）福利中心「每日签到」自动签到脚本，Loon 插件形式分发。

# 免责声明 ：

* 本项目涉及的逆向分析脚本仅用于资源共享和学习研究，不能保证其合法性、准确性、完整性和有效性，请根据情况自行判断。
* 请勿将本项目的任何内容用于商业或非法目的，否则后果自负。
* 如果任何单位或个人认为本项目涉嫌侵犯其权利，请及时通知，收到认证文件后删除相关内容。
* 使用本项目即视为接受本免责声明。

## Loon 插件订阅

Loon → 配置 → 插件 → 订阅插件，粘贴以下 URL：

```
https://raw.githubusercontent.com/wxrjxb/Loon-Script/main/Plugin/Check-in/MiguYuekan.lpx
```

使用前确认：MITM 已开启，hostname 含 `n.cmread.com`，Loon CA 证书已安装并信任。

工作流程：打开咪咕悦看 → 抓凭证 → 进福利中心 → 自动签到弹通知。

## 目录结构

```
Loon-Script/
├── Plugin/
│   └── Check-in/
│       └── MiguYuekan.lpx       Loon 插件（自动签到）
├── JS/
│   ├── migu_capture.js          http-request 抓 Cookie / dSDaipTi
│   ├── migu_autosign.js         http-response 拦截签到接口 → 自动签到
│   ├── migu_sign.js             cron / 手动兜底签到
│   ├── migu_monitor.js          状态监控
│   └── ql_migu-yuekan.js        青龙面板定时监控
├── Config/                       Loon 配置文件目录（.lcf，暂无）
├── Rule/                         分流规则目录（.lsr，暂无）
└── docs/
    ├── migu_yuekan_task.md       逆向分析文档
    ├── ql_migu_yuekan.py         青龙面板监控（Python）
    └── migu_yuekan_monitor.py    独立监控脚本
```

## 逆向结论

看剧/看书/签到/抽奖/碎片 里，**只有「签到」能自动化**：

| 任务 | 卡点 | 能否自动化 |
|---|---|---|
| 签到（7 日阶梯 AI 豆） | 防盗链 t token（短时效） | ✅ Loon http-response 拦截即可 |
| 碎片领取 / 抽奖 | `dSDaipTi` 原生签名（URL 绑定 + 过期） | ❌ |
| 看剧/看书赚时长 | 真实行为 + portalapi 加密心跳 + 广告归因 | ❌ |

两层原生风控：`iszIdvaqC1gOP/OO` 轮换指纹 Cookie + `dSDaipTi` 签名，均在原生二进制生成，不在 WebView JS。

## 关键接口

| 接口 | 类型 | 说明 |
|---|---|---|
| `nap/ftl/welfare_daily_sign.acq` | 查询 | 签到状态 + 抽奖信息 |
| `nap/ftl/task_check_in.acq` | 查询 | 任务中心全量 mission |
| `nap/f/ms.activity.currencyClockService/queryUserCurrencyClock.json` | 查询 | 签到日历 → executeUrl |
| `nap/a/ms.activity.currencyClockService/userExecuteCurrencyClock.json` | 领取 | 签到执行（防盗链 t token） |

鉴权：Cookie（`_authtoken` / `_at` / `JSESSIONID` / `cm` / `cookieId`）+ 风控指纹 `iszIdvaqC1gOP/OO` + 查询签名 `dSDaipTi`。

## 青龙面板（仅基础监控）

1. 环境变量 `MIGU_COOKIE` = 完整 Cookie 串
2. 定时任务 `task ql_migu-yuekan.js`，cron 每 30 分钟
3. 通知自动走 `sendNotify` / `notify.py`

## Loon 后缀说明

* `.lpx` = Loon Plugin Extension，Loon 插件扩展
* `.lsr` = Loon Shunt Rules，Loon 分流规则
* `.lcf` = Loon Configuration File，Loon 配置文件
* `.ltx` = Loon Task Extension，Loon 任务扩展

## 官方文档

* [Loon 插件格式](https://nsloon.app/docs/Plugin/)
* [Loon 脚本格式](https://nsloon.app/docs/Script/)
* [Loon 脚本 API](https://nsloon.app/docs/Script/script_api)
