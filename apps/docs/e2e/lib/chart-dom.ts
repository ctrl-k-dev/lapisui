/**
 * Everything the chart specs know about Recharts' markup: the parts that have no
 * role, name or Lapis `data-slot`. Another chart library needs changes only
 * here. The unit tests have their own copy in
 * packages/react/src/components/__tests__/chart-dom.ts.
 */

/** The drawing: marks, axes and labels, without the legend and tooltip. */
export const SURFACE = ".recharts-surface";
/** The box of a bar, line or area chart that the axes frame. */
export const PLOT_AREA = ".recharts-cartesian-grid";
export const Y_AXIS_LABELS = ".recharts-yAxis-tick-labels text";
export const PIE = ".recharts-pie";
export const SLICE = ".recharts-pie-sector";
