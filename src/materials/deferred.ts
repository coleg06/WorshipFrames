// SPDX-License-Identifier: Apache-2.0
import { registerMaterial } from './index.js';
export { readMaterial, prepareMaterial, setMaterialDecoder } from './index.js';

registerMaterial('advent', () => import('./advent.js').then(m => m.ADVENT));
registerMaterial('solace', () => import('./solace.js').then(m => m.SOLACE));
registerMaterial('supper', () => import('./supper.js').then(m => m.SUPPER));
registerMaterial('patina', () => import('./patina.js').then(m => m.PATINA));
registerMaterial('bauble', () => import('./bauble.js').then(m => m.BAUBLE));
registerMaterial('timber', () => import('./timber.js').then(m => m.TIMBER));
registerMaterial('chapel', () => import('./chapel.js').then(m => m.CHAPEL));
registerMaterial('abbey', () => import('./abbey.js').then(m => m.ABBEY));
registerMaterial('loggia', () => import('./loggia.js').then(m => m.LOGGIA));
