# 🏗️ Arquitetura

## 1. Visão geral

O TURBO KIDS é organizado como um **monorepositório** com três aplicações no cliente (jogo, telão e painel) e um servidor autoritativo. Todo o tráfego passa por uma única porta HTTP/WebSocket (padrão `2567`), o que simplifica a instalação na escola.

```text
                    REDE LOCAL DA ESCOLA
                             |
                     SWITCH / ROTEADOR
                             |
                    SERVIDOR TURBO KIDS
                             |
        +--------------------+--------------------+
        |                                         |
  EXPRESS (HTTP)                          COLYSEUS (WebSocket)
  páginas, /api, arquivos                salas de corrida
        |                                         |
        +------------------+----------------------+
                           |
                    DATA (JSON)
              perguntas.json / history.json
                           |
        +------------------+----------------------+
        |                  |                      |
   ALUNO 1..30         TELÃO (espectador)    PAINEL DO PROFESSOR
```

## 2. Componentes

### 2.1 Cliente do jogo (`apps/game-client`)

- **Vite + TypeScript + Three.js**.
- Páginas independentes:
  - `index.html` → jogo do aluno (entrada, lobby, corrida, resultados).
  - `screen.html` → telão (espectador, câmeras cinematográficas, ranking).
  - `admin.html` → painel do professor.
- Renderização 3D procedural: **10 pistas temáticas**, karts, personagens, árvores, bandeiras, nuvens, balões, moedas e itens são construídos por código. Não há dependência de arquivos de modelo externos.
- Comunicação:
  - REST (`/api/*`) para salas, login e dados administrativos.
  - WebSocket (Colyseus) para estado do jogo e mensagens de evento.
- Câmera em terceira pessoa com yaw suavizado pela direção real do movimento, sem roll.
- Áudio sintetizado via WebAudio (motor/aceleração/derrapagem/partida) e música de fim de corrida em MP3 (`public/sounds/music_endrace.mp3`).
- Perfil local do piloto (`localStorage`): carteira de moedas e acessórios comprados na garagem.

### 2.2 Servidor multiplayer (`apps/game-server`)

- **Node.js + Express + Colyseus 0.16**.
- `RaceRoom` concentra a simulação autoritativa:
  - física com derrapagem;
  - colisões entre karts;
  - validação de voltas e checkpoints;
  - coleta de moedas/itens;
  - itens, eventos e desafios bloqueantes;
  - classificação e pontuação;
  - prontidão, roster de campeonato e troca de pista;
  - início, pausa, retomada, reinício e encerramento.
- API REST administrativa e páginas estáticas no mesmo processo.
- Persistência em JSON (`data/questions.json`, `data/history.json`).
- Perfil do jogador (moedas/acessórios) no `localStorage` do navegador.

### 2.3 Pacote compartilhado (`packages/shared`)

Fonte única de verdade para:

- definição matemática das **10 pistas** (curvas fechadas em coordenadas polares);
- amostras, largura, comprimentos, checkpoints, temas e níveis de dificuldade;
- posições de moedas, caixas de itens, placas de turbo e grade de largada;
- personagens, veículos, itens, acessórios, eventos e tabela de pontuação;
- banco inicial de perguntas;
- tipos e constantes usados por cliente e servidor.

Cliente e servidor importam **os mesmos dados de pista**, evitando divergência entre o que é desenhado e o que é simulado. `getTrackData(id)` gera e memoriza a pista completa sob demanda.

## 3. Modelo autoritativo

O navegador **nunca** informa posição final, volta ou pontuação. Ele envia apenas comandos:

```json
{
  "type": "input:update",
  "payload": { "sequence": 104, "forward": true, "brake": false, "steer": -1 }
}
```

O servidor:

1. valida o formato e a frequência dos comandos (máx. ~45/s);
2. descarta comandos com `sequence` antigo;
3. aplica aceleração, frenagem, direção, atrito e limites de velocidade;
4. detecta off-road, colisões e coleta de itens;
5. calcula progresso contínuo na pista e valida checkpoints/voltas;
6. atualiza classificação e pontuação;
7. sincroniza o estado com todos os clientes.

### Frequências

| Processo | Frequência |
|---|---|
| Simulação do servidor | 30 Hz (`1000/30` ms) |
| Envio de estado (patch) | 20 Hz (`patchRate = 50` ms) |
| Comandos do cliente | ~30 Hz (a cada 34 ms) |
| Renderização | 60 Hz conforme o computador |
| Estado do desafio/evento | atualizado a cada tick |

## 4. Estado sincronizado

O schema Colyseus transporta:

- `RoomState`: código, nome, fase, modo, pista/rodada, voltas, tempo, evento, desafios e jogadores;
- `PlayerState`: posição, direção do movimento, velocidade, derrapagem, volta, colocação, pontuação, moedas, item, efeitos, prontidão, participação na corrida/campeonato, desafio atual e pontos de campeonato.

O cliente interpola posições recebidas para suavizar os 20 Hz. O próprio kart usa **predição local** com reconciliação suave contra a posição autoritativa, reduzindo a sensação de atraso sem abrir mão da autoridade do servidor.

## 5. Fluxo de uma partida

```text
POST /api/rooms             -> cria sala vazia (single ou campeonato)
GET  /api/rooms/:code       -> resolve roomId pelo código
joinById(roomId)            -> jogador entra (onAuth valida lotação/bloqueio/fase)
player:ready/select         -> lobby (apenas prontos entram)
POST /api/rooms/:code/start -> countdown 3s com os pilotos prontos
simulação 30 Hz             -> checkpoints, itens, eventos, desafios bloqueantes
race:finish / race:end      -> resultados + pontos do campeonato
POST /api/rooms/:code/next  -> prepara a próxima pista do campeonato
POST /api/rooms/:code/reset -> nova corrida/campeonato sem reiniciar o servidor
```

- Salas são registradas em um diretório em memória (`registry.ts`) para que a API REST encontre a instância local.
- Espectadores entram na mesma sala com `{ spectator: true }` e não ocupam vaga de piloto.
- O telão usa o mesmo estado, mas câmera e HUD próprios.
- Em campeonatos, o roster é fixado no primeiro início; as rodadas seguintes trocam de pista e acumulam pontos sem exigir novo PRONTO.

### Campeonato

- `RoomConfig` guarda `mode` (`single`/`championship`) e `trackIds` na ordem escolhida.
- O primeiro início define `championshipRoster` com os pilotos prontos.
- Cada `race:end` soma a pontuação da corrida a `PlayerState.championshipPoints` e envia `championship.standings`.
- `POST /api/rooms/:code/next` incrementa a rodada, troca a pista, limpa a corrida e devolve todos ao hall.
- Ao completar a última pista, `championshipComplete` fica verdadeiro; o professor reinicia a sala para começar outro campeonato.

### Perfil, moedas e acessórios

- Carteira e acessórios ficam em `localStorage` (`profile.ts`)
- Cada moeda coletada credita +1 na carteira do próprio jogador.
- A garagem envia `player:loadout` com a lista de acessórios; o servidor valida contra `ACCESSORIES` e aplica bônus de velocidade, direção, off-road, coleta e largada.
- Como não há conta de aluno, o servidor não consegue validar a carteira; trata-se de um perfil local para uso escolar.

### Derrapagem

- O kart mantém `heading` (bico) e `moveHeading` (direção do movimento).
- `moveHeading` persegue `heading` com aderência que cai conforme a velocidade; a diferença é o ângulo de derrapagem.
- Derrapar reduz um pouco a velocidade e é amplificado pelo evento "pista escorregadia".
- Cliente e servidor usam o mesmo modelo; o cliente faz predição local e reconciliação com o estado autoritativo.

## 6. Segurança

- Senha do painel via `ADMIN_PASSWORD`; tokens de sessão aleatórios com validade de 8 h.
- Rotas administrativas exigem `Authorization: Bearer <token>`.
- Entrada do jogador validada no `onAuth` (sala cheia, bloqueada ou corrida em andamento).
- Mensagens validadas (tipos, intervalos, tamanho de apelido, sequência).
- Rate limit de comandos por segundo.
- Nenhuma pontuação ou posição é aceita do cliente.
- Eventos e desafios são decididos e cronometrados pelo servidor.
- O servidor valida a lista de acessórios recebida contra o catálogo, mas **não verifica a carteira local** — as moedas e compras são um perfil local do navegador, adequado ao cenário escolar sem contas.
- Acessórios só são aplicados a quem está no hall/lobby; não podem ser trocados durante a corrida.

> Para internet pública, adicione HTTPS (Nginx/Caddy) e uma política de autenticação mais forte. O cenário-alvo é a rede local da escola.

## 7. Persistência

Arquivos em `DATA_DIR`:

| Arquivo | Conteúdo |
|---|---|
| `questions.json` | banco de perguntas editável pelo painel |
| `history.json` | últimas 300 partidas com classificação e conquistas |

Escritas usam arquivo temporário + `rename` para evitar corrupção. Não há banco relacional no MVP.

Perfil do jogador (no navegador):

| Chave | Conteúdo |
|---|---|
| `tk-profile-v1` | carteira de moedas e IDs dos acessórios comprados |
| `tk-nickname`, `tk-character`, `tk-vehicle`, `tk-quality` | preferências locais |

As moedas são creditadas no `localStorage` a cada moeda coletada. O servidor recebe apenas a lista de acessórios no `join` e no `player:loadout`.

### Migração futura para MySQL/Laravel

O modelo de dados já foi pensado para migrar:

| Conceito atual | Futuro |
|---|---|
| `questions.json` | tabela `challenges` (id, category, question, alternatives, correct_answer, difficulty, active) |
| `history.json` | tabelas `matches`, `match_players`, `players` |
| Login único via `ADMIN_PASSWORD` | tabela `users` com papéis (admin, professor) |
| Salas em memória | mantidas no servidor Colyseus; persistir configurações em `matches` |

A API REST pode ser reimplementada em Laravel sem alterar o cliente 3D: basta manter os mesmos contratos HTTP e o servidor Colyseus dedicado à corrida.

## 8. Decisões técnicas e desvios da especificação

| Especificação original | Implementação do MVP | Motivo |
|---|---|---|
| Backend Laravel + MySQL | Express + JSON no mesmo serviço | Entregar o jogo jogável de ponta a ponta; reduzir peças na instalação escolar |
| Redis opcional | Não usado | Uma instância atende 30 jogadores com folga |
| Colyseus para o jogo | ✅ Colyseus 0.16 | Mantido conforme especificação |
| Telão independente | ✅ `screen.html` | Mantido |
| Painel protegido | ✅ token + senha | Mantido |
| 30 jogadores | ✅ testado | Teste de carga automatizado |
| Login de alunos | ❌ apenas apelido + perfil local | Participação casual sem cadastro |
| Uma pista | ✅ 10 pistas temáticas | Ampliação solicitada |
| Campeonato | ✅ modo com roster e pontos acumulados | Ampliação solicitada |
| Moedas só na corrida | ✅ carteira local + garagem | Ampliação solicitada |
| Desafio com tempo | ✅ bloqueante até acertar | Regra solicitada |
| Curvas abertas | ✅ curvas fechadas + derrapagem | Desafio solicitado |
| Voltas 1–5 | ✅ 1–15 | Ampliação solicitada |

### Escalabilidade

- Uma instância suporta o cenário-alvo (30 jogadores + telão).
- Para múltiplas escolas ou centenas de jogadores simultâneos:
  - usar Redis presence/driver do Colyseus;
  - separar a API administrativa do processo de jogo;
  - migrar persistência para MySQL/PostgreSQL;
  - usar proxy reverso com suporte a WebSocket.

## 9. Estrutura de código

```text
apps/game-client/src/
├── engine/
│   ├── world.ts        # pistas temáticas, cenário, moedas, caixas, placas
│   ├── kart.ts         # kart e personagem procedurais
│   └── renderer.ts     # WebGLRenderer + câmera + qualidade
├── net/api.ts          # cliente REST
├── profile.ts          # carteira e acessórios (localStorage)
├── audio.ts            # motor, derrapagem, partida e música final
├── styles/             # main.css, screen.css, admin.css
├── main.ts             # jogo do aluno
├── screen.ts           # telão
└── admin.ts            # painel do professor

apps/game-server/src/
├── RaceRoom.ts         # autoridade da corrida/campeonato
├── state.ts            # schema sincronizado
├── registry.ts         # diretório de salas locais
├── store.ts            # perguntas e histórico
├── auth.ts             # login/tokens do painel
├── index.ts            # Express + Colyseus + estáticos
└── sim.test.ts         # testes de unidade
```

