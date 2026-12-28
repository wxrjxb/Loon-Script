# 咪咕悦看「福利中心 / 做任务」逆向分析

> 目标：咪咕悦看（中国移动咪咕阅读系 App，iOS `CMREAD_iPhone_Appstore_V12.15.3`）
> 抓包：Loon captureId=865，381 条请求，主机 `n.cmread.com`
> 结论一句话：**看剧/看书/签到/抽奖/碎片 的「领取动作」全部走 `.json` 网关，需要原生层生成的 `dSDaipTi` 签名（URL 绑定 + 时间戳 + 过期），纯接口伪造不了；只有 `.acq` 查询接口（仅需 Cookie）能自动化监控。**

---

## 一、任务面（截图对应）

| 任务 | 本质 | 可脚本化 |
|---|---|---|
| 看书赚 AI 豆（听读 1/3/10/30/60 分钟） | 真实阅读时长上报 | ❌ 卡真实行为 |
| 看剧赚 AI 豆（1/2/5/10/30/60 分钟） | 真实观看时长上报 | ❌ 卡真实行为 |
| 看剧看书赚话费（每天 10 分钟领 0.2 元） | 真实时长 + 话费归因 | ❌ 卡真实行为 + 广告/时长 S2S |
| 签到（7 日阶梯 20/24/30/20/26/30/40 AI 豆） | 服务端发 `executeUrl` 领取 | ✅ **可自动**（防盗链 t token，Loon http-response 拦截即可） |
| 抽奖（287 次机会） | `getRaffleResult.json` 直接抽 | ❌ 领取走 `.json` + 签名 |
| 碎片/AI豆 领取 | `receiveUserChipAction.json` | ❌ 领取走 `.json` + 签名 |
| 任务/签到/抽奖状态查询 | `.acq` 接口 | ✅ 仅 Cookie |

---

## 二、网关与鉴权

### 2.1 主机
- 业务 API：`https://n.cmread.com`（CMRead / 咪咕阅读）
- 页面：`/nap/p/qdnew.jsp`（福利中心）、`/nap/p/mgyj_2018.jsp`（咪咕壹句）
- 统计：`uem.migu.cn:18088`、`record.cmread.com:7443`（忽略）

### 2.2 鉴权 = Cookie（会过期，需重抓）
| Cookie | 值（示例，已脱敏截断） | 作用 |
|---|---|---|
| `_authtoken` | `cloud80b2885d94ce4c1bacf2269ed8b2dadb` | 登录态 |
| `_at` | `7wQMWBbGp/baSyQIs7k36xlwsEkY7FflUwALm2dp2yP911D2Ew==` | access token |
| `_ts` | `1798454644898` | 毫秒时间戳 |
| `_clientid` | `BA11B1408EA2D5E65DF8C18B73B994D9` | 设备 id |
| `JSESSIONID` | `614B7BD985FCFEB0929FDF41FB39F676` | 会话 |
| `cm` | `M8030001` | 渠道号 |
| `cookieId` | `DDTucFvYPdwuAXwkb7kV1kfQO3Hz5J31798102764055` | 设备 cookie |
| `iszIdvaqC1gOP` / `iszIdvaqC1gOO` | 长随机串（每次请求轮换） | 风控指纹 |
| `mg_uem_user_id_*` | uuid | 埋点 uid |

UA：`CMREAD_iPhone_Appstore_1206*2622_V12.15.3(1206*2622;Apple;iPhone18,3;iOS 26.7.3;OS 26_7_3;zh_CN;JSBridge=1.0;https;normalTextMode)`

### 2.3 风控 Cookie `iszIdvaqC1gOP` / `iszIdvaqC1gOO`（第二层卡点）
- 每个请求都带两个**轮换**指纹 Cookie：`iszIdvaqC1gOP`（~500 字符）与 `iszIdvaqC1gOO`（~60 字符），每次请求值都不同。
- 实测：`.acq` 接口带**静态 Cookie（_authtoken/_at/JSESSIONID 等）**返回 200，但 `userLottery`、`activityInfos` 等关键数据为空 `{}`；只有带**新鲜 iszIdva 指纹**才返回完整抽奖次数（lotteryNum=287）与任务列表。
- 结论：iszIdva 是原生风控 SDK 生成的设备指纹，短 TTL、轮换、无法离线伪造。与 `dSDaipTi` 是同一套原生风控的两层。

### 2.4 签名 `dSDaipTi`（核心卡点）
- 每个 `.json` 接口请求都带 `?dSDaipTi=<签名字符串>`。
- 结构：`[前缀 ~8 字符] + [设备指纹块 ~55 字符，固定] + [变长加密负载]`，base64url 变体（`.`/`_`）。
- 特性（实测验证）：
  1. **URL 绑定**：`queryUserCurrencyClock.json` 的签名拿去打 `listUserChipAction.json` → `入参非法`；`.acq` 接口不校验签名（乱给也放行）。
  2. **时间过期**：重放已抓的 `getRaffleResult.json` 签名 → `1004000001 链接已过期`。
  3. **原生生成**：不在 WebView JS（`AXD3yuuGigI5.f496c4f.js` / `2609291738014004757.js` / `cmcc.js` 均无 `dSDaipTi`），由 App 原生层/风控 SDK 生成。

---

## 三、接口清单

### 3.1 查询类（`.acq`，仅 Cookie，可脚本化 ✅）
| 接口 | 返回 |
|---|---|
| `GET /nap/ftl/welfare_daily_sign.acq` | 签到状态、`userLottery`(抽奖次数 lotteryNum/drawedTimes/dayDrawNum)、补签卡任务 |
| `GET /nap/ftl/task_check_in.acq` | 任务中心全量 `activityInfos`（每个活动 missionType + cycleFinishedNumbers） |
| `GET /nap/ftl/phonebill_lottery_task.acq` | 话费抽奖任务（缺参数返回 `参数异常 code 2006`） |
| `GET /nap/ftl/welfare_public_adv.acq` | 公共广告福利（看视频任务） |

实测：以上接口**不带 `dSDaipTi` 也返回 200**（curl + Cookie 即可重放）。

### 3.2 领取类（`.json`，需 `dSDaipTi`，不可脚本化 ❌）
| 接口 | 动作 |
|---|---|
| `GET /nap/f/ms.activity.currencyClockService/queryUserCurrencyClock.json` | 签到日历查询 → 返回 `executeUrl` |
| `GET /nap/a/ms.activity.currencyClockService/userExecuteCurrencyClock.json?z=1&activityId=100001&t=...&h=10` | **签到执行（领 AI 豆）** |
| `GET /nap/f/ms.activity.chipService/listUserChipAction.json` | 碎片列表 → 返回 `receiveActionUrl` |
| `GET /nap/a/ms.activity.chipService/receiveUserChipAction.json?z=1&t=...&h=10` | **碎片领取** |
| `GET /nap/a/ms.activity.activityService/getRaffleResult.json?dSDaipTi=...` | **抽奖（领取）** |
| `GET /nap/f/ms.activity.trafficExchangeService/threeExecuteMission.json` | 流量兑换任务（缺参 `入参非法`） |
| `POST /cmread/portalapi` | 主动作网关，body AES 加密（阅读/观看时长心跳、任务上报） |

### 3.3 签到领取链路（可自动签到 ✅）
```
queryUserCurrencyClock.json (dSDaipTi)
  └─> executeUrl: userExecuteCurrencyClock.json?z=1&activityId=100001&t=rycAtX2FX+46I6/O8w0PQw==&h=10
       └─> GET 该 URL → 发放 AI 豆
```
**关键发现（实测）**：签到执行接口 `userExecuteCurrencyClock.json` 的校验是**防盗链 t token**，返回 `2500047 防盗链校验失败`（而非 chip 领取的 `1023000009 入参非法`）。即：
- 签到 = `t` token 防盗链校验（短时效，query 实时下发），**不依赖 dSDaipTi**；
- 因此只要在 App 打开福利中心、query 下发新鲜 executeUrl 的瞬间立即 GET 它，就能签到成功 —— 这正是 Loon `http-response` 拦截能实现的（见 `migu_autosign.js`）。

而碎片领取 `receiveUserChipAction.json` / 抽奖 `getRaffleResult.json` 返回 `入参非法`/`链接已过期`，是 **dSDaipTi 签名校验**，无法离线伪造（与签到不同）。

### 3.4 任务类型 missionType 对照
`task_check_in.acq` 里每个 activity 的 `ereadMissions.missionType`：
- `54`：看剧/看书时长类（cycleFinishedNumbers 计数）
- `59`：看视频类（补签卡/福利广告，`welfare_public_adv` 计数 10）
- `56` / `33` / `72` / `73`：其他阅读/观看任务

---

## 四、验证记录（实测 curl）

| 测试 | 结果 |
|---|---|
| `.acq` 接口 不带签名 | ✅ 200 成功（welfare_daily_sign / task_check_in / phonebill_lottery_task） |
| `queryUserCurrencyClock.json` 不带签名 | ❌ `1023000009 入参非法` |
| `queryUserCurrencyClock.json` 带已抓签名 | ✅ 200 |
| 签名跨 URL（clock 签名打 chip） | ❌ `1023000009 入参非法` |
| `receiveUserChipAction.json` 带 list 签名 | ❌ `1023000009 入参非法` |
| `getRaffleResult.json` 重放已抓签名 | ❌ `1004000001 链接已过期` |

---

## 五、Token 有效期（实测）

| 凭证 | 有效期 | 依据 |
|---|---|---|
| `_authtoken`（cloud 开头） | **较长，>36 分钟仍有效**（咪咕登录态通常 12~24h 级） | 抓包 18:44，19:20 重放仍返回 200 |
| `_at`（37 字节加密 token） | 高频轮换（抓包内 28 秒就换新），但旧值宽松校验 | 同一抓包内两个不同 `_at` 都可用 |
| `JSESSIONID` / `_clientid` / `cm` / `cookieId` | 会话/设备级，随登录态 | 同上 |
| `iszIdvaqC1gOP/OO`（指纹） | **短 TTL，<36 分钟失效** | 19:04 起 `userLottery`/`activityInfos` 已变空 |
| `dSDaipTi`（签名） | **秒级~分钟级，绑定 URL，过期报「链接已过期」** | 重放抓包签名 → `1004000001` |

> 结论：青龙定时脚本只能稳定拿到「会员/签到状态」基础查询（静态 Cookie 够用）；
> 抽奖次数/任务列表需新鲜指纹，每 30~60 分钟就会过期，必须重新抓包刷新 Cookie。

## 六、结论与交付

1. **可自动化**：`.acq` 查询接口的基础信息（会员状态等）用静态 Cookie 即可；完整数据（抽奖次数/任务列表）需新鲜 iszIdva 指纹，故只能**在 App 存活期间由 Loon 插件实时抓取后立刻查询**（见 Loon 插件），或**青龙定时脚本做基础监控**（见 `ql_migu-yuekan.js` / `ql_migu-yuekan.py`）。
2. **不可自动化**：签到/抽奖/碎片领取（`.json` + 原生 `dSDaipTi` 签名，URL 绑定 + 过期）、看剧/看书赚时长（真实行为 + portalapi 加密心跳 + 广告归因）。与 Soul/哈啰结论一致——奖励动作全卡「真实行为 + 原生风控签名」。
3. 要真正自动领取，需逆 iOS 原生二进制里生成 `dSDaipTi` 与 `iszIdva` 的风控 SDK 算法（均不在 WebView JS 中），或改用「Loon http-response 改写 + 让 App 自己发起领取」的旁路思路。

## 七、Loon 自动签到插件部署

插件三个脚本 + 配置（`migu-yuekan.plugin`）：

| 脚本 | 触发 | 作用 |
|---|---|---|
| `migu_capture.js` | http-request 拦截 n.cmread.com | 打开 App 自动抓 Cookie / UA / dSDaipTi |
| `migu_autosign.js` | http-response 拦截 queryUserCurrencyClock.json | 提取 executeUrl → **立即自动签到** → 通知 |
| `migu_sign.js` | cron（默认每天 9:00）/ 手动运行 | 兜底签到（用最近缓存的 executeUrl） |

**工作流程**：
1. 打开咪咕悦看 → 进入福利中心 → App 自己发 queryUserCurrencyClock.json（带新鲜 dSDaipTi）
2. `migu_capture.js` 抓 Cookie；`migu_autosign.js` 拦截响应拿到 executeUrl（含新鲜 t token）
3. `migu_autosign.js` 立即 GET executeUrl → 签到成功 → 通知「签到成功 ✅」
4. 若自动签到没触发（如没进福利中心页），`migu_sign.js` 每天 9:00 或手动运行兜底

**安装**：Loon → 配置 → 插件 → 添加插件（或本地导入 `migu-yuekan.plugin`，script-path 指向同目录 js）。

> 注意：executeUrl 的 t token 短时效，自动签到必须在 App 打开福利中心的瞬间完成（autosign 已做到）。手动 `migu_sign.js` 若报「防盗链校验失败」= t token 过期，重新打开 App 触发 autosign 即可。

## 八、青龙面板部署（仅基础监控，无自动签到）

1. 青龙「环境变量」新建 `MIGU_COOKIE`，值为完整 Cookie 串（Loon 抓包 → 复制 n.cmread.com 任一请求的 `Cookie` 头）。
2. 「定时任务」新建 `task <脚本路径>`，cron 建议每 30 分钟。
3. 脚本：`ql_migu-yuekan.js`（原生 JS，推荐）或 `ql_migu_yuekan.py`（Python）。
4. 通知：脚本自动用青龙内置 `sendNotify` / `notify.py`，没有则仅打印。
5. **注意**：抽奖次数/任务列表依赖新鲜指纹，脚本会在数据为空时提示「指纹 Cookie 已过期，需重新抓包」；此时重新抓一次包、更新 `MIGU_COOKIE` 即可恢复基础监控。
