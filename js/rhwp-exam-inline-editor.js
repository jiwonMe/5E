import { mountHwpInlineEditor } from './generated/editors.js?v=1.7.0-four-session-integration';
export { chooseInlineCrop } from './generated/editors.js?v=1.7.0-four-session-integration';
import { renderLabeler } from './render/annotations.js?v=1.7.0-four-session-integration';
import { DEFAULT_TEXT_FONT, DEFAULT_TEXT_SIZE_MM, TEXT_FONTS } from './state.js?v=1.7.0-four-session-integration';
import { syncDraftRunsToText, setDraftWholeTextStyle } from './text-run-editing.js?v=1.7.0-four-session-integration';
import { hasLabelTypography, reconcileLabelTypography } from './ai-label-typography.js?v=1.7.0-four-session-integration';
// 11-29: 라벨 수식 입력기(작은 입력기)·저장한 기본 글꼴
import { attachFormulaInput, isFormulaInput } from './label-formula-input.js?v=1.7.0-four-session-integration';
import { getSavedLabelFont } from './font-defaults.js?v=1.7.0-four-session-integration';

import { keyLabel, snapKey } from './platform.js?v=1.7.0-four-session-integration';
import { snapAngle } from './geometry.js?v=1.7.0-four-session-integration';
import { createPointerMagnifier, svgMagnifierSample } from './tools/pointer-magnifier.js?v=1.7.0-four-session-integration';

const NS = 'http://www.w3.org/2000/svg';
const copy = value => structuredClone(value);
const el = (tag, attrs = {}) => {
  const node = document.createElementNS(NS, tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
};

// This is a projection of the original labeler objects. No document controls or
// pixels are mutated until Apply; pointer coordinates use the SVG's inverse CTM.
export class ExamInlineEditor {
  constructor(host, options) {
    this.options = options;
    this.root = document.createElement('section');
    this.root.id = 'exam-inline-editor'; this.root.hidden = true;
    this.root.setAttribute('aria-label', '그림 편집');
    host.append(this.root);
    this.updateControls = mountHwpInlineEditor(this.root, {
      fonts: TEXT_FONTS,
      applyTitle: keyLabel('같은 자리·같은 크기로 반영 (⌘Enter · 되돌리기 ⌘Z)'),
      onAction: name => void this.action(name),
    });
    this.svg = this.root.querySelector('.exam-inline-canvas');
    this.picture = this.root.querySelector('.exam-inline-picture');
    this.toolbar = this.root.querySelector('.exam-inline-toolbar');
    this.backdrop = this.root.querySelector('.exam-inline-backdrop');
    this.slot = this.root.querySelector('.exam-inline-slot');
    this.window = this.root.querySelector('.exam-inline-window');
    this.clip = this.root.querySelector('.exam-inline-clip');
    for (const field of this.root.querySelectorAll('[data-inline-field]')) {
      field.addEventListener('change', () => this.changeField(field.dataset.inlineField, field.value));
    }
    // 11-29: 내용 칸에 들어가 있는 동안만 그 아래에 작은 수식 입력기(미리보기·자주 쓰는 단추). 단추로 바꾸면 바로 반영.
    { const text=this.field('text');
      text.addEventListener('focus',()=>{ if(this.formulaInput)return;
        this.formulaInput=attachFormulaInput(text,{mode:'compact',mirror:false,host:this.window,anchor:()=>text.getBoundingClientRect(),
          preview:()=>({fontFamily:this.selectedLabel()?.fontFamily || DEFAULT_TEXT_FONT}),onChange:()=>this.changeField('text', text.value)}); });
      text.addEventListener('blur',()=>{ this.formulaInput?.destroy();this.formulaInput=null; }); }
    // 11-14 3차 39: 5E_image처럼 점을 찍거나 끝점을 끌 때 확대경(그림+라벨만 확대, 손잡이는 빼고).
    this.sceneId=`exam-inline-scene-${crypto.randomUUID()}`;
    this.magnifier=createPointerMagnifier({surface:this.svg,id:'exam-inline-magnifier',
      available:()=>this.active&&!this.session?.simple&&(!!this.mode||!!(this.drag&&this.drag.handle!=='position')),
      sample:pointer=>this.svg.querySelector(`#${this.sceneId}`)?{...svgMagnifierSample(this.svg,pointer),href:`#${this.sceneId}`}:null});
    this.svg.addEventListener('pointerdown', event => this.pointerDown(event));
    this.svg.addEventListener('pointermove', event => this.pointerMove(event));
    this.svg.addEventListener('pointerup', event => this.pointerUp(event));
    this.svg.addEventListener('pointercancel', event => this.pointerUp(event));
    this.svg.addEventListener('dblclick', event => {
      event.preventDefault(); event.stopPropagation();
      const id = event.target.closest('[data-annotation-id]')?.dataset.annotationId;
      if (id) {this.selected = id; this.render(); this.field('text').focus();this.field('text').select();}
    });
    this.root.addEventListener('keydown', event => {
      if (event.isComposing || event.keyCode === 229) return;
      if (event.key === 'Escape') {
        event.preventDefault(); event.stopImmediatePropagation();
        if (!event.repeat) { if (this.mode) {this.mode=null;this.anchor=null;this.draftPts=[];this.hover=null;this.render();} else void this.action('close'); }
        return;
      }
      // 11-14 지적 9: ⌘Enter 적용(글자 칸 안에서도), T 텍스트·⇧T 지시선·C 자르기(글자 칸 밖에서만).
      if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {event.preventDefault();event.stopPropagation();if(!event.repeat)void this.action('apply');return;}
      if (event.target.matches('input,textarea,select,[contenteditable="true"]')) return;
      if (this.mode==='leader' && (this.draftPts?.length||0)>=2 && (event.key==='Enter'||event.code==='Space')) {event.preventDefault();event.stopPropagation();this.commitPlacement();return;}
      // 11-14 2차 23: 텍스트 T, 지시선 라벨 ⇧T, 자르기 C.
      const one = !event.metaKey && !event.ctrlKey && !event.altKey && !this.session?.simple && (event.code === 'KeyT' ? (event.shiftKey ? 'add-leader' : 'add-label') : event.code === 'KeyC' && !event.shiftKey ? 'crop' : null);
      if (one && !this.button(one)?.hidden && !this.button(one)?.disabled) {event.preventDefault();event.stopPropagation();if(!event.repeat)void this.action(one);return;}
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'z') {event.preventDefault();void this.action(event.shiftKey ? 'redo' : 'undo');}
      else if (!this.session?.simple && (event.key === 'Delete' || event.key === 'Backspace')) {event.preventDefault();void this.action('delete');}
      // 간단 편집 중의 Delete·Backspace가 창 밖으로 흘러 뒤에 숨은 그림의 객체를 지우지 않게(H3)
      else if (event.key === 'Delete' || event.key === 'Backspace') event.stopPropagation();
    });
  }
  field(name) { return this.root.querySelector(`[data-inline-field="${name}"]`); }
  button(name) { return this.root.querySelector(`[data-inline-action="${name}"]`); }
  get active() { return !this.root.hidden; }
  open(session) {
    this.close();this.session = session;this.labels = copy(session.labels);this.bounds = copy(session.bounds);
    this.root.dataset.simple = String(!!session.simple);
    this.busy = false;
    this.selected = this.labels[0]?.id;this.undo = [];this.redo = [];this.mode = null;this.lastPress=null;this.root.hidden = false;
    this.position();this.render();this.liftIn();
    this.stopPosition=session.bridge.watchView(()=>this.position());
    this.resizeObserver=new ResizeObserver(()=>this.position());this.resizeObserver.observe(this.toolbar);
    this.svg.focus({preventScroll:true});
  }
  close() {
    this.magnifier?.hide();
    if (this.inPlace) { this.inPlace = null; this.renderControls(); }
    this.stopPosition?.();this.stopPosition=null;this.resizeObserver?.disconnect();
    if(this.session&&!this.root.hidden)this.settleBack();
    this.root.classList.remove('is-in');
    this.root.hidden = true;this.session = null;this.drag = null;
  }
  // 떠오르기: 종이 위 그림 자리(source)에서 창 속 큰 그림 자리로 확대되며 올라온다.
  liftIn(){
    const reduce=matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.root.classList.remove('is-in');
    const from=this.sourceRect,to=this.picture.getBoundingClientRect();
    if(!reduce&&from&&to.width>0){
      this.picture.style.transition='none';
      this.picture.style.transformOrigin='0 0';
      this.picture.style.transform=`translate(${from.x-to.left}px,${from.y-to.top}px) scale(${from.w/to.width},${from.h/to.height})`;
      void this.picture.offsetWidth;
      this.picture.style.transition='';
    }
    requestAnimationFrame(()=>{if(!this.session)return;this.root.classList.add('is-in');this.picture.style.transform='';});
  }
  // 제자리로: 창을 닫는 즉시 그림 사본이 종이 위 자리로 줄어들며 사라진다(문서는 바로 다시 쓸 수 있게).
  settleBack(){
    const reduce=matchMedia?.('(prefers-reduced-motion: reduce)').matches,from=this.picture.getBoundingClientRect(),to=this.sourceRect;
    if(reduce||!to||!from.width)return;
    const ghost=this.picture.cloneNode(true);ghost.className='exam-inline-ghost';ghost.setAttribute('aria-hidden','true');ghost.removeAttribute('id');ghost.querySelectorAll('[id]').forEach(n=>n.removeAttribute('id'));
    Object.assign(ghost.style,{position:'fixed',left:`${from.left}px`,top:`${from.top}px`,width:`${from.width}px`,height:`${from.height}px`,transform:'none',transformOrigin:'0 0',margin:'0'});
    const shade=this.backdrop.cloneNode(false);shade.classList.add('exam-inline-ghost-shade');
    (this.root.parentElement||document.body).append(shade,ghost);
    void ghost.offsetWidth;
    ghost.style.transform=`translate(${to.x-from.left}px,${to.y-from.top}px) scale(${to.w/from.width},${to.h/from.height})`;ghost.style.opacity='0.0';shade.style.opacity='0';
    setTimeout(()=>{ghost.remove();shade.remove();},420);
  }
  setBase(url) {if (!this.session) return;this.session.baseUrl = url;this.render();}
  setLabels(labels) {this.labels=copy(labels);this.undo=[];this.redo=[];this.render();}
  setBounds(bounds, url) {this.bounds = copy(bounds);this.session.bounds = copy(bounds);this.session.baseUrl = url;this.render();this.position();}
  position() {
    if (!this.session) return;
    const {bridge, ref} = this.session, geometry = bridge.figureGeometry?.(ref) || bridge.figureRect(ref);
    // 종이 위 자리(떠오르기·제자리 애니메이션과 「떠난 자리」 점선). 문서가 움직이면 따라간다.
    if (geometry) {this.sourceRect={x:geometry.x,y:geometry.y,w:geometry.w,h:geometry.h};Object.assign(this.slot.style,{left:`${geometry.x}px`,top:`${geometry.y}px`,width:`${geometry.w}px`,height:`${geometry.h}px`});this.slot.hidden=false;}
    else this.slot.hidden=true;
    // 창 속 큰 그림: 그림 비율 그대로 화면 높이의 62%까지(창 틀 자리 230px은 남김), 화면 폭에 맞게 줄인다.
    const ratio=(this.bounds?.w>0&&this.bounds?.h>0)?this.bounds.w/this.bounds.h:(geometry?geometry.w/Math.max(1,geometry.h):4/3);
    const vw=innerWidth,vh=innerHeight,maxW=Math.max(160,Math.min(vw*.7,vw-260)),maxH=Math.max(120,Math.min(vh*.62,vh-230));
    let w=maxW,h=w/ratio;if(h>maxH){h=maxH;w=h*ratio;}
    this.picture.hidden=false;
    Object.assign(this.clip.style,{left:'',top:'',width:`${Math.round(w)+56}px`,height:`${Math.round(h)+40}px`});
    Object.assign(this.picture.style,{left:'28px',top:'20px',width:`${Math.round(w)}px`,height:`${Math.round(h)}px`});
    for(const handle of this.svg.querySelectorAll('[data-inline-handle]'))handle.setAttribute('r',Math.max(.25,this.bounds.w/Math.max(1,w)*5));
  }
  point(event) {
    const point = new DOMPoint(event.clientX,event.clientY).matrixTransform(this.svg.getScreenCTM().inverse());
    return {x:point.x,y:point.y};
  }
  snapshot() {return copy(this.labels);}
  flush() {
    const field=document.activeElement,label=this.selectedLabel();
    if(!this.active || !label || !field?.matches('[data-inline-field="text"]'))return;
    const current=label.contentMode==='formula' ? label.source || label.rawSource || '' : label.text || '';
    if (field.value !== current) this.changeField('text', field.value);
  }
  remember(before = this.labels) {this.undo.push(copy(before));if(this.undo.length>100)this.undo.shift();this.redo=[];}
  publish() {
    this.options.onChange?.(this.snapshot(),copy(this.bounds));
  }
  selectedLabel() {return this.labels?.find(label => label.id === this.selected);}
  render() {
    this.renderScene();
    this.renderControls();
  }
  // 지시선 끝점을 끄는 동안은 SVG 장면만 갱신한다. 놓을 때 도구와 실행 취소 기록을 함께 갱신한다.
  renderScene() {
    const b = this.bounds;this.svg.setAttribute('viewBox',`${b.x} ${b.y} ${b.w} ${b.h}`);this.svg.setAttribute('preserveAspectRatio','none');
    const image = el('image',{href:this.session.baseUrl,x:b.x,y:b.y,width:b.w,height:b.h,preserveAspectRatio:'none'});
    this.svg.replaceChildren(image);
    const visible = this.session.layers?.filter(layer => layer.visible === false).map(layer => layer.id) || [];
    for (const label of this.labels) {
      if (visible.includes(label.layerId)) continue;
      const group = renderLabeler(label);group.dataset.annotationId=label.id;
      // A generous invisible stroke makes thin leader lines easy to select.
      for (const line of [...group.querySelectorAll('line,[data-label-leader-route]')]) {
        const hit=line.cloneNode();hit.removeAttribute('data-label-leader-route');hit.setAttribute('stroke','transparent');
        hit.setAttribute('stroke-width',Math.max(.8,b.w/this.picture.clientWidth*10));group.prepend(hit);
      }
      this.svg.append(group);
    }
    if (this.mode==='leader' && this.draftPts?.length && this.hover) {
      const pts=[...this.draftPts,this.hover],draft=renderLabeler({id:'draft',type:'labeler',p1:pts[0],p2:pts.at(-1),...(pts.length>=3?{elbow:pts[1]}:{}),text:'',labelType:'label',fontFamily:DEFAULT_TEXT_FONT,labelSize:DEFAULT_TEXT_SIZE_MM,strokeWidth:.2,strokeLevel:0});
      draft.setAttribute('opacity','.6');draft.style.pointerEvents='none';this.svg.append(draft);
    }
    if (!this.session.simple && (this.mode || this.drag)) {
      const defs=el('defs'),scene=el('g');scene.id=this.sceneId;
      for (const node of [...this.svg.children]) if (node.tagName!=='defs') scene.append(node.cloneNode(true));
      defs.append(scene);this.svg.prepend(defs);
    }
    const label=this.selectedLabel();
    if (label && !this.session.simple) {
      const radius = Math.max(.25,b.w/Math.max(1,this.picture.clientWidth)*4);
      const handles = label.leaderRoutes?.length
        ? [['p1',label.leaderRoutes[0].target],['p2',label.p2],...label.leaderRoutes.flatMap((route,index)=>[
          ...(route.attachment==='frame' ? [[`route-${index}-start-0`,route.start]] : []),
          ...(index ? [[`route-${index}-target-0`,route.target]] : []),
          ...route.controls.map((point,control)=>[`route-${index}-control-${control}`,point]),
        ])]
        : [['p1',label.p1],['p2',label.p2],['elbow',label.elbow],['p3',label.p3],...(label.extraAnchors || []).map((p,i)=>[`extra-${i}`,p])];
      for (const [name,point] of handles) {
        if (!point || (name==='p1' && !label.leaderRoutes?.length && point.x===label.p2.x && point.y===label.p2.y)) continue;
        // The caption and its drag handle share the same source-space anchor.
        // pointerDown also supports double-click editing through this handle.
        const handle=el('circle',{cx:point.x,cy:point.y,r:radius,fill:'#fff',stroke:'#6ba4f8','stroke-width':1.5,'vector-effect':'non-scaling-stroke'});
        handle.dataset.inlineHandle=name;handle.dataset.annotationId=label.id;this.svg.append(handle);
      }
    }
  }
  renderControls() {
    const label = this.selectedLabel();
    this.updateControls({
      busy: this.busy,
      graph: this.session.graph,
      restored: this.session.restored,
      recovery: this.session.recovery,
      canUndo: !!this.undo.length,
      canRedo: !!this.redo.length,
      mode: this.mode,
      points: this.draftPts?.length,
      inPlace: this.inPlace,
      label: label && {
        text: label.contentMode === 'formula' ? label.source || label.rawSource || '' : label.text || '',
        font: label.fontFamily || DEFAULT_TEXT_FONT,
        size: Number(((label.labelSize || DEFAULT_TEXT_SIZE_MM) * 72 / 25.4).toFixed(1)),
        stroke: label.strokeWidth || .2,
        routed: !!label.leaderRoutes?.length,
      },
    });
  }
  changeField(name, value) {
    const label=this.selectedLabel();if(!label)return;
    this.remember();
    if(name==='text') {
      if(hasLabelTypography(label)) {
        Object.assign(label,reconcileLabelTypography(label,value));
        if(label.labelScriptStyles===undefined)delete label.labelScriptStyles;
        label.labelStyleText=value;
      }
      // 11-29: 한글 수식·LaTeX으로 치면 수식으로 그린다(formula.js가 섞인 문법을 읽는다).
      if(label.contentMode!=='formula' && !hasLabelTypography(label) && isFormulaInput(value)) {label.contentMode='formula';delete label.textRuns;}
      if(label.contentMode==='formula') {label.source=value;label.rawSource=value;label.text=value;}
      else {
        if(label.textRuns?.length){const draft={...label,fontSize:label.labelSize || DEFAULT_TEXT_SIZE_MM};syncDraftRunsToText(draft,value);label.textRuns=draft.textRuns;}
        label.text=value;
      }
    } else if(name==='font' || name==='size') {
      const size=name==='size' ? Math.max(2,Math.min(200,Number(value)||10))*25.4/72 : label.labelSize || DEFAULT_TEXT_SIZE_MM;
      const family=name==='font' ? value : label.fontFamily || DEFAULT_TEXT_FONT;
      if(label.textRuns?.length) {
        const draft={...label,fontSize:label.labelSize || DEFAULT_TEXT_SIZE_MM};
        setDraftWholeTextStyle(draft,{fontFamily:family,fontSize:size,fontWeight:label.fontWeight || 'normal',italic:label.italic===true,letterSpacing:label.letterSpacing});
        label.textRuns=draft.textRuns;
      }
      label.fontFamily=family;label.labelSize=size;
      if(name==='font' && hasLabelTypography(label))label.labelFontOverride=true;
    }
    else if(name==='stroke')label.strokeWidth=Math.max(.05,Math.min(5,Number(value)||.2));
    this.render();this.publish();
  }
  pointerDown(event) {
    if(event.button!==0 || this.busy)return;event.preventDefault();this.svg.focus({preventScroll:true});
    const point=this.point(event);
    if(this.mode) {
      // 11-14 2차 24: 5E_image와 같은 순서 — 지시선은 가리킬 곳 → (꺾일 곳) → 글자 자리, 두 점부터 Enter·Space로 끝냄. 끝나면 그 자리에서 바로 글자를 쓴다.
      if(this.mode==='leader'){const prev=this.draftPts?.at(-1);const pt=prev&&snapKey(event)?snapAngle(prev,point):point;this.draftPts=[...(this.draftPts||[]),pt];this.anchor=this.draftPts[0];if(this.draftPts.length<3){this.render();return;}}
      this.commitPlacement(point);return;
    }
    const target=event.target.closest('[data-annotation-id]');
    if(!target) {this.selected=null;this.render();return;}
    this.selected=target.dataset.annotationId;
    const now=performance.now(),previous=this.lastPress;
    // SVG projections can be replaced between presses. Recognize the object
    // identity instead of requiring the browser to retain the same DOM node.
    if(previous?.id===this.selected && now-previous.time<450 && Math.hypot(event.clientX-previous.x,event.clientY-previous.y)<5) {
      this.lastPress=null;this.drag=null;this.render();this.field('text').focus();this.field('text').select();return;
    }
    this.lastPress={id:this.selected,time:now,x:event.clientX,y:event.clientY};
    if (this.session.simple) {this.render();return;}
    this.drag={pointerId:event.pointerId,start:point,before:this.snapshot(),handle:target.dataset.inlineHandle || 'p2'};
    this.svg.setPointerCapture(event.pointerId);this.render();
  }
  commitPlacement(last=null){
    const pts=this.mode==='leader'?[...(this.draftPts||[])]:[last];if(!pts.length||!pts.at(-1))return;
    this.remember();
    const p1=copy(pts[0]),p2=copy(pts.at(-1)),elbow=pts.length>=3?copy(pts[1]):null;
    const label={id:`label_${crypto.randomUUID()}`,type:'labeler',p1:this.mode==='leader'?p1:copy(p2),p2,...(elbow?{elbow}:{}),text:'',labelType:'label',fontFamily:getSavedLabelFont() || DEFAULT_TEXT_FONT,labelSize:DEFAULT_TEXT_SIZE_MM,strokeWidth:.2,strokeLevel:0,layerId:this.session.layerId || 1,order:Math.max(0,...this.labels.map(l=>l.order || 0))+1,locked:false};
    this.labels.push(label);this.selected=label.id;this.mode=null;this.anchor=null;this.draftPts=[];this.hover=null;this.render();this.openInPlace(label);
  }
  // 그림 위 그 자리에서 글자 쓰기(5E_image 라벨 편집과 같은 느낌). Enter 끝, ⇧Enter 줄바꿈, Esc 그만두기 — 비어 있으면 그 라벨을 지운다.
  openInPlace(label) {
    const ctm = this.svg.getScreenCTM();
    if (!ctm) return;
    const at = new DOMPoint(label.p2.x, label.p2.y).matrixTransform(ctm);
    this.inPlace = {
      x: at.x, y: at.y, size: Math.max(11, (label.labelSize || DEFAULT_TEXT_SIZE_MM) * ctm.a * .95),
      finish: value => {
        if (!this.inPlace) return;
        this.inPlace = null;
        if (!value) {
          this.labels = this.labels.filter(item => item.id !== label.id);
          this.selected = null;
          this.undo.pop();
          this.render();
          this.publish();
          return;
        }
        this.selected = label.id;
        this.changeField('text', value);
        this.svg.focus({ preventScroll: true });
      },
    };
    this.renderControls();
  }
  pointerMove(event) {
    if(this.mode==='leader'&&this.draftPts?.length&&!this.drag){const p=this.point(event),prev=this.draftPts.at(-1);this.hover=snapKey(event)?snapAngle(prev,p):p;this.renderScene();this.magnifier?.move({x:event.clientX,y:event.clientY});return;}
    if(this.busy || !this.drag || event.pointerId!==this.drag.pointerId)return;
    const point=this.point(event),label=this.selectedLabel(),before=this.drag.before.find(l=>l.id===label.id),name=this.drag.handle;
    const dx=point.x-this.drag.start.x,dy=point.y-this.drag.start.y;
    if(Math.hypot(dx,dy)>this.bounds.w/Math.max(1,this.picture.clientWidth)*3)this.lastPress=null;
    if (before.leaderRoutes?.length) {
      label.leaderRoutes=copy(before.leaderRoutes);
      const routeHandle=/^route-(\d+)-(start|target|control)-(\d+)$/.exec(name);
      if (routeHandle) {
        const route=label.leaderRoutes[Number(routeHandle[1])];
        const point=routeHandle[2]==='control' ? route?.controls[Number(routeHandle[3])] : route?.[routeHandle[2]];
        if (!point) return;
        point.x+=dx;point.y+=dy;
      } else if (name==='p1') {
        label.leaderRoutes[0].target={x:before.leaderRoutes[0].target.x+dx,y:before.leaderRoutes[0].target.y+dy};
      } else if (name==='p2') {
        label.p2={x:before.p2.x+dx,y:before.p2.y+dy};
        for (const route of label.leaderRoutes) if (route.attachment==='label') {route.start.x+=dx;route.start.y+=dy;}
      }
      label.p1=copy(label.leaderRoutes[0].target);
      this.renderScene();return;
    }
    const key=name.startsWith('extra-') ? null : name;
    const p=key ? before[key] : before.extraAnchors[Number(name.slice(6))];
    if (!p) return;
    let moved={x:p.x+dx,y:p.y+dy};
    // ⌃(맥)/Ctrl: 이웃 점을 기준으로 15° 단위로 끊어 맞춤(5E_image와 같은 규칙).
    if (key && snapKey(event)) {const other=key==='p1'?(before.elbow||before.p2):key==='p2'?(before.elbow||before.p1):key==='elbow'?before.p1:null;if(other&&!(other.x===p.x&&other.y===p.y))moved=snapAngle(other,moved);}
    if (key) label[key]=moved;else label.extraAnchors[Number(name.slice(6))]=moved;
    if(name==='p2' && before.p1.x===before.p2.x && before.p1.y===before.p2.y)label.p1=copy(moved);
    this.renderScene();
  }
  pointerUp(event) {
    if(!this.drag || event.pointerId!==this.drag.pointerId)return;
    if(JSON.stringify(this.drag.before)!==JSON.stringify(this.labels)) {this.remember(this.drag.before);this.publish();}
    this.drag=null;this.render();
  }
  async action(name) {
    if (!this.active || this.busy) return;
    if(name==='add-label' || name==='add-leader') {this.mode=name==='add-label' ? 'label' : 'leader';this.anchor=null;this.draftPts=[];this.hover=null;this.render();this.svg.focus();return;}
    if(name==='delete') {if(!this.selected)return;this.remember();this.lastDeleted=this.selected;this.labels=this.labels.filter(l=>l.id!==this.selected);this.selected=null;this.render();this.publish();return;}
    if(name==='elbow') {const l=this.selectedLabel();if(!l)return;this.remember();if(l.elbow)delete l.elbow;else l.elbow={x:l.p1.x,y:l.p2.y};this.render();this.publish();return;}
    if(name==='undo' || name==='redo') {const from=name==='undo'?this.undo:this.redo,to=name==='undo'?this.redo:this.undo;if(!from.length)return;to.push(this.snapshot());this.labels=from.pop();
      // 지운 라벨을 되돌리면 다시 골라 둔다(글자 칸이 비지 않게).
      if(!this.labels.some(l=>l.id===this.selected))this.selected=this.labels.some(l=>l.id===this.lastDeleted)?this.lastDeleted:this.labels[0]?.id;this.render();this.publish();return;}
    this.flush();this.busy=true;
    this.renderControls();
    try {await this.options.onAction(name);} catch(error) {this.options.onError?.(error);}
    finally { this.busy = false; if (this.active) this.render(); }
  }
}
