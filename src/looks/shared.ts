// SPDX-License-Identifier: Apache-2.0
// Copyright 2026 Beam Networks — Worship Frames Engine

import { floatToQuant, type ParamSpec, type ProvenanceRecord } from '../types.js';

/** Provenance shared by every first-party Look and Finish shader. */
export const BEAM_SHADER_PROVENANCE: ProvenanceRecord = Object.freeze({
  author: 'Beam Networks',
  license: 'Apache-2.0',
  origin: 'original',
});

export const MATERIAL_PROVENANCE: ProvenanceRecord = Object.freeze({
  ...BEAM_SHADER_PROVENANCE,
  notes: 'Original AI-assisted still material, relit and animated procedurally by Worship Frames.',
});

/**
 * Declares a parameter with its default given in real units. The quantized
 * uint8 default is derived with the same `floatToQuant` the Frame Code uses,
 * so manifests can never disagree with the codec.
 */
export function param(
  key: string,
  label: string,
  min: number,
  max: number,
  defaultValue: number,
  primary: boolean,
  extra: { unit?: string; integer?: boolean } = {},
): ParamSpec {
  return Object.freeze({
    key,
    label,
    min,
    max,
    defaultQuant: floatToQuant(defaultValue, min, max),
    primary,
    ...(extra.unit !== undefined ? { unit: extra.unit } : {}),
    ...(extra.integer !== undefined ? { integer: extra.integer } : {}),
  });
}

/** Strips leading indentation so shader sources read cleanly in compile logs. */
export function glsl(strings: TemplateStringsArray, ...sections: string[]): string {
  const raw = String.raw(strings, ...sections);
  const lines = raw.replace(/^\n/, '').split('\n');
  const indents = lines.filter((l) => l.trim().length > 0).map((l) => /^ */.exec(l)![0].length);
  const cut = indents.length ? Math.min(...indents) : 0;
  return lines.map((l) => l.slice(cut)).join('\n').trimEnd() + '\n';
}
