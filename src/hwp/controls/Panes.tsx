import { Action, Buttons, Highlighter, NumberField, Pair, Picker, Row, Select, Toggle } from './Fields'
import { Section } from './shared'

export function TextPane() {
  return <>
    <Section title="글자" hint="⌥L">
      <Row label="글꼴"><Select field="font" label="글꼴" /></Row>
      <Row label="크기"><NumberField field="size" label="10.0 pt" /></Row>
      <Row label="모양"><Buttons items={[
        ['bold', <b>가</b>, '굵게 (⌘B)'], ['italic', <i>가</i>, '기울임 (⌘I)'],
        ['underline', <u>가</u>, '밑줄 (⌘U)'], ['strike', <s>가</s>, '취소선'],
      ]} /></Row>
      <Row label="첨자"><Buttons items={[['sup', 'x² 위 첨자', '위 첨자 (Alt+Shift+P)'], ['sub', 'x₂ 아래 첨자', '아래 첨자 (Alt+Shift+S)']]} /></Row>
      <Row label="자간"><NumberField field="spacing" label="0 %" title="자간 (Alt+Shift+N / W)" /></Row>
      <Row label="장평"><NumberField field="ratio" label="100 %" title="장평 (Alt+Shift+J / K)" /></Row>
      <Row label="색"><Pair>
        <Picker field="color" chip label="글자색" title="글자 모양 창(글자색) — Alt+L" />
        <Picker field="shade" chip label="형광펜" title="고른 글자에 형광펜 켜기·끄기" />
      </Pair></Row>
    </Section>
    <Section title="문단" hint="⌥T">
      <Row label="정렬"><Buttons items={[['justify', '양쪽'], ['left', '왼쪽'], ['center', '가운데'], ['right', '오른쪽']]} /></Row>
      <Row label="줄 간격"><NumberField field="line" label="160 %" /></Row>
      <Row label="문단 위"><NumberField field="before" label="0 pt" /></Row>
      <Row label="문단 아래"><NumberField field="after" label="0 pt" /></Row>
      <Row label="왼쪽 여백"><NumberField field="left" label="0 mm" /></Row>
      <Row label="첫 줄"><Pair><Select field="first" label="첫 줄" /><NumberField field="indent" label="0 pt" /></Pair></Row>
    </Section>
  </>
}

export function TablePane() {
  return <>
    <Section title="표 크기">
      <Row label="너비"><Picker field="tfit" label="단 너비에 맞춤" title="표를 단 폭에 맞추기(칸 비율 그대로)" /></Row>
      <Row label="줄·칸"><Pair>
        <NumberField field="rows" label="— 줄" title="줄 넣기·지우기(커서 줄 아래)" />
        <NumberField field="cols" label="— 칸" title="칸 넣기·지우기(커서 칸 오른쪽)" />
      </Pair></Row>
      <Row label="칸 너비"><Buttons items={[['equalw', '똑같이 나누기', '고른 칸 너비를 같게 (W)'], ['contentw', '내용에 맞춤', '칸 너비를 글에 맞추기']]} /></Row>
    </Section>
    <Section title="칸">
      <Row label="합치기"><Buttons items={[['merge', '칸 합치기', '셀 합치기 (M)'], ['split', '칸 나누기', '셀 나누기 (S)']]} /></Row>
      <Row label="세로 정렬"><Buttons items={[['vtop', '위'], ['vmid', '가운데'], ['vbot', '아래']]} /></Row>
      <Row label="칸 여백"><NumberField field="pad" label="0.5 mm" title="커서 칸(고른 칸)의 안 여백 네 방향" /></Row>
      <Row label="배경"><Picker field="fill" chip label="없음" title="셀 테두리·배경 창" /></Row>
    </Section>
    <Section title="테두리">
      <Row label="선"><Pair>
        <Picker field="bline" label="실선" title="셀 테두리·배경 창" />
        <Picker field="bwidth" label="0.12 mm" title="셀 테두리·배경 창" />
      </Pair></Row>
      <Row label="적용"><Buttons items={[
        ['ball', '전체', '모든 칸에 실선'], ['bout', '바깥', '표 바깥 선만'],
        ['bin', '안쪽', '안쪽 선만'], ['bnone', '없음', '모든 선 지우기'],
      ]} /></Row>
    </Section>
    <Section title="배치">
      <Toggle field="tchar" label="글자처럼 취급" title="표를 글자처럼 취급(시험지 겹침 방지)" />
      <p className="ei-hint">시험지에서는 켜진 채로 잠김 (겹침 방지)</p>
    </Section>
  </>
}

export function PicturePane() {
  return <>
    <Section title="크기">
      <Row label="너비"><NumberField field="pw" label="— mm" /></Row>
      <Row label="높이"><NumberField field="ph" label="— mm" /></Row>
      <Toggle field="pratio" label="비율 유지" title="너비·높이를 함께 바꾸기" />
      <Row label="맞춤"><Buttons items={[['pcol', '단 너비', '그림을 단(칸) 너비에 맞춤'], ['porig', '원래 크기', '그림 원래 크기로']]} /></Row>
    </Section>
    <Section title="위치">
      <Toggle field="pchar" label="글자처럼 취급" title="그림을 글자처럼 취급(시험지 겹침 방지)" />
      <p className="ei-hint">시험지에서는 켜진 채로 잠김 (겹침 방지)</p>
      <Row label="정렬"><Buttons items={[['pleft', '왼쪽'], ['pcenter', '가운데'], ['pright', '오른쪽']]} /></Row>
      <Row label="바깥 여백"><NumberField field="pmargin" label="1.0 mm" title="그림 위·아래 바깥 여백" /></Row>
    </Section>
    <Section title="모양">
      <Row label="테두리"><Pair>
        <Picker field="pborder" label="없음" title="개체 속성 창(테두리)" />
        <Picker field="pbwidth" label="0.12 mm" title="개체 속성 창(테두리)" />
      </Pair></Row>
      <Row label="자르기"><Buttons items={[
        ['pcrop', '자르기', '그림 원본 편집(5E_image)에서 자르기'], ['puncrop', '원래대로', '그림 원본 편집에서 자르기 되돌리기'],
      ]} /></Row>
      <Row label="캡션"><Buttons items={[['capnone', '없음'], ['capbottom', '아래'], ['captop', '위', '개체 속성 창(캡션 위치)']]} /></Row>
    </Section>
  </>
}

export function PagePane() {
  return <>
    <Section title="용지" hint="F7">
      <Row label="종류"><Select field="paper" label="용지" /></Row>
      <Row label="방향"><Buttons items={[['portrait', '세로'], ['landscape', '가로']]} /></Row>
    </Section>
    <Section title="여백">
      {[['위·아래', 'mtop', 'mbottom'], ['왼쪽·오른쪽', 'mleft', 'mright'], ['머리·꼬리', 'mheader', 'mfooter']].map(([label, a, b]) =>
        <Row key={label} label={label}><Pair><NumberField field={a} label="—" /><NumberField field={b} label="—" /></Pair></Row>)}
    </Section>
    <Section title="단">
      <Row label="단 수"><Buttons items={[['col1', '1단'], ['col2', '2단'], ['col3', '3단']]} /></Row>
      <Row label="단 간격"><NumberField field="colgap" label="— mm" /></Row>
      <Toggle field="colline" label="구분선" title="단 설정 창(구분선)" />
    </Section>
    <Section title="머리말 · 꼬리말 · 쪽 번호">
      <Buttons items={[['header', '머리말'], ['footer', '꼬리말'], ['pagenum', '쪽 번호']]} />
      <p className="ei-hint">학교 양식을 쓰는 시험지에서는 쪽 설정이 잠김</p>
    </Section>
  </>
}

export function SimpleTextPane() {
  return <Section title="글자 · 문단">
    <Row label="자간" shortcut="⌥←→"><NumberField field="spacing" label="0 %" title="자간 — 글을 고른 뒤 ⌥← / ⌥→" /></Row>
    <Row label="문단 간격" shortcut="⌥↓↑"><NumberField field="after" label="0 pt" title="문단 아래 간격 2pt씩 — ⌥↓ / ⌥↑" /></Row>
    <Row label="들여쓰기" shortcut={'⌥[ \\ ]'}><Buttons items={[
      ['indout', '내어', '첫 줄 내어쓰기 (⌥[)'], ['indnone', '보통', '첫 줄 보통 (⌥\\)'], ['indin', '들여', '첫 줄 들여쓰기 (⌥])'],
    ]} /></Row>
    <Row label="형광펜" shortcut="⌥H"><Highlighter /></Row>
  </Section>
}

export function SimplePicturePane() {
  return <Section title="배치">
    {['글자처럼 취급', '어울림', '자리 차지', '글 앞으로', '글 뒤로'].map((label, i) =>
      <div key={label} className="ei-row ei-srow ei-lay">
        <Action field={'pl' + (i + 1)} label={label} /><kbd className="ei-kbd">⌥{i + 1}</kbd>
      </div>)}
  </Section>
}
