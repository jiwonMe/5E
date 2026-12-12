import { createFontCache, type ExportFont } from './fonts'
import { exportRegion } from './geometry'
import { insertPngPhys, pngBlobWithDpi } from './png'
import { createRasterOutput } from './raster'
import { createVectorOutput, svgBlob, type DrawingPorts } from './svg'

export { isExportHidden } from './geometry'

export function createSvgExporter(ports: DrawingPorts & { fonts?: readonly ExportFont[] }) {
  const fonts = createFontCache(ports.fonts ?? [])
  const vector = createVectorOutput(ports, fonts.css)
  return {
    ...vector,
    ensureEmbeddedFonts: fonts.ensureEmbeddedFonts,
    rasterizeExportCanvas: createRasterOutput(ports.owner, vector.buildExportSvg),
    exportRegion, svgBlob, insertPngPhys, pngBlobWithDpi,
  }
}
