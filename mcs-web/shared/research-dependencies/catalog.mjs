import {algebra} from './algebra.mjs';
import {spaces,separationProofs,coverProofs} from './topology.mjs';
import {manifolds} from './manifolds.mjs';
import {calculus,calculusProofs} from './calculus.mjs';
import {geometry,geometryProofs,vectorAnalysis} from './geometry.mjs';

export const records = {...algebra,...spaces,...separationProofs,...coverProofs,...manifolds,
  ...calculus,...calculusProofs,...geometry,...geometryProofs,...vectorAnalysis};

