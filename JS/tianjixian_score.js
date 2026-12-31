// 天际线缔造者 改分脚本
// 类型: http-request
// 作用: 拦截 POST /api/game/score，把 floors 改成目标值（默认 200，可经 [Argument] 配置）
// 原理: 真实游戏铸造的 JWT 绑定 /api/game/score，本脚本复用该 JWT，仅改写 body 的 floors
var TARGET_FLOORS = 200;

function run() {
  try {
    if (!$request || $request.method !== 'POST') return $done({});
    if (!/builder\.game\.yeyanxiang\.cn\/api\/game\/score/.test($request.url)) return $done({});
    if (!$request.body) return $done({});

    var body = JSON.parse($request.body);
    if (typeof body.floors !== 'number') return $done({});

    body.floors = TARGET_FLOORS;
    // perfect 不超过 floors，避免数据太离谱（可选）
    if (typeof body.perfect === 'number' && body.perfect > TARGET_FLOORS) {
      body.perfect = TARGET_FLOORS;
    }
    $done({ request: { body: JSON.stringify(body) } });
  } catch (e) {
    $done({});
  }
}
run();
