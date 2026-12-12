import { nativeCall, runSync } from '../../shared/application/effect'
import * as Effect from 'effect/Effect'
import { geometry } from './geometry'
import { drawDraft } from './draft'
import { drawGuides, previews } from './guides'
import { hitTwin } from './hit'
import { imageCache } from './images'
import {
  layerHidden,
  svg,
  tracingImage,
  type ScenePorts,
  type SceneState,
  type Item,
  type Paint,
} from './model'
import { paperLayer } from './Paper'
import { selection } from './selection'

export const objectPainter =
  (p: ScenePorts): Paint =>
  (source, objects = []) => {
    const obj = p.resolveObjectStyle(source)
    if (!Object.hasOwn(p.paint, obj.type)) return null
    if (p.isText(obj) && p.hasLabelTypography(obj)) return p.renderNativeLabelTypography(obj)
    if (obj.type === 'funcgraph')
      return p.paint.funcgraph(
        obj,
        objects.find((o) => o.id === obj.planeId && o.type === 'coordplane'),
      )
    return p.paint[obj.type](obj)
  }

// 칠할 도형과 클릭을 받을 투명 도형은 항상 붙여서 넣는다.
// 편집 중인 라벨은 원래 글자를 감추고 지시선만 남긴다.
function paintObjects(state: SceneState, out: DocumentFragment, zoom: number, paint: Paint, p: ScenePorts) {
  const editing = state.draftText?.editingId
  for (const obj of p.zOrderObjects(state.objects)) {
    if (editing && obj.id === editing) {
      if (obj.type === 'labeler') out.appendChild(p.renderLabeler(obj, { leadersOnly: true }))
      continue
    }
    if ((state.editingFormulaId && obj.id === state.editingFormulaId) || layerHidden(state, obj)) continue
    const el = paint(obj, state.objects)
    if (!el) continue
    const active = (obj.layerId ?? 1) === state.activeLayerId
    if (obj.delayedCut === true) el.setAttribute('opacity', '0')
    else if (!active) el.setAttribute('opacity', '0.5')
    const interactive = active && !tracingImage(obj)
    if (!interactive) el.setAttribute('pointer-events', 'none')
    out.appendChild(el)
    if (p.isBlockedImage(obj)) out.appendChild(p.blockedImageMark(obj, zoom))
    const twin = interactive && hitTwin(obj, zoom, p)
    if (twin) {
      el.setAttribute('pointer-events', 'none')
      out.appendChild(twin)
    }
  }
  if (state.imageEditSession) {
    const image = p.renderImage({ ...state.imageEditSession, id: p.IMAGE_EDIT_SESSION_ID, opacity: 1 })
    if (image) {
      image.dataset.ui = 'image-edit-session'
      out.appendChild(image)
    }
  }
}

// 파일을 여는 도중 그리기에 실패하면 호출자가 원래 오류를 받아 이전 문서를 복원한다.
// 효과를 동기로 실행해 저장소 알림 뒤 곧바로 getBBox와 DOM을 읽을 수 있게 한다.
export function createSceneRenderer(p: ScenePorts) {
  const overlay = previews()
  const cache = imageCache()
  const renderObject = objectPainter(p)
  let paper: ReturnType<typeof paperLayer> | undefined
  function draw(scene: SVGGElement, state: SceneState) {
    return Effect.gen(function* () {
      // 자식 노드를 바꾸기 전에 배율을 한 번만 읽는다.
      const { scale, zoom, built } = yield* nativeCall(() => {
        const scale = p.selectionScaleForSvg(scene.ownerSVGElement, state.viewBox)
        const zoom = p.getZoom()
        cache.begin(state)
        const built = document.createDocumentFragment()
        const defs = built.appendChild(svg('defs'))
        for (const object of state.objects) {
          const pattern = p.makeFillPattern(object)
          if (pattern) defs.appendChild(pattern)
        }
        paper ??= paperLayer()
        paper.append(state, scene, built, defs)
        return { scale, zoom, built }
      })
      yield* Effect.acquireUseRelease(
        nativeCall(() => p.setImageHrefResolver(cache.resolve)),
        () => nativeCall(() => paintObjects(state, built, zoom, renderObject, p)),
        () => Effect.sync(() => p.setImageHrefResolver(null)),
      )
      yield* nativeCall(() => {
        scene.replaceChildren(built)
        drawGuides(state, scene)
        selection(state, scene, zoom, scale, p)
        overlay.append(scene, zoom)
        drawDraft(state, scene, scale, renderObject, p)
      })
    })
  }
  function render(state: SceneState) {
    const scene = document.querySelector<SVGGElement>('#scene')
    if (!scene) return
    const task = Effect.acquireUseRelease(
      nativeCall(() => p.suspendSceneMirrors()),
      () => draw(scene, state),
      (resume) => Effect.sync(resume),
    )
    runSync(task)
  }
  function dispose() {
    cache.clear()
    const old = paper
    paper = undefined
    // 바깥 React 트리의 정리 도중 안쪽 루트를 해제하지 않는다.
    if (old) queueMicrotask(old.dispose)
    overlay.setSnapPreview(null)
    overlay.setSmartGuides([])
  }
  return {
    render,
    renderObject,
    dispose,
    singleObjBBox: (o: Item, scene: SVGGElement) => geometry(p, scene).single(o),
    setSnapPreview: overlay.setSnapPreview,
    setSmartGuides: overlay.setSmartGuides,
  }
}
