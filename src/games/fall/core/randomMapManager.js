import { createSeededRng } from './seededRandom.js';
import { MAP_TYPES, getMapsByType, getMapMeta, isValidMapOrder } from '../maps/mapRegistry.js';

export function generateMatchSeed() {
  const randPart = Math.floor(Math.random() * 0xffffff)
    .toString(36)
    .toUpperCase();
  return `TET27_${Date.now().toString(36).toUpperCase()}_${randPart}`;
}

export function pickRandomMatchMaps(seed) {
  const rng = createSeededRng(seed, 'match_order', 'v1');
  const racePool = getMapsByType(MAP_TYPES.RACE);
  const survivalPool = getMapsByType(MAP_TYPES.SURVIVAL);
  const finalPool = getMapsByType(MAP_TYPES.FINAL);

  const raceMap = rng.pick(racePool);
  const survivalMap = rng.pick(survivalPool);
  const finalMap = rng.pick(finalPool);

  return [raceMap.id, survivalMap.id, finalMap.id];
}

export function resolveMatchMap(gameState, roundNum) {
  const idx = Math.max(0, Math.min(2, (Number(roundNum) || 1) - 1));
  const seed = gameState?.seed || 'FALLBACK_SEED';
  const mapOrder = isValidMapOrder(gameState?.mapOrder)
    ? gameState.mapOrder
    : pickRandomMatchMaps(seed);

  const mapId = mapOrder[idx];
  const meta = getMapMeta(mapId);

  return {
    seed,
    mapOrder,
    roundNum: idx + 1,
    mapId,
    meta,
    roundStartedAt: gameState?.roundStartedAt || gameState?.startedAt || null,
  };
}
