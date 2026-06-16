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
      width: min(1320px, calc(100% - 32px));
      margin: 0 auto;
      padding: 28px 0 42px;
    }
    header, .toolbar, .panel-head, .filters {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
    }
    header {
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
    .gate, .toolbar, .metrics, .panel, .import-box, .insight {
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
    .gate h1, .panel h2, .insight h3 { margin: 0; }
    .gate p, .insight p { margin: 0; color: var(--muted); line-height: 1.6; }
    input, select, textarea, button {
      min-height: 42px;
      color: var(--ink);
      background: #0a0f0c;
      border: 1px solid var(--line);
      border-radius: 12px;
      font: inherit;
    }
    input, select, textarea {
      width: 100%;
      padding: 0 12px;
      outline: none;
    }
    textarea {
      min-height: 160px;
      padding: 12px;
      resize: vertical;
      font-family: ui-monospace, SFMono-Regular, Consolas, monospace;
    }
    input:focus, select:focus, textarea:focus { border-color: rgba(25, 230, 140, .6); }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      padding: 0 14px;
      font-weight: 800;
      cursor: pointer;
      white-space: nowrap;
    }
    button.primary {
      color: #031008;
      background: var(--green);
      border-color: var(--green);
    }
    .toolbar {
      flex-wrap: wrap;
      padding: 12px;
      margin-bottom: 14px;
    }
    nav { display: inline-flex; flex-wrap: wrap; gap: 8px; }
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
    .metric small, td small, .import-result { color: var(--muted); }
    .metric strong {
      display: block;
      margin-top: 8px;
      font-size: 24px;
    }
    .dashboard-grid {
      display: grid;
      grid-template-columns: 1.1fr .9fr;
      gap: 14px;
      margin-bottom: 14px;
    }
    .insight {
      padding: 18px;
    }
    .insight-list {
      display: grid;
      gap: 10px;
      margin-top: 16px;
    }
    .insight-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px;
      background: rgba(255,255,255,.035);
      border: 1px solid var(--line);
      border-radius: 14px;
    }
    .panel, .import-box { overflow: hidden; }
    .panel-head {
      padding: 16px;
      border-bottom: 1px solid var(--line);
    }
    .filters {
      flex-wrap: wrap;
      padding: 14px 16px;
      border-bottom: 1px solid var(--line);
    }
    .filters input { max-width: 320px; }
    .filters select { max-width: 180px; }
    .import-box {
      display: grid;
      gap: 12px;
      margin-bottom: 14px;
      padding: 16px;
    }
    .import-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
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
    .table-wrap { overflow-x: auto; }
    @media (max-width: 900px) {
      header, .toolbar, .panel-head, .filters, .import-actions {
        align-items: stretch;
        flex-direction: column;
      }
      nav { overflow-x: auto; }
      .metrics { grid-template-columns: 1fr 1fr; }
      .dashboard-grid { grid-template-columns: 1fr; }
      table { min-width: 920px; }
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
      <p>输入后端环境变量 ADMIN_TOKEN。后台可查看新旧 CDK 映射，普通用户接口不会返回原站 CDK。</p>
      <input id="token" type="password" placeholder="ADMIN_TOKEN" autocomplete="off" />
      <button class="primary" id="unlock">进入后台</button>
      <span id="gate-error" class="error"></span>
    </section>

    <section id="app" class="hidden">
      <div class="toolbar">
        <nav>
          <button data-view="dashboard" class="active">看板</button>
          <button data-view="cdks">CDK 管理</button>
          <button data-view="jobs">兑换任务</button>
          <button data-view="users">用户</button>
          <button data-view="logins">登录日志</button>
        </nav>
        <button id="refresh">刷新</button>
      </div>

      <div class="metrics" id="metrics"></div>
      <div id="content"></div>
    </section>
  </main>

  <script>
    const state = {
      token: sessionStorage.getItem("adminToken") || "",
      view: "dashboard",
      data: null,
      cdkData: null,
      cdkStatus: "",
      cdkQuery: "",
      cdksLoaded: false
    };

    const gate = document.getElementById("gate");
    const app = document.getElementById("app");
    const tokenInput = document.getElementById("token");
    const gateError = document.getElementById("gate-error");
    const metrics = document.getElementById("metrics");
    const content = document.getElementById("content");

    tokenInput.value = state.token;

    function escapeHtml(value) {
      return String(value ?? "").replace(/[&<>"']/g, function(char) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char];
      });
    }

    function pill(status) {
      const value = String(status || "-");
      const cls = ["succeeded", "success", "login", "register", "used", "available"].includes(value)
        ? "ok"
        : ["failed", "expired", "cdk_invalid", "invalid", "disabled"].includes(value)
          ? "err"
          : ["processing", "validating", "awaiting_scan", "scanned", "reserved", "queued"].includes(value)
            ? "warn"
            : "";
      return '<span class="pill ' + cls + '">' + escapeHtml(value) + '</span>';
    }

    async function api(path, options) {
      const response = await fetch(path, Object.assign({
        headers: { "Content-Type": "application/json", "X-Admin-Token": state.token },
        credentials: "include"
      }, options || {}));
      if (!response.ok) {
        const body = await response.json().catch(function() { return null; });
        throw new Error((body && body.message) || "请求失败");
      }
      return response.json();
    }

    function renderMetrics(overview) {
      const items = [
        ["用户", overview.users],
        ["任务项", overview.items],
        ["成功项", overview.succeededItems],
        ["CDK 库存", overview.cdkAvailable],
        ["已使用 CDK", overview.cdkUsed]
      ];
      metrics.innerHTML = items.map(function(item) {
        return '<div class="metric"><small>' + item[0] + '</small><strong>' + item[1] + '</strong></div>';
      }).join("");
    }

    function panel(title, body, extraClass) {
      return '<section class="panel ' + (extraClass || "") + '">' +
        '<div class="panel-head"><h2>' + escapeHtml(title) + '</h2><span id="status" class="muted"></span></div>' +
        body +
        '</section>';
    }

    function renderDashboard() {
      const stats = state.data.cdkStats || {};
      const overview = state.data.overview || {};
      const body = '<div class="dashboard-grid">' +
        '<section class="insight"><h3>CDK 看板</h3><p>导入原站 CDK 后生成新 CDK，用户兑换时后端自动映射回原站 CDK。</p>' +
        '<div class="insight-list">' +
        '<div class="insight-row"><span>总映射</span><strong>' + (stats.total || 0) + '</strong></div>' +
        '<div class="insight-row"><span>可用库存</span><strong>' + (stats.available || 0) + '</strong></div>' +
        '<div class="insight-row"><span>已占用处理中</span><strong>' + (stats.reserved || 0) + '</strong></div>' +
        '<div class="insight-row"><span>已成功使用</span><strong>' + (stats.used || 0) + '</strong></div>' +
        '<div class="insight-row"><span>无效/禁用</span><strong>' + ((stats.invalid || 0) + (stats.disabled || 0)) + '</strong></div>' +
        '</div></section>' +
        '<section class="insight"><h3>系统概览</h3><p>登录、兑换任务和会话数据来自本地数据库。</p>' +
        '<div class="insight-list">' +
        '<div class="insight-row"><span>注册用户</span><strong>' + (overview.users || 0) + '</strong></div>' +
        '<div class="insight-row"><span>兑换任务</span><strong>' + (overview.jobs || 0) + '</strong></div>' +
        '<div class="insight-row"><span>任务项</span><strong>' + (overview.items || 0) + '</strong></div>' +
        '<div class="insight-row"><span>活跃会话</span><strong>' + (overview.activeSessions || 0) + '</strong></div>' +
        '</div></section>' +
        '</div>';
      content.innerHTML = body + renderJobsPanel(state.data.jobs.slice(0, 8), "最近兑换任务");
    }

    function renderCdkManager() {
      const data = state.cdkData || { items: [], total: 0, stats: {} };
      const importBox = '<section class="import-box">' +
        '<h2>导入原站 CDK</h2>' +
        '<textarea id="cdk-import-input" spellcheck="false" placeholder="每行一个原站 CDK，例如 UPI-PLUS-XXXX-XXXX-XXXX"></textarea>' +
        '<div class="import-actions"><span id="import-result" class="import-result">导入后会生成 CRUSH-PLUS-UPI-XXXXXXXXX 新 CDK。</span>' +
        '<button class="primary" id="import-cdks">导入并生成新 CDK</button></div>' +
        '</section>';
      const filters = '<div class="filters">' +
        '<select id="cdk-status-filter">' +
        '<option value="">全部状态</option><option value="available">可用</option><option value="reserved">已占用</option><option value="used">已使用</option><option value="invalid">无效</option><option value="disabled">禁用</option>' +
        '</select>' +
        '<input id="cdk-query" placeholder="搜索新 CDK / 原站 CDK / 用户 / 订单" value="' + escapeHtml(state.cdkQuery) + '" />' +
        '<button id="filter-cdks">筛选</button>' +
        '<span class="muted">共 ' + data.total + ' 条</span>' +
        '</div>';
      const rows = data.items.map(function(item) {
        return '<tr>' +
          '<td><code>' + escapeHtml(item.publicCdk) + '</code><br><small>新 CDK</small></td>' +
          '<td><code>' + escapeHtml(item.upstreamCdk) + '</code><br><small>原站 CDK</small></td>' +
          '<td>' + pill(item.status) + (item.lastError ? '<br><small class="error">' + escapeHtml(item.lastError) + '</small>' : '') + '</td>' +
          '<td>' + escapeHtml(item.userEmail || "-") + '<br><small>' + escapeHtml(item.jobId || "-") + '</small></td>' +
          '<td><small>' + escapeHtml(item.upstreamOrderId || "-") + '<br>' + escapeHtml(item.itemStatus || "-") + '</small></td>' +
          '<td><small>导入 ' + escapeHtml(item.importedAt) + '<br>更新 ' + escapeHtml(item.updatedAt) + '</small></td>' +
        '</tr>';
      }).join("");
      const table = '<div class="table-wrap"><table><thead><tr><th>新 CDK</th><th>原站 CDK</th><th>状态</th><th>用户/任务</th><th>订单/任务项</th><th>时间</th></tr></thead><tbody>' + rows + '</tbody></table></div>';
      content.innerHTML = importBox + panel("CDK 映射", filters + table);
      document.getElementById("cdk-status-filter").value = state.cdkStatus;
      document.getElementById("filter-cdks").addEventListener("click", function() {
        state.cdkStatus = document.getElementById("cdk-status-filter").value;
        state.cdkQuery = document.getElementById("cdk-query").value.trim();
        loadCdks().catch(function(error) { setStatus(error.message); });
      });
      document.getElementById("import-cdks").addEventListener("click", importCdks);
    }

    function renderJobsPanel(jobs, heading) {
      return panel(heading || "兑换任务", '<div class="table-wrap"><table><thead><tr><th>任务</th><th>用户</th><th>状态</th><th>CDK / 订单</th><th>更新时间</th></tr></thead><tbody>' +
        jobs.map(function(job) {
          return '<tr>' +
            '<td><code>' + escapeHtml(job.id) + '</code><br><small>' + escapeHtml(job.idempotencyKey) + '</small></td>' +
            '<td>' + escapeHtml(job.userEmail) + '<br><small>' + escapeHtml(job.displayName || "") + '</small></td>' +
            '<td>' + pill(job.status) + '<br><small>' + job.items.length + ' 个任务项</small></td>' +
            '<td>' + job.items.map(function(item) {
              return '<div>' + pill(item.status) + ' <code>' + escapeHtml(item.cdk) + '</code><br><small>' +
                escapeHtml(item.upstreamOrderId || "等待订单创建") +
                (item.error ? " · " + escapeHtml(item.error) : "") +
                '</small></div>';
            }).join("") + '</td>' +
            '<td><small>' + escapeHtml(job.updatedAt) + '</small></td>' +
          '</tr>';
        }).join("") + '</tbody></table></div>');
    }

    function renderJobs() {
      content.innerHTML = renderJobsPanel(state.data.jobs, "兑换任务");
    }

    function renderUsers() {
      content.innerHTML = panel("用户", '<div class="table-wrap"><table><thead><tr><th>邮箱</th><th>显示名</th><th>任务数</th><th>注册时间</th><th>最后登录</th></tr></thead><tbody>' +
        state.data.users.map(function(user) {
          return '<tr>' +
            '<td>' + escapeHtml(user.email) + '<br><small><code>' + escapeHtml(user.id) + '</code></small></td>' +
            '<td>' + escapeHtml(user.displayName || "-") + '</td>' +
            '<td>' + user.jobCount + '</td>' +
            '<td><small>' + escapeHtml(user.createdAt) + '</small></td>' +
            '<td><small>' + escapeHtml(user.lastLoginAt || "-") + '</small></td>' +
          '</tr>';
        }).join("") + '</tbody></table></div>');
    }

    function renderLogins() {
      content.innerHTML = panel("登录日志", '<div class="table-wrap"><table><thead><tr><th>时间</th><th>邮箱</th><th>事件</th><th>结果</th><th>来源</th></tr></thead><tbody>' +
        state.data.authEvents.map(function(event) {
          return '<tr>' +
            '<td><small>' + escapeHtml(event.createdAt) + '</small></td>' +
            '<td>' + escapeHtml(event.email) + '</td>' +
            '<td>' + pill(event.eventType) + '</td>' +
            '<td>' + (event.success ? pill("success") : pill("failed")) + '</td>' +
            '<td><small>' + escapeHtml(event.ipAddress || "-") + '<br>' + escapeHtml(event.userAgent || "") + '</small></td>' +
          '</tr>';
        }).join("") + '</tbody></table></div>');
    }

    function setStatus(message) {
      const el = document.getElementById("status");
      if (el) el.textContent = message;
    }

    function render() {
      if (!state.data) return;
      renderMetrics(state.data.overview);
      if (state.view === "dashboard") renderDashboard();
      if (state.view === "cdks") {
        if (!state.cdksLoaded) {
          content.innerHTML = panel("CDK 管理", '<div style="padding:16px;" class="muted">加载中</div>');
          loadCdks().catch(function(error) { content.innerHTML = panel("CDK 管理", '<div style="padding:16px;" class="error">' + escapeHtml(error.message) + '</div>'); });
        } else {
          renderCdkManager();
        }
      }
      if (state.view === "jobs") renderJobs();
      if (state.view === "users") renderUsers();
      if (state.view === "logins") renderLogins();
    }

    async function load() {
      const data = await api("/admin/api/dashboard");
      state.data = data;
      render();
      setStatus("已更新 " + new Date().toLocaleTimeString());
    }

    async function loadCdks() {
      const params = new URLSearchParams();
      if (state.cdkStatus) params.set("status", state.cdkStatus);
      if (state.cdkQuery) params.set("q", state.cdkQuery);
      params.set("limit", "200");
      state.cdkData = await api("/admin/api/cdks?" + params.toString());
      state.cdksLoaded = true;
      if (state.view === "cdks") renderCdkManager();
    }

    async function importCdks() {
      const button = document.getElementById("import-cdks");
      const input = document.getElementById("cdk-import-input");
      const resultEl = document.getElementById("import-result");
      button.disabled = true;
      resultEl.textContent = "导入中";
      try {
        const result = await api("/admin/api/cdks/import", {
          method: "POST",
          body: JSON.stringify({ cdks: input.value })
        });
        resultEl.textContent = "已导入 " + result.imported.length + " 个，重复 " + result.skipped.length + " 个，无效 " + result.invalid.length + " 个。";
        input.value = "";
        state.cdksLoaded = false;
        await load();
        state.view = "cdks";
        await loadCdks();
      } catch (error) {
        resultEl.textContent = error.message;
      } finally {
        button.disabled = false;
      }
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
    document.getElementById("refresh").addEventListener("click", function() {
      state.cdksLoaded = state.view !== "cdks" ? state.cdksLoaded : false;
      load().then(function() {
        if (state.view === "cdks") return loadCdks();
      }).catch(function(error) { setStatus(error.message); });
    });
    document.querySelectorAll("nav button").forEach(function(button) {
      button.addEventListener("click", function() {
        document.querySelectorAll("nav button").forEach(function(item) { item.classList.remove("active"); });
        button.classList.add("active");
        state.view = button.dataset.view;
        render();
      });
    });
    tokenInput.addEventListener("keydown", function(event) {
      if (event.key === "Enter") unlock();
    });

    if (state.token) unlock();
  </script>
</body>
</html>`;
