/** A sound source in a world. `at` omitted = ambience all around. */
export interface SoundSpec {
  kind: 'wind' | 'leaves' | 'water' | 'river' | 'waves' | 'fire' | 'insects' | 'cicadas' | 'crickets' | 'frogs' | 'birds' | 'songbirds' | 'doves' | 'sparrows' | 'crows' | 'swifts' | 'gulls' | 'ducks' | 'murmur' | 'hammer' | 'chisel' | 'loom' | 'grind' | 'bell' | 'creak' | 'flies' | 'bees' | 'dripping' | 'hvac' | 'hall' | 'sheep' | 'goats' | 'cattle' | 'donkey' | 'dog' | 'rooster' | 'pigs' | 'rumble';
  at?: [number, number, number]; /** metres at which it has faded to silence */ range?: number; gain?: number;
  /** only between these hours */ hours?: [number, number]; /** seconds between events for intermittent sounds */ every?: [number, number];
}
