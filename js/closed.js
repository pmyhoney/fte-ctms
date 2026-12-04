/* ---------------- 종료과제 탭: 대시보드 · 종료과제 list ----------------
   종료과제 탭(app.js renderClosedTab)의 첫 화면. 보여줄 과제는 ctmsScopeGroups()가 정한다
   (종료과제 탭에서는 이관된 과제 + 위쪽 '종료 연도' 선택). 추이분석은 연도 선택과 무관하게 전체 연도를 그린다.
   과제 구분은 과제 유형 이름으로 정한다: IIT / 시판 후 비중재연구(OS: RMP·MKT) / SIT(BE·PK/PD 등 회사 주도 임상) / 기타 */

const CL_KINDS = [ // [구분, 화면 이름, 색]
  ["IIT", "IIT", "#3E6FB0"],
  ["OS", "시판 후 비중재(OS)", "#1F8A70"],
  ["SIT", "SIT (BE·PK/PD 등)", "#D08A1E"],
  ["ETC", "기타", "#94A3B8"],
];
const CL_LINES = [["PC", "PC", "#C87137"], ["SC", "SC", "#7C5CBF"], ["ETC", "기타", "#94A3B8"]];

function clTypeOf(g){ return taskTypeById()[g.primary.taskTypeId] || null; }
// 세부 구분: IIT · OS_RMP · OS_MKT · OS · SIT · 기타
function clKindDetail(g){
  const t = clTypeOf(g), n = (t ? t.name : "").toUpperCase();
  if(/IIT/.test(n)) return "IIT";
  if(/비중재|\bOS\b/.test(n)) return /MKT/.test(n) ? "OS_MKT" : /RMP/.test(n) ? "OS_RMP" : "OS";
  if(/\bBE\b|\bPK\b|\bPD\b|SIT|P1|허가/.test(n)) return "SIT";
  return "기타";
}
function clKind(g){ const d = clKindDetail(g); return d.startsWith("OS") ? "OS" : d === "기타" ? "ETC" : d; }
function clLine(g){ const t = clTypeOf(g); return t && (t.line === "PC" || t.line === "SC") ? t.line : "ETC"; }
// 종료일: 상태를 '종료'로 바꾼 날, 없으면 종료월
function clClosedDate(g){
  let d = "";
  g.members.forEach(m => { const v = m.status === "종료" ? (m.closedAt || m.endPeriod || "") : ""; if(v > d) d = v; });
  return d;
}
function clPeriod(g){
  const s = g.members.map(m => m.startPeriod).filter(Boolean).sort()[0] || "";
  const e = g.members.map(m => m.endPeriod).filter(Boolean).sort().pop() || "";
  return s || e ? (s || "?") + " ~ " + (e || "?") : "—";
}
function clCost(g){ return ctmsSum(state.ctmsCost[g.gid] || [], "actual"); } // 비용 탭 집행 합계(천원)
function clPublication(g){
  const r = state.ctms[g.gid];
  if(!r) return "";
  const keys = ctmsStagesOf(r).filter(st => st.key === "publication" || /publication|논문/i.test(st.label)).map(st => st.key);
  const m = keys.map(k => (r.milestones || {})[k]).find(x => x && x.actual);
  return m ? m.actual : "";
}
const clPct = (n, total) => total ? Math.round((n / total) * 1000) / 10 : 0;

function clSubBar(){
  const cur = state.ctmsUi.closedSub || "dash";
  const btn = (id, label) => '<button class="view-ok" onclick="clSetSub(\'' + id + '\')" style="flex:1 1 0;min-width:96px;padding:9px 8px;border-radius:8px;border:1px solid ' +
    (cur === id ? "var(--accent)" : "var(--border)") + ';background:' + (cur === id ? "var(--accent)" : "#fff") + ';color:' + (cur === id ? "#fff" : "#475569") + ';font-size:13px;font-weight:700;">' + label + '</button>';
  return '<div style="display:flex;gap:6px;margin-bottom:14px;flex-wrap:wrap;">' +
    btn("dash", "대시보드") + btn("list", "종료과제 list") + btn("tracker", "진행 트래커") + btn("issues", "진행·이슈") + btn("cost", "비용") + btn("contract", "계약관리") + '</div>';
}
function clSetSub(id){ state.ctmsUi.closedSub = id; renderTabContent(); }
function clToggleTrend(){ state.ctmsUi.closedTrend = !state.ctmsUi.closedTrend; renderTabContent(); }

/* ---- 도넛 그래프 (SVG) ---- */
function clDonut(title, parts){
  const total = parts.reduce((s, p) => s + p.n, 0);
  const R = 54, C = 2 * Math.PI * R, shown = parts.filter(p => p.n > 0);
  const gap = shown.length > 1 ? 1.5 : 0;
  let off = 0;
  const arcs = total ? shown.map(p => {
    const len = (C * p.n) / total;
    const s = '<circle r="' + R + '" cx="75" cy="75" fill="none" stroke="' + p.color + '" stroke-width="24" stroke-dasharray="' + Math.max(len - gap, 0.1) + ' ' + (C - Math.max(len - gap, 0.1)) + '" stroke-dashoffset="' + (-off) + '" transform="rotate(-90 75 75)"><title>' + esc(p.label) + ' ' + p.n + '건 (' + clPct(p.n, total) + '%)</title></circle>';
    off += len;
    return s;
  }).join("") : '<circle r="' + R + '" cx="75" cy="75" fill="none" stroke="#E2E8F0" stroke-width="24"/>';
  return '<div class="card cl-donut-card">' +
    '<div style="font-weight:800;font-size:13.5px;margin-bottom:10px;">' + esc(title) + '</div>' +
    '<div style="display:flex;align-items:center;gap:18px;flex-wrap:wrap;">' +
      '<svg viewBox="0 0 150 150" width="150" height="150" role="img" aria-label="' + esc(title) + '" style="flex:0 0 auto;">' + arcs +
        '<text x="75" y="72" text-anchor="middle" style="font-size:24px;font-weight:800;fill:var(--ink);">' + total + '</text>' +
        '<text x="75" y="92" text-anchor="middle" style="font-size:11px;fill:#64748B;">종료 과제</text></svg>' +
      '<div style="flex:1;min-width:150px;">' + parts.map(p =>
        '<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-bottom:1px solid #F1F5F9;font-size:12.5px;">' +
          '<span style="width:10px;height:10px;border-radius:3px;background:' + p.color + ';flex:0 0 auto;"></span>' +
          '<span style="flex:1;color:#475569;">' + esc(p.label) + '</span>' +
          '<b style="font-variant-numeric:tabular-nums;">' + p.n + '건</b>' +
          '<span style="width:52px;text-align:right;color:#64748B;font-variant-numeric:tabular-nums;">' + clPct(p.n, total) + '%</span>' +
        '</div>').join("") + '</div>' +
    '</div></div>';
}

/* ---- 추이분석: 연도별 총수(꺾은선·점) + 그 아래 구분별 막대 ---- */
function clTrendHtml(){
  const groups = ctmsGroups().filter(ctmsIsArchived);
  const years = [...new Set(groups.map(ctmsClosedYear))].sort((a, b) => a - b);
  if(years.length === 0) return '<div class="empty">표시할 종료 과제가 없어요.</div>';
  const data = years.map(y => {
    const gs = groups.filter(g => ctmsClosedYear(g) === y);
    const by = {}; CL_KINDS.forEach(([k]) => by[k] = gs.filter(g => clKind(g) === k).length);
    return { y, total: gs.length, by };
  });
  const W = 640, H = 300, L = 36, Rm = 16, T = 30, B = 40;
  const max = Math.max(1, ...data.map(d => d.total));
  const step = Math.max(1, Math.ceil(max / 5));
  const top = step * Math.ceil(max / step);
  const yPos = (v) => T + (H - T - B) * (1 - v / top);
  const slot = (W - L - Rm) / data.length;
  const xPos = (i) => L + slot * (i + 0.5);
  const barW = Math.min(16, (slot * 0.7) / CL_KINDS.length);
  let svg = '';
  for(let v = 0; v <= top; v += step){
    svg += '<line x1="' + L + '" x2="' + (W - Rm) + '" y1="' + yPos(v) + '" y2="' + yPos(v) + '" stroke="#E2E8F0" stroke-width="1"/>' +
      '<text x="' + (L - 6) + '" y="' + (yPos(v) + 4) + '" text-anchor="end" style="font-size:11px;fill:#94A3B8;">' + v + '</text>';
  }
  data.forEach((d, i) => {
    const x0 = xPos(i) - (barW * CL_KINDS.length) / 2;
    CL_KINDS.forEach(([k, label, color], j) => {
      const h = yPos(0) - yPos(d.by[k]);
      svg += '<rect x="' + (x0 + j * barW + 1) + '" y="' + yPos(d.by[k]) + '" width="' + (barW - 2) + '" height="' + Math.max(h, 0) + '" rx="2" fill="' + color + '"><title>' + d.y + '년 ' + esc(label) + ' ' + d.by[k] + '건</title></rect>';
    });
    svg += '<text x="' + xPos(i) + '" y="' + (H - B + 18) + '" text-anchor="middle" style="font-size:12px;font-weight:700;fill:#475569;">' + d.y + '</text>';
  });
  svg += '<polyline fill="none" stroke="var(--ink)" stroke-width="2" points="' + data.map((d, i) => xPos(i) + ',' + yPos(d.total)).join(" ") + '"/>';
  data.forEach((d, i) => {
    svg += '<circle cx="' + xPos(i) + '" cy="' + yPos(d.total) + '" r="5" fill="#fff" stroke="var(--ink)" stroke-width="2.5"><title>' + d.y + '년 종료 ' + d.total + '건</title></circle>' +
      '<text x="' + xPos(i) + '" y="' + (yPos(d.total) - 10) + '" text-anchor="middle" style="font-size:12px;font-weight:800;fill:var(--ink);">' + d.total + '</text>';
  });
  const legend = '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#475569;margin:4px 0 8px;">' +
    '<span style="display:flex;align-items:center;gap:6px;"><svg width="22" height="10"><line x1="0" x2="22" y1="5" y2="5" stroke="#17232E" stroke-width="2"/><circle cx="11" cy="5" r="3.5" fill="#fff" stroke="#17232E" stroke-width="2"/></svg>종료 과제 총수</span>' +
    CL_KINDS.map(([, label, color]) => '<span style="display:flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:2px;background:' + color + ';"></span>' + esc(label) + '</span>').join("") + '</div>';
  const table = '<div style="overflow-x:auto;margin-top:10px;"><table style="min-width:420px;"><thead><tr><th>종료 연도</th><th>총수</th>' + CL_KINDS.map(([, label]) => '<th>' + esc(label) + '</th>').join("") + '</tr></thead><tbody>' +
    data.slice().reverse().map(d => '<tr><td style="font-weight:700;">' + d.y + '</td><td style="font-weight:800;">' + d.total + '</td>' + CL_KINDS.map(([k]) => '<td>' + d.by[k] + '</td>').join("") + '</tr>').join("") +
    '</tbody></table></div>';
  return legend + '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="연도별 종료 과제 추이" style="display:block;max-height:340px;">' + svg + '</svg>' + table;
}

function renderClosedDashboard(){
  const ui = state.ctmsUi, groups = ctmsScopeGroups();
  const yr = ui.closedYear && ui.closedYear !== "전체" ? ui.closedYear + "년" : "전체 연도";
  const head = '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">' +
    '<div style="font-weight:800;font-size:15px;">' + (ui.closedTrend ? '연도별 종료 과제 추이' : '종료과제 대시보드 <span style="font-size:12.5px;font-weight:600;color:#64748B;">· ' + yr + ' 종료</span>') + '</div>' +
    '<button class="btn-export view-ok" onclick="clToggleTrend()">' + icon(ui.closedTrend ? 'dashboard' : 'trend', 14) + (ui.closedTrend ? ' 대시보드로' : ' 추이분석') + '</button></div>';
  if(ui.closedTrend) return '<div class="card">' + head + clTrendHtml() + '</div>';
  const total = groups.length;
  const kinds = CL_KINDS.map(([k, label, color]) => ({ label, color, n: groups.filter(g => clKind(g) === k).length }));
  const lines = CL_LINES.map(([k, label, color]) => ({ label, color, n: groups.filter(g => clLine(g) === k).length }));
  const tile = (label, n, color, soft) => '<div class="subtotal-item" style="background:' + soft + ';"><div class="subtotal-label" style="color:' + color + ';">' + esc(label) + '</div>' +
    '<div class="subtotal-value">' + n + '<span class="subtotal-unit">건' + (label === "총 종료 과제" ? '' : ' · ' + clPct(n, total) + '%') + '</span></div></div>';
  return '<div class="stack"><div class="card">' + head +
      '<div class="subtotal-grid cl-tiles">' +
        tile("총 종료 과제", total, "#17232E", "#EEF2F6") +
        kinds.map(p => tile(p.label, p.n, p.color, "#F8FAFC")).join("") +
      '</div></div>' +
    '<div class="cl-donuts">' + clDonut("과제 구분별", kinds) + clDonut("PC / SC / 기타", lines) + '</div>' +
    (total === 0 ? '<div class="card"><div class="empty">선택한 연도에 종료된 과제가 없어요.</div></div>' : '') +
  '</div>';
}

function renderClosedList(){
  const groups = ctmsScopeGroups().slice().sort((a, b) => clClosedDate(b).localeCompare(clClosedDate(a)) || a.primary.taskName.localeCompare(b.primary.taskName, "ko"));
  if(groups.length === 0) return '<div class="card"><div class="empty">선택한 연도에 종료된 과제가 없어요.</div></div>';
  const kindColor = { IIT: "#3E6FB0", OS_RMP: "#1F8A70", OS_MKT: "#1F8A70", OS: "#1F8A70", SIT: "#D08A1E", "기타": "#64748B" };
  const lineMeta = { PC: ["PC", "var(--pc)", "var(--pc-soft)"], SC: ["SC", "var(--sc)", "var(--sc-soft)"], ETC: ["기타", "var(--etc)", "var(--etc-soft)"] };
  const rows = groups.map(g => {
    const r = state.ctms[g.gid] || {}, kd = clKindDetail(g), ln = lineMeta[clLine(g)], cost = clCost(g), pub = clPublication(g);
    return '<tr>' +
      '<td style="white-space:nowrap;">' + esc(clClosedDate(g) || "—") + '</td>' +
      '<td><span style="font-size:11.5px;font-weight:800;color:' + kindColor[kd] + ';white-space:nowrap;">' + esc(kd) + '</span></td>' +
      '<td><span style="font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;color:' + ln[1] + ';background:' + ln[2] + ';">' + ln[0] + '</span></td>' +
      '<td style="text-align:left;font-weight:700;min-width:160px;">' + esc(g.primary.taskName) + '</td>' +
      '<td style="white-space:nowrap;">' + esc(r.protocolNo || "—") + '</td>' +
      '<td style="text-align:left;">' + esc(state.ctms[g.gid] ? (ctmsCroText(r) || "—") : "—") + '</td>' +
      '<td style="white-space:nowrap;">' + esc(clPeriod(g)) + '</td>' +
      '<td style="text-align:right;white-space:nowrap;font-variant-numeric:tabular-nums;">' + (cost ? fmtK(cost) : "—") + '</td>' +
      '<td style="white-space:nowrap;">' + (pub ? '<b style="color:#16A34A;">Y</b> <span style="font-size:11px;color:#94A3B8;">' + esc(pub) + '</span>' : '<span style="color:#94A3B8;">N</span>') + '</td>' +
      '<td style="white-space:nowrap;">' + p360Btn(g.gid, true) + '</td>' + // links.js
    '</tr>';
  }).join("");
  return '<div class="card">' +
    '<div style="display:flex;align-items:baseline;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
      '<div style="font-weight:800;font-size:15px;">종료과제 누적 list <span style="font-size:12.5px;font-weight:600;color:#64748B;">' + groups.length + '건 · 최근 종료 순</span></div>' +
      '<div style="font-size:11.5px;color:#94A3B8;">총비용 = 비용 탭 집행 합계(천원) · Publication = 마일스톤 실적</div></div>' +
    '<div style="overflow-x:auto;"><table style="min-width:900px;"><thead><tr>' +
      ['종료일', '과제 구분', 'PC/SC', '과제명', '과제 번호', 'CRO', '진행 기간', '총비용(천원)', 'Publication', '360°'].map(h => '<th>' + h + '</th>').join("") +
    '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}
