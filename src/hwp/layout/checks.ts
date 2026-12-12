import {
  parse,
  type LayoutBridge,
  type LayoutDocument,
  type Issue,
  type Position,
  type UnitGapIssues,
} from './native'
import { edit, requireDocument, requireInput } from './operations'
import { columnWidth, HWP_PER_MM } from './geometry'
import { paragraphText, questionBlocks, topTables, blockLines, formatLine, lineCharProps } from './questions'

// 인쇄 전 조판 점검. 고칠 자리를 [{text, at}]로 돌려준다(at이 있으면 누르면 그 자리로 간다).
export function checkLayout(bridge: LayoutBridge) {
  const { doc } = requireDocument(bridge)
  const issues: Issue[] = [],
    width = columnWidth(doc, 0)
  // 1) 단 폭을 넘는 그림·표, 낮은 해상도 그림
  for (const { ref } of bridge.documentPictures()) {
    if (ref.headerFooter) continue
    let props
    try {
      props = bridge.properties(ref)
    } catch {
      continue
    }
    const at = { sectionIndex: ref.sec, paragraphIndex: ref.ppi, charOffset: 0 }
    if (!ref.cellPath?.length && props.width > width + 30)
      issues.push({
        text: `그림이 단 폭보다 넓습니다(${Math.round(props.width / HWP_PER_MM)}mm > ${Math.round(width / HWP_PER_MM)}mm).`,
        at,
      })
    const pixel = bridge.pictureRasterSize?.(ref)
    const dpi = pixel?.width ? pixel.width / (props.width / 7200) : 0
    if (dpi && dpi < 150)
      issues.push({ text: `그림 해상도가 낮습니다(약 ${Math.round(dpi)}dpi · 인쇄하면 흐릴 수 있음).`, at })
  }
  for (let sec = 0; sec < doc.getSectionCount(); sec++) {
    const numbers: { n: number; at: Position }[] = []
    for (let para = 0; para < doc.getParagraphCount(sec); para++) {
      const text = paragraphText(doc, sec, para),
        at = { sectionIndex: sec, paragraphIndex: para, charOffset: 0 }
      // 2) 채우지 않은 빈칸(\이름\)
      const slot = /\\([0-9A-Za-z가-힣_]{1,20})?\\/.exec(text)
      if (slot) issues.push({ text: `채우지 않은 빈칸 「${slot[0]}」가 남아 있습니다.`, at })
      const m = /^\s*(\d{1,3})\./.exec(text)
      if (m) numbers.push({ n: Number(m[1]), at })
    }
    // 3) 문항 번호 빠짐·겹침
    numbers.forEach((item, i) => {
      if (i && item.n === numbers[i - 1].n)
        issues.push({ text: `문항 번호 ${item.n}번이 두 번 나옵니다.`, at: item.at })
      else if (i && item.n !== numbers[i - 1].n + 1)
        issues.push({
          text: `문항 번호가 ${numbers[i - 1].n}번 다음에 ${item.n}번으로 건너뜁니다.`,
          at: item.at,
        })
    })
  }
  // 4) 단 폭을 넘는 표
  for (let page = 0; page < doc.pageCount(); page++) {
    for (const c of parse(doc.getPageControlLayout(page)).controls || []) {
      if (c.type !== 'table' || c.cellPath?.length) continue
      try {
        const t = parse(doc.getTableProperties(c.secIdx, c.paraIdx, c.controlIdx ?? c.ci))
        if (t.tableWidth > width + 30)
          issues.push({
            text: `표가 단 폭보다 넓습니다(${Math.round(t.tableWidth / HWP_PER_MM)}mm > ${Math.round(width / HWP_PER_MM)}mm).`,
            at: { sectionIndex: c.secIdx, paragraphIndex: c.paraIdx, charOffset: 0 },
          })
      } catch {}
    }
  }
  const seen = new Set<string>()
  return issues.filter((i) => {
    const k = i.text + JSON.stringify(i.at || '')
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
}

// 교사만 보는 줄(문서에 이미 있는 「[정답] ③」「[해설]」 등): 점검(선지 번호·부정 표현)에서 건너뛴다.
const TEACHER_ONLY =
  /^\s*(?:[\[【〈<(]\s*(?:정답|해설|풀이|채점\s*기준|교사용|출처|메모|성취기준|난이도|내용\s*영역|빈칸 정답|나형 대응|나형 정답)\s*[\]】〉>)]|(?:정답|해설|풀이)\s*[:：])/
const MARKS = '①②③④⑤'
// 문항과 그 안의 줄(본문·표 칸) — 표 하나로 된 학교 시험 문항도 칸 글을 읽는다.
function blocksWithLines(doc: LayoutDocument) {
  const tables = topTables(doc),
    out = []
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (const q of questionBlocks(doc, sec, tables))
      out.push({ ...q, sec, lines: blockLines(doc, sec, q, tables) })
  return out
}

// 수식 크기: 본문 수식은 그 문단 글자 크기(가장 흔한 크기), 표 칸 수식은 문서 본문 글자 크기(문항 첫 줄에서 가장 흔한 크기)에 맞춘다.
// [{sec, para, ci, cell, cp, size, target}] — 0.5pt 넘게 다른 것만.
function paragraphFontSize(doc: LayoutDocument, sec: number, para: number) {
  const len = doc.getParagraphLength(sec, para),
    counts = new Map<number, number>()
  for (let o = 0; o < Math.min(len, 40); o++) {
    const size = parse(doc.getCharPropertiesAt(sec, para, o)).fontSize
    counts.set(size, (counts.get(size) || 0) + 1)
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] || null
}
export function equationSizeIssues(doc: LayoutDocument) {
  const body = new Map<number, number>()
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (const q of questionBlocks(doc, sec)) {
      const size = paragraphFontSize(doc, sec, q.head)
      if (size) body.set(size, (body.get(size) || 0) + 1)
    }
  const bodySize = [...body].sort((a, b) => b[1] - a[1])[0]?.[0] || 1000,
    out = [],
    seen = new Set<string>()
  for (let pg = 0; pg < doc.pageCount(); pg++)
    for (const c of parse(doc.getPageControlLayout(pg)).controls || []) {
      if (c.type !== 'equation') continue
      const sec = c.secIdx ?? 0,
        ci = c.controlIdx ?? c.ci,
        inCell = Number.isInteger(c.cellIdx),
        cell = inCell ? c.cellIdx! : -1,
        cp = inCell ? c.cellParaIdx! : -1,
        key = `${sec}:${c.paraIdx}:${ci}:${cell}:${cp}`
      if (seen.has(key)) continue
      seen.add(key)
      let size
      try {
        size = parse(doc.getEquationProperties(sec, c.paraIdx, ci, cell, cp)).fontSize
      } catch {
        continue
      }
      const target = inCell ? bodySize : paragraphFontSize(doc, sec, c.paraIdx) || bodySize
      if (Math.abs(size - target) > 50) out.push({ sec, para: c.paraIdx, ci, cell, cp, size, target })
    }
  return out
}
export function fitEquationSizes(bridge: LayoutBridge) {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    list = equationSizeIssues(doc)
  if (!list.length) return 0
  edit(bridge, 'fit-equation-sizes', () => {
    for (const e of list)
      parse(
        doc.setEquationProperties(e.sec, e.para, e.ci, e.cell, e.cp, JSON.stringify({ fontSize: e.target })),
      )
    return true
  })
  return list.length
}

// 부정 표현 밑줄(평가원 발문 규칙): 「?」로 끝나는 발문의 「않은·아닌·없는·틀린 것」에서 부정어에 밑줄. [{sec, para, start, end, word, label}] — 밑줄이 없는 것만.
const NEGATIVE = /(않은|아닌|없는|틀린)(?=\s*것)/g
export function negativeWordIssues(doc: LayoutDocument) {
  const out = []
  for (const q of blocksWithLines(doc))
    for (const { text: t, where } of q.lines) {
      if (!/\?\s*(?:[\[(]\d+(?:\.\d+)?\s*점[\])])?\s*$/.test(t) || TEACHER_ONLY.test(t)) continue
      for (const m of t.matchAll(NEGATIVE)) {
        let all = true
        for (let o = m.index; o < m.index + m[0].length && all; o++)
          all = lineCharProps(doc, where, o).underline === true
        if (!all)
          out.push({
            sec: q.sec,
            para: where.p,
            where,
            start: m.index,
            end: m.index + m[0].length,
            word: m[0],
            label: q.label,
          })
      }
    }
  return out
}
export function underlineNegativeWords(bridge: LayoutBridge) {
  requireInput(bridge)
  const doc = bridge.wasm.borrowDocumentHandle(),
    list = negativeWordIssues(doc)
  if (!list.length) return 0
  edit(bridge, 'negative-underline', () => {
    for (const w of list) formatLine(doc, w.where, w.start, w.end, { underline: true })
    return true
  })
  return list.length
}

// 문서 요약(점검 창 맨 위 한 줄): 문항 수(선택형·서술형), 쪽 수.
export function examSummary(doc: LayoutDocument) {
  const blocks = blocksWithLines(doc),
    essay = blocks.filter((b) => b.essay).length
  return blocks.length
    ? `문항 ${blocks.length}${essay ? `(선택형 ${blocks.length - essay}·서술형 ${essay})` : ''} · ${doc.pageCount()}쪽`
    : ''
}

// 점검 더하기: 선지 번호·〈보기〉 차례·부정 표현·단위 띄어쓰기·수식 크기·글꼴 섞임. [{text, at}]
export function extraChecks(unitGapIssues: UnitGapIssues, doc: LayoutDocument) {
  const issues: Issue[] = [],
    fonts = new Map<string, Position[]>(),
    blocks = blocksWithLines(doc)
  for (let sec = 0; sec < doc.getSectionCount(); sec++)
    for (let p = 0; p < doc.getParagraphCount(sec); p++) {
      const len = doc.getParagraphLength(sec, p)
      if (!len) continue
      const text = String(doc.getTextRange(sec, p, 0, len)),
        at = { sectionIndex: sec, paragraphIndex: p, charOffset: 0 }
      if (/^\s*\d{1,3}\./.test(text)) {
        const c = parse(doc.getCharPropertiesAt(sec, p, Math.min(len - 1, 3)))
        const key = `${c.fontFamily} ${c.fontSize / 100}pt`
        if (!fonts.has(key)) fonts.set(key, [])
        fonts.get(key)!.push(at)
      }
    }
  for (const q of blocks) {
    if (q.essay) continue
    const sec = q.sec,
      lines = q.lines.map((l) => l.text).filter((t) => !TEACHER_ONLY.test(t))
    // 선지 번호: ①~⑤가 차례대로 한 번씩인지(교사용 줄은 빼고).
    const marks = lines.map((t) => (t.match(/[①-⑤]/g) || []).join('')).join('')
    if (marks && marks !== MARKS)
      issues.push({
        text: `${q.label} 선지 번호가 차례대로가 아닙니다(${marks}).`,
        at: { sectionIndex: sec, paragraphIndex: q.head, charOffset: 0 },
      })
    // 〈보기〉: 「ㄱ.」「ㄴ.」… 항목이 차례대로인지, 선지에 〈보기〉에 없는 기호가 있는지.
    const items = lines.map((t) => /^\s*([ㄱ-ㅎ])\s*[.．]/.exec(t)?.[1]).filter(Boolean)
    if (items.length) {
      const want = 'ㄱㄴㄷㄹㅁㅂㅅ'.slice(0, items.length)
      if (items.join('') !== want)
        issues.push({
          text: `${q.label} 〈보기〉 항목이 차례대로가 아닙니다(${items.join('')}).`,
          at: { sectionIndex: sec, paragraphIndex: q.head, charOffset: 0 },
        })
      const used = new Set(
        lines
          .filter((t) => /[①-⑤]/.test(t))
          .flatMap((t) => t.split(/[①-⑤]/).slice(1))
          .flatMap((part) =>
            /^\s*[ㄱ-ㅎ](?:\s*,\s*[ㄱ-ㅎ])*\s*$/.test(part) ? part.match(/[ㄱ-ㅎ]/g) || [] : [],
          ),
      )
      const extra = [...used].filter((c) => !items.includes(c)).sort()
      if (extra.length)
        issues.push({
          text: `${q.label} 선지에 〈보기〉에 없는 ${extra.join('·')}이 있습니다.`,
          at: { sectionIndex: sec, paragraphIndex: q.head, charOffset: 0 },
        })
    }
  }
  for (const w of negativeWordIssues(doc))
    issues.push({
      text: `${w.label} 발문의 부정 표현 「${w.word}」에 밑줄이 없습니다(평가원 발문 규칙).`,
      at: { sectionIndex: w.sec, paragraphIndex: w.para, charOffset: w.start },
    })
  const gaps = unitGapIssues(doc),
    gapCount = gaps.reduce((n, g) => n + g.at.length, 0)
  if (gapCount) {
    const g = gaps[0],
      at = g.at[0],
      sample = g.text.slice(Math.max(0, at - 3), at + 3).trim()
    issues.push({
      text: `숫자와 단위 사이 띄어쓰기가 빠진 곳이 ${gapCount}곳 있습니다(예: ${sample} → 평가원 표기는 「10 m」).`,
      at:
        g.where.kind === 'body'
          ? { sectionIndex: g.where.sec, paragraphIndex: g.where.p, charOffset: at }
          : null,
    })
  }
  const equations = equationSizeIssues(doc)
  if (equations.length)
    issues.push({
      text: `수식 ${equations.length}개의 크기가 둘레 글자와 다릅니다(예: ${equations[0].size / 100}pt → ${equations[0].target / 100}pt).`,
      at: { sectionIndex: equations[0].sec, paragraphIndex: equations[0].para, charOffset: 0 },
    })
  if (fonts.size > 1) {
    const [major] = [...fonts].sort((a, b) => b[1].length - a[1].length)
    for (const [key, ats] of fonts)
      if (key !== major[0])
        issues.push({ text: `문항 첫 줄 글꼴이 다릅니다(${key} · 대부분은 ${major[0]}).`, at: ats[0] })
  }
  return issues
}
