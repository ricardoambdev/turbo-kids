# 🏎️ TURBO KIDS

**Corrida 3D multiplayer para escolas, na rede local, com até 30 pilotos ao mesmo tempo.**

[![CI](https://github.com/ricardoambdev/turbo-kids/actions/workflows/ci.yml/badge.svg)](https://github.com/ricardoambdev/turbo-kids/actions/workflows/ci.yml)

TURBO KIDS é uma plataforma de corrida arcade pensada para crianças de 6 a 8 anos. Os alunos entram pelo navegador usando um código de sala, escolhem personagem e kart, e disputam uma corrida 3D sincronizada. O professor controla a partida por um painel próprio, enquanto um telão separado transmite a competição ao vivo.

![Tela inicial](docs/images/home.png)

## ✨ Destaques

- 🏁 **Corrida 3D** com Three.js, câmera em terceira pessoa e karts procedurais (sem download de modelos).
- 🗺️ **10 pistas** com temas e traçados próprios, de curvas abertas a chicanes apertadas.
- 🏆 **Campeonato**: o professor escolhe as pistas e os pilotos somam pontos em todas as rodadas.
- 🛠️ **Garagem com moedas persistentes**: cada piloto acumula moedas no próprio navegador e compra acessórios de performance.
- 👥 **Até 30 jogadores** na mesma sala, validado por teste de carga automatizado.
- 🎮 **Servidor autoritativo** em Node.js + Colyseus: física, colisões, voltas, itens e pontuação são calculados no servidor.
- 🎥 **Câmera suavizada** em terceira pessoa, com acompanhamento por inércia e sem inclinação lateral brusca.
- 🔊 **Som de motor, aceleração, derrapagem e partida**, além da música de encerramento (`music_endrace.mp3`).
- 🌬️ **Derrapagem arcade**: curvas fechadas exigem frear e dosar a direção.
- 🧠 **Desafios educativos bloqueantes**: o kart para até o piloto acertar; errou, vem outra pergunta.
- ⚡ **Itens e eventos especiais**: turbo, escudo, foguete, ímã, estrela, chuva de moedas, portal e mais.
- 📺 **Telão independente** com câmeras cinematográficas, classificação ao vivo, pódio e animações.
- 🧑‍🏫 **Painel do professor**: criar salas e campeonatos, iniciar/pausar/encerrar, remover jogadores, gerenciar perguntas e consultar histórico.
- 🔌 **Reconexão automática** do piloto e tolerância de 25 s para quedas de rede.
- 📶 **Funciona sem internet** durante as partidas: todos os recursos são locais.
- 🐳 **Docker** pronto para instalar em qualquer servidor Linux/Windows com Docker.

| Sala de espera | Garagem |
|---|---|
| ![Lobby](docs/images/lobby.png) | ![Garagem](docs/images/garagem.png) |

| Corrida | Desafio bloqueante |
|---|---|
| ![Corrida](docs/images/corrida.png) | ![Desafio](docs/images/desafio.png) |

| Telão | Pódio |
|---|---|
| ![Telão](docs/images/telao.png) | ![Resultados](docs/images/resultados.png) |

| Painel do professor | Campeonato |
|---|---|
| ![Painel](docs/images/painel.png) | ![Campeonato](docs/images/painel-campeonato.png) |

## 🧰 Stack

| Camada | Tecnologia |
|---|---|
| Cliente 3D | Three.js + TypeScript + Vite |
| Servidor multiplayer | Node.js + Colyseus 0.16 + WebSocket |
| Estado em tempo real | `@colyseus/schema` (20 Hz) + simulação 30 Hz |
| Interface | HTML5 + CSS3 |
| Painel/API | Express + persistência em JSON |
| Infraestrutura | Docker, Docker Compose, systemd, Nginx opcional |

> A especificação original previa Laravel + MySQL para o backoffice. Para entregar o MVP funcional de ponta a ponta, o painel e a API foram implementados no mesmo processo Node.js, com persistência em arquivos JSON. A arquitetura e o caminho de migração estão descritos em [docs/arquitetura.md](docs/arquitetura.md).

## 🚀 Começando

### Pré-requisitos

- **Node.js 20+** (recomendado 22 LTS) e npm 10+
- Um computador servidor na mesma rede local dos alunos
- Navegadores modernos nos clientes (Chrome, Edge ou Firefox)

### Instalação local

```bash
git clone https://github.com/ricardoambdev/turbo-kids.git
cd turbo-kids
npm install
npm run build
npm start
```

Ou use os atalhos:

```powershell
# Windows (PowerShell)
./scripts/start.ps1
```

```bash
# Linux / macOS
./scripts/start.sh
```

O servidor imprime os endereços no terminal:

| Tela | Endereço |
|---|---|
| Jogadores | `http://localhost:2567/` |
| Telão | `http://localhost:2567/screen` |
| Painel do professor | `http://localhost:2567/admin` |

Para alunos na rede local, use o IP do servidor, por exemplo `http://192.168.0.10:2567/`.

> **Senha padrão do painel:** `professor123` — altere com a variável `ADMIN_PASSWORD` antes de usar em produção.

### Docker (recomendado para a escola)

```bash
docker compose up -d --build
```

Acesse `http://IP-DO-SERVIDOR:2567/`. Os dados de perguntas e histórico ficam no volume `turbo-kids-data`.

```bash
# trocar a senha
ADMIN_PASSWORD="minha-senha-forte" docker compose up -d
```

### Desenvolvimento

```bash
npm run dev
```

- Cliente (Vite): `http://localhost:5173`
- Servidor/API/WebSocket: `http://localhost:2567`

## 🎓 Como usar na aula

1. **Professor:** abra `/admin`, entre com a senha e crie uma partida.
2. Escolha **Corrida única** ou **Campeonato**, as pistas, voltas (até 15), limite de pilotos, tempo máximo e desafios.
3. Informe o **código da sala** aos alunos (ou compartilhe o link `/`).
4. Abra o **telão** em `/screen?code=CODIGO` no projetor.
5. Os alunos entram em `/`, digitam o apelido, escolhem personagem/veículo e clicam em **JOGAR**.
6. Quem vai correr clica em **ESTOU PRONTO**. Ao iniciar, o professor entra apenas com os pilotos prontos; os demais ficam no hall até a próxima corrida.
7. Durante o hall, os pilotos usam as moedas do perfil na **Garagem** para comprar acessórios de performance.
8. Quando há um desafio, o kart para até o piloto acertar. Se errar, recebe outra pergunta.
9. No campeonato, ao final de cada pista o professor clica em **Próxima pista**. As compras feitas no hall valem para as próximas rodadas.
10. Ao final, o pódio e a classificação do campeonato aparecem no telão e nos computadores. Use **Reiniciar sala** para a próxima turma.

## ⌨️ Controles

| Tecla | Ação |
|---|---|
| ↑ | Acelerar |
| ↓ | Frear / ré |
| ← → | Virar |
| Espaço | Usar item especial |
| R | Voltar para a pista (se ficar preso) |

As curvas fechadas exigem frear: o kart **derrapa** quando você entra rápido demais. A garagem permite comprar pneus, motor e outros acessórios para melhorar o desempenho. Os controles são liberados automaticamente quando a janela perde o foco.

## 📁 Estrutura do projeto

```text
turbo-kids/
├── apps/
│   ├── game-client/          # Jogo, telão e painel (Three.js + Vite)
│   │   ├── index.html        # Jogo do aluno
│   │   ├── screen.html       # Telão
│   │   ├── admin.html        # Painel do professor
│   │   ├── public/sounds/    # Música de fim de corrida (MP3)
│   │   └── src/
│   │       ├── engine/       # Pistas 3D, karts, renderer
│   │       ├── net/          # API REST
│   │       ├── styles/       # CSS das três telas
│   │       ├── audio.ts      # Motor, derrapagem, partida e música
│   │       ├── profile.ts    # Carteira e acessórios locais
│   │       ├── main.ts
│   │       ├── screen.ts
│   │       └── admin.ts
│   └── game-server/          # Colyseus + física + API + persistência
│       └── src/
│           ├── RaceRoom.ts   # Sala autoritativa
│           ├── state.ts      # Schema sincronizado
│           ├── index.ts      # Express + Colyseus
│           └── ...
├── packages/shared/          # Pista, configurações, tipos e perguntas
├── scripts/                  # Testes e scripts de inicialização
├── docs/                     # Documentação completa
├── infrastructure/           # systemd e Nginx
├── Dockerfile
├── docker-compose.yml
└── data/                     # Perguntas e histórico (gerado em runtime)
```

## 🧪 Testes

Com o servidor rodando em outro terminal:

```bash
npm test                              # unidades da pista/shared
node scripts/integration-test.mjs     # API + 2 jogadores + prontidão + pausa + histórico
node scripts/autopilot-test.mjs       # corrida completa: voltas, itens, desafios, pódio
node scripts/reconnect-test.mjs       # queda e reconexão no meio da corrida
node scripts/championship-test.mjs    # campeonato, pistas, roster e 15 voltas
node scripts/load-test.mjs            # 30 pilotos simultâneos
```

Resultado dos testes executados neste projeto:

| Teste | Resultado |
|---|---|
| Unidades da pista/shared (10 pistas) | ✅ |
| Integração (2 pilotos, prontidão, pausa, API, histórico) | ✅ |
| Corrida completa com piloto automático | ✅ |
| Reconexão no meio da corrida | ✅ |
| Campeonato com 2 pistas, roster e 15 voltas | ✅ |
| Carga com 30 pilotos | ✅ 30/30 conectados, API < 5 ms |

Detalhes em [docs/testes.md](docs/testes.md).

O workflow de **GitHub Actions** (`.github/workflows/ci.yml`) executa a cada push: instalação, build, testes de unidade, integração, reconexão, campeonato e corrida completa com piloto automático.

## 📚 Documentação

| Documento | Conteúdo |
|---|---|
| [Instalação](docs/instalacao.md) | Windows, Linux, Docker, rede, firewall, DNS local, offline |
| [Arquitetura](docs/arquitetura.md) | Componentes, simulação autoritativa, sincronização, persistência |
| [Regras do jogo](docs/regras-do-jogo.md) | Voltas, checkpoints, itens, eventos, pontuação |
| [Eventos WebSocket](docs/eventos-websocket.md) | Protocolo, mensagens e schema de estado |
| [Painel do professor](docs/painel-do-professor.md) | Login, salas, perguntas, histórico, segurança |
| [API REST](docs/api.md) | Endpoints administrativos e públicos |
| [Implantação](docs/implantacao.md) | Docker, systemd, Nginx, backup, atualização |
| [Testes](docs/testes.md) | Como rodar e o que cada teste cobre |
| [FAQ](docs/faq.md) | Problemas comuns e perguntas frequentes |

## 🗺️ Roadmap

- [ ] Migrar painel/API para Laravel + MySQL (schema em [docs/arquitetura.md](docs/arquitetura.md))
- [ ] Novas modalidades (futebol, atletismo, obstáculos aquáticos)
- [ ] Ranking entre turmas e temporadas
- [ ] Autenticação de professores e perfis de escola
- [ ] Editor de pistas no painel
- [ ] Modo treino individual com bots
- [ ] Assets 3D e áudio definitivos
- [ ] Mais acessórios e níveis de melhoria para o kart

## ⚠️ Observações importantes

- Este é um **MVP** focado em estabilidade, jogabilidade e sincronização.
- Não há coleta de dados pessoais de crianças; apenas apelido, personagem e um perfil local de moedas/acessórios no próprio navegador.
- As moedas e compras da garagem ficam no `localStorage` do computador do aluno; não são sincronizadas entre máquinas.
- O jogo funciona na rede local e **não depende de internet** durante a partida.
- Para 30 jogadores, prefira rede cabeada e um servidor com 4 núcleos / 8 GB+ de RAM.

## 📄 Licença

MIT — veja [LICENSE](LICENSE).

---

Feito com 💙 para deixar a aula mais divertida.

