# 冲榜乐消消 改分插件（XiaoXiaoLe.lpx）

微信「冲榜乐消消」通关提交分数自动改写为自定义值。

## 安装
Loon → 配置 → 插件 → 添加插件 → 填 URL：

```
https://raw.githubusercontent.com/wxrjxb/Loon-Script/main/Plugin/XiaoXiaoLe.lpx
```

或本地导入 `Plugin/XiaoXiaoLe.lpx`（脚本 `JS/xxl_score.js` 会自动从 GitHub 拉取）。

## 使用
1. 打开插件详情页，在「分数」输入框填目标分（默认 41）。
2. 打开活动入口玩一关通关提交，分数自动改成目标值。
3. 活动规则是**每周取最高分**，改一次管一周；想冲榜就填比榜首高的值。

## 原理
- 接口：`POST https://wx.10086.cn/qwhdhub/xiaoxiaole/passLevelDataSave`
- 请求体 `keyIvPair = "key:iv:密文"`，取前两段作为 AES key/iv，重加密 `score`
- 加密：`AES-128-CBC / PKCS7 / Base64`

## 目录
- `Plugin/XiaoXiaoLe.lpx` — 插件本体（含 [Argument] 分数输入框）
- `JS/xxl_score.js` — 改分脚本（纯 JS AES，无依赖）
