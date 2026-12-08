# 🌐 API REST

Base: `http://IP-DO-SERVIDOR:2567/api`

Formato: JSON (`Content-Type: application/json`). Erros retornam `{ "error": "mensagem" }`.

A maioria das rotas administrativas exige:

```http
Authorization: Bearer <token>
```

O token é obtido em `POST /api/admin/login` e vale por 8 horas.

## Autenticação

### `POST /api/admin/login`

```json
{ "password": "professor123" }
```

Resposta `200`:

```json
{ "token": "4b09050c...", "passwordIsDefault": true }
```

Erro `401`: senha incorreta.

### `POST /api/admin/logout`

Requer token. Revoga a sessão atual.

```json
{ "ok": true }
```

## Saúde e informações

### `GET /api/health` — público

```json
{
  "ok": true,
  "version": "1.0.0",
  "uptimeSeconds": 380,
  "rooms": 2,
  "players": 17,
  "dataDir": "/app/data",
  "tracks": [{ "id": "parque-turbo", "name": "Parque Turbo", "order": 1, "difficulty": "facil", "width": 16.6 }],
  "maxPlayers": 30,
  "challengeCategories": {
    "matematica": "Matemática",
    "portugues": "Português",
    "ciencias": "Ciências",
    "geral": "Conhecimentos Gerais",
    "logica": "Raciocínio Lógico"
  }
}
```

## Salas

### `GET /api/rooms` — público

Lista resumos de salas.

```json
{
  "rooms": [
    {
      "roomId": "AbC123xyz",
      "code": "ABCD",
      "name": "Turma 1",
      "players": 12,
      "spectators": 1,
      "maxPlayers": 30,
      "phase": "racing",
      "laps": 3,
      "trackId": "floresta-veloz",
      "trackName": "Floresta Veloz",
      "trackIndex": 2,
      "trackCount": 10,
      "mode": "championship",
      "championshipComplete": false,
      "challengesEnabled": true,
      "difficulty": "facil",
      "locked": false,
      "raceTime": 42.7,
      "createdAt": 1796762151101
    }
  ]
}
```

### `GET /api/rooms/quick` — público

Entra na sala com mais jogadores aguardando:

```json
{ "roomId": "AbC123xyz", "code": "ABCD", "name": "Turma 1" }
```

Retorna `404` se nenhuma sala estiver aberta.

### `GET /api/rooms/:code` — público

```json
{
  "roomId": "AbC123xyz",
  "room": { "code": "ABCD", "phase": "waiting", "players": 3, "..." : "..." },
  "players": [
    { "id": "sessao", "nickname": "TurboLeo", "character": "lion", "ready": true, "lap": 0, "score": 0 }
  ]
}
```

Usado pelo jogador e pelo telão para resolver o código.

### `POST /api/rooms` — admin

```json
{
  "name": "Campeonato da Turma 1",
  "code": "ABCD",
  "mode": "championship",
  "trackIds": ["parque-turbo", "floresta-veloz", "deserto-ardente"],
  "maxPlayers": 30,
  "laps": 5,
  "challengesEnabled": true,
  "difficulty": "facil",
  "maxRaceSeconds": 240
}
```

- `code` é opcional (gerado automaticamente).
- `mode`: `single` (corrida única) ou `championship`.
- `trackIds`: usado no campeonato, na ordem das rodadas. Se vazio, usa as 10 pistas.
- `trackId`: usado na corrida única (ou primeira pista).
- `difficulty`: `facil`, `medio` ou `dificil`.
- `laps`: 1 a 15.
- `maxRaceSeconds`: 60 a 3600.

Resposta `201`:

```json
{ "ok": true, "code": "ABCD", "roomId": "AbC123xyz", "room": { } }
```

### Ações de sala — admin

| Rota | Efeito |
|---|---|
| `POST /api/rooms/:code/start` | Inicia contagem/corrida apenas com pilotos PRONTOS (ou roster do campeonato) |
| `POST /api/rooms/:code/pause` | Pausa a corrida |
| `POST /api/rooms/:code/resume` | Retoma |
| `POST /api/rooms/:code/end` | Encerra e gera resultado |
| `POST /api/rooms/:code/next` | Prepara a próxima pista do campeonato e volta ao hall |
| `POST /api/rooms/:code/reset` | Reinicia a sala/campeonato |
| `POST /api/rooms/:code/lock` | Bloqueia entradas |
| `POST /api/rooms/:code/unlock` | Libera entradas |
| `POST /api/rooms/:code/close` | Fecha a sala |

Resposta:

```json
{ "ok": true }
```

Erros de estado (ex.: iniciar uma corrida já em andamento) retornam `400` com `{ "ok": false, "message": "..." }`.

### `DELETE /api/rooms/:code/players/:sessionId` — admin

Remove um jogador e encerra a sessão dele.

## Perguntas — admin

| Rota | Descrição |
|---|---|
| `GET /api/questions` | Lista todas |
| `POST /api/questions` | Cria |
| `PUT /api/questions/:id` | Atualiza |
| `DELETE /api/questions/:id` | Exclui |

Corpo:

```json
{
  "question": "Quanto é 7 + 1?",
  "category": "matematica",
  "difficulty": "facil",
  "alternatives": ["6", "7", "8", "9"],
  "correctAnswer": 2,
  "active": true
}
```

- `correctAnswer` é o índice 0–3 da alternativa correta.
- `active: false` mantém a pergunta salva, mas fora das corridas.

## Histórico — admin

### `GET /api/matches?limit=30`

Últimas partidas (máximo 100):

```json
{
  "matches": [
    {
      "id": "ABCD-1796763000000",
      "roomCode": "ABCD",
      "roomName": "Turma 1",
      "trackId": "parque-turbo",
      "laps": 3,
      "startedAt": 1796762900000,
      "finishedAt": 1796763000000,
      "results": [
        {
          "playerId": "sessao",
          "nickname": "TurboLeo",
          "character": "lion",
          "vehicle": "sport",
          "position": 1,
          "score": 148,
          "coins": 9,
          "finishTime": 92340,
          "completed": true,
          "achievements": ["🏆 Campeão da Corrida", "🥇 Pódio"],
          "championshipPoints": 148
        }
      ]
    }
  ]
}
```

### `race:end` (WebSocket)

```json
{
  "results": [],
  "reason": "todos",
  "trackId": "floresta-veloz",
  "trackName": "Floresta Veloz",
  "mode": "championship",
  "trackIndex": 2,
  "trackCount": 10,
  "championship": {
    "enabled": true,
    "standings": [
      { "playerId": "sessao", "nickname": "TurboLeo", "character": "lion", "points": 286, "races": 2, "position": 1 }
    ],
    "round": 2,
    "totalRounds": 10,
    "isFinal": false,
    "nextTrackId": "deserto-ardente",
    "nextTrackName": "Deserto Ardente",
    "tracks": ["Parque Turbo", "Floresta Veloz", "Deserto Ardente"]
  }
}
```

## Códigos de erro

| Código | Significado |
|---|---|
| `400` | Corpo/estado inválido |
| `401` | Token ausente, inválido ou expirado |
| `403` | Sala bloqueada (entrada de jogador) |
| `404` | Sala/pergunta não encontrada |
| `409` | Sala cheia, código duplicado ou corrida em andamento |
| `500` | Erro inesperado do servidor |

## Exemplos com curl

```bash
# login
TOKEN=$(curl -s -X POST http://localhost:2567/api/admin/login \
  -H 'Content-Type: application/json' \
  -d '{"password":"professor123"}' | jq -r .token)

# criar sala
curl -s -X POST http://localhost:2567/api/rooms \
  -H "Authorization: Bearer $TOKEN" \
  -H 'Content-Type: application/json' \
  -d '{"name":"Turma 1","laps":3,"maxPlayers":30}'

# iniciar
curl -s -X POST http://localhost:2567/api/rooms/ABCD/start \
  -H "Authorization: Bearer $TOKEN"

# listar perguntas
curl -s http://localhost:2567/api/questions -H "Authorization: Bearer $TOKEN"
```

