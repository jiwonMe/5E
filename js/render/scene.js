// 앱의 기존 도형·측정 함수를 장면에 연결한다. 편집·내보내기·미리보기는 같은 그리기 함수를 쓴다.
import { createSceneRenderer } from "../generated/editors.js?v=1.7.0-four-session-integration";
import { leaderRoutePoints } from '../ai-label-leaders.js?v=1.7.0-four-session-integration';
import { isBlockedImage, blockedImageMark } from "./blocked-image-marks.js?v=1.7.0-four-session-integration";
import "../outside-image-notice.js?v=1.7.0-four-session-integration";
import { deriveLabelLeaderGeometry } from '../label-leader-geometry.js?v=1.7.0-four-session-integration';
import { getZoom, getRenderScale } from "../viewport.js?v=1.7.0-four-session-integration";
import { rotPt, catmullRomPath } from "./core.js?v=1.7.0-four-session-integration";
import { renderText } from "./labels.js?v=1.7.0-four-session-integration";
import { hasLabelTypography, measureLabelTypography, renderNativeLabelTypography, nativeLabelBounds } from "../ai-label-typography.js?v=1.7.0-four-session-integration";
import { makeFillPattern } from "./fill.js?v=1.7.0-four-session-integration";
import { suspendSceneMirrors } from "./scene-mirrors.js?v=1.7.0-four-session-integration";
import {
  renderRect,
  renderEllipse,
  renderTriangle,
  renderLine,
  renderPolyline,
  renderCurve,
  renderImage,
  renderSvgAsset,
  setImageHrefResolver,
} from "./shapes.js?v=1.7.0-four-session-integration";
import { renderAxes, renderAngleArc, renderRightAngle, renderLabeler } from "./annotations.js?v=1.7.0-four-session-integration";
import { labelerTargetDots } from "../labeler-target.js?v=1.7.0-four-session-integration";
import { renderCoordplane, renderFuncgraph } from "./coordplane.js?v=1.7.0-four-session-integration";
import { renderCircuit } from "./circuit.js?v=1.7.0-four-session-integration";
import { renderOptics, renderApparatus } from "./optics-apparatus.js?v=1.7.0-four-session-integration";
import { renderOpticalBenchHandles } from "./optical-bench.js?v=1.7.0-four-session-integration";
import { isLabApparatus, labBBox, labWorldPoint } from "../lab-apparatus.js?v=1.7.0-four-session-integration";
import { renderLabApparatusHandles } from "./lab-apparatus.js?v=1.7.0-four-session-integration";
import { isOpticalBench } from "../optical-bench.js?v=1.7.0-four-session-integration";
import { renderPendulum, pendulumBBox } from "./pendulum.js?v=1.7.0-four-session-integration";
import { renderSpring, springBBox } from "./spring.js?v=1.7.0-four-session-integration";
import { renderChargeField, chargeFieldBBox, renderFieldLines, fieldLinesBBox } from "./field.js?v=1.7.0-four-session-integration";
import { renderStandingWave, standingWaveBBox } from "./standing-wave.js?v=1.7.0-four-session-integration";
import { renderGauge } from "./gauge.js?v=1.7.0-four-session-integration";
import { renderSolid3d } from "./solid3d.js?v=1.7.0-four-session-integration";
import { renderParabola, parabolaBBox } from "./parabola.js?v=1.7.0-four-session-integration";
import { renderGroundArc, groundArcBBox } from "./groundarc.js?v=1.7.0-four-session-integration";
import { renderBrace, braceBBox } from "./brace.js?v=1.7.0-four-session-integration";
import { renderChromosome, chromosomeBBox } from "./chromosome.js?v=1.7.0-four-session-integration";
import { renderBilayer, bilayerBBox } from "./bilayer.js?v=1.7.0-four-session-integration";
import { renderNeuron, neuronBBox } from "./neuron.js?v=1.7.0-four-session-integration";
import { renderLegend, legendBBox } from "./legend.js?v=1.7.0-four-session-integration";
import { renderPedigree, pedigreeBBox } from "./pedigree.js?v=1.7.0-four-session-integration";
import { renderVessel } from "./vessel.js?v=1.7.0-four-session-integration";
import { renderChemModel } from "./chemmodel.js?v=1.7.0-four-session-integration";
import { renderParticleBox } from "./particlebox.js?v=1.7.0-four-session-integration";
import { renderOrbital } from "./orbital.js?v=1.7.0-four-session-integration";
import { renderBondGroup } from "./bondgroup.js?v=1.7.0-four-session-integration";
import { renderChemChart } from "./chemchart.js?v=1.7.0-four-session-integration";
import { renderAxisBreak } from "./axisbreak.js?v=1.7.0-four-session-integration";
import { renderBubble } from "./bubble.js?v=1.7.0-four-session-integration";
import { renderChemGraph } from "./chemgraph.js?v=1.7.0-four-session-integration";
import { renderElectrode } from "./electrode.js?v=1.7.0-four-session-integration";
import { renderPeriodic } from "./periodic.js?v=1.7.0-four-session-integration";
import { DEFAULT_TEXT_SIZE_MM, scaleBBoxForWidth } from "../state.js?v=1.7.0-four-session-integration";
import { SIZE_TYPES, TEXT_MEASURED_TYPES, POINT_ARRAY_TYPES, ENDPOINT_HANDLE_TYPES,
         zOrderObjects } from "../object-types.js?v=1.7.0-four-session-integration";
import { resolveObjectStyle } from "../style-mode.js?v=1.7.0-four-session-integration";
import { renderFormula } from "../formula.js?v=1.7.0-four-session-integration";
import { IMAGE_EDIT_SESSION_ID } from "../image-cutout.js?v=1.7.0-four-session-integration";
import {
  SELECTION_COLOR,
  GROUP_SELECTION_COLOR,
  SELECTION_DASH_PX,
  SELECTION_HANDLE_COUNT,
  SELECTION_STROKE_PX,
  selectionScaleForSvg,
  selectionVisualMetrics,
} from "../selection-visuals.js?v=1.7.0-four-session-integration";

const engine = createSceneRenderer({
  paint: {
    rect: renderRect,
    ellipse: renderEllipse,
    triangle: renderTriangle,
    line: renderLine,
    polyline: renderPolyline,
    curve: renderCurve,
    text: renderText,
    formula: renderFormula,
    image: renderImage,
    svgAsset: renderSvgAsset,
    axes: renderAxes,
    coordplane: renderCoordplane,
    funcgraph: renderFuncgraph,
    anglearc: renderAngleArc,
    rightangle: renderRightAngle,
    labeler: renderLabeler,
    circuit: renderCircuit,
    optics: renderOptics,
    apparatus: renderApparatus,
    pendulum: renderPendulum,
    spring: renderSpring,
    chargefield: renderChargeField,
    fieldlines: renderFieldLines,
    standingwave: renderStandingWave,
    gauge: renderGauge,
    solid3d: renderSolid3d,
    parabola: renderParabola,
    groundarc: renderGroundArc,
    brace: renderBrace,
    chromosome: renderChromosome,
    bilayer: renderBilayer,
    neuron: renderNeuron,
    legend: renderLegend,
    pedigree: renderPedigree,
    vessel: renderVessel,
    chemmodel: renderChemModel,
    particlebox: renderParticleBox,
    orbital: renderOrbital,
    bondgroup: renderBondGroup,
    chemchart: renderChemChart,
    axisbreak: renderAxisBreak,
    bubble: renderBubble,
    chemgraph: renderChemGraph,
    electrode: renderElectrode,
    periodic: renderPeriodic,
  },
  geometry: {
    pendulum: pendulumBBox,
    spring: springBBox,
    chargefield: chargeFieldBBox,
    fieldlines: fieldLinesBBox,
    standingwave: standingWaveBBox,
    parabola: parabolaBBox,
    groundarc: groundArcBBox,
    brace: braceBBox,
    chromosome: chromosomeBBox,
    bilayer: bilayerBBox,
    neuron: neuronBBox,
    legend: legendBBox,
    pedigree: pedigreeBBox,
  },
  isSized: o => SIZE_TYPES.has(o.type),
  hasEndpoints: o => ENDPOINT_HANDLE_TYPES.has(o.type),
  hasPoints: o => POINT_ARRAY_TYPES.has(o.type),
  isText: o => TEXT_MEASURED_TYPES.has(o.type),
  zOrderObjects, resolveObjectStyle, isLabApparatus, isOpticalBench, labBBox, labWorldPoint,
  rotPt, catmullRomPath, labelerTargetDots, deriveLabelLeaderGeometry, leaderRoutePoints,
  scaleBBoxForWidth, measureLabelTypography, hasLabelTypography, nativeLabelBounds,
  renderNativeLabelTypography, renderLabeler, renderLabApparatusHandles, renderOpticalBenchHandles,
  renderText, renderImage, isBlockedImage, blockedImageMark, setImageHrefResolver,
  suspendSceneMirrors, getZoom, getRenderScale, selectionScaleForSvg, selectionVisualMetrics, makeFillPattern,
  IMAGE_EDIT_SESSION_ID, DEFAULT_TEXT_SIZE_MM, SELECTION_COLOR, GROUP_SELECTION_COLOR, SELECTION_STROKE_PX,
  SELECTION_DASH_PX, SELECTION_HANDLE_COUNT,
});

export const { renderObject, singleObjBBox, setSnapPreview, setSmartGuides, dispose: disposeScene } = engine;

export function render(state, change) {
  if (change === 'native-text-input' && state.draftText?.nativeEditor) return;
  engine.render(state);
}
