/* ---------------- 종료과제 탭: 대시보드 · 종료과제 list ----------------
   종료과제 = ① CTMS 탭에서 옮겨진 과제(전년도까지 '종료', app.js ctmsIsArchived) + ② 이 탭에서 직접 추가한 과제(state.closedManual).
   중단과제도 같은 방식(전년도까지 '중단' + closedManual의 halted 항목)이고, '중단과제 list'와 대시보드 아래쪽에 따로 보인다.
   위쪽 '종료 연도' 선택으로 대시보드·list를 거르고, 추이분석은 전체 연도를 그린다.
   과제 구분·PC/SC는 과제 유형 이름·라인으로 정하되, 상세보기에서 고친 값(state.ctms[gid].closed)이 있으면 그것을 쓴다.
   상세보기에서 고친 내용은 FTE 계산에 쓰이는 배정 기간 등은 건드리지 않는다 (과제명·종료일·과제 번호·CRO만 원래 기록에 반영). */

const CL_KINDS = [ // [구분, 화면 이름, 색]
  ["IIT", "IIT", "#3E6FB0"],
  ["OS", "시판 후 비중재(OS)", "#1F8A70"],
  ["SIT", "SIT (BE·PK/PD 등)", "#D08A1E"],
  ["ETC", "기타", "#94A3B8"],
];
const CL_LINES = [["PC", "PC", "#C87137"], ["SC", "SC", "#7C5CBF"], ["VX", "Vx", "#0E8CA6"], ["ETC", "기타", "#94A3B8"]];
const CL_DETAIL_KINDS = ["IIT", "OS_RMP", "OS_MKT", "SIT", "기타"];

function clTypeOf(g){ return taskTypeById()[g.primary.taskTypeId] || null; }
// 과제 유형 이름으로 정한 세부 구분: IIT · OS_RMP · OS_MKT · OS · SIT · 기타
function clKindDetail(g){
  const t = clTypeOf(g), n = (t ? t.name : "").toUpperCase();
  if(/IIT/.test(n)) return "IIT";
  if(/비중재|\bOS\b/.test(n)) return /MKT/.test(n) ? "OS_MKT" : /RMP/.test(n) ? "OS_RMP" : "OS";
  if(/\bBE\b|\bPK\b|\bPD\b|SIT|P1|허가/.test(n)) return "SIT";
  return "기타";
}
const clKindGroup = (d) => d.startsWith("OS") ? "OS" : d === "기타" ? "ETC" : d;
// 라인: 과제 유형의 PC·SC를 따르고, 유형이 Vx(백신)이면 Vx, 나머지는 기타 (상세보기에서 바꿀 수 있음)
function clLine(g){
  const t = clTypeOf(g);
  if(t && (t.line === "PC" || t.line === "SC")) return t.line;
  return t && (t.line === "VX" || /VX|백신/i.test(t.name)) ? "VX" : "ETC";
}
// 종료일(중단일): 상태를 '종료'('중단')로 바꾼 날, 없으면 종료월
function clClosedDate(g){
  const stamp = g.status === "중단" ? "haltedAt" : "closedAt";
  let d = "";
  g.members.forEach(m => { const v = m.status === g.status ? (m[stamp] || m.endPeriod || "") : ""; if(v > d) d = v; });
  return d;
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
const clHas = (o, k) => o && Object.prototype.hasOwnProperty.call(o, k);

// 화면에 쓰는 한 줄 단위 (옮겨진 과제·직접 추가한 과제 공통)
function clGroupItem(g){
  const r = state.ctms[g.gid] || {}, o = r.closed || {};
  return {
    src: "g", key: g.gid, name: g.primary.taskName || "", halted: g.status === "중단",
    kindDetail: o.kind || clKindDetail(g), line: o.line || clLine(g),
    closedDate: clClosedDate(g), protocolNo: r.protocolNo || "", cro: state.ctms[g.gid] ? ctmsCroText(r) : "",
    start: o.start || g.members.map(m => m.startPeriod).filter(Boolean).sort()[0] || "",
    end: o.end || g.members.map(m => m.endPeriod).filter(Boolean).sort().pop() || "",
    cost: clHas(o, "cost") ? o.cost : clCost(g), autoCost: clCost(g),
    pub: clHas(o, "pub") ? o.pub : clPublication(g), pubNote: o.pubNote || "", note: o.note || "", ip: !!o.ip,
  };
}
function clManualItem(m){
  return Object.assign({ src: "m", key: m.id }, m, { halted: !!m.halted, kindDetail: m.kind || "기타", line: m.line || "ETC", cost: m.cost === "" || m.cost == null ? 0 : m.cost, autoCost: 0 });
}
function clAllItems(){
  return ctmsGroups().filter(ctmsIsArchived).map(clGroupItem)
    .concat((state.closedManual || []).map(clManualItem))
    .map(i => Object.assign(i, { kind: clKindGroup(i.kindDetail), year: i.closedDate ? +i.closedDate.slice(0, 4) : null }));
}
function clItems(halted){ // 종료(또는 중단) 과제 + 위쪽 '종료 연도' 선택 반영
  const y = state.ctmsUi.closedYear;
  return clAllItems().filter(i => i.halted === !!halted && (!y || y === "전체" || String(i.year) === y));
}

function clSubBar(){
  const cur = ["list", "halt"].includes(state.ctmsUi.closedSub) ? state.ctmsUi.closedSub : "dash";
  const btn = (id, label) => '<button class="view-ok" onclick="clSetSub(\'' + id + '\')" style="flex:1 1 0;min-width:96px;padding:9px 8px;border-radius:8px;border:1px solid ' +
    (cur === id ? "var(--accent)" : "var(--border)") + ';background:' + (cur === id ? "var(--accent)" : "#fff") + ';color:' + (cur === id ? "#fff" : "#475569") + ';font-size:13px;font-weight:700;">' + label + '</button>';
  return '<div style="display:flex;gap:6px;margin-bottom:14px;">' + btn("dash", "대시보드") + btn("list", "종료과제 list") + btn("halt", "중단과제 list") + '</div>';
}
function clSetSub(id){ state.ctmsUi.closedSub = id; renderTabContent(); }
function clSetKind(k){ state.ctmsUi.closedKind = k; renderTabContent(); }
function clSetLine(l){ state.ctmsUi.closedLine = l; renderTabContent(); }
function clToggleTrend(){ state.ctmsUi.closedTrend = !state.ctmsUi.closedTrend; renderTabContent(); }

/* ---- 도넛 그래프 (SVG) ---- */
function clDonut(title, parts, centerLabel){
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
        '<text x="75" y="92" text-anchor="middle" style="font-size:11px;fill:#64748B;">' + esc(centerLabel || "종료 과제") + '</text></svg>' +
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
  const all = clAllItems().filter(i => i.year), items = all.filter(i => !i.halted);
  const years = [...new Set(all.map(i => i.year))].sort((a, b) => a - b);
  if(years.length === 0) return '<div class="empty">표시할 종료 과제가 없어요.</div>';
  const data = years.map(y => {
    const is = items.filter(i => i.year === y);
    const by = {}; CL_KINDS.forEach(([k]) => by[k] = is.filter(i => i.kind === k).length);
    return { y, total: is.length, by, halted: all.filter(i => i.halted && i.year === y).length };
  });
  const W = 640, H = 300, L = 36, Rm = 16, T = 30, B = 40;
  const max = Math.max(1, ...data.map(d => Math.max(d.total, d.halted)));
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
  if(data.some(d => d.halted)){ // 중단 과제 수: 빨간 점선
    svg += '<polyline fill="none" stroke="#DC2626" stroke-width="2" stroke-dasharray="5 4" points="' + data.map((d, i) => xPos(i) + ',' + yPos(d.halted)).join(" ") + '"/>';
    data.forEach((d, i) => { svg += '<rect x="' + (xPos(i) - 4) + '" y="' + (yPos(d.halted) - 4) + '" width="8" height="8" fill="#DC2626"><title>' + d.y + '년 중단 ' + d.halted + '건</title></rect>'; });
  }
  const legend = '<div style="display:flex;gap:14px;flex-wrap:wrap;font-size:12px;color:#475569;margin:4px 0 8px;">' +
    '<span style="display:flex;align-items:center;gap:6px;"><svg width="22" height="10"><line x1="0" x2="22" y1="5" y2="5" stroke="#DC2626" stroke-width="2" stroke-dasharray="5 4"/><rect x="7" y="1" width="8" height="8" fill="#DC2626"/></svg>중단 과제 수</span>' +
    '<span style="display:flex;align-items:center;gap:6px;"><svg width="22" height="10"><line x1="0" x2="22" y1="5" y2="5" stroke="#17232E" stroke-width="2"/><circle cx="11" cy="5" r="3.5" fill="#fff" stroke="#17232E" stroke-width="2"/></svg>종료 과제 총수</span>' +
    CL_KINDS.map(([, label, color]) => '<span style="display:flex;align-items:center;gap:6px;"><span style="width:10px;height:10px;border-radius:2px;background:' + color + ';"></span>' + esc(label) + '</span>').join("") + '</div>';
  const table = '<div style="overflow-x:auto;margin-top:10px;"><table style="min-width:420px;"><thead><tr><th>종료 연도</th><th>총수</th>' + CL_KINDS.map(([, label]) => '<th>' + esc(label) + '</th>').join("") + '<th style="color:#DC2626;">중단</th></tr></thead><tbody>' +
    data.slice().reverse().map(d => '<tr><td style="font-weight:700;">' + d.y + '</td><td style="font-weight:800;">' + d.total + '</td>' + CL_KINDS.map(([k]) => '<td>' + d.by[k] + '</td>').join("") + '<td style="color:#DC2626;font-weight:700;">' + d.halted + '</td></tr>').join("") +
    '</tbody></table></div>';
  return legend + '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="연도별 종료 과제 추이" style="display:block;max-height:340px;">' + svg + '</svg>' + table;
}

function renderClosedDashboard(){
  const ui = state.ctmsUi, items = clItems();
  const yr = ui.closedYear && ui.closedYear !== "전체" ? ui.closedYear + "년" : "전체 연도";
  const head = '<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:14px;">' +
    '<div style="font-weight:800;font-size:15px;">' + (ui.closedTrend ? '연도별 종료·중단 과제 추이' : '종료과제 대시보드 <span style="font-size:12.5px;font-weight:600;color:#64748B;">· ' + yr + ' 종료</span>') + '</div>' +
    '<button class="btn-export view-ok" onclick="clToggleTrend()">' + icon(ui.closedTrend ? 'dashboard' : 'trend', 14) + (ui.closedTrend ? ' 대시보드로' : ' 추이분석') + '</button></div>';
  if(ui.closedTrend) return '<div class="card">' + head + clTrendHtml() + '</div>';
  // 종료 과제와 중단 과제는 따로 집계한다
  const section = (list, word, totalColor, totalSoft) => {
    const total = list.length;
    const kinds = CL_KINDS.map(([k, label, color]) => ({ label, color, n: list.filter(i => i.kind === k).length }));
    const lines = CL_LINES.map(([k, label, color]) => ({ label, color, n: list.filter(i => i.line === k).length }));
    const tile = (label, n, color, soft, isTotal) => '<div class="subtotal-item" style="background:' + soft + ';"><div class="subtotal-label" style="color:' + color + ';">' + esc(label) + '</div>' +
      '<div class="subtotal-value">' + n + '<span class="subtotal-unit">건' + (isTotal ? '' : ' · ' + clPct(n, total) + '%') + '</span></div></div>';
    return '<div class="subtotal-grid cl-tiles">' + tile("총 " + word + " 과제", total, totalColor, totalSoft, true) + kinds.map(p => tile(p.label, p.n, p.color, "#F8FAFC")).join("") + '</div>' +
      (total ? '<div class="cl-donuts" style="margin-top:14px;">' + clDonut(word + " · 과제 구분별", kinds, word + " 과제") + clDonut(word + " · 품목별", lines, word + " 과제") + '</div>'
        : '<div class="empty" style="padding:18px 12px;">선택한 연도에 ' + word + '된 과제가 없어요.</div>');
  };
  return '<div class="stack"><div class="card">' + head + section(items, "종료", "#17232E", "#EEF2F6") + '</div>' +
    '<div class="card"><div style="font-weight:800;font-size:15px;margin-bottom:14px;color:#B91C1C;">중단과제 <span style="font-size:12.5px;font-weight:600;color:#64748B;">· ' + yr + ' 중단</span></div>' +
      section(clItems(true), "중단", "#B91C1C", "#FEE2E2") + '</div>' +
  '</div>';
}

const CL_KIND_COLOR = { IIT: "#3E6FB0", OS_RMP: "#1F8A70", OS_MKT: "#1F8A70", OS: "#1F8A70", SIT: "#D08A1E", "기타": "#64748B" };
const CL_LINE_META = { PC: ["PC", "var(--pc)", "var(--pc-soft)"], SC: ["SC", "var(--sc)", "var(--sc-soft)"], VX: ["Vx", "#0E8CA6", "#E4F4F8"], ETC: ["기타", "var(--etc)", "var(--etc-soft)"] };
const clPeriodText = (i) => i.start || i.end ? (i.start || "?") + " ~ " + (i.end || "?") : "—";

function renderClosedList(halted){
  const word = halted ? "중단" : "종료";
  const all = clItems(halted), kf = state.ctmsUi.closedKind || "전체", lf = state.ctmsUi.closedLine || "전체";
  const inKind = (i, k) => k === "전체" || i.kindDetail === k, inLine = (i, l) => l === "전체" || (CL_LINE_META[i.line] ? i.line : "ETC") === l;
  const items = all.filter(i => inKind(i, kf) && inLine(i, lf)).sort((a, b) => (b.closedDate || "").localeCompare(a.closedDate || "") || a.name.localeCompare(b.name, "ko"));
  // 과제 구분·품목 필터 (종료·중단 list 공통) — 건수는 다른 쪽 필터를 반영한 값
  const chip = (fn, id, label, on, n) => '<button class="view-ok" onclick="' + fn + '(\'' + id + '\')" style="padding:5px 12px;border-radius:999px;border:1px solid ' + (on ? "var(--accent)" : "var(--border)") +
      ';background:' + (on ? "var(--accent)" : "#fff") + ';color:' + (on ? "#fff" : "#475569") + ';font-size:12.5px;font-weight:700;">' + label + ' <span style="opacity:.75;font-weight:600;">' + n + '</span></button>';
  const chipRow = (title, chips) => '<div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:8px;"><span style="font-size:12px;font-weight:700;color:#64748B;min-width:52px;">' + title + '</span>' + chips.join("") + '</div>';
  const filt = chipRow("과제 구분", ["전체", "SIT", "IIT", "OS_RMP", "OS_MKT"].map(k => chip("clSetKind", k, k, kf === k, all.filter(i => inKind(i, k) && inLine(i, lf)).length))) +
    chipRow("품목", [["전체", "전체"]].concat(CL_LINES).map(([l, label]) => chip("clSetLine", l, label, lf === l, all.filter(i => inKind(i, kf) && inLine(i, l)).length)));
  const head ='<div style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:10px;">' +
    '<div style="font-weight:800;font-size:15px;">' + word + '과제 누적 list <span style="font-size:12.5px;font-weight:600;color:#64748B;">' + items.length + '건 · 최근 ' + word + ' 순</span></div>' +
    (isAdmin() ? '<button class="add-btn view-ok" onclick="clDetailOpen(null,' + !!halted + ')">' + icon('plus', 13) + ' ' + word + '과제 추가</button>' : '') + '</div>' +
    '<div style="font-size:11.5px;color:#94A3B8;margin-bottom:8px;">총비용 = 천원 (따로 입력하지 않으면 비용 탭 집행 합계)' + (halted ? '' : ' · IP = IIT의 IP 제공 여부 · Publication = 게재 여부 (게재월은 상세보기에서 확인)') + ' · 행을 누르면 상세보기가 열려요</div>' + filt;
  if(items.length === 0) return '<div class="card">' + head + '<div class="empty">선택한 조건에 ' + word + '된 과제가 없어요.</div></div>';
  const rows = items.map(i => {
    const ln = CL_LINE_META[i.line] || CL_LINE_META.ETC;
    return '<tr class="cl-row" title="클릭하면 상세보기" onclick="clDetailOpen(\'' + i.src + ':' + esc(i.key) + '\')">' +
      '<td style="white-space:nowrap;">' + esc(i.closedDate || "—") + '</td>' +
      '<td><span style="font-size:11.5px;font-weight:800;color:' + (CL_KIND_COLOR[i.kindDetail] || "#64748B") + ';white-space:nowrap;">' + esc(i.kindDetail) + '</span></td>' +
      '<td><span style="font-size:11px;font-weight:700;padding:1px 8px;border-radius:999px;color:' + ln[1] + ';background:' + ln[2] + ';">' + ln[0] + '</span></td>' +
      '<td style="text-align:left;font-weight:700;">' + esc(i.name) + (i.src === "m" ? ' <span style="font-size:10.5px;font-weight:600;color:#94A3B8;">직접 추가</span>' : '') + '</td>' +
      '<td style="overflow-wrap:anywhere;">' + esc(i.protocolNo || "—") + '</td>' +
      '<td style="text-align:left;">' + esc(i.cro || "—") + '</td>' +
      '<td style="white-space:nowrap;font-size:12px;">' + esc(clPeriodText(i)) + '</td>' +
      '<td style="text-align:right;white-space:nowrap;font-size:12px;font-variant-numeric:tabular-nums;">' + (Number(i.cost) ? fmtK(Number(i.cost)) : "—") + '</td>' +
      (halted ? '' : '<td>' + (i.kindDetail !== "IIT" ? '<span style="color:#CBD5E1;">—</span>' : i.ip ? '<b style="color:#16A34A;">Y</b>' : '<span style="color:#94A3B8;">N</span>') + '</td>') + // IP 제공 (IIT만)
      (halted ? '' : '<td>' + (i.pub ? '<b style="color:#16A34A;">Y</b>' : '<span style="color:#94A3B8;">N</span>') + '</td>') + // 게재월은 상세보기에서만
    '</tr>';
  }).join("");
  return '<div class="card">' + head +
    '<div style="overflow-x:auto;"><table class="cl-table"><thead><tr>' +
      [word + '일', '과제 구분', '품목', '과제명', '과제 번호', 'CRO', '진행 기간', '총비용(천원)'].concat(halted ? [] : ['IP', 'Publication']).map(h => '<th>' + h + '</th>').join("") +
    '</tr></thead><tbody>' + rows + '</tbody></table></div></div>';
}

/* ---- 상세보기 · 직접 추가 (관리자·팀장만 저장, 나머지는 보기만) ---- */
function clFindItem(ref){
  if(!ref) return null;
  const [src, key] = [ref.slice(0, 1), ref.slice(2)];
  if(src === "g"){ const g = ctmsAllGroups().find(x => x.gid === key); return g ? clGroupItem(g) : null; }
  const m = (state.closedManual || []).find(x => x.id === key);
  return m ? clManualItem(m) : null;
}
function clDetailOpen(ref, newHalted){
  const i = ref ? clFindItem(ref) : { src: "m", key: null, halted: !!newHalted, name: "", kindDetail: "IIT", line: "PC", closedDate: "", protocolNo: "", cro: "", start: "", end: "", cost: "", autoCost: 0, pub: "", pubNote: "", note: "" };
  if(!i) return;
  const edit = isAdmin(), dis = edit ? '' : ' disabled', word = i.halted ? "중단" : "종료";
  const fld = (label, html, flex) => '<div class="field" style="flex:' + (flex || "1 1 200px") + ';min-width:0;"><div class="field-label">' + label + '</div>' + html + '</div>';
  const inp = (id, type, val, ph) => '<input id="' + id + '" class="input" type="' + type + '" value="' + esc(val == null ? "" : String(val)) + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + dis + '/>';
  const sel = (id, opts, cur) => '<select id="' + id + '" class="input"' + dis + '>' + opts.map(([v, l]) => '<option value="' + v + '"' + (v === cur ? " selected" : "") + '>' + l + '</option>').join("") + '</select>';
  const kinds = CL_DETAIL_KINDS.concat(CL_DETAIL_KINDS.includes(i.kindDetail) ? [] : [i.kindDetail]).map(k => [k, k]);
  const dateFull = /^\d{4}-\d{2}-\d{2}$/.test(i.closedDate) ? i.closedDate : "";
  const isGroup = i.src === "g";
  const costRaw = isGroup ? (clHas((state.ctms[i.key] || {}).closed, "cost") ? i.cost : "") : (i.cost || "");
  showModal(
    '<div style="font-weight:800;font-size:14px;margin-bottom:12px;">' + (ref ? word + '과제 상세보기' : word + '과제 추가') + (edit ? '' : ' <span style="font-size:11.5px;font-weight:600;color:#94A3B8;">보기 전용 (관리자·팀장만 수정)</span>') + '</div>' +
    '<div class="modal-scroll"><div style="display:flex;gap:10px;flex-wrap:wrap;">' +
      fld("과제명 *", inp("cl-name", "text", i.name), "1 1 100%") +
      fld("과제 구분", sel("cl-kind", kinds, i.kindDetail).replace('<select ', '<select onchange="clIpToggle(this.value)" ')) +
      fld("품목", sel("cl-line", [["PC", "PC"], ["SC", "SC"], ["VX", "Vx"], ["ETC", "기타"]], i.line)) +
      fld(word + "일 *", inp("cl-closed", "date", dateFull) + (i.closedDate && !dateFull ? '<div style="font-size:11px;color:#94A3B8;margin-top:3px;">현재 ' + esc(i.closedDate) + ' (종료월) — 비워 두면 그대로</div>' : '')) +
      fld("과제 번호", inp("cl-proto", "text", i.protocolNo, "예: GC-IIT-001")) +
      fld("CRO", inp("cl-cro", "text", i.cro === "해당 없음" ? "" : i.cro, "여러 곳이면 쉼표로 구분"), "1 1 100%") +
      fld("시작월", inp("cl-start", "month", i.start)) +
      fld("종료월", inp("cl-end", "month", i.end)) +
      fld("총비용 (천원)", inp("cl-cost", "number", costRaw, isGroup ? "비우면 비용 탭 집행 합계 " + fmtK(i.autoCost) : "")) +
      (i.halted ? '' : '<div id="cl-ip-wrap" class="field" style="flex:1 1 100%;min-width:0;display:' + (i.kindDetail === "IIT" ? "block" : "none") + ';"><label style="display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;cursor:pointer;"><input id="cl-ip" type="checkbox"' + (i.ip ? " checked" : "") + dis + '/> IP 제공 (IIT)</label></div>') + // IIT일 때만 보임
      fld("Publication 게재월", inp("cl-pub", "month", i.pub, "") + '<div style="font-size:11px;color:#94A3B8;margin-top:3px;">비워 두면 N</div>') +
      fld("논문 정보", inp("cl-pubnote", "text", i.pubNote, "예: 저자, 저널명, 연도"), "1 1 100%") +
      fld("메모", '<textarea id="cl-note" class="input" rows="2" style="resize:vertical;"' + dis + '>' + esc(i.note || "") + '</textarea>', "1 1 100%") +
    '</div></div>' +
    '<div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap;">' +
      (isGroup ? p360Btn(i.key) : '') + // links.js — CTMS·배정 등 전체 기록
      (edit && !isGroup && ref ? '<button class="add-btn" style="justify-content:center;background:#fff;color:#B91C1C;border:1px solid #F3B8B8;" onclick="clManualDelete(\'' + esc(i.key) + '\')">' + icon('trash', 13) + ' 삭제</button>' : '') +
      '<button class="add-btn" style="flex:1;justify-content:center;background:#fff;color:#475569;border:1px solid var(--border);" onclick="closeModal()">' + (edit ? '취소' : '닫기') + '</button>' +
      (edit ? '<button class="add-btn" style="flex:1;justify-content:center;" onclick="clDetailSave(' + (ref ? '\'' + esc(ref) + '\'' : 'null') + ',' + !!i.halted + ')">저장</button>' : '') +
    '</div>', "wide"
  );
}
function clIpToggle(kind){ const w = document.getElementById("cl-ip-wrap"); if(w) w.style.display = kind === "IIT" ? "block" : "none"; }
function clDetailSave(ref, newHalted){
  if(!isAdmin()) return;
  const v = (id) => (document.getElementById(id).value || "").trim();
  const name = v("cl-name"), closed = v("cl-closed"), start = v("cl-start"), end = v("cl-end");
  if(!name){ showToast("과제명을 입력해 주세요", { error: true }); return; }
  if(start && end && start > end){ showToast("시작월이 종료월보다 늦어요", { error: true }); return; }
  const cros = v("cl-cro").split(",").map(s => s.trim()).filter(Boolean);
  const costIn = v("cl-cost");
  const info = { kind: v("cl-kind"), line: v("cl-line"), start, end, pub: v("cl-pub"), pubNote: v("cl-pubnote"), note: v("cl-note") };
  if(costIn !== "") info.cost = Number(costIn) || 0;
  const ipBox = document.getElementById("cl-ip");
  if(ipBox && info.kind === "IIT" && ipBox.checked) info.ip = true; // IP 제공 여부 (IIT만)
  const item = ref ? clFindItem(ref) : null;
  const halted = item ? item.halted : !!newHalted, word = halted ? "중단" : "종료";
  if(item && item.src === "g"){
    const gid = item.key, members = state.assignments.filter(a => ctmsGid(a) === gid);
    if(name !== item.name) members.forEach(a => { a.taskName = name; });
    if(closed) members.filter(a => a.status === (halted ? "중단" : "종료")).forEach(a => { a[halted ? "haltedAt" : "closedAt"] = closed; });
    const rec = state.ctms[gid] || (state.ctms[gid] = ctmsNewRec(gid));
    rec.protocolNo = v("cl-proto");
    if(cros.length){ rec.cros = cros; rec.croNone = false; } else if(!rec.croNone) rec.cros = [""];
    rec.closed = info;
    logActivity(word + '과제 수정: "' + name + '"');
  }else{
    if(!closed && !(item && item.closedDate)){ showToast(word + "일을 입력해 주세요", { error: true }); return; }
    const list = state.closedManual || (state.closedManual = []);
    const data = Object.assign(info, { name, protocolNo: v("cl-proto"), cro: cros.join(", "), cost: info.cost == null ? "" : info.cost, closedDate: closed || item.closedDate });
    if(halted) data.halted = true; // 중단과제도 같은 목록(closedManual)에 둔다
    if(item){ Object.assign(list.find(x => x.id === item.key), data); logActivity(word + '과제 수정: "' + name + '"'); }
    else{ list.push(Object.assign({ id: "cm-" + Date.now() + "-" + Math.floor(Math.random() * 10000) }, data)); logActivity(word + '과제 직접 추가: "' + name + '"'); }
  }
  scheduleSave();
  closeModal();
  renderTabContent();
  showToast("저장했어요");
}
function clManualDelete(id){
  if(!isAdmin()) return;
  const list = state.closedManual || [], idx = list.findIndex(x => x.id === id);
  if(idx < 0) return;
  const [removed] = list.splice(idx, 1);
  const word = removed.halted ? "중단" : "종료";
  logActivity(word + '과제 삭제: "' + removed.name + '"');
  state.lastAction = { restore: () => list.splice(Math.min(idx, list.length), 0, removed), undoMsg: word + '과제 삭제 취소: "' + removed.name + '"' };
  closeModal(); showUndoToast(word + "과제를 삭제했어요");
  scheduleSave(); renderTabContent();
}

/* ---- 헤더 '엑셀 내보내기' — 화면의 필터와 상관없이 전체를 종료·중단 시트로 나눠 담는다 ---- */
function clExportSheets(wb){
  const lineName = {}; CL_LINES.forEach(([id, label]) => { lineName[id] = label; });
  const sorted = clAllItems().sort((a, b) => (b.closedDate || "").localeCompare(a.closedDate || "") || a.name.localeCompare(b.name, "ko"));
  [["종료", false], ["중단", true]].forEach(([word, halted]) => {
    const rows = sorted.filter(i => i.halted === halted).map(i => Object.assign(
      { [word + "일"]: i.closedDate || "", "과제 구분": i.kindDetail, "품목": lineName[i.line] || "기타", "과제명": i.name, "과제 번호": i.protocolNo || "", "CRO": i.cro || "",
        "시작월": i.start || "", "종료월": i.end || "", "총비용(천원)": Number(i.cost) || "" },
      halted ? {} : { "IP 제공": i.kindDetail === "IIT" ? (i.ip ? "Y" : "N") : "" },
      { "Publication": i.pub ? "Y" : "N", "게재월": i.pub || "", "논문 정보": i.pubNote || "", "메모": i.note || "", "등록 방식": i.src === "m" ? "직접 추가" : "CTMS에서 이동" }));
    appendSheetOrEmpty(wb, rows, word + "과제"); // app.js
  });
}
