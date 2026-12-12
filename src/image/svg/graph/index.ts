import { graphMarks, markerRadius } from './marks'
import type { GraphPorts } from './model'
import { createPlaneRenderer } from './plane'
import { createSeriesRenderer } from './series'
import { smoothSamplePts, catmullRomHandles, bezierSamplePts } from './curves'

export function createGraphRenderer(ports: GraphPorts, owner: () => Document = () => document) {
  const context = graphMarks(ports, owner)
  return {
    renderCoordplane: createPlaneRenderer(context),
    renderFuncgraph: createSeriesRenderer(context),
    smoothSamplePts,
    catmullRomHandles,
    bezierSamplePts,
    markerRadius,
  }
}
