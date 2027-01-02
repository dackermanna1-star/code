/** Shared content types. Everything a visitor can read is typed here so that no claim ships without an evidence grade. */

/**
 * A – direct archaeological / geological evidence from this site and date
 * B – strongly supported reconstruction (close parallels, same culture and period, or consensus)
 * C – reasonable interpretation (evidence is partial; experts could differ)
 * D – speculation, filled in because a walkable place needs *something* there
 */
export type Evidence = 'A' | 'B' | 'C' | 'D';

export interface Source { citation: string; url?: string }

/** One thing the visitor can look at and read about, in the world or in the museum. */
export interface InfoPoint {
  id: string;
  title: string;
  /** 2–4 plain sentences, max ~75 words. */
  text: string;
  evidence: Evidence;
  /** One sentence: what exactly is known and what was filled in. */
  evidenceNote: string;
  /** keys into WorldContent.sources */
  sources: string[];
  /** true = a detail off the main route; counted as a "discovery" */
  hidden?: boolean;
}

export interface WorldFacts {
  date: string; location: string; climate: string; architecture: string; materials: string;
  clothing?: string; tools?: string; domestic?: string; infrastructure?: string; environment: string;
}

export interface WorldContent {
  id: string;
  title: string;
  /** e.g. "Akhetaten (Amarna), Egypt" */
  place: string;
  /** e.g. "c. 1340 BCE, reign of Akhenaten" */
  dateLabel: string;
  /** years before present (2000 CE = 0 for history; for deep time use e.g. 66_100_000) */
  yearsAgo: number;
  /** modern coordinates */
  lat: number; lon: number;
  /** palaeo-latitude note for deep time */
  paleo?: string;
  /** one sentence shown during the transition */
  tagline: string;
  /** 60–110 words */
  summary: string;
  /** 1–2 sentences */
  whyItMatters: string;
  facts: WorldFacts;
  /** honest list of departures from the evidence made for walkability / scale / technology */
  compromises: string[];
  points: InfoPoint[];
  sources: Record<string, Source>;
}

/* ------------------------------------------------------------------ museum collection */

export type Gallery = 'atrium' | 'deep-time' | 'first-peoples' | 'ancient-world' | 'medieval-early-modern' | 'earth-and-sky';

export interface Artifact {
  id: string;
  name: string;
  period: string;
  dateLabel: string;
  yearsAgo: number;
  /** geographic origin */
  origin: string;
  material: string;
  /** e.g. "H 12.4 cm" */
  dimensions?: string;
  /** 1–2 sentences of historical context */
  context: string;
  /** 2–3 sentences: what to look at, what it tells us */
  description: string;
  /**
   * scan       – 3D scan of the real object, released CC0 by the holding institution
   * photograph – CC0 photograph of the real object (flat works: manuscripts, maps, prints, textiles, coins)
   * replica    – modelled for this museum after a documented object or type; always labelled as a replica
   */
  provenance: 'scan' | 'photograph' | 'replica';
  holder: string;
  accession?: string;
  sourceUrl: string;
  licence: string;
  /** relative to public/, e.g. "collection/mammoth.glb" */
  model?: string;
  image?: string;
  /** pixel aspect width/height for images */
  aspect?: number;
  /** real largest dimension in metres */
  size: number;
  /** longest side as shown, if enlarged for legibility (the label then says "shown ×N") */
  shownSize?: number;
  display: 'case' | 'plinth' | 'floor' | 'wall' | 'drawer';
  gallery: Gallery;
  /** Euler XYZ in degrees so that it stands upright facing +Z */
  rotation?: [number, number, number];
  tris?: number;
  evidenceNote?: string;
}
