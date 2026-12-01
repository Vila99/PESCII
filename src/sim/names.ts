import type { Rng } from './rng';

const START = ['Bur', 'Co', 'Ni', 'Pe', 'Lu', 'Ma', 'Ti', 'Fa', 'Bo', 'Sa', 'Ru', 'Ke', 'Mi', 'Lo', 'Za', 'Pi'];
const END = ['bu', 'ral', 'lo', 'ce', 'na', 'rin', 'to', 'fi', 'ba', 'sol', 'ki', 'mo', 'la', 'de', 'ni', 'ta'];

export function randomName(rng: Rng): string {
  return rng.pick(START) + rng.pick(END);
}
