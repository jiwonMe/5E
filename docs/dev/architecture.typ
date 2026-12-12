// 5E 개발 안내서. 저장소 루트에서 아래 명령으로 PDF를 만든다.
// mkdir -p output/pdf
// typst compile docs/dev/architecture.typ output/pdf/5e-architecture.pdf
// 설치 글꼴: Toss Product Sans, Bookk Myungjo (Light, Bold).
// 외부 패키지나 이미지 없이 모든 도해를 이 파일에서 그린다.

#let sans = "Toss Product Sans"
#let serif = "Bookk Myungjo"
#let ink = luma(9%)
#let text-gray = luma(19%)
#let gray = luma(35%)
#let mid = luma(53%)
#let edge = luma(75%)
#let fog = luma(90%)
#let wash = luma(96%)
#let w = 491
#let edition = "1.7.3"
#let revision = "코드 기준 afc82d03"
#set document(title: [5E 설계와 구조], description: [과학 그림에서 시험지까지, 5E 개발자를 위한 온보딩과 재설계 안내서])
#set page(paper: "a4", margin: (x: 52pt, y: 42pt))
#set text(font: serif, lang: "ko", size: 11pt, weight: 300, fill: ink, top-edge: "cap-height", bottom-edge: "baseline")
#set par(leading: 0.78em, first-line-indent: 0pt, spacing: 0pt, linebreaks: "optimized")
#show heading: it => block(above: 0pt, below: 0pt)[#text(font: sans, weight: 800, size: 27pt, tracking: -0.035em, it.body)]
#let u(i) = i * 1pt
#let pt(i,j) = (u(i),u(j))
#let at(x,y,body) = place(top + left, dx: u(x), dy: u(y), body)
#let face(body, s: 10, wt: 600, c: ink, tr: -0.012em) = text(font: sans, weight: wt, fill: c, size: u(s), tracking: tr, body)
#let lab(x,y,body, ..style) = at(x,y,face(body,..style))
#let midlab(x,y,b,body,..style) = at(x,y,block(width: u(b))[#align(center,face(body,..style))])
#let rightlab(x,y,b,body,..style) = at(x,y,block(width: u(b))[#align(right,face(body,..style))])
#let copy(x,y,b,body,s: 11.4, lead: 8.0,c: text-gray) = at(x,y,block(width: u(b))[
  #set par(leading: u(lead), justify: false)
  #text(font: serif, size: u(s), weight: 300, fill: c, tracking: -0.014em, body)
])
#let stroke-of(c,t,d) = if d { (paint:c, thickness:u(t), dash:(array:(3pt,2.5pt), phase:0pt)) } else {u(t) + c}
#let seg(x,y,xx,yy,c: ink,t: 0.8,d: false) = at(0,0,line(start:pt(x,y),end:pt(xx,yy),stroke:stroke-of(c,t,d)))
#let rule(y,x:0,b:w,c:edge,t:0.55) = seg(x,y,x+b,y,c:c,t:t)
#let boxat(x,y,b,h,f:white,c:none,t:0.7,d:false) = at(x,y,rect(width:u(b),height:u(h), fill:f,stroke:if c != none {stroke-of(c,t,d)}))
#let dot(x,y,r,f:ink,c:none,t:0.8,d:false) = at(x - r,y - r,circle(radius:u(r),fill:f,stroke:if c != none {stroke-of(c,t,d)}))
#let tri(a,b,c,fill:ink) = at(0,0,polygon(a,b,c,fill:fill,stroke:none))
#let arrow(x,y,xx,yy,c:ink,t:0.85,d:false) = {
  let len = calc.sqrt((xx - x)*(xx - x)+(yy - y)*(yy - y))
  let (a,b) = ((xx - x)/len,(yy - y)/len)
  seg(x,y,xx - 3*a,yy - 3*b,c:c,t:t,d:d)
  tri(pt(xx,yy),pt(xx - 5.3*a + 2.5*b,yy - 5.3*b - 2.5*a),pt(xx - 5.3*a - 2.5*b,yy - 5.3*b + 2.5*a),fill:c)
}
#let tick(x,y) = {
  seg(x - 3,y,x + 3,y,c:mid,t:0.5)
  seg(x,y - 3,x,y + 3,c:mid,t:0.5)
}
#let sheets(x,y) = {
  for i in range(3) {
    let z = y + 3*i
    at(0,0,polygon(pt(x,z),pt(x+8,z - 3),pt(x+16,z),pt(x+8,z+3),stroke:0.8pt+ink,fill:if i==0 {ink} else {white}))
  }
}
#let group(x,y,b,h,body) = at(x,y,block(width:u(b),height:u(h),body))
#let tag(x,y,b,h,a,sub:none,f:white,c:ink,s:11.5) = {
  boxat(x,y,b,h,f:f,c:c)
  let col = if f == ink {white} else {ink}
  midlab(x,y + h/2 - (if sub == none {s*0.38} else {11.8}),b,a,s:s,wt:700,c:col)
  if sub != none {midlab(x,y + h/2 + 4,b,sub,s:9.3,wt:500,c:if f == ink {fog} else {gray})}
}
#let section(x,y,name) = lab(x,y,name,s:15,wt:750,tr:-0.024em)
#let small(x,y,body) = lab(x,y,body,s:9.5,wt:600,c:gray)
#let band(y,n,title,meta) = {
  rule(y,c:ink,t:0.85)
  lab(0,y+11,n,s:9.3,wt:750)
  lab(29,y+10,title,s:10.5,wt:700)
  rightlab(195,y+11,296,meta,s:9.2,wt:500,c:gray)
}
#let pageframe(no,section-name,title,lead) = {
  sheets(0,4)
  lab(24,4,link(<cover>)[5E 설계와 구조],s:9.3,wt:700)
  rightlab(220,4,271,[#no #h(8pt) / #h(8pt) #section-name],s:9.3,wt:650)
  rule(25,c:ink,t:1.15)
  at(0,51,heading(level:1,title))
  copy(0,97,w,lead,s:12.2,lead:8.4)
}
#let base(no,body) = {
  rule(724,c:mid,t:0.5)
  lab(0,737,body,s:8.95,wt:500,c:gray)
  rightlab(419,735,72,[#no #h(4pt) / #h(4pt) 10],wt:700,s:10.5)
}
#let leaf(body) = block(width: u(w), height: 755pt, breakable: false, body)

// 단진자. p1에서 p2로 향하는 벡터의 성분은 3 대 4로 잡는다.
#let pendulum(x,y,l,real: ink,ghost:mid,rad:auto,th:1) = {
  let r = if rad == auto {l*0.102} else {rad}
  let dx = l*0.6
  let dy = l*0.8
  for (a,b) in ((x - dx,y+dy),(x,y+l)) {
    seg(x,y,a,b,c:ghost,t:th*0.76,d:true)
    dot(a,b,r,f:white,c:ghost,t:th*0.8,d:true)
  }
  seg(x,y,x+dx,y+dy,t:th,c:real)
  dot(x+dx,y+dy,r,f:luma(82%),c:real,t:th)
  dot(x+dx,y+dy,calc.max(0.64,r*0.14),f:real)
  let bar = 0.19*l
  seg(x - bar,y,x+bar,y,t:th*1.4)
  for k in range(5) {
    let xx = x - bar+k*bar/2
    seg(xx,y,xx - l*0.045,y - l*0.07,t:th*0.78)
  }
  dot(x,y,th*1.6)
}
#let copylines(x,y,b,count,step:5,t:1.8,c:gray) = {
  for j in range(count) {
    let m = if j==count - 1 {0.66} else if calc.odd(j) {0.93} else {1}
    rule(y+j*step,x:x,b:b*m,c:c,t:t)
  }
}
#let front-art() = {
  // 편집 좌표, 문항 한 장, 두 단으로 조판된 한 쪽
  for a in (0,491) { for b in (0,219) {tick(a,b)} }
  for i in range(14) {for j in range(14) {
    dot(4+i*10,44+j*10,0.55,f:edge)
  }}
  boxat(14,54,110,110,f:none,c:mid,t:0.65,d:true)
  for i in (14,124) {for j in (54,164) {boxat(i - 2.6,j - 2.6,5.2,5.2,c:ink)}}
  pendulum(69,68,78,th:1.25)
  arrow(139,109,165,109,t:1.15)
  boxat(180,34,127,159,f:fog)
  boxat(176,30,127,159,c:ink,t:1.05)
  lab(188,44,[01],s:12,wt:800)
  copylines(210,46,80,2,step:5.5,t:2,c:text-gray)
  pendulum(239.5,68,49,th:0.95)
  boxat(188,132,103,26,c:mid,t:0.55)
  copylines(195,139,89,3,step:5.6,t:1.5,c:gray)
  for i in range(5) {
    dot(191+22*i,172,2.8,f:if i==2 {ink} else {white},c:gray,t:0.7)
    rule(172,x:196+22*i,b:7,c:mid,t:1.5)
  }
  arrow(314,109,340,109,t:1.15)
  boxat(359,16,130,198,f:fog,c:mid,t:0.55)
  boxat(355,12,130,198,c:mid,t:0.55)
  boxat(351,8,130,198,c:ink,t:1)
  boxat(362,19,24,5,f:ink)
  rule(22,x:433,b:37,c:gray,t:1.8)
  rule(31,x:362,b:108,c:ink,t:0.85)
  seg(416,38,416,186,c:edge,t:0.55)
  boxat(359,37,53,75,f:wash)
  for (x,y,h) in ((362,42,1),(362,121,2),(422,42,3),(422,115,4)) {
    lab(x,y - 1,str(h),s:7.8,wt:800)
    copylines(x+8,y,39,3,step:3.55,t:1.2)
    if h==1 {pendulum(x+23,y+17,20,th:0.6)} else if h==2 {
      boxat(x,y+15,47,19,c:mid,t:0.5)
      for i in range(2) {seg(x+15.7*(i+1),y+15,x+15.7*(i+1),y+34,c:mid,t:0.4)}
      rule(y+24.5,x:x,b:47,c:mid,t:0.4)
    } else if h==3 {
      copylines(x,y+15,47,6,step:3.5,t:1.05,c:mid)
    } else {
      seg(x+7,y+14,x+7,y+35,t:0.6)
      seg(x+7,y+35,x+39,y+35,t:0.6)
      seg(x+7,y+35,x+21,y+20,t:0.95)
      seg(x+21,y+20,x+35,y+20,t:0.95)
    }
    copylines(x,y+43,47,4,step:3.65,t:1.2,c:gray)
    for k in range(5) {dot(x+2+k*10,y+62,1.45,f:white,c:gray,t:0.45)}
  }
  rule(190,x:362,b:108,c:gray,t:0.55)
  rule(198,x:410,b:12,c:gray,t:1.45)
  for (x,b,a,s) in ((0,138,[5E_image],[그림 객체]),(175,129,[5E_exam],[문항과 시험지 구성]),(351,130,[5E_hwp],[한글 문서])) {
    midlab(x,239,b,a,s:13,wt:750)
    midlab(x,260,b,s,s:10,wt:500,c:gray)
  }
}
#let entry(x,y,num,title,target) = {
  rule(y,x:x,b:149)
  lab(x,y+14,link(target,num),s:10.1,wt:700,c:gray)
  lab(x+25,y+13,link(target,title),s:11.4,wt:650)
}
#leaf[
  #sheets(0,4)
  #lab(24,4,[개발 안내서],s:9.5,wt:700)
  #rightlab(220,4,271,[refactor/editor-layers #h(6pt) / #h(6pt) #edition #h(6pt) / #h(6pt) #revision],s:9.5,wt:600)
  #rule(25,c:ink,t:1.15)
  #at(0,60,heading(level:1,outlined:false)[#face([5E 설계와 구조],s:50,wt:800,tr:-0.045em)])
  #copy(1,124,w,[단진자 그림 한 점이 문항을 거쳐 시험지에 놓이기까지],s:15.5,lead:8)
  #group(0,175,491,279,front-art())
  #rule(475,c:ink,t:1.05)
  #section(0,494,[이 안내서의 두 가지 읽는 법])
  #copy(0,522,w,[처음 작업한다면 #link(<run>)[2쪽]부터 그림과 문항이 편집기 사이를 오가는 길을 따라가세요.\ 구조를 바꿀 때는 #link(<change>)[9쪽]에서 변경 범위를 정하고 #link(<check>)[10쪽]에서 관련 검사를 찾으세요.],s:11.7)
  #for (x,a) in ((0,[실행과 편집]),(171,[문항과 조판]),(342,[연결과 검증])) {
    lab(x,583,a,s:10,wt:600,c:gray)
  }
  #entry(0,605,[02],[웹과 설치판],<run>)
  #entry(0,641,[03],[세 편집기의 상태],<surfaces>)
  #entry(0,677,[04],[그림 객체와 좌표],<draw>)
  #entry(171,605,[05],[문항과 시험지의 관계],<sheet>)
  #entry(171,641,[06],[.5e 파일 구조],<file>)
  #entry(171,677,[07],[두 단 조판의 원리],<layout>)
  #entry(342,605,[08],[한글 편집기로 보내기],<send>)
  #entry(342,641,[09],[계층 분리와 재설계],<change>)
  #entry(342,677,[10],[증상별 검사와 실습],<check>)
  #base([01],[5E  /  과학 교사를 위한 그림·문항·시험지 편집기])
] <cover>

#pagebreak()
#leaf[
  #pageframe([02],[실행 환경],[웹과 설치판은 같은 편집기를 연다],[
    과학 교사는 5E에서 그림을 그리고 문항을 만들어 시험지를 조판한다.\ 웹과 설치판은 화면 코드를 공유한다. 파일 작업과 AI 요청은 실행 환경에 따라 갈린다.
  ])
  #band(151,[01],[실행 경로],[세 작업 영역을 연결하는 js/main.js])
  #tag(0,194,123,46,[웹 브라우저],sub:[정적 파일],f:wash,c:edge)
  #tag(0,258,123,46,[Electron],sub:[desktop/main.cjs],f:wash,c:edge)
  #seg(123,217,142,217)
  #seg(123,281,142,281)
  #seg(142,217,142,281)
  #arrow(142,249,164,249)
  #tag(164,224,125,50,[index.html],sub:[js/main.js],f:ink)
  #seg(289,249,316,249)
  #seg(316,196,316,302)
  #for (i,a,b) in ((0,[5E_image],[그림 · SVG 캔버스]),(1,[5E_exam],[출제 · 문항 시트 iframe]),(2,[5E_hwp],[조판 · rhwp 편집기])) {
    arrow(316,196+53*i,338,196+53*i)
    tag(338,176+53*i,153,41,a,sub:b,s:11.1)
  }
  #rule(344)
  #section(0,364,[처음 실행할 때])
  #copy(0,392,w,[저장소 루트에서 .nvmrc에 적힌 Node.js 24.21.0을 선택한다. 정적 파일은 바로 실행할 수 있다.\ src/의 TypeScript나 스타일을 수정했다면 npm run build:editor로 실행 파일을 다시 만든다.])
  #for (i,a,b) in (
    (0,[npm ci],[잠금 파일에 기록된 의존성을 설치한다.]),
    (1,[npm run exam],[macOS에서 로컬 서버를 시작하고 Safari로 5E_hwp를 연다.]),
    (2,[npm run desktop],[설치판의 동작을 확인할 때 Electron으로 실행한다.])
  ) {
    let yy = 442+28*i
    rule(yy)
    lab(0,yy+9,a,s:10.8,wt:650)
    copy(144,yy+9,347,b,s:10.6)
  }
  #rule(526)
  #copy(0,545,w,[다른 운영체제에서는 #"npm run exam -- --no-open"으로 서버를 시작하고 출력된 주소를 연다.\ 출제 시트인 5E_exam에서 시작하려면 포트 번호 뒤에 다음 경로를 붙인다.],s:11)
  #lab(0,591,[출제 시트],s:10.5,wt:700)
  #lab(80,591,[/?mode=pro&mobile=0&sheet=1],s:10.5,wt:550)
  #rule(621,c:ink,t:0.75)
  #lab(0,639,[환경별 연결],s:12,wt:700)
  #copy(95,638,396,[설치판은 desktop/preload.cjs가 공개한 fiveEDesktop을 통해 파일 작업을\ 메인 프로세스에 요청한다. 웹의 AI 요청은 js/web-ai-bridge.js를 거친다.\ 기출 PDF와 그림을 제공하는 서비스 코드는 cloudflare/ 아래에 있다.],s:10.7,lead:7.3)
  #base([02],[실행 코드   /   package.json  ·  scripts/build-editor.mjs  ·  scripts/start-rhwp-exam.cjs])
] <run>

#pagebreak()
#leaf[
  #pageframe([03],[상태와 화면 전환],[세 편집기는 무엇을 공유할까],[
    그림 편집기가 바탕 화면이다. 그 위에 출제 시트와 한글 편집기를 띄운다.\ 세 화면은 전환 메뉴와 그림을 주고받는 기능을 공유하며 편집 중인 원본은 각자 관리한다.
  ])
  #band(151,[02],[상태를 관리하는 위치],[출제와 조판 화면이 전환 중에 겹친 모습])
  // 한 화면의 앞뒤 관계를 보여 주기 위해 바탕부터 차례로 그린다.
  #for (x,y,a,f) in ((0,317,[5E_image],wash),(25,252,[5E_hwp],fog),(50,187,[5E_exam],white)) {
    boxat(x,y,174,93,f:f,c:ink,t:0.8)
    if y == 187 {boxat(x,y,174,22,f:ink)}
    if y==187 {
      lab(x+9,y+7,a,s:10.3,wt:700,c:white)
      for j in range(3) {dot(x+144+j*9,y+11,1.55,f:white)}
    } else {
      for j in range(3) {dot(x+6.5+j*6,y+11,1.5,f:gray)}
    }
    rule(y+22,x:x,b:174,c:ink,t:0.55)
  }
  #boxat(58,217,43,55,f:wash,c:edge,t:0.5)
  #for j in range(4) {rule(225+12*j,x:65,b:27,c:if j==0 {ink} else {edge},t:2)}
  #boxat(109,217,107,55,c:edge,t:0.5)
  #copylines(116,224,91,2,step:4,t:1.2)
  #pendulum(160,236,23,th:0.7)
  #copylines(116,264,63,1,t:1.2)
  #boxat(35,287,154,22,c:edge,t:0.5)
  #copylines(42,293,62,3,step:4,t:1.2)
  #seg(109,290,109,306,c:edge,t:0.6)
  #copylines(116,293,64,3,step:4,t:1.2)
  #for i in range(13) {for j in range(4) {dot(14+i*12,355+j*14,0.6,f:edge)}}
  #pendulum(86,356,38,th:0.9)
  #for (x,y,yy,title,src) in (
    (224,211,195,[출제 시트  /  문항과 시험지 목록],[assets/exampool/sheet/app.js]),
    (199,296,280,[한글 편집기  /  문서와 커서],[js/rhwp-exam-bridge.js]),
    (174,379,363,[그림 편집기  /  쪽과 객체, 선택 영역],[js/state.js  ·  js/store.js])
  ) {
    dot(x,y,2.4)
    seg(x,y,248,y,c:gray,t:0.65)
    lab(261,yy,title,s:11.8,wt:720)
    small(261,yy+23,src)
  }
  #rule(431)
  #section(0,451,[화면 전환과 자료 전달])
  #lab(0,491,[화면 전환],s:11.8,wt:700)
  #copy(100,491,391,[src/workspace/application/switch.ts가 새 화면을 연 뒤 이전 화면을 닫는다.\ js/app-switch.js는 이 순서에 따라 창과 단추를 조작한다. 그림 화면의\ 입력 잠금은 실제로 보이는 창과 모달 상태로 결정한다.],s:10.9,lead:7.4)
  #lab(0,558,[자료 전달],s:11.8,wt:700)
  #copy(100,558,391,[출제 시트와 부모 화면은 5e-question-sheet 채널로 메시지를 주고받는다.\ 조판기로 보낼 때는 deliverHandoff가 문항과 시험지 전체를 구분한다.\ 조판기가 자료를 받은 뒤에 완료 응답을 보내고 출제 시트를 닫는다.],s:10.9,lead:7.4)
  #lab(0,625,[AI 요청],s:11.8,wt:700)
  #copy(100,625,391,[js/ai-task-workspaces.js의 createTaskBridge는 작업마다 clientScope를\ 붙여 요청을 구분한다. 설치판에서는 fiveEDesktop을, 웹에서는 fiveEWebAI를\ 통해 요청을 보낸다.],s:10.9,lead:7.4)
  #base([03],[연결 코드   /   src/workspace/application/handoff.ts  ·  js/exampool-sheet-workspace.js])
] <surfaces>

#pagebreak()
#leaf[
  #pageframe([04],[5E_image],[두 점으로 단진자를 그리는 법],[
    단진자를 그릴 때 도구는 고정점과 추의 중심을 기록한다. 렌더러는 두 점을 이용해\ 실 길이와 두 잔상의 위치를 계산한다. 추를 옮기면 잔상도 새 좌표를 따라간다.
  ])
  #band(151,[03],[단진자의 좌표],[예시 단위  mm   /   아래로 갈수록 y가 커진다])
  #for i in range(11) {for j in range(7) {
    dot(17+i*20,204+j*20,0.65,f:edge)
  }}
  #pendulum(117,204,100,rad:10,th:1.35)
  #seg(117,194,117,184,c:mid,t:0.65)
  #lab(128,183,[p1],s:10.3,wt:750)
  #lab(193,281,[p2],s:10.3,wt:750)
  #midlab(13,304,88,[대칭 잔상],s:9.3,wt:500,c:gray)
  #midlab(81,326,72,[중앙 잔상],s:9.3,wt:500,c:gray)
  #seg(239,188,239,337,c:edge,t:0.5)
  #lab(263,190,[객체에 저장한 값],s:11.8,wt:700)
  #copy(263,214,228,[고정점 p1 = (0, 0)\ 추의 중심 p2 = (12, 16)\ 추의 반지름과 잔상 표시 여부],s:10.9,lead:7)
  #rule(269,x:263,b:228)
  #lab(263,283,[pendulumGeometry가 계산한 값],s:11.5,wt:700)
  #copy(263,307,228,[실 길이 20, 중앙 잔상 (0, 20),\ 대칭 잔상 (-12, 16)],s:10.9,lead:7)
  #rule(359)
  #section(0,380,[드래그가 화면을 바꾸는 순서])
  #tag(0,414,132,48,[makePendulum],sub:[js/tools.js])
  #arrow(132,438,176,438)
  #tag(176,414,137,48,[state.update],sub:[objects · undoStack],f:ink)
  #arrow(313,438,357,438)
  #tag(357,414,134,48,[renderObject],sub:[js/render/scene.js])
  #copy(0,484,w,[드래그 중에는 임시 도형을 그린다. 마우스를 놓으면 객체를 추가하고 직전 상태를 되돌리기 기록에\ 넣는다. js/main.js에 등록한 구독 함수가 장면을 다시 그리고 SVG의 viewBox를 갱신한다.\ 확대하거나 화면을 밀어도 두 점의 좌표는 그대로다.],s:11.1)
  #rule(557,c:ink,t:0.75)
  #section(0,577,[문항에 들어갈 때])
  #copy(0,606,w,[문항에 넣을 영역을 고르면 captureFigure가 현재 쪽을 복사하고 선택 영역을 300 dpi PNG로 만든다.\ PNG에 그림 원본과 영역 정보를 넣어 두면 나중에 객체를 다시 편집할 수 있다.\ 출제 시트는 figure-ready 메시지로 그림과 편집 정보를 함께 받는다.],s:11.1)
  #small(0,681,[확인할 동작])
  #copy(80,680,411,[문항에서 그림을 다시 열어 추를 옮긴 뒤 두 잔상과 잘라낸 범위를 살핀다.],s:10.3)
  #base([04],[그림 코드   /   js/render/pendulum.js  ·  js/viewport.js  ·  js/exampool-sheet-workspace.js])
] <draw>

#pagebreak()
#leaf[
  #pageframe([05],[5E_exam],[시험지는 문항의 순서를 기억한다],[
    발문과 자료는 questions에 두고 시험지의 items에는 문항 ID를 순서대로 기록한다.\ 한 문항은 한 시험지에만 속할 수 있고, 어디에도 속하지 않은 문항은 보관함에 남는다.
  ])
  #band(151,[04],[문항 세 개로 만든 시험지 한 부],[src/sheet/domain/exams.ts])
  #small(0,191,[문항 원본    data.questions])
  #small(300,191,[시험지 구성    exam.items])
  #for (i,id,name) in ((0,[q1],[용수철의 길이]),(1,[q2],[단진자의 운동]),(2,[q3],[빛의 굴절])) {
    let yy = 214+i*40
    boxat(0,yy,188,32,c:edge,t:0.65)
    boxat(0,yy,38,32,f:if i==2 {fog} else {ink})
    midlab(0,yy+11,38,id,s:11,wt:700,c:if i==2 {ink} else {white})
    copy(52,yy+11,132,name,s:10.8)
  }
  #arrow(188,230,300,270)
  #arrow(188,270,300,230)
  #arrow(188,310,300,310,c:mid,d:true)
  #for (i,id,n) in ((0,[q2],[1번]),(1,[q1],[2번])) {
    let yy = 214+i*40
    boxat(300,yy,191,32,f:wash)
    lab(315,yy+11,n,s:10.5,wt:650,c:gray)
    lab(367,yy+11,id,s:11.2,wt:700)
  }
  #lab(315,306,[보관함에 남은 문항  q3],s:10.5,wt:550,c:gray)
  #copy(0,354,w,[이 시험지만 저장하면 q2, q1 순으로 두 문항이 담긴다. q3도 필요하면 보관함 전체를 저장한다.\ 다른 시험지에도 단진자 문항을 담으려면 새 ID를 가진 복제본이 필요하다.],s:11.1)
  #rule(411)
  #section(0,431,[발문 한 줄이 저장되기까지])
  #for (i,n,a,b) in (
    (0,[1],[입력],[card-editor.js에서 발문을 고치면 mutate 안에서 writeField가 q.ask를\ 바꾼다. 완성한 문항도 내용을 고치면 검토 중으로 돌아간다.]),
    (1,[2],[검증],[model.js의 validate가 수정한 자료를 검사한다. 오류가 나면 editor.ts가\ 자료와 선택한 문항, 되돌리기 기록을 복구한다.]),
    (2,[3],[자동 저장],[마지막 입력 300 ms 뒤에 draftSession이 저장을 요청한다. IndexedDB의\ 판 번호를 대조해 다른 창이 먼저 저장했으면 쓰기를 멈춘다.])
  ) {
    let y = 474+58*i
    if i!=2 {seg(10,y+6,10,y+64,c:edge,t:0.8)}
    dot(10,y+5,9.5,f:ink)
    midlab(0,y+1.7,20,n,s:9,wt:700,c:white)
    lab(34,y,a,s:11.7,wt:700)
    copy(112,y,379,b,s:10.85,lead:7.2)
  }
  #rule(643,c:ink,t:0.75)
  #lab(0,663,[서로 다른 상태],s:11.5,wt:700)
  #copy(112,663,379,[문항의 workflow는 초안·검토 중·완성을 구분한다. 시험지의 status는 출제 중,\ 출제 완료, 시험 종료로 나뉜다. 시험 종료 상태에서는 문항 편집을 막는다.],s:10.7,lead:7.3)
  #base([05],[출제 코드   /   src/sheet/application/editor.ts  ·  src/sheet/application/draft.ts])
] <sheet>

#pagebreak()
#leaf[
  #pageframe([06],[저장과 복원],[.5e 파일은 어느 편집기로 열릴까],[
    세 편집기가 저장하는 프로젝트의 확장자는 같다. ZIP 안의 manifest.json에 기록된\ kind를 읽으면 그림과 문항, 한글 문서 중 어느 편집기로 열어야 할지 알 수 있다.
  ])
  #band(151,[05],[.5e 안의 파일 구성],[buildFiveEProject   /   parseFiveEProject])
  #boxat(0,192,81,51,f:ink)
  #midlab(0,201,81,[.5e],s:16.5,wt:750,c:white)
  #midlab(0,223,81,[ZIP],s:9.5,wt:550,c:fog)
  #seg(81,217,103,217)
  #seg(103,202,103,350)
  #for (i,a,b) in (
    (0,[manifest.json],[형식 버전, 종류, 프로젝트 ID와 그림 목록]),
    (1,[project.json],[그림·문항 등 편집에 필요한 원자료]),
    (2,[assets/0],[첫 번째 그림의 바이트. 같은 그림은 한 번만 저장]),
    (3,[forms/0],[출제 시트에 딸린 첫 번째 학교 양식]),
    (4,[document.hwpx],[한글 시험지의 문서 본체])
  ) {
    let yy = 202+i*37
    seg(103,yy,121,yy)
    dot(121,yy,2.5,f:if i < 2 {ink} else {white},c:ink,t:0.8)
    lab(135,yy - 4,a,s:11.1,wt:650)
    copy(245,yy - 4,246,b,s:10.5,lead:6)
  }
  #dot(5,287,2.5)
  #lab(15,284,[공통],s:9.5,wt:550,c:gray)
  #dot(5,309,2.5,f:white,c:ink,t:0.8)
  #lab(15,306,[조건부],s:9.5,wt:550,c:gray)
  #rule(383,c:ink,t:0.8)
  #for (i,a,b,c) in (
    (0,[kind],[여는 곳],[복원하는 내용]),
    (1,[drawing],[5E_image],[쪽별 그림 객체와 현재 쪽]),
    (2,[sheet],[5E_exam],[문항·시험지·연결 자료와 사용한 양식]),
    (3,[exam],[5E_hwp],[한글 문서와 연결된 그림 원본])
  ) {
    let yy = 383+32*i
    if i==2 {boxat(0,yy,w,32,f:wash)}
    lab(8,yy+11,a,s:10.8,wt:700)
    lab(131,yy+11,b,s:10.8,wt:if i==0 {700} else {550})
    if i==0 {lab(245,yy+11,c,s:10.8,wt:700)} else {copy(245,yy+11,246,c,s:10.8)}
    rule(yy+32)
  }
  #copy(0,534,w,[#link(<sheet>)[5쪽]의 시험지만 저장하면 kind는 sheet이고 scope는 exam이다. 보관함 전체를 저장해도\ kind는 sheet이고 scope는 library다. kind가 exam이면 이미 조판된 한글 문서를 연다.],s:11.1)
  #rule(595,c:ink,t:0.75)
  #section(0,615,[파일을 바꾸기 전에 확인할 것])
  #copy(0,644,w,[1.6.3의 JSON 그림과 1.7.0의 .exampool 파일을 열어 호환성을 확인한다. 크기가 128 MiB를 넘거나\ 그림 참조가 깨진 파일은 거절하고 기존 작업과 되돌리기 기록을 유지해야 한다. 시험지를 복사해\ 들여오면 문항 순서뿐 아니라 아래 여백(after)과 단 나눔(breaks)도 새 문항 ID에 연결해야 한다.],s:11.1)
  #base([06],[파일 코드   /   js/fivee-project.js  ·  js/project-io.js  ·  assets/exampool/sheet/sheet-file.js])
] <file>

// 두 단 조판의 세 단계. 같은 2번 문항이 두 단에 걸치고 다시 묶이는 예시.
#let plate(x,y,stage) = {
  boxat(x,y,120,149,c:ink,t:0.85)
  boxat(x+9,y+9,22,4,f:ink)
  rule(y+12,x:x+85,b:26,c:mid,t:1.4)
  rule(y+20,x:x+9,b:102,c:gray,t:0.7)
  seg(x+60,y+27,x+60,y+136,c:edge,t:0.55)
  let q(a,b,h,num,filled:false,partial:false) = {
    let xx=x+a
    let yy=y+b
    boxat(xx,yy,46,h,f:if filled {fog} else {white},c:if filled {ink} else {edge},d:partial,t:if filled {0.8} else {0.55})
    if num != none {
      lab(xx+4,yy+4,num,s:8.5,wt:750)
      rule(yy+7,x:xx+15,b:26,c:gray,t:1.2)
    }
    if num==[1] {
      pendulum(xx+23,yy+17,21,th:0.64)
      copylines(xx+5,yy+46,36,3,step:4,t:1.2,c:mid)
    } else {
      let t = if num == none {6} else {15}
      copylines(xx+5,yy+t,36,calc.floor((h - t)/4),step:4,t:1.2,c:if filled {gray} else {edge})
    }
  }
  q(9,27,60,[1])
  if stage==0 {
    q(9,93,43,[2],filled:true)
    q(65,27,48,[3])
  } else if stage==1 {
    q(9,93,43,[2],filled:true,partial:true)
    q(65,27,18,none,filled:true,partial:true)
    q(65,51,48,[3])
  } else {
    q(65,27,55,[2],filled:true)
    q(65,88,48,[3])
  }
}
#pagebreak()
#leaf[
  #pageframe([07],[시험지 조판],[문항이 두 단에 걸치면 다시 묶는다],[
    기본 틀에서는 paginateQuestions가 문항 높이를 바탕으로 단을 나눈다. 실제 줄의 위치는\ 예상과 다를 수 있어 한글 조판 엔진 rhwp로 그린 결과를 다시 확인한다.
  ])
  #band(151,[06],[기본 틀의 단 나누기],[회색 영역은 같은 2번 문항])
  #for (i,a,b) in (
    (0,[높이로 배치],[왼쪽 단에 들어간다고 예상]),
    (1,[조판 결과 확인],[뒷부분이 오른쪽 단으로 이동]),
    (2,[단 나누기 적용],[2번 앞에서 새 단을 시작])
  ) {
    let x = 10+175.5*i
    plate(x,192,i)
    midlab(x - 10,360,140,a,s:11.6,wt:730)
    midlab(x - 13,380,146,b,s:9.6,wt:500,c:gray)
  }
  #arrow(143,266,170,266,t:1.05)
  #arrow(319,266,346,266,t:1.05)
  #rule(413)
  #section(0,433,[미리보기와 파일 생성이 공유하는 코드])
  #copy(0,461,w,[handoff.js의 buildQuestionHtml은 발문·표·선지를 한글 엔진에 넣을 구조로 바꾼다. typeset.js가\ 문항을 조판하면 그 결과를 저장해 다시 쓸 수 있다. openApprovedQuestion은 저장본을 열면서\ 내용 지문과 조판 버전, 용지와 단 설정을 대조한다.],s:11.1)
  #copy(0,526,w,[미리보기는 pageSheetsNow에서, 파일 생성은 buildExamFresh에서 출발한다. 두 경로 모두\ exam-build.js에서 양식에 맞는 조립 함수를 호출한다.],s:11.1)
  #rule(582,c:ink,t:0.75)
  #seg(244,602,244,700,c:edge,t:0.55)
  #lab(0,604,[기본 틀],s:12.3,wt:750)
  #lab(264,604,[학교 양식],s:12.3,wt:750)
  #small(0,626,[assembleExamChecked])
  #small(264,626,[assembleFormChecked])
  #copy(0,650,226,[단 맨 위로 옮겨도 문항이 걸치면 해당 ID를\ tall에 남긴다. 큰 표나 그림이 있는지 먼저\ 확인한다.],s:10.7,lead:7.4)
  #copy(264,650,227,[머리 표와 본문 영역을 고려해 배치한다.\ 편집용 문서는 수정할 때 글이 밀리지 않도록\ 단 끝에 여유를 둔다.],s:10.7,lead:7.4)
  #base([07],[조판 코드   /   assets/exampool/sheet/  안의  typeset.js  ·  exam-layout.js  ·  exam-build.js])
] <layout>

#pagebreak()
#leaf[
  #pageframe([08],[5E_hwp],[문항은 끼워 넣고, 시험지는 새로 연다],[
    열린 한글 문서에 문항 한 개를 추가하거나 시험지 한 부를 새로 열 수 있다.\ 부모 화면은 출제 시트가 보낸 메시지의 종류를 보고 한글 편집기의 함수를 고른다.
  ])
  #band(151,[07],[시험지 한 부를 보내는 순서],[메시지 채널    5e-question-sheet])
  #for (x,a,b) in ((0,[출제 시트],[5E_exam]),(180,[부모 화면],[시트와 편집기 연결]),(360,[한글 편집기],[5E_hwp])) {
    tag(x,187,131,43,a,sub:b,f:if x==180 {ink} else {white})
    seg(x+65.5,230,x+65.5,435,c:mid,t:0.7,d:true)
  }
  #midlab(65.5,247,180,[exam-handoff],s:10.5,wt:650)
  #arrow(65.5,263,245.5,263)
  #midlab(65.5,272,180,[HWPX 바이트와 제목],s:9.2,wt:500,c:gray)
  #midlab(245.5,282,180,[receiveExamDocument],s:10.3,wt:650)
  #arrow(245.5,298,425.5,298)
  #boxat(343,312,148,44,f:wash)
  #midlab(343,319,148,[기존 문서 저장],s:10,wt:650)
  #midlab(343,337,148,[새 문서 불러오기],s:10,wt:650)
  #midlab(245.5,372,180,[문서 열기 완료],s:9.7,wt:600,c:gray)
  #arrow(425.5,387,245.5,387,c:gray,d:true)
  #midlab(65.5,400,180,[exam-handoff-ready],s:10.3,wt:650)
  #arrow(245.5,416,65.5,416,c:gray,d:true)
  #rule(451)
  #lab(0,471,[시험지 한 부],s:12,wt:700)
  #copy(110,470,381,[열린 문서가 있으면 stableSave로 저장한 뒤 loadDocument로 시험지를 연다.\ 부모 화면은 성공 응답을 시트에 보내고 출제 화면을 닫는다.],s:10.9,lead:7.3)
  #lab(0,537,[문항 한 개],s:12,wt:700)
  #copy(110,536,381,[버전 2의 handoff 요청은 receiveStructuredQuestion이 받는다. 저장한 조판과\ 현재 문항을 대조하고, 본문 커서 위치와 단 너비를 확인한 뒤 문단 묶음을\ 삽입한다. 삽입에 실패하면 변경을 되돌린다.],s:10.9,lead:7.3)
  #rule(609,c:ink,t:0.75)
  #section(0,630,[곧바로 출력할 때])
  #copy(0,660,w,[출제 시트에서 인쇄를 고르면 printExam이 각 쪽을 SVG로 그려 브라우저 인쇄 창을 연다.\ PDF도 여기서 저장한다. 한글용 HWPX를 내려받을 때는 forHancom이 수식과 폭 없는 글자를\ 변환한다. 이 변환은 편집기로 보내는 경로와 분리돼 있다.],s:11.05,lead:7.3)
  #base([08],[전달 코드   /   js/exampool-sheet-workspace.js  ·  js/rhwp-exam-workspace.js])
] <send>

#pagebreak()
#leaf[
  #pageframe([09],[계층 분리와 재설계],[문항 파일 하나가 네 계층을 거친다],[
    출제 시트는 문항을 기기 안에서 열고 저장한다. 파일을 읽는 방법과 문항을 합치는 규칙을\ 분리해 두면 브라우저 없이도 같은 문항을 복사하거나 갱신하는 결과를 검사할 수 있다.
  ])
  #band(151,[08],[가져오기와 적용],[src/sheet/  ·  화살표는 작업 요청 방향])
  #tag(0,201,137,58,[화면],sub:[presentation],f:wash,c:mid)
  #tag(188,201,115,58,[응용],sub:[application],f:ink)
  #tag(354,184,137,56,[저장소와 파일],sub:[infrastructure],f:wash,c:mid)
  #tag(354,260,137,56,[문항 규칙],sub:[domain])
  #arrow(137,230,188,230)
  #seg(303,230,329,230)
  #seg(329,212,329,288)
  #arrow(329,212,354,212)
  #arrow(329,288,354,288)
  #dot(329,230,2.2)
  #small(0,279,[연결 지점])
  #lab(0,298,[app.js  →  createSheetTransfer],s:10.6,wt:650)
  #for (i,a,b) in (
    (0,[화면],[React가 가져올 문항을 최대 20개까지 표로 보여 준다. 확인 전에는\ 보관함을 바꾸지 않는다. 메뉴와 알림 스타일은 vanilla-extract로 만든다.]),
    (1,[응용],[openProject가 파일을 읽고 applyImport가 복사와 갱신을 구분한다.\ Effect가 읽기 실패와 취소를 호출한 화면으로 돌려보낸다.]),
    (2,[저장소와 파일],[브라우저 파일 선택과 내려받기, 설치판의 파일 쓰기를 연결한다.\ 자동 저장은 별도로 IndexedDB에서 판 번호와 문항을 함께 기록한다.]),
    (3,[문항 규칙],[mergeImport는 새 문항 ID에 맞춰 시험지 순서와 자료 참조를 연결한다.\ 같은 문항을 다른 시험지로 옮기면 이전 시험지 목록에서 뺀다.])
  ) {
    let y = 340+i*57
    rule(y)
    lab(0,y+15,a,s:11.4,wt:700)
    copy(104,y+15,387,b,s:10.6,lead:6.5)
  }
  #rule(568,c:ink,t:0.75)
  #section(0,588,[다음 재설계 과제   /   시트의 준비 신호])
  #copy(0,620,w,[지금은 부모 화면이 시트의 파일 입력 요소와 ‘준비 중’ 문구를 100 ms마다 확인한다.\ 자료 복원이 끝난 시점에 시트가 직접 알리면 화면 문구가 바뀌어도 전달 시점을 알 수 있다.],s:11.05)
  #copy(0,671,w,[처음 열 때와 다시 열 때 모두 파일을 한 번만 전달하는지 확인한다. 시트를 도중에 닫으면\ 이전 창의 늦은 응답을 무시하고 그림 화면에서 계속 입력할 수 있어야 한다.],s:11.05)
  #base([09],[연결 코드   /   src/sheet/transfer.ts  ·  src/sheet/storage.ts  ·  js/project-io.js])
] <change>

#pagebreak()
#leaf[
  #pageframe([10],[개발과 검증],[증상에서 검사 파일까지],[
    npm run check:editor로 타입과 생성물을 대조하고 npm run test:editor로 동작을 검사한다.\ 조판을 바꿀 때는 같은 자료로 전후 비교판을 만들어 줄바꿈과 쪽 나눔을 확인하고 승인을 받는다.
  ])
  #band(151,[09],[첫 실습   /   문항 순서와 그림이 그대로인지 확인하기],[저장소 루트에서 실행])
  #boxat(0,188,w,35,f:ink)
  #lab(14,200,"node --test desktop/fivee-format-171.test.cjs",s:11.75,wt:550,c:white,tr:0em)
  #copy(0,241,w,[#link(<sheet>)[5쪽]처럼 문항 셋 중 둘을 고른다. examBundle이 q2, q1 순서로 두 문항을 담는지 확인한다.\ readSheetFile로 다시 열어 그림·학교 양식·조판 기준이 그대로인지 대조한다.],s:11.05)
  #rule(295,c:ink,t:0.8)
  #lab(0,310,[증상],s:10,wt:700,c:gray)
  #lab(180,310,[먼저 볼 코드와 대응 검사],s:10,wt:700,c:gray)
  #for (i,a,b,c) in (
    (0,[전환 뒤 그림을 클릭할 수 없다],[app-switch.js  ·  app-lock.js],[test-app-switch-browser.cjs]),
    (1,[닫기 직전의 발문이 사라진다],[application/draft.ts  ·  pagehide와 restoreSheet],[test-exampool-unload-save-browser.cjs]),
    (2,[문항 순서나 소속이 달라진다],[domain/exams.ts  ·  orderChanges],[test-exampool-exam-set.mjs]),
    (3,[한글에서 수식이 달라진다],[hancom-file.js  ·  forHancom],[test-hancom-file-equation.mjs]),
    (4,[옛 시험지의 그림 원본이 빠진다],[rhwp-exam-project.js  ·  parseExamProject],[test-rhwp-exam-project.mjs])
  ) {
    let y = 333+i*45
    rule(y)
    copy(0,y+18,177,a,s:10.85)
    lab(180,y+10,b,s:10.5,wt:650)
    lab(180,y+27,[tests/#c],s:9.9,wt:500,c:gray)
  }
  #rule(558)
  #section(0,579,[브라우저에서 전환 하나만 재현하기])
  #copy(0,608,w,[#link(<run>)[2쪽]의 npm ci를 마친 뒤 브라우저 엔진을 설치한다. 첫 명령은 한 번만 실행하면 된다.],s:10.9)
  #lab(0,635,[npx playwright install chromium webkit],s:10.8,wt:600,tr:0em)
  #lab(0,654,"npm run test:browser -- --only tests/test-app-switch-browser.cjs",s:10.8,wt:600,tr:0em)
  #copy(0,684,w,[출제와 조판 사이를 오갈 때 그림 화면이 잠깐 보이거나 닫은 뒤 입력이 막히는지 살핀다.],s:10.7)
  #base([10],[더 읽기   /   docs/dev/quality/testing.md  ·  docs/dev/roadmap.md  ·  DESIGN.md])
] <check>
