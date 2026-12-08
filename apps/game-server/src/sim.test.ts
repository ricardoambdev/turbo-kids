import assert from "node:assert/strict";
import {
  CHECKPOINT_COUNT,
  CHECKPOINT_INDICES,
  COINS,
  ITEM_BOXES,
  TRACK_LENGTH,
  TRACK_SAMPLES,
  TRACK_SAMPLES_COUNT,
  gridStartPositions,
  nearestTrackIndex,
  trackPointAtDistance,
  trackProgress,
  pickRandomItem,
  ITEMS,
} from "@turbo-kids/shared";

/**
 * Testes de unidade da pista e de utilidades compartilhadas.
 * Execute com: npm test -w @turbo-kids/server
 */

console.log("Trilha: testes da pista e configuração");

assert.ok(TRACK_LENGTH > 500, "a pista deve ter comprimento razoável");
assert.equal(TRACK_SAMPLES.length, TRACK_SAMPLES_COUNT, "amostras completas");

// A pista deve ser fechada e suave.
const first = TRACK_SAMPLES[0];
const last = TRACK_SAMPLES[TRACK_SAMPLES_COUNT - 1];
const gap = Math.hypot(first.x - last.x, first.z - last.z);
const spacing = TRACK_LENGTH / TRACK_SAMPLES_COUNT;
assert.ok(gap < spacing * 1.5, "a última amostra deve ficar colada na primeira");

// Progresso deve ser reversível.
for (const index of [0, 90, 240, 480, 700]) {
  const sample = TRACK_SAMPLES[index];
  const progress = trackProgress(sample.x, sample.z);
  assert.ok(Math.abs(progress.s - sample.s) < 2, `progresso inconsistente em ${index}`);
  assert.equal(nearestTrackIndex(sample.x, sample.z), index, `índice inconsistente em ${index}`);
}

// Pontos laterais devem ser detectados como fora da pista.
const center = TRACK_SAMPLES[120];
const outside = trackProgress(center.x + center.normalX * 14, center.z + center.normalZ * 14);
assert.ok(Math.abs(outside.lateral) > 9, "lateral calculada fora da pista");

// Grade de largada fica próxima da linha e não sobreposta.
const grid = gridStartPositions(30);
assert.equal(grid.length, 30, "30 posições de largada");
for (let i = 0; i < grid.length; i++) {
  for (let j = i + 1; j < grid.length; j++) {
    const distance = Math.hypot(grid[i].x - grid[j].x, grid[i].z - grid[j].z);
    assert.ok(distance > 3, `karts sobrepostos na grade (${i}, ${j})`);
  }
  assert.ok(Number.isFinite(grid[i].x) && Number.isFinite(grid[i].z), "posição de grade válida");
}

// Checkpoints distribuídos e no começo da pista.
assert.equal(CHECKPOINT_INDICES.length, CHECKPOINT_COUNT);
assert.ok(CHECKPOINT_INDICES.every((index) => index >= 0 && index < TRACK_SAMPLES_COUNT));

// Moedas e caixas dentro de uma faixa razoável da pista.
assert.ok(COINS.length > 80, "quantidade de moedas");
assert.ok(ITEM_BOXES.length >= 8, "quantidade de caixas de itens");
for (const coin of COINS.slice(0, 20)) {
  const progress = trackProgress(coin.x, coin.z);
  assert.ok(Math.abs(progress.lateral) < 8, "moeda dentro da pista");
}
for (const box of ITEM_BOXES) {
  const progress = trackProgress(box.x, box.z);
  assert.ok(Math.abs(progress.lateral) <= 8, "caixa dentro da pista");
}

// Amostragem por distância deve retornar o ponto correto.
const target = trackPointAtDistance(200);
const direct = trackProgress(target.x, target.z);
assert.ok(Math.abs(direct.s - 200) < 6, "amostragem por distância correta");

// Sorteio de itens só retorna itens válidos.
const validItems = new Set(ITEMS.map((item) => item.id));
for (let i = 0; i < 200; i++) {
  assert.ok(validItems.has(pickRandomItem()), "item sorteado válido");
}

console.log("✅ Testes da pista passaram.");
