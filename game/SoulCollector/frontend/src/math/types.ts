// Book event types. Fill in fields from SCATTER_EVENTS_REV4.md / the SDK event config.

export type FeatureId = 'soul_collect_3' | 'soul_collect_4' | 'pearly_gates' | 'river_styx' | 'six_to_heaven';

export interface RevealEvent { type: 'reveal'; board: unknown; }
export interface CascadeEvent { type: 'cascade'; win: number; /* TODO: removed, refills */ }
export interface ScatterLandingEvent {
  type: 'scatterLanding';
  context: 'cascade' | 'feature';
  upgrade?: { from: FeatureId; to: FeatureId; spinsAdded: number };
}
export interface FreegameTriggerEvent {
  type: 'freegame_trigger';
  feature: FeatureId;
  tieBreak?: 'pearly_gates' | 'river_styx';
}
export interface FeatureSpinEvent { type: 'featureSpin'; /* TODO */ }

export type BookEvent =
  | RevealEvent
  | CascadeEvent
  | ScatterLandingEvent
  | FreegameTriggerEvent
  | FeatureSpinEvent;

export interface Book {
  id: number;
  payoutMultiplier: number; // integer x100
  events: BookEvent[];
}
