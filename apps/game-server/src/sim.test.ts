import assert from "node:assert/strict";
import {
  CHECKPOINT_COUNT,
  ITEMS,
  TRACKS,
  TRACK_SAMPLES_COUNT,
  getTrackData,
  pickRandomItem,
} from "@turbo-kids/shared";

/**
 * Testes de unidade das 10 pistas e utilidades compartilhadas.
 * Execute com: npm test -w @turbo-kids/server
 */

console.log("Trilha: testes das pistas e configuração");

assert.equal(TRACKS.length, 10, "devem existir 10 pistas");

for (const info of TRACKS) {
  const track = getTrackData(info.id);
  const samples = track.samples;
  assert.equal(samples.length, TRACK_SAMPLES_COUNT, `${info.name}: amostras completas`);
  assert.ok(track.length > 700, `${info.name}: comprimento razoável`);
  assert.equal(track.checkpoints.length, CHECKPOINT_COUNT, `${info.name}: checkpoints`);

  // A pista deve ser fechada e suave.
  const first = samples[0];
  const last = samples[samples.length - 1];
  const gap = Math.hypot(first.x - last.x, first.z - last.z);
  const spacing = track.length / TRACK_SAMPLES_COUNT;
  assert.ok(gap < spacing * 1.5, `${info.name}: última amostra deve ficar colada na primeira`);

  // Progresso reversível.
  for (const index of [0, 90, 240, 480, 700]) {
    const sample = samples[index];
    const progress = track.progress(sample.x, sample.z);
    assert.ok(Math.abs(progress.s - sample.s) < 2, `${info.name}: progresso inconsistente em ${index}`);
    assert.equal(track.nearestIndex(sample.x, sample.z), index, `${info.name}: índice inconsistente em ${index}`);
  }

  // Fora da pista.
  const center = samples[120];
  const outside = track.progress(
    center.x + center.normalX * (info.width / 2 + 5),
    center.z + center.normalZ * (info.width / 2 + 5),
  );
  assert.ok(Math.abs(outside.lateral) > info.width / 2, `${info.name}: lateral fora da pista`);

  // Curvatura mínima maior que metade da largura (evita dobras na malha).
  let minRadius = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const a = samples[(i - 3 + samples.length) % samples.length];
    const b = samples[i];
    const c = samples[(i + 3) % samples.length];
    const abx = b.x - a.x;
    const abz = b.z - a.z;
    const bcx = c.x - b.x;
    const bcz = c.z - b.z;
    const cross = Math.abs(abx * bcz - abz * bcx);
    const l1 = Math.hypot(abx, abz);
    const l2 = Math.hypot(bcx, bcz);
    const l3 = Math.hypot(c.x - a.x, c.z - a.z);
    const radius = (l1 * l2 * l3) / (2 * cross || 1e-9);
    if (radius < minRadius) minRadius = radius;
  }
  assert.ok(minRadius > info.width / 2, `${info.name}: raio de curvatura mínimo (${minRadius.toFixed(1)})`);

  // Grade de largada acompanha a curva e não sobrepõe.
  const grid = track.gridSlots(30);
  assert.equal(grid.length, 30, `${info.name}: 30 posições de largada`);
  for (let i = 0; i < grid.length; i++) {
    const progress = track.progress(grid[i].x, grid[i].z);
    assert.ok(Math.abs(progress.lateral) <= info.width / 2, `${info.name}: grade dentro da pista`);
    for (let j = i + 1; j < grid.length; j++) {
      const distance = Math.hypot(grid[i].x - grid[j].x, grid[i].z - grid[j].z);
      assert.ok(distance > 3, `${info.name}: karts sobrepostos (${i}, ${j})`);
    }
    assert.ok(Number.isFinite(grid[i].x) && Number.isFinite(grid[i].z), `${info.name}: posição de grade válida`);
  }

  // Moedas, itens e placas dentro de uma faixa razoável.
  assert.ok(track.coins.length > 80, `${info.name}: quantidade de moedas`);
  assert.ok(track.itemBoxes.length >= 8, `${info.name}: quantidade de caixas`);
  for (const coin of track.coins) {
    const progress = track.progress(coin.x, coin.z);
    assert.ok(Math.abs(progress.lateral) < info.width / 2, `${info.name}: moeda dentro da pista`);
  }
  for (const box of track.itemBoxes) {
    const progress = track.progress(box.x, box.z);
    assert.ok(Math.abs(progress.lateral) <= info.width / 2, `${info.name}: caixa dentro da pista`);
  }

  // Amostragem por distância.
  const target = track.pointAtDistance(200);
  const direct = track.progress(target.x, target.z);
  assert.ok(Math.abs(direct.s - 200) < 6, `${info.name}: amostragem por distância correta`);
}

// Sorteio de itens só retorna itens válidos.
const validItems = new Set(ITEMS.map((item) => item.id));
for (let i = 0; i < 200; i++) {
  assert.ok(validItems.has(pickRandomItem()), "item sorteado válido");
}

console.log(`✅ Testes das ${TRACKS.length} pistas passaram.`);
