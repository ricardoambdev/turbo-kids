# 🔌 Eventos WebSocket e estado

O TURBO KIDS usa **Colyseus 0.16** sobre WebSocket. A mesma porta do HTTP (padrão `2567`) atende o matchmaking e as conexões da sala.

- Endpoint HTTP: `http://IP:2567`
- WebSocket: derivado automaticamente pelo SDK Colyseus
- Nome da sala: `race`
- Espectador: `joinById(roomId, { spectator: true })`

O estado do jogo é sincronizado por **schema binário** (20 Hz). Mensagens JSON são usadas para eventos pontuais.

## 1. Entrada na sala

O cliente resolve o código no REST e entra pelo `roomId`:

```http
GET /api/rooms/ABCD
```

```json
{
  "roomId": "AbC123xyz",
  "room": { "code": "ABCD", "name": "Turma 1", "phase": "waiting", "players": 3 },
  "players": []
}
```

```ts
const client = new Client("http://IP:2567");
const room = await client.joinById(roomId, {
  nickname: "TurboLeo",
  character: "lion",
  vehicle: "sport"
});
```

`onAuth` rejeita a entrada se:

- a sala estiver bloqueada (`403`);
- a corrida já tiver começado (`409`) — nesse caso apenas espectadores entram;
- a sala estiver cheia (`409`).

## 2. Mensagens do cliente → servidor

| Evento | Payload | Descrição |
|---|---|---|
| `input:update` | `{ sequence, forward, brake, steer }` | Comandos de direção. `steer` entre −1 e 1. |
| `player:ready` | `{ ready: boolean }` | Marca/desmarca prontidão no lobby (também no hall para a próxima). |
| `player:select` | `{ character, vehicle }` | Troca personagem/veículo no lobby/hall. |
| `player:loadout` | `{ accessories: AccessoryId[] }` | Atualiza os acessórios comprados na garagem. |
| `item:use` | — | Usa o item atual. |
| `challenge:answer` | `{ answer: 0..3 }` | Responde ao desafio ativo. |
| `player:respawn` | — | Volta para a pista (recarga de 3 s). |
| `player:ping` | `{ t: number }` | Mede latência; o servidor responde `player:pong`. |

### Exemplo de comando

```json
{
  "type": "input:update",
  "payload": {
    "sequence": 104,
    "forward": true,
    "brake": false,
    "steer": -1
  }
}
```

Regras de validação:

- apenas durante `phase === "racing"`;
- `steer` limitado a `[-1, 1]`;
- `sequence` deve ser maior que o último recebido;
- limite de ~45 mensagens por segundo por jogador;
- mensagens malformadas ou excessivas são descartadas silenciosamente.

## 3. Mensagens do servidor → clientes

### Ciclo da sala/corrida

| Evento | Payload | Quando |
|---|---|---|
| `race:countdown` | `{ seconds }` | A cada segundo da contagem |
| `race:start` | `{ startedAt }` | Início da simulação |
| `race:finish` | `{ playerId, nickname, place, finishTime, timeLabel }` | Um piloto cruza a linha final |
| `race:end` | `{ results, reason, trackId, trackName, mode, trackIndex, trackCount, championship, finishedAt }` | Fim da corrida |
| `race:paused` | `{}` | Professor pausou |
| `race:resumed` | `{}` | Professor retomou |
| `race:reset` | `{ championship?, nextTrack? }` | Sala/pista reiniciada |
| `championship:next` | `{ trackId, trackName, round, totalRounds }` | Próxima pista preparada |
| `race:collision` | `{ a, b, x, z }` | Colisão forte (efeitos/som) |
| `room:player_joined` | `{ id, nickname, reconnected? }` | Entrada/reconexão |
| `room:player_left` | `{ id, nickname, temporary }` | Saída/queda |

### Mundo, itens e moedas

| Evento | Payload | Quando |
|---|---|---|
| `world:sync` | `{ coins: number[], boxes: number[], config, catalogs }` | Entrada na sala / início da corrida |
| `world:coins` | `{ coins: number[] }` | Todos os IDs ativos de moedas |
| `coin:collected` | `{ id, playerId, nickname }` | Moeda coletada |
| `coin:respawned` | `{ id }` | Moeda reapareceu |
| `itemBox:cooldown` | `{ id, ms }` | Caixa consumida |
| `itemBox:ready` | `{ id }` | Caixa disponível novamente |
| `item:collected` | `{ playerId, nickname, item, boxId }` | Item sorteado |
| `item:used` | `{ playerId, nickname, item }` | Item ativado |
| `boostPad:used` | `{ id, playerId }` | Placa de turbo acionada |
| `event:started` | `{ event, name, emoji, description, durationMs }` | Evento global iniciado |
| `event:ended` | `{ event }` | Evento encerrado |
| `event:portal` | `{}` | Efeito do portal surpresa |

### Desafios e conexão

| Evento | Payload | Quando |
|---|---|---|
| `challenge:started` | `{ id, category, question, alternatives, attempt, durationMs }` | Desafio individual aberto |
| `challenge:result` | `{ correct, correctIndex, scoreGained, attempt }` | Resultado individual (somente para quem respondeu) |
| `challenge:cleared` | `{}` | Piloto acertou e voltou à pista |
| `player:pong` | `{ t, serverTime }` | Resposta ao ping |

> O desafio é **individual e bloqueante**: o kart daquele piloto fica parado até acertar. Ao errar, o servidor envia `challenge:result` com `correct:false` e depois um novo `challenge:started` (tentativa seguinte). Não há mensagem de "fim por tempo".

> A classificação **não** usa uma mensagem separada: `place`, `lap`, `progress`, `score`, `coins` e `item` chegam no estado sincronizado. O telão detecta ultrapassagens comparando `place` entre patches.

## 4. Estado sincronizado

### `RoomState`

| Campo | Tipo | Descrição |
|---|---|---|
| `roomCode` | string | Código de 4–8 caracteres |
| `roomName` | string | Nome escolhido pelo professor |
| `trackId` | string | Pista atual |
| `trackName` | string | Nome da pista atual |
| `mode` | string | `single` ou `championship` |
| `phase` | string | `waiting`, `countdown`, `racing`, `paused`, `finished` |
| `difficulty` | string | `facil`, `medio`, `dificil` |
| `laps` | uint8 | 1–15 |
| `maxPlayers` | uint8 | 1–30 |
| `countdown` | uint8 | Segundos restantes |
| `raceTime` | number | Segundos desde a largada |
| `maxRaceSeconds` | number | Limite configurado |
| `spectators` | uint8 | Telas em modo espectador |
| `locked` | boolean | Bloqueio de novas entradas |
| `trackIndex` | uint8 | Rodada atual do campeonato |
| `trackCount` | uint8 | Total de pistas do campeonato |
| `championshipStarted` | boolean | Já há roster definido |
| `championshipComplete` | boolean | Todas as pistas concluídas |
| `challengesEnabled` | boolean | Desafios ligados/desligados |
| `activeEvent` | string | ID do evento atual ou vazio |
| `eventRemaining` | number | Segundos restantes do evento |
| `challengeJson` | string | JSON do desafio mais recente (usado pelo telão) |
| `challengeBlockedCount` | uint8 | Quantos pilotos estão parados respondendo |
| `challengeActiveCount` | uint8 | Pilotos ativos na corrida |
| `players` | MapSchema | Jogadores por `sessionId` |

### `PlayerState`

| Campo | Tipo | Descrição |
|---|---|---|
| `nickname`, `character`, `vehicle` | string | Identidade visual |
| `accessories` | string | IDs dos acessórios separados por vírgula |
| `x`, `z` | number | Posição autoritativa |
| `heading` | number | Rotação do bico do kart (radianos) |
| `moveHeading` | number | Direção real do movimento (derrapagem) |
| `speed` | number | m/s |
| `drift` | number | Ângulo de derrapagem |
| `lap` | uint8 | Voltas concluídas |
| `place` | uint8 | Colocação atual |
| `progress` | number | Progresso contínuo na pista |
| `finished`, `finishTime` | boolean/number | Chegada (ms) |
| `score`, `coins` | uint16 | Pontuação e moedas da corrida |
| `item` | string | Item atual (`""` = nenhum) |
| `boost`, `shield`, `magnet`, `star` | number | Segundos restantes de cada efeito |
| `connected` | boolean | Estado da conexão |
| `ready` | boolean | Prontidão no lobby |
| `inRace` | boolean | Está participando da corrida atual |
| `inChampionship` | boolean | Está inscrito no campeonato |
| `challengeJson` | string | Desafio atual do jogador |
| `challengeBlocked` | boolean | Kart parado até responder |
| `challengeAttempts` | uint8 | Tentativa atual do desafio |
| `championshipPoints` | uint32 | Pontos acumulados no campeonato |
| `championshipRaces` | uint8 | Rodadas concluídas |
| `challengesCorrect`, `itemsUsed` | uint8 | Estatísticas para conquistas |

Exemplo de leitura no cliente:

```ts
room.state.players.forEach((player, sessionId) => {
  const { x, z, heading, speed, lap, place } = player;
  // interpolar posição e atualizar o kart
});
```

## 5. Reconexão

- Ao cair, o servidor chama `allowReconnection(client, 25)`.
- O veículo fica parado, mas o jogador permanece na sala e no ranking.
- O cliente guarda `room.reconnectionToken` e tenta `client.reconnect(token)` até 5 vezes.
- O servidor restaura a mesma sessão e o estado da corrida.
- Se o prazo expirar, o jogador é removido e a corrida continua.

## 6. Espectadores (telão)

```ts
const room = await client.joinById(roomId, { spectator: true });
```

- Não cria `PlayerState`.
- Incrementa `state.spectators`.
- Recebe o mesmo estado e as mesmas mensagens de evento.
- Pode entrar em qualquer fase, inclusive durante a corrida.

## 7. Boas práticas para integrações

- Sempre use `room.state` como fonte de verdade para posição/pontuação.
- Use as mensagens de evento apenas para efeitos e feedback (não para reconstruir o estado).
- Não envie posições; envie somente entradas.
- Interpole posições recebidas para suavizar a renderização.
- Ao reconectar, descarte o estado visual antigo e reconcilie com o servidor.

