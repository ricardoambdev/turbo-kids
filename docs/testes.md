# 🧪 Testes

O projeto inclui testes de unidade, integração, corrida completa, reconexão e carga com 30 jogadores.

## 1. Pré-requisitos

```bash
npm install
npm run build
```

Os scripts de integração precisam do servidor rodando:

```bash
npm start
# ou em desenvolvimento:
npm run dev
```

> Os testes usam a URL `http://localhost:2567`. Para outra máquina:
> `TURBO_URL=http://192.168.0.10:2567 node scripts/...`

## 2. Testes de unidade

```bash
npm test
```

Valida no pacote compartilhado:

- comprimento e fechamento da pista;
- consistência entre posição e progresso;
- cálculo de distância lateral (off-road);
- 30 posições de largada sem sobreposição;
- checkpoints;
- moedas e caixas dentro da pista;
- amostragem por distância;
- sorteio de itens válidos.

Saída esperada:

```text
Trilha: testes da pista e configuração
✅ Testes da pista passaram.
```

## 3. Integração (2 jogadores + API)

```bash
node scripts/integration-test.mjs
```

Cenário:

1. `GET /api/health`;
2. login do professor;
3. criação de sala;
4. entrada de 2 jogadores e 1 espectador;
5. prontidão e troca de personagem;
6. início da corrida;
7. envio de comandos por ~3 s;
8. validação de aceleração, movimento e classificação;
9. pausa (cronômetro congelado);
10. retomada;
11. encerramento;
12. histórico e consulta por código;
13. fechamento da sala.

Verificações cobertas:

- estado inicial `waiting`;
- dois jogadores sincronizados;
- `player:ready` e `player:select`;
- contagem e início;
- movimento autoritativo;
- pontuação de colocação;
- pausa/retomada;
- persistência no histórico;
- expectador (telão).

## 4. Corrida completa (piloto automático)

```bash
node scripts/autopilot-test.mjs
```

Um piloto automático segue a pista usando a geometria compartilhada e completa **1 volta**. O teste valida:

- simulação e cronômetro;
- coleta de moedas;
- caixa de item e uso de item;
- desafio educativo (início e resposta);
- mensagem de chegada;
- resultado final com pontuação e conquistas;
- salvamento no histórico;
- recebimento do resultado pelo telão.

Tempo aproximado: 30–50 s.

## 5. Reconexão

```bash
node scripts/reconnect-test.mjs
```

O teste:

1. entra em uma corrida;
2. fecha o WebSocket no meio da corrida;
3. aguarda 2,5 s;
4. reconecta com `client.reconnect(room.reconnectionToken)`;
5. confirma mesma sessão, mesmo jogador e corrida preservada.

## 6. Carga com 30 jogadores

```bash
node scripts/load-test.mjs
```

- 30 clientes Colyseus simultâneos;
- todos prontos;
- corrida iniciada;
- pilotos automáticos por 10 s;
- valida que todos se movem, que a sala permanece íntegra e que a API responde durante a carga.

Saída de referência (executada neste projeto):

```text
ℹ️  jogadores conectados: 30/30
ℹ️  fase: racing
ℹ️  10.0s de corrida, fase=racing, tempo=10.0s
ℹ️  velocidade média=18.6 m/s, máxima=49.6 m/s
✅ 30 jogadores na sala
✅ todos os veículos se moveram
✅ servidor manteve a sala
✅ API respondeu durante a carga
```

## 7. Resultados obtidos

| Teste | Status |
|---|---|
| `npm test` — pista/shared | ✅ |
| `integration-test.mjs` | ✅ |
| `autopilot-test.mjs` | ✅ 13/13 verificações |
| `reconnect-test.mjs` | ✅ 8/8 verificações |
| `load-test.mjs` | ✅ 30/30 pilotos, API < 5 ms |

## 8. Teste visual/manual (navegador)

1. Crie uma sala no painel.
2. Abra o jogo em duas janelas com apelidos diferentes.
3. Abra o telão com o código.
4. Inicie a corrida.
5. Verifique:
   - karts e nomes;
   - HUD (volta, lugar, tempo, item, minimapa);
   - setas e espaço;
   - entrada em caixas e coleta de moedas;
   - desafio após ~12 s;
   - evento após ~22 s;
   - telão alternando câmeras;
   - pausa e retomada;
   - pódio e histórico.

### Dica para avaliar sem jogar

- Use a aba do telão em modo automático para observar a pista.
- No painel, ao final, confira o histórico e as conquistas.

## 9. Problemas comuns nos testes

| Sintoma | Solução |
|---|---|
| `fetch failed` / `ECONNREFUSED` | O servidor não está rodando em `2567` |
| `Cannot find module @turbo-kids/shared` | Rode `npm run build:shared` ou `npm run build` |
| Sala já existe | Os testes geram códigos aleatórios; execute novamente |
| `EADDRINUSE` | Outro servidor está na porta 2567 |
| Teste de carga falha em moedas | Variação normal de trajetória; o teste exige 25% dos pilotos |
| Cliente não conecta em `localhost:5173` | Confirme o servidor em `2567` e `VITE_SERVER_URL` |

## 10. Observações técnicas

- Os scripts usam o WebSocket da dependência `ws` no Node; o WebSocket nativo do Node 26 não é compatível com o handshake binário do Colyseus 0.16.
- O schema foi fixado em `@colyseus/schema@3.0.65` para compatibilidade com `@colyseus/core@0.16.22` e `colyseus.js@0.16.22`.
- O teste de carga não substitui um teste real em 30 computadores, mas valida o caminho de rede, estado e simulação com 30 sessões simultâneas.

## 11. Integração contínua (GitHub Actions)

O workflow `.github/workflows/ci.yml` roda a cada push em `main`:

1. `npm ci`;
2. `npm run build` (shared + cliente + servidor);
3. `npm test` (unidades);
4. sobe o servidor em segundo plano;
5. `integration-test.mjs`;
6. `reconnect-test.mjs`;
7. `autopilot-test.mjs`.

O badge de status está no topo do [README](../README.md). Na última execução, todos os passos passaram.

Para reproduzir o CI localmente:

```bash
npm run build
npm test
npm start   # em outro terminal
node scripts/integration-test.mjs
node scripts/reconnect-test.mjs
node scripts/autopilot-test.mjs
```

