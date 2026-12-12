import type { Plane } from './model'
import type { GraphContext } from './marks'
import { graphAnnotations } from './annotations'
import { projectPlane, drawAxes, drawGrid } from './frame'
import { drawTicks } from './ticks'
import { drawTitles } from './titles'

export function createPlaneRenderer(context: GraphContext) {
  const drawAnnotations = graphAnnotations(context)
  return function renderCoordplane(obj: Plane) {
    const frame = projectPlane(context, obj)
    drawGrid(context, frame)
    const axes = drawAxes(context, frame)
    const ticks = drawTicks(context, frame)
    const nameSize = drawTitles(context, frame, axes, ticks)
    return drawAnnotations({ ...frame, nameSize, tIn: ticks.tIn, tickSw: ticks.tickSw })
  }
}
