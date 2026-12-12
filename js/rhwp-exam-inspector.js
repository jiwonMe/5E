// 5E_hwp 양쪽 인스펙터(10-23 다시 하기, 시안 5e-design-mockups/hwp-inspector.html 그대로).
// 오른쪽 340px = 한글에 있는 기능: 글자·문단 / 표 / 그림 / 쪽 네 칸. 누른 것(글·표·그림·빈 곳)에 따라 저절로 바뀐다.
//   묶음(소제목 + 줄) · 줄 = 이름(78px) + 값 칸(−/값/+)·단추·고르기 · 맨 아래 늘 보이는 문자표·조판 부호.
// 왼쪽 288px = 5E에서 만든 기능: 새 시험지 · 모드(문항·학습지·판짜기) · 내용 넣기 · 자동 다듬기 · 모드 도구 · 문서의 그림 · 점검·양식 저장.
// 값은 엔진에서 읽어 보이고, 바꿀 때는 단축키와 같은 명령(ctx.command)이나 엔진 쓰기(bridge.transaction 안 — 되돌리기 한 번)를 쓴다.
import { applyHangingIndent } from './rhwp-exam-table-controls.js?v=1.7.0-four-session-integration';
import { fitTableToColumn, fitCellPicture, renumberQuestions } from './rhwp-exam-layout-tools.js?v=1.7.0-four-session-integration';
import { applyScienceScripts } from './rhwp-exam-science-text.js?v=1.7.0-four-session-integration';
import { setColumns, setPaper, PAPERS } from './rhwp-exam-worksheet.js?v=1.7.0-four-session-integration';
import { mountHwpInspector, mountHwpTools, simpleOn, setSimpleMode } from './generated/editors.js?v=1.7.0-four-session-integration';

export { simpleOn, setSimpleMode };
export { SIMPLE_KEY } from './generated/editors.js?v=1.7.0-four-session-integration';

const parse = v => typeof v === 'string' ? JSON.parse(v) : v;
const HU = 7200 / 25.4; // 1mm = 283.46 HWPUNIT
const mm = units => Math.round(units / HU * 10) / 10;
const round1 = v => Math.round(v * 10) / 10;
const LINE_SPACINGS = [100, 130, 150, 160, 180, 200, 250];

// 오른쪽 인스펙터 동작: 값 읽기(sync)·누르기. ctx = rhwp-exam-modes의 ctx(command·withBridge·message·openPicker·paraSpacing·highlight 등).
export function installInspector(root, { ctx, getBridge, run, studio, onPane, onMarks, onMore, onFx, marks }) {
  let pane = 'text', auto = true, lastKind = '';
  let subtitle = '', fields = { values: {}, active: { pratio: true }, colors: {}, fonts: [] };
  const render = () => renderView({ pane, sub: subtitle, simple: simpleOn(), marks, fields });
  function show(next, sub) {
    pane = next; subtitle = sub;
    onPane?.(pane);
    sync(true);
  }
  // 커서·고른 것에 따라: 그림을 고르면 그림, 표 칸 안이면 표, 아니면 글자(쪽은 손으로 고를 때만 머문다).
  // 11-20(MISC172): 손으로 고른 칸은 커서가 「다른 것」(다른 그림·다른 표 칸·다른 문단)으로 옮겨 갈 때까지 그대로 둔다.
  // 예전엔 lastKind가 빈 값으로 시작해, 문서를 연 뒤 처음 0.5초 따라가기가 손으로 고른 「그림」을 「글자」로 덮어썼다
  // (브라우저 검사 hwp-footer-menu가 cf163ba4에서 다시 누르기로 피하던 것). 이제는 누른 순간의 커서 자리를 적어 두고 그것과 견준다.
  const cursorAt = () => {
    const b = getBridge(); if (!b?.input) return null;
    let kind = 'text', key = '';
    try {
      const ref = b.input.cursor?.getSelectedPictureRef?.();
      if (ref) { kind = 'pic'; key = JSON.stringify(ref); }
      else {
        const p = b.input.getCursorPosition?.() || {};
        if (b.input.cursor?.isInCell?.()) { kind = 'table'; key = [p.sectionIndex, p.parentParaIndex, p.controlIndex, p.cellIndex ?? JSON.stringify(p.cellPath || '')].join('/'); }
        else key = [p.sectionIndex, p.paragraphIndex ?? p.paraIndex].join('/');
      }
    } catch {}
    return { kind, key: `${kind}:${key}` };
  };
  let manualAt = '';
  function follow() {
    const at = cursorAt(); if (!at) return;
    if (!auto || manualAt) {
      if (manualAt === '?') { manualAt = at.key; lastKind = at.kind; return; } // 편집기가 준비되기 전에 골랐으면 첫 커서 자리를 기준으로
      if (at.key === manualAt) return; // 손으로 고른 뒤 커서가 그대로면 손으로 고른 칸을 둔다
      manualAt = '';
      if (!auto && pane === 'page' && at.kind === 'text') { lastKind = at.kind; return; } // 쪽은 글 안에서 커서가 움직여도 머문다
    } else if (at.kind === lastKind) return;
    lastKind = at.kind; auto = true; show(at.kind);
  }
  const tableAt = b => { const p = b.input.getCursorPosition(); if (!b.input.cursor.isInCell?.()) throw new Error('표 칸 안을 먼저 누르세요.'); if ((p.cellPath?.length || 1) > 1) throw new Error('표 안의 표는 여기서 바꿀 수 없습니다.'); return { sec: p.sectionIndex, para: p.parentParaIndex, ctrl: p.controlIndex, cell: p.cellIndex ?? p.cellPath?.[0]?.cellIndex ?? 0 }; };
  const pictureRef = b => { const ref = b.input.cursor?.getSelectedPictureRef?.(); if (!ref) throw new Error('그림을 먼저 누르세요.'); return ref; };
  const doc = b => b.wasm.borrowDocumentHandle();
  // 값 읽기
  function sync(fillFonts = false) {
    const b = getBridge();
    if (!b?.input || root.closest('[hidden]')) { render(); return; }
    // 한 번의 엔진 조회 결과를 한 번에 반영한다. 읽는 중 커서가 바뀌면 직전 값을 유지한다.
    const values = { ...fields.values }, active = { ...fields.active }, colors = { ...fields.colors };
    let fonts = fields.fonts;
    const setText = (key, value) => { values[key] = value; };
    const press = (key, on) => { active[key] = !!on; };
    try {
      if (pane === 'text') {
        const c = b.input.getCharProperties() || {}, p = b.input.getParaProperties() || {};
        const sFont = studio()?.getElementById('font-name');
        if (sFont && (fillFonts || fonts.length !== sFont.options.length)) fonts = [...sFont.options].map(o => [o.value, o.textContent]);
        if (c.fontFamily) values.font = c.fontFamily;
        setText('size', `${(c.fontSize / 100 || 10).toFixed(1)} pt`);
        press('bold', c.bold); press('italic', c.italic); press('underline', c.underline); press('strike', c.strikethrough); press('sup', c.superscript); press('sub', c.subscript);
        setText('spacing', `${c.spacings?.[0] ?? 0} %`); setText('ratio', `${c.ratios?.[0] ?? 100} %`);
        colors.color = c.textColor || '#000'; colors.shade = c.shadeColor || '#ffffff';
        press('shade', colors.shade.toLowerCase() !== '#ffffff');
        for (const a of ['justify', 'left', 'center', 'right']) press(a, String(p.alignment).toLowerCase() === a);
        setText('line', `${p.lineSpacing ?? 160} %`);
        // 엔진은 문단 위·아래 간격을 쓴 값(1pt=200)의 1/75, 여백·첫 줄은 1/150로 돌려준다(10-21 실측).
        setText('before', `${round1((p.spacingBefore || 0) * 75 / 200)} pt`); setText('after', `${round1((p.spacingAfter || 0) * 75 / 200)} pt`);
        setText('left', `${round1((p.marginLeft || 0) * 150 / 200 * 25.4 / 72)} mm`);
        const ind = (p.indent || 0) * 150 / 200;
        values.first = ind > 0.05 ? 'indent' : ind < -0.05 ? 'hang' : 'none';
        setText('indent', `${round1(Math.abs(ind))} pt`);
        press('indout', ind < -0.05); press('indnone', Math.abs(ind) <= 0.05); press('indin', ind > 0.05);
      } else if (pane === 'table' && b.input.cursor.isInCell?.()) {
        const t = tableAt(b), d = doc(b), tp = parse(d.getTableProperties(t.sec, t.para, t.ctrl)), dim = parse(d.getTableDimensions(t.sec, t.para, t.ctrl)), cp = parse(d.getCellProperties(t.sec, t.para, t.ctrl, t.cell));
        const pg = parse(d.getPageDef(t.sec)), cd = parse(d.getColumnDef(t.sec)), colW = (pg.width - pg.marginLeft - pg.marginRight - (cd.columnCount > 1 ? cd.spacing * (cd.columnCount - 1) : 0)) / Math.max(1, cd.columnCount);
        setText('tfit', Math.abs(tp.tableWidth - colW) < 60 ? '단 너비에 맞춤' : `${mm(tp.tableWidth)} mm · 단 너비로`);
        setText('rows', `${dim.rowCount} 줄`); setText('cols', `${dim.colCount} 칸`);
        press('vtop', cp.verticalAlign === 0); press('vmid', cp.verticalAlign === 1); press('vbot', cp.verticalAlign === 2);
        setText('pad', `${mm(cp.paddingLeft)} mm`);
        const fill = cp.fillType && cp.fillType !== 'none' ? cp.fillColor : null;
        colors.fill = fill || '#fff';
        setText('filltext', fill ? fill : '없음');
        const bl = cp.borderTop || {}; setText('bline', bl.type ? (bl.type === 1 ? '실선' : '점선 등') : '없음');
        press('tchar', tp.treatAsChar);
      } else if (pane === 'pic') {
        const ref = b.input.cursor?.getSelectedPictureRef?.(); if (!ref) { render(); return; }
        const p = parse(b.properties(ref)) || {}, lay = b.pictureLayout(ref);
        setText('pw', `${mm(p.width || 0)} mm`); setText('ph', `${mm(p.height || 0)} mm`);
        press('pchar', lay.treatAsChar);
        for (const [k, a] of [['pleft', 'Left'], ['pcenter', 'Center'], ['pright', 'Right']]) press(k, lay.alignment === a);
        setText('pmargin', `${round1(lay.top)} mm`);
        const wrap = lay.treatAsChar ? 'char' : lay.textWrap;
        for (const [k, w] of [['pl1', 'char'], ['pl2', 'Square'], ['pl3', 'TopAndBottom'], ['pl4', 'InFrontOfText'], ['pl5', 'BehindText']]) press(k, wrap === w);
        press('capnone', !p.hasCaption); press('capbottom', !!p.hasCaption);
      } else if (pane === 'page') {
        const d = doc(b), at = b.input.getCursorPosition(), s = at.sectionIndex ?? 0, pg = parse(d.getPageDef(s)), cd = parse(d.getColumnDef(s));
        const paper = Object.entries(PAPERS).find(([, [w, h]]) => Math.abs(mm(pg.landscape ? pg.height : pg.width) - w) < 1 && Math.abs(mm(pg.landscape ? pg.width : pg.height) - h) < 1)?.[0];
        if (paper) values.paper = paper;
        press('portrait', !pg.landscape); press('landscape', !!pg.landscape);
        for (const [k, f] of [['mtop', 'marginTop'], ['mbottom', 'marginBottom'], ['mleft', 'marginLeft'], ['mright', 'marginRight'], ['mheader', 'marginHeader'], ['mfooter', 'marginFooter']]) setText(k, String(mm(pg[f])));
        for (const n of [1, 2, 3]) press('col' + n, cd.columnCount === n);
        setText('colgap', `${mm(cd.spacing || 0)} mm`);
      }
      fields = { values, active, colors, fonts };
    } catch { /* 커서가 옮겨지는 중이면 다음 번에 */ }
    render();
  }
  // 엔진 쓰기 도우미(되돌리기 한 번)
  const tx = (b, label, fn) => b.transaction(label, () => { fn(); return true; });
  function setCells(b, t, props, all = false) {
    const d = doc(b), n = parse(d.getTableDimensions(t.sec, t.para, t.ctrl)).cellCount;
    tx(b, 'inspector-cell', () => { for (let i = 0; i < n; i++) if (all || i === t.cell) d.setCellProperties(t.sec, t.para, t.ctrl, i, JSON.stringify(typeof props === 'function' ? props(i) : props)); });
  }
  function borders(b, mode) {
    const t = tableAt(b), d = doc(b), dim = parse(d.getTableDimensions(t.sec, t.para, t.ctrl));
    // 칸 자리(줄·칸): 쪽 개체 배치에서 이 표의 칸 목록을 찾는다.
    let cells = [];
    for (let pg = 0; pg < d.pageCount() && !cells.length; pg++) for (const c of parse(d.getPageControlLayout(pg)).controls || []) if (c.type === 'table' && c.paraIdx === t.para && c.controlIdx === t.ctrl && !(c.cellPath || []).length) cells = c.cells || [];
    if (!cells.length) throw new Error('표 칸 자리를 찾지 못했습니다.');
    const line = { type: 1, width: 1, color: '#000000' }, none = { type: 0, width: 0, color: '#000000' };
    const pick = (c, side) => { const edge = { Left: c.col === 0, Right: c.col + c.colSpan >= dim.colCount, Top: c.row === 0, Bottom: c.row + c.rowSpan >= dim.rowCount }[side];
      return mode === 'ball' ? line : mode === 'bnone' ? none : mode === 'bout' ? (edge ? line : none) : (edge ? none : line); };
    tx(b, 'inspector-borders', () => { for (const c of cells) d.setCellProperties(t.sec, t.para, t.ctrl, c.cellIdx, JSON.stringify(Object.fromEntries(['Left', 'Right', 'Top', 'Bottom'].map(s => ['border' + s, pick(c, s)])))); });
  }
  function pageDef(b, change) { const d = doc(b); tx(b, 'inspector-page', () => { for (let s = 0; s < d.getSectionCount(); s++) { const pg = parse(d.getPageDef(s)); d.setPageDef(s, JSON.stringify(change(pg))); } }); }
  function picture(b, change) { const ref = pictureRef(b), lay = b.pictureLayout(ref); b.applyPictureLayout(ref, change(lay)); }
  function pictureSize(b, key, dir) {
    const ref = pictureRef(b), p = parse(b.properties(ref)), keep = fields.active.pratio;
    const ratio = p.height / p.width, min = HU * 5; let w = p.width, h = p.height;
    if (key === 'pw') { w = Math.max(min, w + dir * HU); if (keep) h = w * ratio; } else { h = Math.max(min, h + dir * HU); if (keep) w = h / ratio; }
    b.transaction('inspector-picture-size', () => { b.setProperties(ref, { width: Math.round(w), height: Math.round(h) }); return true; });
  }
  const STEP = {
    size: (b, d) => ctx.command(d > 0 ? 'format:font-size-increase' : 'format:font-size-decrease'),
    spacing: (b, d) => ctx.command(d > 0 ? 'format:char-spacing-increase' : 'format:char-spacing-decrease'),
    ratio: (b, d) => ctx.command(d > 0 ? 'format:char-ratio-increase' : 'format:char-ratio-decrease'),
    line: (b, d) => { const now = b.input.getParaProperties()?.lineSpacing || 160, list = LINE_SPACINGS, next = d > 0 ? list.find(v => v > now) ?? now + 10 : [...list].reverse().find(v => v < now) ?? Math.max(80, now - 10); b.input.dispatcher.dispatch('format:line-spacing', { value: next }); },
    before: (b, d) => ctx.paraSpacing('spacingBefore', d), after: (b, d) => ctx.paraSpacing('spacingAfter', d),
    left: (b, d) => ctx.command(d > 0 ? 'para:left-increase' : 'para:left-decrease'),
    indent: (b, d) => { const p = b.input.getParaProperties() || {}, now = Math.round((p.indent || 0) * 150), sign = now < 0 || fields.values.first === 'hang' ? -1 : 1; b.input.applyParaFormat({ indent: now + sign * d * 200 }); },
    rows: (b, d) => ctx.command(d > 0 ? 'table:insert-row-below' : 'table:delete-row'),
    cols: (b, d) => ctx.command(d > 0 ? 'table:insert-col-right' : 'table:delete-col'),
    pad: (b, d) => { const t = tableAt(b), cp = parse(doc(b).getCellProperties(t.sec, t.para, t.ctrl, t.cell)), v = Math.max(0, Math.round(cp.paddingLeft + d * HU * 0.1)); setCells(b, t, { paddingLeft: v, paddingRight: v, paddingTop: v, paddingBottom: v, applyInnerMargin: true }); },
    pw: (b, d) => pictureSize(b, 'pw', d), ph: (b, d) => pictureSize(b, 'ph', d),
    pmargin: (b, d) => picture(b, l => ({ ...l, top: Math.max(0, round1(l.top + d * 0.5)), bottom: Math.max(0, round1(l.bottom + d * 0.5)) })),
    mtop: (b, d) => pageDef(b, p => ({ ...p, marginTop: Math.max(0, p.marginTop + d * HU) })), mbottom: (b, d) => pageDef(b, p => ({ ...p, marginBottom: Math.max(0, p.marginBottom + d * HU) })),
    mleft: (b, d) => pageDef(b, p => ({ ...p, marginLeft: Math.max(0, p.marginLeft + d * HU) })), mright: (b, d) => pageDef(b, p => ({ ...p, marginRight: Math.max(0, p.marginRight + d * HU) })),
    mheader: (b, d) => pageDef(b, p => ({ ...p, marginHeader: Math.max(0, p.marginHeader + d * HU) })), mfooter: (b, d) => pageDef(b, p => ({ ...p, marginFooter: Math.max(0, p.marginFooter + d * HU) })),
    colgap: (b, d) => { const dd = doc(b); tx(b, 'inspector-colgap', () => { for (let s = 0; s < dd.getSectionCount(); s++) { const c = parse(dd.getColumnDef(s)); dd.setColumnDef(s, c.columnCount, c.columnType || 0, c.sameWidth !== false, Math.max(0, (c.spacing || 0) + d * HU)); } }); },
  };
  const ACT = {
    bold: () => ctx.command('format:bold'), italic: () => ctx.command('format:italic'), underline: () => ctx.command('format:underline'), strike: () => ctx.command('format:strikethrough'),
    sup: () => ctx.command('format:superscript'), sub: () => ctx.command('format:subscript'),
    color: () => ctx.command('format:char-shape'),
    shade: b => { const c = b.input.getCharProperties() || {}; ctx.highlight(c.shadeColor && c.shadeColor.toLowerCase() !== '#ffffff' ? '#ffffff' : '#fff176'); },
    justify: () => ctx.command('format:align-justify'), left: () => ctx.command('format:align-left'), center: () => ctx.command('format:align-center'), right: () => ctx.command('format:align-right'),
    tfit: b => { if (!fitTableToColumn(b)) ctx.message('이미 단 폭에 맞습니다.'); },
    equalw: () => ctx.command('equal-width'),
    contentw: () => { throw new Error('「내용에 맞춤」은 아직 한글 엔진에 없는 기능입니다. 칸 경계를 끌어 맞추세요.'); },
    merge: () => ctx.command('table:cell-merge'), split: () => ctx.command('table:cell-split'),
    vtop: b => setCells(b, tableAt(b), { verticalAlign: 0 }), vmid: b => setCells(b, tableAt(b), { verticalAlign: 1 }), vbot: b => setCells(b, tableAt(b), { verticalAlign: 2 }),
    fill: () => ctx.command('table:cell-props'), bline: () => ctx.command('table:cell-props'), bwidth: () => ctx.command('table:cell-props'),
    ball: b => borders(b, 'ball'), bout: b => borders(b, 'bout'), bin: b => borders(b, 'bin'), bnone: b => borders(b, 'bnone'),
    tchar: b => { const t = tableAt(b), d = doc(b), tp = parse(d.getTableProperties(t.sec, t.para, t.ctrl)); if (tp.treatAsChar) { ctx.message('시험지에서는 표를 글자처럼 취급한 채로 둡니다(겹침 방지).'); return; } tx(b, 'inspector-table-char', () => d.setTableProperties(t.sec, t.para, t.ctrl, JSON.stringify({ treatAsChar: true }))); },
    pratio: () => { fields = { ...fields, active: { ...fields.active, pratio: !fields.active.pratio } }; render(); },
    pcol: b => { if (b.input.cursor?.getSelectedPictureRef?.()?.cellPath?.length) { if (!fitCellPicture(b)) ctx.message('이미 칸 너비에 맞습니다.'); return; } const ref = pictureRef(b), p = parse(b.properties(ref)), d = doc(b), pg = parse(d.getPageDef(ref.sec || 0)), cd = parse(d.getColumnDef(ref.sec || 0)), colW = (pg.width - pg.marginLeft - pg.marginRight - (cd.columnCount > 1 ? cd.spacing * (cd.columnCount - 1) : 0)) / Math.max(1, cd.columnCount); b.transaction('inspector-picture-fit', () => { b.setProperties(ref, { width: Math.round(colW), height: Math.round(colW * p.height / p.width) }); return true; }); },
    porig: b => { const ref = pictureRef(b), p = parse(b.properties(ref)); if (!(p.originalWidth > 0 && p.originalHeight > 0)) throw new Error('이 그림은 원래 크기 정보가 없습니다.'); b.transaction('inspector-picture-orig', () => { b.setProperties(ref, { width: p.originalWidth, height: p.originalHeight }); return true; }); },
    pchar: b => picture(b, l => { if (l.treatAsChar) { ctx.message('시험지에서는 그림을 글자처럼 취급한 채로 둡니다(겹침 방지).'); return l; } return { ...l, treatAsChar: true }; }),
    indout: b => { if (!applyHangingIndent(b)) b.input.applyParaFormat({ indent: -2000 }); }, indnone: b => b.input.applyParaFormat({ indent: 0 }), indin: () => ctx.command('para:indent-in'),
    hl: (b, button) => ctx.highlight(button.dataset.color), hlclear: () => ctx.highlight('#ffffff'),
    pl1: b => picture(b, l => ({ ...l, treatAsChar: true })), pl2: b => picture(b, l => ({ ...l, treatAsChar: false, textWrap: 'Square' })),
    pl3: b => picture(b, l => ({ ...l, treatAsChar: false, textWrap: 'TopAndBottom' })), pl4: b => picture(b, l => ({ ...l, treatAsChar: false, textWrap: 'InFrontOfText' })),
    pl5: b => picture(b, l => ({ ...l, treatAsChar: false, textWrap: 'BehindText' })),
    pleft: b => picture(b, l => ({ ...l, alignment: 'Left' })), pcenter: b => picture(b, l => ({ ...l, alignment: 'Center' })), pright: b => picture(b, l => ({ ...l, alignment: 'Right' })),
    pborder: () => ctx.command('format:object-properties'), pbwidth: () => ctx.command('format:object-properties'),
    pcrop: () => ctx.actions.edit(), puncrop: () => ctx.actions.edit(),
    capnone: () => ctx.command('insert:caption-none'), capbottom: () => ctx.command('insert:caption-bottom'), captop: () => ctx.command('format:object-properties'),
    portrait: b => pageDef(b, p => p.landscape ? { ...p, landscape: false, width: Math.min(p.width, p.height), height: Math.max(p.width, p.height) } : p),
    landscape: b => pageDef(b, p => p.landscape ? p : { ...p, landscape: true, width: Math.max(p.width, p.height), height: Math.min(p.width, p.height) }),
    col1: b => setColumns(b, 1), col2: b => setColumns(b, 2), col3: b => setColumns(b, 3),
    colline: () => ctx.command('page:col-settings'),
    header: () => ctx.command('page:header-create'), footer: () => ctx.command('page:footer-create'), pagenum: (b, button) => ctx.openPicker(button, 'pagenum'),
  };
  root.addEventListener('mousedown', e => { if (e.target.closest('button') && !e.target.closest('input,select')) e.preventDefault(); }); // 누를 때 문서 커서를 잃지 않게
  const refresh = () => { ctx.refocus(); setTimeout(() => sync(), 60); };
  const renderView = mountHwpInspector(root, {
    papers: PAPERS, onMarks, onMore, onFx,
    onTab(next) {
      auto = next !== 'page';
      const at = cursorAt(); manualAt = at?.key || '?';
      if (at) lastKind = at.kind;
      show(next, next === 'page' ? '쪽 전체 설정(누른 곳과 상관없이)' : '');
    },
    onStep(key, direction) {
      void run(async () => { await STEP[key](getBridge(), direction); refresh(); });
    },
    onAction(key, button) {
      void run(async () => {
        const b = getBridge();
        if (!b?.input) throw new Error('시험지 편집기를 준비하는 중입니다.');
        await ACT[key](b, button); refresh();
      });
    },
    onSelect(field, value) {
      void run(async () => {
        const b = getBridge(), sdoc = studio();
        if (field === 'font' && sdoc) {
          const select = sdoc.getElementById('font-name');
          select.value = value; select.dispatchEvent(new sdoc.defaultView.Event('change', { bubbles: true }));
        }
        if (field === 'first') {
          if (value === 'none') b.input.applyParaFormat({ indent: 0 });
          else if (value === 'indent') ctx.command('para:indent-in');
          else if (!applyHangingIndent(b)) b.input.applyParaFormat({ indent: -2000 });
        }
        if (field === 'paper') ctx.message(`용지를 ${setPaper(b, value)}로 바꿨습니다.`);
        refresh();
      });
    },
    onSize(value) {
      const next = window.prompt('글자 크기(pt)', String(parseFloat(value) || 10));
      if (!next) return;
      void run(async () => {
        const sdoc = studio(), s = sdoc?.getElementById('font-size'); if (!s) return;
        s.value = next; s.dispatchEvent(new sdoc.defaultView.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        refresh();
      });
    },
  });
  window.addEventListener('5e:hwp-simple', () => show(pane));
  show('text');
  return { sync, follow, show, setMarks(on) { marks = on; render(); }, get pane() { return pane; } };
}

// 왼쪽 5E 기능 칸 동작
export function installLeftTools(root, { ctx, run, focusTabs, palette, actions, onSideTab, onMore, onFx }) {
  let mode = 'item';
  // ⌥0 = 간단 ↔ 전체(한글 화면이 보일 때만). 문서 안(편집기)에서 누른 ⌥0은 rhwp-exam-shortcuts가 같은 알림을 보낸다.
  const toggleSimple = () => setSimpleMode(!simpleOn());
  window.addEventListener('5e:hwp-simple-toggle', toggleSimple);
  document.addEventListener('keydown', e => {
    if (!e.altKey || e.metaKey || e.ctrlKey || e.shiftKey || e.code !== 'Digit0' || root.closest('[hidden]') || !root.isConnected) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
    e.preventDefault(); e.stopImmediatePropagation(); toggleSimple();
  }, true);
  const ACT = {
    new: () => actions.newDocument(),
    md: () => palette?.tool('convert'), excel: () => palette?.tool('exam_excel'), form: () => palette?.tool('form_fill'), photo: () => ctx.command('insert:image') /* 11-22: 팔레트 「사진」 창고는 집중 모드에서 안 보여 눌러도 아무 일이 없었다 — 리본 「그림」과 같은 그림 파일 넣기로 */, clip: () => window.fiveEClipboard?.toggle(), palette: () => {},
    fit: () => palette?.tool('spacing_fit'), oneline: () => palette?.tool('spacing_fit'),
    chem: () => ctx.withBridge(b => { const n = applyScienceScripts(b); ctx.message(n ? `첨자 ${n}곳을 입혔습니다(실행 취소 ⌘Z).` : '첨자를 입힐 화학식·단위를 찾지 못했습니다.'); }),
    renum: () => ctx.withBridge(b => ctx.message(`문항 번호 ${renumberQuestions(b)}곳을 고쳤습니다.`)),
  };
  let items = [], revision = 0;
  const renderView = mountHwpTools(root, {
    onSideTab, onMore, onFx, onMode: setMode,
    onAction(key) {
      // 「새 시험지」는 파일 메뉴에서 직접 작업 잠금을 건다. run을 겹쳐 쓰면 클릭이 무시된다.
      if (key === 'new') return ACT.new();
      void run(async () => {
        await ACT[key]();
        if (key === 'palette') requestAnimationFrame(() => root.querySelector('.el-palette-slot')?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
      });
    },
    onTool(index, button) {
      const action = items[index][2];
      void run(async () => action(ctx, button));
    },
  });
  function render() {
    items = focusTabs(ctx)[mode].filter(it => it !== '|' && it.length > 1);
    renderView({ mode, items, revision, simple: simpleOn() });
  }
  // 툴팁이 읽고 비운 title도 모드를 다시 고르면 원래 단축키 설명으로 갱신한다.
  function setMode(next) { mode = next; revision++; render(); }
  window.addEventListener('5e:hwp-simple', render);
  render();
  return { render, setMode, get mode() { return mode; } };
}
