import { boxRenderers } from './elements'
import { imageRenderers } from './images'
import { WAVY_DEFAULTS } from './line-geometry'
import { lineRenderers } from './lines'
import type { ShapePorts } from './model'
import { pathRenderers } from './paths'

export function createShapeRenderer(ports: ShapePorts) {
  return {
    WAVY_DEFAULTS,
    ...boxRenderers(ports),
    ...lineRenderers(ports),
    ...pathRenderers(ports),
    ...imageRenderers(ports),
  }
}
