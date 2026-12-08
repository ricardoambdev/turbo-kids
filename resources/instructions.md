# TURBO KIDS
## Documento de Especificação Funcional e Técnica
**Versão:** 1.0  
**Projeto:** Plataforma Multiplayer Escolar  
**Público-alvo:** Crianças de 6 a 8 anos  
**Capacidade:** 15 a 30 jogadores simultâneos  
**Ambiente:** Rede local (LAN) da escola  
**Plataforma:** Navegadores Web

---

# 1. VISÃO GERAL DO PROJETO

O TURBO KIDS é uma plataforma de jogos multiplayer desenvolvida para proporcionar experiências de competição esportiva e recreativa entre crianças em ambiente escolar.

A primeira modalidade será uma corrida de karts multiplayer em ambiente 3D, na qual cada participante controla seu próprio veículo por meio das setas do teclado.

Todos os jogadores participam simultaneamente de uma mesma corrida, enquanto um computador conectado a um projetor ou televisão apresenta uma transmissão especial da competição em tempo real.

O sistema deverá funcionar inteiramente na rede local da escola, sem depender de conexão com a internet durante as partidas.

### 1.1 Objetivos principais

- Permitir partidas simultâneas de 15 a 30 participantes.
- Proporcionar uma experiência de videogame 3D.
- Apresentar uma competição em tempo real.
- Disponibilizar um telão independente da tela dos jogadores.
- Permitir que um professor controle as partidas.
- Oferecer desafios educativos integrados à corrida.
- Registrar resultados, pontuações e histórico.
- Possibilitar a expansão para outras modalidades esportivas.

### 1.2 Identidade da experiência

O jogo deverá apresentar uma identidade visual infantil, alegre, colorida e moderna, com estética de videogame comercial.

Referências conceituais:
- Mario Kart: corrida e itens especiais.
- Fall Guys: obstáculos e acontecimentos inesperados.
- Rocket League: atmosfera esportiva e competitiva.
- Jogos arcade: partidas rápidas, intuitivas e recompensadoras.

Essas referências são apenas inspirações de experiência. Os personagens, cenários, elementos visuais e identidade deverão ser originais.

---

# 2. ESCOPO DA PRIMEIRA VERSÃO (MVP)

A primeira versão deverá conter:

1. Sistema de salas multiplayer.
2. Entrada de jogadores por código de partida.
3. Seleção de personagens.
4. Seleção de veículos.
5. Corrida 3D em terceira pessoa.
6. Controles por teclado.
7. Pista com três voltas.
8. Sistema de colisões.
9. Itens e poderes especiais.
10. Sistema de classificação em tempo real.
11. Tela independente para telão.
12. Painel de controle do professor.
13. Tela de resultados e pódio.
14. Funcionamento pela rede local.

Funcionalidades como campeonatos completos, desbloqueios, múltiplas pistas e novas modalidades deverão ser implementadas em etapas posteriores.

---

# 3. EXPERIÊNCIA DO JOGADOR

## 3.1 Entrada na partida

O jogador acessará o endereço local do sistema, por exemplo:

http://turbo-kids.local

A página inicial deverá apresentar uma interface simples:

- Logotipo TURBO KIDS.
- Botão JOGAR.
- Campo para código da partida.
- Campo para apelido ou seleção de identificação.
- Botão de confirmação.

Não deverá ser necessário criar uma conta individual para participar de uma partida casual.

## 3.2 Sala de espera

Após entrar, o jogador será direcionado para uma sala de espera.

A interface apresentará:

- Personagem escolhido.
- Veículo escolhido.
- Nome ou apelido.
- Quantidade de participantes conectados.
- Indicador de conexão.
- Contagem regressiva para o início.

A sala deverá comportar até 30 jogadores.

O professor poderá visualizar os participantes conectados e iniciar a partida quando desejar.

## 3.3 Seleção de personagem e veículo

Os personagens deverão possuir características exclusivamente visuais.

Personagens iniciais sugeridos:

- Leão piloto.
- Panda aventureiro.
- Coelho veloz.
- Raposa esperta.
- Dinossauro corredor.
- Gato campeão.

Veículos iniciais:

- Kart esportivo.
- Mini buggy.
- Carrinho turbo.
- Kart futurista.

Todos os veículos deverão possuir atributos equivalentes de velocidade, aceleração e dirigibilidade, evitando vantagens competitivas por seleção.

---

# 4. MECÂNICAS DA CORRIDA

## 4.1 Câmera e perspectiva

O jogo utilizará perspectiva 3D em terceira pessoa, posicionando a câmera atrás do veículo.

Características:

- Câmera acompanhando o veículo.
- Movimento suave.
- Rotação acompanhando as curvas.
- Distância dinâmica conforme a velocidade.
- Efeitos de aceleração.
- Pequenos movimentos de câmera em rampas e colisões.
- Linha do horizonte e profundidade realistas.

A câmera deverá priorizar a visibilidade da pista, evitando movimentos bruscos que possam prejudicar a orientação das crianças.

## 4.2 Controles

| Tecla | Função |
|---|---|
| ↑ | Acelerar |
| ↓ | Frear / reduzir velocidade |
| ← | Virar à esquerda |
| → | Virar à direita |
| Espaço | Utilizar item especial |

Os controles deverão funcionar continuamente enquanto a tecla estiver pressionada.

O sistema deverá evitar aceleração involuntária quando a janela perder o foco.

## 4.3 Física dos veículos

Cada veículo terá os seguintes parâmetros:

- Velocidade atual.
- Velocidade máxima.
- Aceleração.
- Desaceleração.
- Velocidade de curva.
- Aderência.
- Resistência a colisões.
- Estado de impulso.

A física deverá priorizar uma experiência arcade, e não uma simulação realista.

Os veículos precisam ser fáceis de controlar, mesmo para crianças sem experiência com videogames.

## 4.4 Pistas

A primeira versão contará com uma pista principal:

**Pista 01 — Parque Turbo**

Características:
- Ambiente colorido.
- Gramados e árvores.
- Arquibancadas.
- Curvas abertas.
- Retas de aceleração.
- Rampas.
- Obstáculos.
- Atalhos.
- Linha de largada e chegada.

A pista deverá possuir três voltas.

O sistema deverá identificar o progresso do jogador utilizando checkpoints distribuídos ao longo do percurso, evitando que atalhos indevidos ou voltas incompletas sejam contabilizados.

## 4.5 Itens especiais

| Item | Efeito |
|---|---|
| Turbo | Aumento temporário de velocidade |
| Escudo | Proteção contra obstáculos |
| Foguete | Impulso de aceleração |
| Ímã | Atração de moedas |
| Estrela | Pontuação adicional |

Os itens deverão ser distribuídos de maneira equilibrada.

## 4.6 Eventos especiais

Durante a corrida, o servidor poderá iniciar acontecimentos globais:

- Chuva de estrelas.
- Pista escorregadia.
- Superaceleração.
- Portal surpresa.
- Desafio relâmpago.
- Chuva de moedas.

Todos os jogadores deverão receber o mesmo evento, respeitando o instante de início e término determinado pelo servidor.

## 4.7 Desafios educativos

Durante a corrida, poderão surgir desafios rápidos.

Exemplos:

- Operações matemáticas simples.
- Sequências numéricas.
- Identificação de animais.
- Reconhecimento de formas geométricas.
- Identificação de cores.
- Perguntas de conhecimentos gerais.

As respostas serão enviadas pelo jogador ao servidor.

Uma resposta correta poderá conceder um impulso temporário. Uma resposta incorreta não deverá causar penalidade excessiva.

Os desafios deverão ser configuráveis pelo professor e adequados à faixa etária.

---

# 5. SISTEMA DE COMPETIÇÃO

## 5.1 Funcionamento da corrida

Cada partida deverá seguir esta sequência:

1. Abertura da sala.
2. Entrada dos participantes.
3. Seleção de personagens e veículos.
4. Confirmação dos jogadores.
5. Contagem regressiva.
6. Posicionamento na linha de largada.
7. Início da corrida.
8. Atualização de posições.
9. Conclusão das três voltas.
10. Exibição dos resultados.
11. Apresentação do pódio.

## 5.2 Classificação

A classificação deverá ser calculada pelo servidor, considerando:

- Voltas concluídas.
- Checkpoints alcançados.
- Progresso na pista.
- Tempo de conclusão.
- Estado de chegada.

O sistema não deverá considerar somente a posição visual dos veículos.

## 5.3 Pontuação

Pontuação sugerida:

| Colocação | Pontos |
|---|---:|
| 1º lugar | 100 |
| 2º lugar | 85 |
| 3º lugar | 75 |
| 4º lugar | 65 |
| 5º lugar | 60 |
| 6º lugar | 55 |
| 7º lugar | 50 |
| 8º lugar | 45 |
| Demais | Pontuação progressiva |

O sistema também poderá conceder reconhecimentos especiais por conquistas durante a corrida.

## 5.4 Regras de participação

- Nenhum jogador será eliminado durante a corrida.
- Todos poderão completar o percurso.
- O tempo máximo deverá ser configurável.
- Jogadores desconectados terão um período de tolerância.
- A classificação será controlada pelo servidor.
- A pontuação não poderá ser alterada diretamente pelo navegador.

---

# 6. SISTEMA DO TELÃO

O telão será uma interface independente, projetada especificamente para acompanhamento coletivo.

Não deverá ser uma cópia da tela de qualquer jogador.

## 6.1 Elementos visuais

A tela deverá apresentar:

- Visão cinematográfica da corrida.
- Câmera acompanhando os primeiros colocados.
- Classificação atualizada.
- Número da volta.
- Cronômetro.
- Quantidade de jogadores.
- Eventos especiais.
- Animações de ultrapassagem.
- Animações de chegada.

## 6.2 Modos de visualização

O telão poderá alternar entre quatro modos:

**Modo 1 — Visão geral**

Câmera mostrando a pista e os participantes.

**Modo 2 — Líder da corrida**

Câmera acompanhando o primeiro colocado.

**Modo 3 — Disputa**

Câmera mostrando dois ou mais jogadores próximos na classificação.

**Modo 4 — Resultado**

Exibição dos vencedores, pódio, pontuação e comemoração.

A troca entre os modos poderá ocorrer automaticamente ou ser controlada pelo professor.

## 6.3 Eventos do telão

O telão deverá reagir a acontecimentos importantes:

- Jogador assume a liderança.
- Jogador realiza ultrapassagem.
- Jogador coleta item especial.
- Evento surpresa é iniciado.
- Jogador cruza a linha de chegada.
- Corrida é finalizada.

As notificações deverão utilizar textos curtos, animações e elementos visuais grandes.

---

# 7. PAINEL ADMINISTRATIVO DO PROFESSOR

O painel será uma área protegida do sistema, acessível por navegador.

## 7.1 Dashboard

Apresentará:

- Estado atual do servidor.
- Jogadores conectados.
- Partidas em andamento.
- Últimas partidas.
- Resultados recentes.
- Indicadores de conexão.

## 7.2 Gerenciamento de partidas

O professor poderá:

- Criar uma partida.
- Definir o nome da sala.
- Gerar código de acesso.
- Definir quantidade máxima de participantes.
- Escolher a pista.
- Configurar número de voltas.
- Definir tempo máximo.
- Ativar ou desativar desafios.
- Escolher dificuldade.
- Iniciar a partida.
- Pausar a partida.
- Encerrar a partida.
- Reiniciar a sala.

## 7.3 Gerenciamento de participantes

O professor poderá:

- Visualizar participantes conectados.
- Remover jogadores.
- Bloquear novas entradas.
- Consultar estado de conexão.
- Visualizar classificação.
- Consultar resultados.

## 7.4 Gerenciamento de perguntas

O sistema deverá permitir:

- Criar perguntas.
- Editar perguntas.
- Excluir perguntas.
- Definir alternativas.
- Definir resposta correta.
- Selecionar categoria.
- Definir dificuldade.
- Ativar ou desativar perguntas.

Categorias iniciais:

- Matemática.
- Português.
- Ciências.
- Conhecimentos gerais.
- Raciocínio lógico.

---

# 8. ARQUITETURA TÉCNICA

## 8.1 Arquitetura recomendada

O sistema será dividido em três aplicações principais:

**1. Frontend do jogo**
- Three.js.
- TypeScript.
- Vite.
- HTML5.
- CSS.

Responsável pela renderização 3D, controles, animações e interface dos jogadores.

**2. Servidor multiplayer**
- Node.js.
- TypeScript.
- Colyseus.
- WebSocket.

Responsável pela lógica autoritativa das partidas, sincronização dos jogadores, física simplificada, colisões, pontuação e eventos.

**3. Backend administrativo**
- Laravel.
- MySQL.
- Redis opcional.

Responsável por usuários administrativos, partidas, configurações, perguntas, histórico e relatórios.

O Colyseus será responsável pela comunicação em tempo real do jogo. Não será necessário utilizar Laravel Reverb para transmitir os movimentos dos veículos.

## 8.2 Diagrama de arquitetura

```text
              REDE LOCAL DA ESCOLA
                       |
               ROTEADOR / SWITCH
                       |
               SERVIDOR LOCAL
                       |
        +--------------+--------------+
        |              |              |
     LARAVEL         NODE.JS         MYSQL
     BACKEND         COLYSEUS       DATABASE
        |              |
        |          WEBSOCKET
        |              |
        +--------------+
                       |
          +------------+------------+
          |            |            |
       JOGADOR 1    JOGADOR 2    JOGADOR 30
          |            |            |
          +------------+------------+
                       |
                 TELÃO / TV
```

Todos os dispositivos deverão acessar o servidor pela rede local.

## 8.3 Comunicação

- HTTP/HTTPS para páginas, recursos e APIs.
- WebSocket para comunicação multiplayer.
- API REST para administração e configurações.
- MySQL para persistência.
- Redis para cache e coordenação, caso necessário.

O servidor multiplayer será a autoridade sobre o estado da corrida.

Os navegadores enviarão comandos de entrada, e não resultados prontos de movimentação ou pontuação.

---

# 9. ESTRUTURA DE PASTAS

Recomenda-se utilizar um monorepositório organizado por aplicações.

```text
turbo-kids/
│
├── apps/
│   │
│   ├── game-client/
│   │   ├── public/
│   │   │   ├── assets/
│   │   │   │   ├── characters/
│   │   │   │   ├── vehicles/
│   │   │   │   ├── tracks/
│   │   │   │   ├── textures/
│   │   │   │   ├── sounds/
│   │   │   │   └── ui/
│   │   │   └── models/
│   │   │
│   │   └── src/
│   │       ├── core/
│   │       ├── engine/
│   │       ├── scenes/
│   │       ├── camera/
│   │       ├── vehicles/
│   │       ├── physics/
│   │       ├── controls/
│   │       ├── networking/
│   │       ├── interfaces/
│   │       ├── audio/
│   │       └── main.ts
│   │
│   ├── game-server/
│   │   └── src/
│   │       ├── rooms/
│   │       ├── simulation/
│   │       ├── physics/
│   │       ├── race/
│   │       ├── checkpoints/
│   │       ├── items/
│   │       ├── events/
│   │       ├── scoring/
│   │       ├── networking/
│   │       ├── validation/
│   │       └── index.ts
│   │
│   └── admin/
│       ├── app/
│       ├── routes/
│       ├── resources/
│       ├── database/
│       └── tests/
│
├── packages/
│   ├── shared-types/
│   ├── game-config/
│   ├── track-data/
│   └── protocol/
│
├── infrastructure/
│   ├── docker/
│   ├── nginx/
│   ├── database/
│   ├── redis/
│   └── scripts/
│
├── docs/
│   ├── architecture.md
│   ├── websocket-events.md
│   ├── game-rules.md
│   └── deployment.md
│
├── docker-compose.yml
└── README.md
```

A estrutura deverá permitir que o cliente, servidor multiplayer e painel administrativo evoluam independentemente.

---

# 10. EVENTOS WEBSOCKET

O protocolo deverá ser organizado por eventos, utilizando mensagens JSON e validação de schemas.

## 10.1 Eventos enviados pelo cliente

| Evento | Descrição |
|---|---|
| player:join | Entrar na partida |
| player:ready | Confirmar prontidão |
| player:select | Selecionar personagem |
| input:update | Enviar comandos de direção |
| item:use | Solicitar uso de item |
| challenge:answer | Enviar resposta |
| player:leave | Sair da partida |
| player:ping | Verificar conexão |

## 10.2 Eventos enviados pelo servidor

| Evento | Descrição |
|---|---|
| room:state | Estado atualizado da sala |
| room:player_joined | Novo jogador conectado |
| room:player_left | Jogador desconectado |
| race:countdown | Contagem regressiva |
| race:start | Início da corrida |
| race:state | Estado sincronizado da corrida |
| race:position | Atualização de classificação |
| race:checkpoint | Checkpoint validado |
| race:finish | Jogador finalizou |
| race:end | Corrida encerrada |
| item:collected | Item coletado |
| item:activated | Item utilizado |
| event:started | Evento especial iniciado |
| event:ended | Evento especial encerrado |
| challenge:started | Desafio iniciado |
| challenge:result | Resultado do desafio |
| leaderboard:update | Ranking atualizado |
| server:error | Erro de comunicação ou validação |

## 10.3 Exemplo de mensagem de entrada

```json
{
  "type": "input:update",
  "payload": {
    "sequence": 104,
    "forward": true,
    "brake": false,
    "steer": -1,
    "item": false
  }
}
```

O campo sequence deverá identificar a sequência dos comandos do jogador, permitindo descartar mensagens antigas ou duplicadas.

## 10.4 Exemplo de estado de corrida

```json
{
  "type": "race:state",
  "payload": {
    "tick": 1824,
    "players": [
      {
        "id": "player_001",
        "position": {
          "x": 12.5,
          "y": 0,
          "z": 48.2
        },
        "rotation": 1.25,
        "speed": 18.4,
        "lap": 2,
        "checkpoint": 8
      }
    ]
  }
}
```

O estado deverá incluir um timestamp ou número de tick para sincronização.

## 10.5 Frequência de atualização

Valores iniciais recomendados:

- Simulação do servidor: 30 ticks por segundo.
- Envio de comandos: 20 a 30 atualizações por segundo, com envio condicionado a mudanças quando possível.
- Atualização de estado multiplayer: 15 a 20 atualizações por segundo.
- Renderização gráfica: 30 a 60 FPS, conforme o computador.

A frequência deverá ser ajustada durante os testes de desempenho.

O cliente utilizará interpolação para suavizar os movimentos recebidos e reduzir a aparência de saltos entre posições.

---

# 11. SINCRONIZAÇÃO E SEGURANÇA

## 11.1 Autoridade do servidor

O servidor será responsável por:

- Validar movimentos.
- Calcular velocidades.
- Validar colisões.
- Controlar checkpoints.
- Validar voltas.
- Registrar itens.
- Calcular pontuação.
- Definir classificação.
- Controlar início e encerramento.

O navegador não poderá definir diretamente a própria posição final ou pontuação.

## 11.2 Reconexão

Quando um jogador perder a conexão:

1. O servidor identificará a desconexão.
2. O veículo poderá ficar temporariamente parado.
3. A sala manterá a vaga por um período configurável.
4. O jogador poderá tentar reconectar.
5. O servidor enviará o estado atualizado da partida.

O sistema deverá impedir que uma reconexão crie um segundo jogador para a mesma sessão.

## 11.3 Proteções

- Validação de todas as mensagens.
- Limitação de frequência de comandos.
- Identificação individual de sessões.
- Autenticação do painel administrativo.
- Proteção contra alteração de pontuação.
- Controle de acesso por função.
- Registro de erros e desconexões.

---

# 12. TELÃO: ARQUITETURA E FUNCIONAMENTO

O telão será executado em um navegador independente, em modo de espectador.

Ele deverá se conectar à mesma sala multiplayer, mas sem participar como jogador.

A interface terá acesso aos dados da corrida e poderá controlar a câmera de observação.

## 12.1 Recursos

- Câmera cinematográfica.
- Câmera do líder.
- Câmera da linha de chegada.
- Visão geral da pista.
- Ranking.
- Cronômetro.
- Animações.
- Efeitos sonoros.
- Narração visual dos eventos.

## 12.2 Câmeras

O sistema poderá alternar automaticamente entre:

1. Câmera geral.
2. Câmera do líder.
3. Câmera de disputa.
4. Câmera de chegada.

A seleção deverá considerar a qualidade visual da cena, evitando mudanças excessivas.

O professor poderá assumir o controle manual das câmeras.

---

# 13. BANCO DE DADOS

Estrutura inicial sugerida:

### Tabela users
- id
- name
- email
- password
- role

### Tabela players
- id
- nickname
- character_id
- vehicle_id
- created_at

### Tabela matches
- id
- room_code
- track_id
- status
- max_players
- laps
- started_at
- finished_at

### Tabela match_players
- id
- match_id
- player_id
- final_position
- score
- finish_time
- completed

### Tabela tracks
- id
- name
- description
- configuration

### Tabela characters
- id
- name
- model_path
- configuration

### Tabela vehicles
- id
- name
- model_path
- configuration

### Tabela challenges
- id
- category
- question
- alternatives
- correct_answer
- difficulty
- active

### Tabela player_achievements
- id
- player_id
- achievement_id
- earned_at

O estado transitório da corrida permanecerá prioritariamente na memória do servidor multiplayer. O banco de dados armazenará os resultados e informações necessárias para consultas futuras.

---

# 14. INFRAESTRUTURA LOCAL

## 14.1 Servidor

O sistema deverá ser instalado em um computador dedicado ou servidor local.

Configuração inicial sugerida:

- Processador: 4 núcleos modernos ou superior.
- Memória RAM: 16 GB.
- Armazenamento: SSD.
- Rede: Ethernet Gigabit.
- Sistema operacional: Linux Ubuntu Server.
- Docker e Docker Compose.

Essa configuração é um ponto de partida, não um requisito mínimo definitivo. O desempenho deverá ser medido com 30 jogadores conectados.

## 14.2 Rede

Todos os computadores deverão estar conectados à mesma rede local.

Recomendações:

- Preferir conexão cabeada para os computadores.
- Utilizar switch Gigabit.
- Reservar IP fixo para o servidor.
- Evitar depender de Wi-Fi congestionado.
- Configurar DNS local para o endereço do jogo.
- Permitir comunicação entre os clientes e o servidor.

O servidor deverá disponibilizar os arquivos do jogo, APIs e conexões WebSocket pela rede local.

## 14.3 Funcionamento sem internet

Após instalação e configuração, o jogo deverá funcionar sem acesso externo.

Os recursos gráficos, modelos 3D, sons, bibliotecas e arquivos necessários deverão estar armazenados localmente.

---

# 15. DESEMPENHO E REQUISITOS

Metas iniciais para homologação:

| Indicador | Meta |
|---|---|
| Jogadores simultâneos | 30 |
| Simulação do servidor | 30 ticks/s |
| Atualização de estado | 15–20 Hz |
| FPS nos computadores | Meta de 30–60 FPS |
| FPS no telão | Meta de 60 FPS |
| Latência na LAN | Preferencialmente abaixo de 50 ms |
| Disponibilidade | Durante toda a atividade |
| Dependência da internet | Nenhuma durante a partida |

O jogo deverá possuir opções gráficas configuráveis:

- Qualidade baixa.
- Qualidade média.
- Qualidade alta.

Também deverá permitir reduzir sombras, efeitos e partículas em computadores mais simples.

---

# 16. PLANO DE IMPLEMENTAÇÃO

## FASE 1 — Fundação técnica

- Criar monorepositório.
- Configurar Laravel.
- Configurar Node.js e Colyseus.
- Configurar Three.js.
- Configurar TypeScript.
- Configurar banco de dados.
- Criar infraestrutura Docker.
- Estabelecer comunicação entre aplicações.

**Entrega:** sistema inicial funcionando na rede local.

## FASE 2 — Multiplayer

- Criar salas.
- Criar código de acesso.
- Implementar entrada de jogadores.
- Implementar seleção de personagens.
- Implementar sala de espera.
- Implementar controle de conexões.
- Implementar limite de 30 participantes.

**Entrega:** 30 jogadores conectados simultaneamente.

## FASE 3 — Motor de corrida 3D

- Criar ambiente 3D.
- Implementar veículo.
- Implementar câmera em terceira pessoa.
- Implementar controles.
- Implementar aceleração e direção.
- Criar pista.
- Implementar colisões.
- Implementar checkpoints e voltas.

**Entrega:** corrida funcional em modo multiplayer.

## FASE 4 — Competição

- Criar sistema de ranking.
- Criar itens especiais.
- Criar eventos surpresa.
- Criar desafios educativos.
- Implementar pontuação.
- Implementar chegada e pódio.

**Entrega:** primeira experiência completa de jogo.

## FASE 5 — Telão

- Criar interface de espectador.
- Criar câmeras.
- Implementar classificação.
- Criar animações.
- Implementar eventos ao vivo.
- Criar modo de resultados.

**Entrega:** transmissão da corrida no telão.

## FASE 6 — Painel administrativo

- Criar dashboard.
- Criar gerenciamento de salas.
- Criar gerenciamento de jogadores.
- Criar configurações de corrida.
- Criar banco de perguntas.
- Criar histórico de resultados.

**Entrega:** professor com controle completo da experiência.

## FASE 7 — Testes e homologação

- Testar 30 conexões.
- Testar perda de conexão.
- Testar reconexão.
- Testar colisões.
- Testar sincronização.
- Testar diferentes computadores.
- Testar funcionamento sem internet.
- Medir desempenho.
- Corrigir problemas.

**Entrega:** versão homologada para utilização escolar.

---

# 17. CRITÉRIOS DE ACEITAÇÃO DO MVP

O projeto será considerado funcional quando:

1. Trinta computadores conseguirem entrar na mesma partida.
2. Todos conseguirem selecionar seus personagens.
3. Todos conseguirem controlar seus veículos simultaneamente.
4. Os movimentos forem sincronizados.
5. As colisões forem validadas pelo servidor.
6. As voltas forem contabilizadas corretamente.
7. A classificação for atualizada em tempo real.
8. O telão apresentar todos os participantes.
9. O professor conseguir controlar a partida.
10. O sistema funcionar na rede local sem internet.
11. Os resultados forem registrados no banco de dados.
12. Uma partida puder ser finalizada e outra iniciada sem reiniciar o servidor.

---

# 18. DIRETRIZES DE DESENVOLVIMENTO

O desenvolvimento deverá seguir os seguintes princípios:

- Código modular e tipado.
- Separação entre cliente, servidor e administração.
- Simulação autoritativa no servidor.
- Comunicação por eventos bem documentados.
- Componentes reutilizáveis.
- Configurações centralizadas.
- Testes automatizados.
- Logs de erros e desempenho.
- Compatibilidade com navegadores modernos.
- Facilidade de adicionar novas pistas e modalidades.

A primeira versão deverá priorizar estabilidade, jogabilidade e sincronização. Recursos cosméticos e funcionalidades adicionais não deverão comprometer o funcionamento multiplayer.

---

# 19. VISÃO FUTURA

Após a conclusão do MVP, a plataforma poderá receber novas modalidades:

- Turbo Futebol.
- Super Atletismo.
- Bike Radical.
- Desafio Aquático.
- Corrida de Obstáculos.

A estrutura de salas, jogadores, administração, pontuação e telão deverá ser reutilizada sempre que possível.

O objetivo é transformar o TURBO KIDS em uma plataforma de experiências multiplayer escolares, e não apenas em um jogo isolado de corrida.

---

# 20. DEFINIÇÃO FINAL

**TURBO KIDS — Multiplayer Racing Experience**

Uma plataforma de entretenimento escolar que permite que até 30 crianças participem simultaneamente de corridas 3D, utilizando computadores conectados à rede local, com competição em tempo real, desafios, itens especiais e transmissão interativa em um telão.

**Stack tecnológica oficial:**

- Frontend 3D: Three.js + TypeScript.
- Build: Vite.
- Servidor multiplayer: Node.js + Colyseus.
- Backend: Laravel.
- Banco de dados: MySQL.
- Cache: Redis, quando necessário.
- Comunicação: WebSocket.
- Infraestrutura: Docker + Ubuntu Server.
- Hospedagem: servidor local da escola.

**Prioridade número 1:** entregar uma corrida 3D multiplayer estável, com 30 participantes simultâneos e telão sincronizado, antes de expandir o conteúdo do jogo.

Recomendações técnicas adicionais
Há três decisões de engenharia que considero especialmente importantes antes de começar a programação:
1. Não utilizar Laravel Reverb como motor da corrida. O Colyseus deve controlar o estado multiplayer, pois foi projetado para salas e sincronização de jogos.
2. Não transmitir posições sem validação. O servidor precisa controlar física, velocidade, checkpoints e classificação.
3. Não começar pelos personagens e cenários definitivos. Primeiro devemos validar a corrida com modelos 3D provisórios. Assim evitamos investir em arte antes de comprovar que 30 computadores funcionam bem juntos.