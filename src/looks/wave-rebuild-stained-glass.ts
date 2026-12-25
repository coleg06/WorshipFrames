// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine
import * as glass from './tracery.js';
import type { LookManifest } from '../types.js';
import { BEAM_SHADER_PROVENANCE } from './shared.js';

function opticalLook(metadata: Omit<LookManifest, 'fragmentSource' | 'provenance'>, source: string): LookManifest {
  return Object.freeze({ ...metadata, fragmentSource: glass.TRACERY + source, provenance: BEAM_SHADER_PROVENANCE });
}

/** Stable catalog identity and saved parameter ranges; revised optical renderer. */
export const WAVE_REBUILD_STAINED_GLASS_LOOKS: readonly LookManifest[] = Object.freeze([
  opticalLook({
    "id": 38,
    "slug": "rose-window",
    "name": "Rose Window",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.045,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.14,
    "boilThreshold": 1.3,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 61,
    "defaultFinishId": 0,
    "params": [
      {
        "key": "glassLight",
        "label": "Glass light",
        "min": 0.3,
        "max": 1,
        "defaultQuant": 164,
        "primary": true
      },
      {
        "key": "roseSize",
        "label": "Rose size",
        "min": 0.25,
        "max": 0.5,
        "defaultQuant": 112,
        "primary": true
      },
      {
        "key": "spill",
        "label": "Colour spill",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "texture",
        "label": "Glass texture",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "rose",
      "cathedral",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.ROSE),
  opticalLook({
    "id": 141,
    "slug": "lancet-sunbeams",
    "name": "Lancet Sunbeams",
    "family": "haze",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 62,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "lean",
        "label": "Beam lean",
        "min": -0.7,
        "max": 0.7,
        "defaultQuant": 197,
        "primary": true,
        "unit": "rad"
      },
      {
        "key": "dust",
        "label": "Dust motes",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "haze",
        "label": "Haze depth",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "lancet",
      "god-rays",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.LANCET),
  opticalLook({
    "id": 142,
    "slug": "rose-caustics",
    "name": "Rose Caustics",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.15,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Caustic light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "rose",
        "label": "Rose size",
        "min": 0.75,
        "max": 1.2,
        "defaultQuant": 142,
        "primary": true
      },
      {
        "key": "scale",
        "label": "Caustic scale",
        "min": 0.7,
        "max": 1.6,
        "defaultQuant": 85,
        "primary": false
      },
      {
        "key": "shimmer",
        "label": "Floor glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "rose-window",
      "caustics",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.CAUSTICS),
  opticalLook({
    "id": 143,
    "slug": "clerestory-shafts",
    "name": "Clerestory Shafts",
    "family": "haze",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Beam light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "angle",
        "label": "Beam angle",
        "min": 0.2,
        "max": 0.9,
        "defaultQuant": 128,
        "primary": true,
        "unit": "rad"
      },
      {
        "key": "width",
        "label": "Beam width",
        "min": 0.35,
        "max": 0.8,
        "defaultQuant": 113,
        "primary": false
      },
      {
        "key": "dust",
        "label": "Golden dust",
        "min": 0,
        "max": 1,
        "defaultQuant": 153,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "clerestory",
      "beams",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.CLERESTORY),
  opticalLook({
    "id": 144,
    "slug": "tiffany-ribbon-glass",
    "name": "Tiffany Ribbon Glass",
    "family": "form",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.1,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 70,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "glow",
        "label": "Opal glow",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "curl",
        "label": "Ribbon curl",
        "min": 0.6,
        "max": 1.6,
        "defaultQuant": 102,
        "primary": true
      },
      {
        "key": "width",
        "label": "Ribbon width",
        "min": 0.7,
        "max": 1.4,
        "defaultQuant": 109,
        "primary": false
      },
      {
        "key": "seed",
        "label": "Ribbon set",
        "min": 0,
        "max": 1,
        "defaultQuant": 0,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "art-nouveau",
      "ribbon",
      "opalescent",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.TIFFANY),
  opticalLook({
    "id": 145,
    "slug": "transept-glow",
    "name": "Transept Glow",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.1,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 63,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Window light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "window",
        "label": "Window width",
        "min": 0.7,
        "max": 1.25,
        "defaultQuant": 139,
        "primary": true
      },
      {
        "key": "vault",
        "label": "Vault depth",
        "min": 0.6,
        "max": 1.3,
        "defaultQuant": 146,
        "primary": false
      },
      {
        "key": "rim",
        "label": "Rib rim light",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "transept",
      "vault",
      "warm-cool",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.TRANSEPT),
  opticalLook({
    "id": 146,
    "slug": "faceted-medallion",
    "name": "Faceted Medallion",
    "family": "form",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "W"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 1,
    "nativeOsc": 0,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 68,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Jewel light",
        "min": 0.6,
        "max": 1.4,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "size",
        "label": "Medallion size",
        "min": 0.75,
        "max": 1.3,
        "defaultQuant": 116,
        "primary": true
      },
      {
        "key": "bevel",
        "label": "Bevel width",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "halo",
        "label": "Halo",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "medallion",
      "facets",
      "bevel",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.FACETED),
  opticalLook({
    "id": 147,
    "slug": "abbey-window-drift",
    "name": "Abbey Window Drift",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 61,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Sunlight",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "sun",
        "label": "Sun size",
        "min": 0.6,
        "max": 1.5,
        "defaultQuant": 113,
        "primary": true
      },
      {
        "key": "clouds",
        "label": "Cloud cover",
        "min": 0,
        "max": 1,
        "defaultQuant": 140,
        "primary": false
      },
      {
        "key": "spill",
        "label": "Mullion spill",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "abbey",
      "clouds",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.ABBEY),
  opticalLook({
    "id": 148,
    "slug": "chancel-prism-arch",
    "name": "Chancel Prism Arch",
    "family": "form",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 66,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Rim light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "spread",
        "label": "Prism spread",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "point",
        "label": "Arch point",
        "min": 1.1,
        "max": 2.2,
        "defaultQuant": 116,
        "primary": false
      },
      {
        "key": "glow",
        "label": "Chancel glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "arch",
      "prism",
      "tracery",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.CHANCEL),
  opticalLook({
    "id": 149,
    "slug": "leadlight-mosaic",
    "name": "Leadlight Mosaic",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "O"
    ],
    "nativeRate": 0,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 68,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Wave light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "cells",
        "label": "Cell size",
        "min": 0.75,
        "max": 1.35,
        "defaultQuant": 106,
        "primary": true
      },
      {
        "key": "sparkle",
        "label": "Sparkle",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "bevel",
        "label": "Bevel glow",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "mosaic",
      "leadlight",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.MOSAIC),
  opticalLook({
    "id": 150,
    "slug": "nave-dust-shafts",
    "name": "Nave Dust Shafts",
    "family": "haze",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.12,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 64,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Shaft light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "reach",
        "label": "Shaft reach",
        "min": 0.4,
        "max": 1.4,
        "defaultQuant": 153,
        "primary": true
      },
      {
        "key": "dust",
        "label": "Dust density",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "pillars",
        "label": "Pillar weight",
        "min": 0.6,
        "max": 1.6,
        "defaultQuant": 102,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "nave",
      "shafts",
      "dust",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.NAVE),
  opticalLook({
    "id": 151,
    "slug": "gothic-tracery-sweep",
    "name": "Gothic Tracery Sweep",
    "family": "pane",
    "version": 3,
    "composition": "field",
    "channels": [
      "E",
      "O"
    ],
    "nativeRate": 0.08,
    "nativeWinding": 0,
    "nativeOsc": 1,
    "breatheThreshold": 0.15,
    "boilThreshold": 2.2,
    "bitrateBoost": 1.15,
    "defaultPaletteId": 67,
    "defaultFinishId": 0,
    "tier": "supporter",
    "params": [
      {
        "key": "light",
        "label": "Glass light",
        "min": 0.5,
        "max": 1.5,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "scale",
        "label": "Tracery scale",
        "min": 0.7,
        "max": 1.3,
        "defaultQuant": 128,
        "primary": true
      },
      {
        "key": "sparkle",
        "label": "Sparkle",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      },
      {
        "key": "rim",
        "label": "Stone rim light",
        "min": 0,
        "max": 1,
        "defaultQuant": 128,
        "primary": false
      }
    ],
    "tags": [
      "stained-glass",
      "cathedral",
      "multicolor",
      "sacred-light",
      "tracery",
      "optical",
      "refracted",
      "full-bleed"
    ]
  }, glass.GOTHIC),
]);
