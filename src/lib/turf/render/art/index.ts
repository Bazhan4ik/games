import type { BUILDINGS, BuildingId } from '../../buildings.ts';
import type { Art, ArtFor } from './art.ts';
import { defenceArt } from './defence.ts';
import { miningArt } from './mining.ts';
import { resourcesArt } from './resources.ts';
import { townArt } from './town.ts';
import { transportArt } from './transport.ts';
import { workshopsArt } from './workshops.ts';

/** A picture for every level of every building, in the same files as in buildings/. The compiler complains about a missing one. */
const ART: ArtFor<typeof BUILDINGS> = { ...resourcesArt, ...miningArt, ...workshopsArt, ...transportArt, ...townArt, ...defenceArt };

export const artOf = (type: BuildingId, level: number): Art => (ART[type] as readonly Art[])[level - 1];
export type { Art, Look, Moment } from './art.ts';
