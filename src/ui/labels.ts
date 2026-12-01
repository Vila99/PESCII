import type { Pattern, Rare, Trait } from '../sim/genetics';
import type { Stage } from '../sim/species';

export const STAGE_LABEL: Record<Stage, string> = { fry: 'Alevín', juvenile: 'Juvenil', adult: 'Adulto', elder: 'Anciano' };
export const TRAIT_LABEL: Record<Trait, string> = { timid: 'Tímido', glutton: 'Glotón', curious: 'Curioso', lazy: 'Perezoso' };
export const PATTERN_LABEL: Record<Pattern, string> = { solid: 'Liso', stripes: 'Rayas', spots: 'Manchas' };
export const RARE_LABEL: Record<Rare, string> = { none: 'No', albino: 'Albino ✦', golden: 'Dorado ✦', offrange: 'Color insólito ✦' };
