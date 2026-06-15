export const adminPageHtml = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AutoGPT REDEEM Admin</title>
  <style>
    :root {
      --bg: #050706;
      --panel: #111713;
      --panel-soft: #171f1a;
      --ink: #f5fbf7;
      --muted: #9aa69e;
      --line: rgba(245, 251, 247, 0.12);
      --green: #19e68c;
      --danger: #ff6868;
      --warn: #f5b84d;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: var(--ink);
      background:
        radial-gradient(circle at 50% 0, rgba(25, 230, 140, .12), transparent 30rem),
        var(--bg);
      font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", "Microsoft YaHei", sans-serif;
    }
    body::before {
      position: fixed;
      inset: 0;
      pointer-events: none;
      content: "";
      background-image:
        linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
        linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
      background-size: 44px 44px;
      mask-image: linear-gradient(to bottom, #000, transparent 72%);
    }
    main {
      position: relative;
      z-index: 1;
      width: min(1240px, calc(100% - 32px));
      margin: 0 auto;
      padding: 28px 0 42px;
    }
    header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      min-height: 56px;
      margin-bottom: 22px;
    }
    .brand {
      display: inline-flex;
      align-items: center;
      gap: 12px;
      font-weight: 900;
    }
    .mark {
      display: grid;
      width: 38px;
      height: 38px;
      place-items: center;
      color: #051008;
      background: var(--green);
      border-radius: 13px;
      font-weight: 1000;
    }
    .brand span:last-child { color: var(--green); }
    .gate, .toolbar, .metrics, .panel {
      background: rgba(17, 23, 19, .88);
      border: 1px solid var(--line);
      border-radius: 18px;
      box-shadow: 0 24px 70px rgba(0,0,0,.32);
      backdrop-filter: blur(18px);
    }
    .gate {
      display: grid;
      gap: 12px;
      max-width: 460px;
      margin: 12vh auto 0;
      padding: 24px;
    }
    .gate h1, .panel h2 { margin: 0; }
    .gate p { margin: 0; color: var(--muted); line-height: 1.6; }
    input, button {
      min-height: 42px;
      color: var(--ink);
      background: #0a0f0c;
      border: 1px solid var(--line);
      border-radius: 12px;
      font: inherit;
    }
    input { width: 100%; padding: 0 12px; outline: none; }
    input:focus { border-color: rgba(25, 230, 140, .6); }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 0 14px;
      font-weight: 800;
      cursor: pointer;
    }
    button.primary {
      color: #031008;
      background: var(--green);
      border-color: var(--green);
    }
    .toolbar {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px;
      margin-bottom: 14px;
    }
    nav { display: inline-flex; gap: 8px; }
    nav button.active {
      color: #031008;
      background: var(--green);
      border-color: var(--green);
    }
    .metrics {
      display: grid;
      grid-template-columns: repeat(5, minmax(0, 1fr));
      gap: 1px;
      overflow: hidden;
      margin-bottom: 14px;
      background: var(--line);
    }
    .metric {
      min-width: 0;
      padding: 16px;
      background: var(--panel);
    }
    .metric small, td small { color: var(--muted); }
    .metric strong {
      display: block;
      margin-top: 8px;
      font-size: 24px;
    }
    .panel {
      overflow: hidden;
    }
    .panel-head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 16px;
      border-bottom: 1px solid var(--line);
    }
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 13px;
    }
    th, td {
      padding: 12px 14px;
      text-align: left;
      border-bottom: 1px solid var(--line);
      vertical-align: top;
    }
    th {
      color: var(--muted);
      font-size: 12px;
      font-weight: 800;
      text-transform: uppercase;
    }
    tr:hover td { background: rgba(255,255,255,.025); }
    code {
      color: #dce9df;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
      overflow-wrap: anywhere;
    }
    .pill {
      display: inline-flex;
      min-height: 28px;
      align-items: center;
      padding: 0 10px;
      border-radius: 999px;
      font-size: 12px;
      font-weight: 900;
      background: rgba(255,255,255,.08);
      border: 1px solid var(--line);
    }
    .pill.ok { color: var(--green); border-color: rgba(25,230,140,.32); }
    .pill.err { color: var(--danger); border-color: rgba(255,104,104,.32); }
    .pill.warn { color: var(--warn); border-color: rgba(245,184,77,.32); }
    .muted { color: var(--muted); }
    .hidden { display: none; }
    .error { color: var(--danger); }
    @media (max-width: 820px) {
      header, .toolbar, .panel-head { align-items: stretch; flex-direction: column; }
      nav { overflow-x: auto; }
      .metrics { grid-template-columns: 1fr 1fr; }
      table { min-width: 820px; }
      .panel { overflow-x: auto; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <div class="brand"><span class="mark">A</span><strong>AUTOGPT <span>REDEEM</span></strong></div>
      <span class="muted">Backend Admin</span>
    </header>

    <section id="gate" class="gate">
      <h1>管理员访问</h1>
      <p>输入后端环境变量 ADMIN_TOKEN。管理接口只返回数据库中的用户、登录日志和兑换记录，不包含 access token 原文。</p>
      <input id="token" type="password" placeholder="ADMIN_TOKEN" autocomplete="off" />
      <button class="primary" id="unlock">进入后台</button>
      <span id="gate-error" class="error"></span>
    </section>

    <section id="app" class="hidden">
      <div class="toolbar">
        <nav>
          <button data-view="jobs" class="active">兑换任务</button>
          <button data-view="users">用户</button>
          <button data-view="logins">登录日志</button>
        </nav>
        <button id="refresh">刷新</button>
      </div>

      <div class="metrics" id="metrics"></div>

      <section class="panel">
        <div class="panel-head">
          <h2 id="panel-title">兑换任务</h2>
          <span id="status" class="muted"></span>
        </div>
        <div id="table"></div>
      </section>
    </section>
  </main>

  <script>
    const state = {
      token: sessionStorage.getItem("adminToken") || "",
      view: "jobs",
      data: null
    };

    const gate = document.getElementById("gate");
    const app = document.getElementById("app");
    const tokenInput = document.getElementById("token");
    const gateError = document.getElementById("gate-error");
    const metrics = document.getElementById("metrics");
    const table = document.getElementById("table");
    const status = document.getElementById("status");
    const title = document.getElementById("panel-title");

    tokenInput.value = state.token;

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
      }[char]));
    }

    function pill(status) {
      const value = String(status || "-");
      const cls = ["succeeded", "success", "login", "register"].includes(value)
        ? "ok"
        : ["failed", "expired", "cdk_invalid"].includes(value)
          ? "err"
          : ["processing", "validating", "awaiting_scan", "scanned"].includes(value)
            ? "warn"
            : "";
      return '<span class="pill ' + cls + '">' + escapeHtml(value) + '</span>';
    }

    async function api(path) {
      const response = await fetch(path, {
        headers: { "X-Admin-Token": state.token },
        credentials: "include"
      });
      if (!response.ok) {
        const body = await response.json().catch(() => null);
        throw new Error(body?.message || "请求失败");
      }
      return response.json();
    }

    function renderMetrics(overview) {
      const items = [
        ["用户", overview.users],
        ["兑换任务", overview.jobs],
        ["任务项", overview.items],
        ["成功项", overview.succeededItems],
        ["活跃会话", overview.activeSessions]
      ];
      metrics.innerHTML = items.map(([label, value]) =>
        '<div class="metric"><small>' + label + '</small><strong>' + value + '</strong></div>'
      ).join("");
    }

    function renderJobs(jobs) {
      title.textContent = "兑换任务";
      table.innerHTML = '<table><thead><tr><th>任务</th><th>用户</th><th>状态</th><th>CDK / 订单</th><th>更新时间</th></tr></thead><tbody>' +
        jobs.map(job => '<tr>' +
          '<td><code>' + escapeHtml(job.id) + '</code><br><small>' + escapeHtml(job.idempotencyKey) + '</small></td>' +
          '<td>' + escapeHtml(job.userEmail) + '<br><small>' + escapeHtml(job.displayName || "") + '</small></td>' +
          '<td>' + pill(job.status) + '<br><small>' + job.items.length + ' 个任务项</small></td>' +
          '<td>' + job.items.map(item =>
            '<div>' + pill(item.status) + ' <code>' + escapeHtml(item.cdk) + '</code><br><small>' +
            escapeHtml(item.upstreamOrderId || "等待订单创建") +
            (item.error ? " · " + escapeHtml(item.error) : "") +
            '</small></div>'
          ).join("") + '</td>' +
          '<td><small>' + escapeHtml(job.updatedAt) + '</small></td>' +
        '</tr>').join("") + '</tbody></table>';
    }

    function renderUsers(users) {
      title.textContent = "用户";
      table.innerHTML = '<table><thead><tr><th>邮箱</th><th>显示名</th><th>任务数</th><th>注册时间</th><th>最后登录</th></tr></thead><tbody>' +
        users.map(user => '<tr>' +
          '<td>' + escapeHtml(user.email) + '<br><small><code>' + escapeHtml(user.id) + '</code></small></td>' +
          '<td>' + escapeHtml(user.displayName || "-") + '</td>' +
          '<td>' + user.jobCount + '</td>' +
          '<td><small>' + escapeHtml(user.createdAt) + '</small></td>' +
          '<td><small>' + escapeHtml(user.lastLoginAt || "-") + '</small></td>' +
        '</tr>').join("") + '</tbody></table>';
    }

    function renderLogins(events) {
      title.textContent = "登录日志";
      table.innerHTML = '<table><thead><tr><th>时间</th><th>邮箱</th><th>事件</th><th>结果</th><th>来源</th></tr></thead><tbody>' +
        events.map(event => '<tr>' +
          '<td><small>' + escapeHtml(event.createdAt) + '</small></td>' +
          '<td>' + escapeHtml(event.email) + '</td>' +
          '<td>' + pill(event.eventType) + '</td>' +
          '<td>' + (event.success ? pill("success") : pill("failed")) + '</td>' +
          '<td><small>' + escapeHtml(event.ipAddress || "-") + '<br>' + escapeHtml(event.userAgent || "") + '</small></td>' +
        '</tr>').join("") + '</tbody></table>';
    }

    function render() {
      if (!state.data) return;
      renderMetrics(state.data.overview);
      if (state.view === "jobs") renderJobs(state.data.jobs);
      if (state.view === "users") renderUsers(state.data.users);
      if (state.view === "logins") renderLogins(state.data.authEvents);
    }

    async function load() {
      status.textContent = "加载中";
      const data = await api("/admin/api/dashboard");
      state.data = data;
      status.textContent = "已更新 " + new Date().toLocaleTimeString();
      render();
    }

    async function unlock() {
      state.token = tokenInput.value.trim();
      sessionStorage.setItem("adminToken", state.token);
      gateError.textContent = "";
      try {
        await load();
        gate.classList.add("hidden");
        app.classList.remove("hidden");
      } catch (error) {
        gateError.textContent = error.message;
      }
    }

    document.getElementById("unlock").addEventListener("click", unlock);
    document.getElementById("refresh").addEventListener("click", () => load().catch(error => status.textContent = error.message));
    document.querySelectorAll("nav button").forEach(button => {
      button.addEventListener("click", () => {
        document.querySelectorAll("nav button").forEach(item => item.classList.remove("active"));
        button.classList.add("active");
        state.view = button.dataset.view;
        render();
      });
    });
    tokenInput.addEventListener("keydown", event => {
      if (event.key === "Enter") unlock();
    });

    if (state.token) unlock();
  </script>
</body>
</html>`;
