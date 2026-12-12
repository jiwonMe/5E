import { resizeRegion, sourceDelta, regionGeometry, validatePictureLayout, validRegion } from './rhwp-exam-region.js?v=1.7.0-four-session-integration';
import { mountHwpPictureSettings, mountHwpPictureRegion } from './generated/editors.js?v=1.7.0-four-session-integration';

export class PictureSettings {
  constructor(host, { onApply, onError } = {}) {
    this.session = 0;
    this.busy = false;
    this.root = document.createElement('form');
    this.root.className = 'exam-picture-settings';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-label', '그림 설정');
    host.append(this.root);
    this.render = mountHwpPictureSettings(this.root, {
      onClose: () => this.close(),
      onApply: async value => {
        const session = this.session;
        try {
          validatePictureLayout(value);
          const applied = await onApply?.(structuredClone(value), this.context);
          if (applied !== false && this.session === session) this.close();
        } catch (error) { onError?.(error); }
      },
    });
    this.root.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); this.close(); }
      if (e.key !== 'Tab') return;
      const items = [...this.root.querySelectorAll('button,input,select,summary')].filter(x => !x.disabled && x.getClientRects().length);
      const first = items[0], last = items.at(-1);
      if (e.shiftKey && e.target === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && e.target === last) { e.preventDefault(); first.focus(); }
    });
  }
  open(value, anchor, context = {}) {
    this.session++;
    this.value = structuredClone(value);
    this.context = context;
    this.returnFocus = document.activeElement;
    this.root.hidden = false;
    this.refresh();
    const r = anchor.getBoundingClientRect();
    this.root.style.left = Math.max(8, Math.min(r.right - this.root.offsetWidth, innerWidth - this.root.offsetWidth - 8)) + 'px';
    this.root.style.top = Math.max(8, Math.min(r.bottom + 6, innerHeight - this.root.offsetHeight - 8)) + 'px';
    this.root.querySelector('[data-layout]').focus({ preventScroll: true });
  }
  setBusy(value) {
    this.busy = value;
    if (!this.root.hidden) this.refresh();
  }
  refresh() {
    this.render({ value: this.value, inlineAlignment: this.context.inlineAlignment !== false, busy: this.busy, session: this.session });
  }
  close() {
    const wasOpen = !this.root.hidden;
    this.root.hidden = true;
    if (wasOpen && this.returnFocus?.isConnected) this.returnFocus.focus({ preventScroll: true });
  }
}

// 원본 편집에서만 보낼 영역을 조절한다. 문서 쪽은 한글이 그리는 선택 테두리 위에 도구만 올린다.
export class ExamRegionSurface {
  constructor(host, { source = false, externalToolbar = false, onChange, onSettings, onUndo, onError, onFit, onModify } = {}) {
    Object.assign(this, { source, onChange, onError });
    this.root = document.createElement('section');
    this.root.id = source ? 'exam-source-region' : 'exam-picture-controls';
    this.root.className = 'exam-region-surface';
    this.root.hidden = true;
    host.append(this.root);
    this.render = mountHwpPictureRegion(this.root, {
      source, externalToolbar, onSettings, onFit, onModify,
      onStart: (dir, e) => {
        if (!this.session?.bounds) return;
        e.preventDefault(); e.stopPropagation();
        this.drag = {
          before: structuredClone(this.session.bounds), geometry: structuredClone(this.geometry),
          x: e.clientX, y: e.clientY, dir,
        };
        e.currentTarget.setPointerCapture(e.pointerId);
      },
      onMove: e => {
        const d = this.drag;
        if (!d) return;
        try {
          const delta = sourceDelta(e.clientX - d.x, e.clientY - d.y, d.geometry, d.before);
          d.preview = resizeRegion(d.before, d.dir, delta, { maximumWidth: this.session.maximumWidth });
          this.paint(d.preview);
        } catch (error) { onError?.(error); }
      },
      onEnd: () => {
        if (!this.drag) return;
        const { before, preview } = this.drag;
        this.cancelDrag();
        if (preview && JSON.stringify(preview) !== JSON.stringify(before)) void this.commit(preview);
      },
      onCancel: () => this.cancelDrag(),
    });
    this.state = { fit: 'width', busy: false, adjustable: false };
    this.render(this.state);
    this.frame = this.root.querySelector('.exam-region-frame');
    this.heading = this.root.querySelector('.exam-region-heading');
    this.root.addEventListener('keydown', e => {
      e.stopPropagation();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); onUndo?.(e.shiftKey); return; }
      if (e.key === 'Escape') { this.cancelDrag(); return; }
      const dir = e.target.dataset.regionHandle;
      if (!dir || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const step = e.shiftKey ? 2 : 0.5;
      const delta = {
        x: e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0,
        y: e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0,
      };
      void this.commit(resizeRegion(this.session.bounds, dir, delta, { maximumWidth: this.session.maximumWidth }));
    });
  }
  cancelDrag() {
    if (!this.drag) return;
    this.drag = null;
    if (this.session) this.paint(this.session.bounds);
  }
  update(next) {
    if (Object.entries(next).every(([key, value]) => value === this.state[key])) return;
    this.state = { ...this.state, ...next };
    this.render(this.state);
  }
  setBusy(busy) { this.update({ busy }); }
  setFitMode(fit) { this.update({ fit: ['height', 'free'].includes(fit) ? fit : 'width' }); }
  async commit(next) {
    try { validRegion(next); await this.onChange?.(structuredClone(next)); }
    catch (error) { this.onError?.(error); }
    finally { if (this.session) this.paint(this.session.bounds); }
  }
  show(session) {
    this.session = session;
    this.root.hidden = false;
    this.update({ name: session.name, adjustable: !!session.bounds });
    this.position();
  }
  hide() { this.root.hidden = true; this.session = null; this.drag = null; }
  // 문서 확대·스크롤과 드래그의 프레임마다 도구 배치만 다시 계산한다.
  position(){if(!this.session||this.drag)return;this.geometry=this.session.geometry();if(!this.geometry){this.root.hidden=true;return;}this.root.hidden=false;this.paint(this.session.bounds);}
  paint(bounds){
    const g=this.geometry;if(!g)return;
    const b=this.session.bounds;
    const p=b&&bounds?regionGeometry(b,bounds,{sourceFrame:true,width:g.w,height:g.h,horzOffset:g.x,vertOffset:g.y,rotationAngle:g.rotation,horzFlip:g.flipH,vertFlip:g.flipV,treatAsChar:false}):{sourceFrame:true,width:g.w,height:g.h,horzOffset:g.x,vertOffset:g.y};
    const v=this.session.viewport?.()||{x:0,y:0,w:innerWidth,h:innerHeight};
    Object.assign(this.root.querySelector('.exam-region-clip').style,{left:`${v.x}px`,top:`${v.y}px`,width:`${v.w}px`,height:`${v.h}px`});
    Object.assign(this.frame.style,{left:`${p.horzOffset-v.x}px`,top:`${p.vertOffset-v.y}px`,width:`${p.width}px`,height:`${p.height}px`,transform:`rotate(${g.rotation||0}deg) scale(${g.flipH?-1:1},${g.flipV?-1:1})`});
    const a=(g.rotation||0)*Math.PI/180,w=Math.abs(Math.cos(a))*p.width+Math.abs(Math.sin(a))*p.height,h=Math.abs(Math.sin(a))*p.width+Math.abs(Math.cos(a))*p.height;
    const x=p.horzOffset+(p.width-w)/2,y=p.vertOffset+(p.height-h)/2;
    this.heading.hidden=false;let top;
    if(!this.source){
      // 11-06 시안 A1·A1′: 단추 줄의 오른쪽 끝 = 그림 오른쪽 끝, 그림 윗변 4px 위. 좁은 그림(가운데 회전점과 부딪침)이거나
      // 위에 자리가 없으면 그림 아랫변 4px 아래(오른쪽 끝 맞춤). 그림 밖으로 튀어나오지 않는다.
      const bw=this.heading.offsetWidth,bh=this.heading.offsetHeight,right=x+w,above=y-4-bh;
      const narrow=right-bw<x+w/2+10,below=narrow||above<v.y+2;
      top=below?y+h+4:above;this.heading.dataset.place=below?'below':'above';
      Object.assign(this.heading.style,{left:`${Math.max(v.x+4,Math.min(right-bw,v.x+v.w-bw-4))}px`,top:`${top}px`,width:''});
    }else{
      const width=Math.min(Math.max(w,300),v.w-16);top=Math.max(8,(g.headingBottom??y)-this.heading.offsetHeight-8);
      Object.assign(this.heading.style,{left:`${Math.max(v.x+8,Math.min(x,v.x+v.w-width-8))}px`,top:`${top}px`,width:`${width}px`});
    }
    this.frame.dataset.passive=String(!this.session.bounds);
    const offscreen=x+w<v.x||x>v.x+v.w||y+h<v.y||y>v.y+v.h;
    this.frame.hidden=!this.source||offscreen;
    this.heading.hidden=offscreen||(this.source&&top+this.heading.offsetHeight>y);
  }
}
