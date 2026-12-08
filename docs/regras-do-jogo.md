# 🎮 Regras do jogo

## 1. Objetivo

Completar o percurso no menor tempo possível, acumulando pontos com moedas, itens e desafios educativos. Todos os pilotos terminam a corrida; não há eliminação.

Configuração:

| Item | Valor |
|---|---|
| Voltas | 1 a **15** (padrão 3) |
| Tempo máximo | 1 a 60 min por corrida (padrão 4 min) |
| Pilotos | até 30 |
| Pistas | **10**, com traçados e temas próprios |
| Checkpoints | 8 por volta |

## 2. Prontidão, hall e início

- O professor inicia a corrida quando quiser.
- **Somente pilotos que clicaram em ESTOU PRONTO entram na pista.**
- Quem não clicou permanece no **hall de entrada** durante a corrida, podendo comprar acessórios e se preparar para a próxima.
- A corrida só começa se houver pelo menos um piloto pronto.
- Em uma corrida única, o professor reinicia a sala para a próxima; os pilotos precisam marcar PRONTO novamente.
- Em um campeonato, quem entrou na primeira rodada forma o **roster**: nas rodadas seguintes, o professor inicia e os inscritos correm automaticamente, sem precisar clicar em PRONTO de novo. Quem ficou de fora permanece no hall.

## 3. Controles

| Tecla | Ação |
|---|---|
| ↑ | Acelerar |
| ↓ | Frear / dar ré |
| ← | Virar à esquerda |
| → | Virar à direita |
| Espaço | Usar o item atual |
| R | Voltar para a pista (recarga de 3 s) |

- O kart acelera enquanto a tecla estiver pressionada.
- Ao perder o foco da janela, os comandos são zerados.
- Fora da pista e sem comando de direção, o kart reaponta suavemente para o traçado.

## 4. Pistas

Cada pista tem tema visual, largura, traçado e nível de dificuldade próprios:

| # | Pista | Comprimento | Dificuldade | Curvas |
|---|---|---:|---|---|
| 1 | Parque Turbo | 896 m | Fácil | Mistas, raio mínimo ~44 m |
| 2 | Floresta Veloz | 943 m | Fácil | Sinuosas entre árvores |
| 3 | Deserto Ardente | 881 m | Médio | Rápidas com chicanes |
| 4 | Montanha Nevada | 819 m | Médio | Fechadas e geladas |
| 5 | Fazenda Saltitante | 800 m | Médio | Curvas de celeiro |
| 6 | Cidade Neon | 961 m | Médio | Sequências em S |
| 7 | Praia Radical | 1007 m | Difícil | Longas e traiçoeiras |
| 8 | Castelo Mágico | 1079 m | Difícil | Apertadas ao redor do castelo |
| 9 | Vulcão Turbulento | 916 m | Difícil | Ganchos na lava |
| 10 | Espaço Sideral | 1065 m | Difícil | Laços entre estrelas |

O traçado é uma curva fechada e suave, com raio de curvatura sempre maior que a largura da pista — não há dobras na malha. As curvas mais fechadas exigem frear.

## 5. Física e derrapagem

| Parâmetro | Valor |
|---|---|
| Velocidade máxima | 32 m/s (~115 km/h) |
| Aceleração | 20 m/s² |
| Frenagem | 34 m/s² |
| Ré máxima | −11 m/s |
| Desaceleração livre | 5,5 m/s² |
| Fora da pista | máx. 14 m/s (18 m/s com suspensão) |
| Taxa de direção | 2,3 rad/s (ajustada pela velocidade) |
| Aderência em alta velocidade | 4,6 (menor = mais derrapagem) |
| Aderência em baixa velocidade | 11 |
| Perda de velocidade derrapando | até 35% |

**Como funciona a derrapagem:** o bico do kart gira mais rápido que a direção real do movimento. Quanto maior a velocidade e mais fechada a curva, maior o ângulo de derrapagem e mais o kart desliza para fora. Para contornar bem, reduza a velocidade antes da curva e acelere na saída.

- **Pista escorregadia** reduz ainda mais a aderência.
- **Pneus de Corrida** (garagem) aumentam a resposta da direção em 18%.
- **Suspensão Off-Road** melhora o desempenho fora da pista.
- **R** resgata o kart para o traçado.
- Após 4 s fora da pista, o resgate é automático.

### Colisões

- Karts se empurram e perdem velocidade ao colidir.
- Com **escudo**, o piloto protegido quase não perde velocidade e o outro é desacelerado.
- Colisões fortes geram som e tremor de câmera.

## 6. Voltas e checkpoints

- A pista é amostrada em 720 pontos; o progresso é calculado pela distância no traçado.
- Há 8 checkpoints por volta.
- A volta só conta se o piloto passou por pelo menos 5 checkpoints.
- Atalhos que cortam a pista não validam a volta.
- A classificação usa o progresso autoritativo, não a posição visual.

## 7. Itens especiais

Caixas coloridas entregam um item aleatório. Cada piloto carrega um item por vez, usado com **Espaço**.

| Item | Efeito | Duração | Peso |
|---|---|---|---|
| ⚡ Turbo | +55% de velocidade | 2,4 s | 30% |
| 🛡️ Escudo | Protege contra colisões | 8 s | 20% |
| 🚀 Foguete | +95% de velocidade | 2,2 s | 15% |
| 🧲 Ímã | Atrai moedas em um raio maior | 9 s | 15% |
| ⭐ Estrela | +30 pontos imediatos | 2,5 s (visual) | 20% |

- Caixas ficam indisponíveis por 4 s.
- Placas de turbo no chão dão impulso curto de 1,4 s.

### Moedas

- **103 moedas** por pista.
- Cada moeda vale **2 pontos** na corrida.
- Reaparecem após 9 s (2,5 s durante a chuva de moedas).
- **As moedas coletadas pelo piloto vão para a carteira do perfil**, salva no `localStorage` do navegador.
- A carteira é usada na **Garagem** do hall.

## 8. Garagem e acessórios

O perfil do piloto guarda **moedas** e **acessórios comprados** no navegador. As compras são permanentes naquele computador e valem para as próximas corridas/campeonatos.

| Acessório | Preço | Efeito |
|---|---:|---|
| 🔧 Motor Turbo | 120 | +5% de velocidade máxima |
| 🛞 Pneus de Corrida | 90 | +18% de resposta na direção |
| 🪛 Suspensão Off-Road | 80 | Fora da pista: 18 m/s em vez de 14 m/s |
| 🧲 Ímã de Bolso | 100 | Aumenta o raio de coleta de moedas |
| 🚀 Turbina de Largada | 150 | Começa cada corrida com 1,5 s de turbo |
| 🛡️ Escudo de Largada | 130 | Começa cada corrida protegido por 4 s |

- A garagem fica disponível no hall (botão **🛠️ Garagem**).
- Ao comprar, o acessório é instalado imediatamente e enviado ao servidor no próximo início.
- Se faltarem moedas, o botão fica desabilitado.
- O perfil é local; trocar de computador não leva moedas/acessórios.

## 9. Desafios educativos

O primeiro desafio surge por volta dos **12 s** de corrida; depois, a cada **26 s**.

- O kart do piloto **para completamente** enquanto houver um desafio ativo para ele.
- A pergunta permanece até ser respondida.
- **Acertou:** recebe +25 pontos e um turbo de 1,8 s; o kart volta a correr.
- **Errou:** não perde pontos, mas continua parado e recebe **outra pergunta** (tentativa 2, 3…), até acertar.
- Categorias: Matemática, Português, Ciências, Conhecimentos Gerais e Raciocínio Lógico.
- A dificuldade da sala filtra o banco de perguntas.
- O professor pode criar, editar, desativar e excluir perguntas no painel.

## 10. Eventos especiais

Acontecem globalmente. O primeiro surge por volta dos **22 s**; depois, a cada **42 s**, com 8–12 s de duração.

| Evento | Efeito |
|---|---|
| 🌟 Chuva de Estrelas | +3 pontos a cada 1,5 s |
| 🧊 Pista Escorregadia | Aderência e direção reduzidas |
| 🔥 Superaceleração | Velocidade máxima +25% |
| 🪙 Chuva de Moedas | Moedas reaparecem rápido; todos ganham moedas |
| 🌀 Portal Surpresa | Todos avançam 18 m com impulso |
| ⚡ Desafio Relâmpago | Dispara desafios imediatamente |

## 11. Pontuação

### Colocação

| Lugar | Pontos |
|---|---:|
| 1º | 100 |
| 2º | 85 |
| 3º | 75 |
| 4º | 65 |
| 5º | 60 |
| 6º | 55 |
| 7º | 50 |
| 8º | 45 |
| Demais | 40, 36, 33, 30, 28, 26, 24, 22, 20, 18, 16, 14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4… |

### Outras fontes

| Fonte | Pontos |
|---|---:|
| Moeda | +2 (e +1 moeda na carteira) |
| Desafio correto | +25 |
| Estrela | +30 |
| Chuva de estrelas | +3 a cada 1,5 s |
| Chuva de moedas | +1 moeda a cada 2 s |

A pontuação da corrida é calculada no servidor. A carteira do perfil é creditada no navegador a cada moeda coletada.

## 12. Campeonato

- No painel, escolha **Campeonato** e marque as pistas na ordem desejada (padrão: todas as 10).
- A primeira corrida define o roster de pilotos (quem marcou PRONTO).
- Ao final de cada pista, o resultado mostra a classificação acumulada e a próxima pista.
- O professor clica em **➡ Próxima pista**, os pilotos voltam ao hall, podem comprar acessórios e o professor inicia a rodada seguinte.
- Os inscritos correm automaticamente nas próximas pistas, mesmo sem marcar PRONTO novamente.
- A pontuação de cada corrida (colocação + moedas + desafios) é somada ao total do campeonato.
- Ao terminar a última pista, o telão e os pilotos mostram a **classificação final**.
- **Reiniciar sala** zera o campeonato e volta para a primeira pista.

## 13. Áudio

- O motor sintetizado reage à velocidade e ao acelerador.
- A derrapagem gera chiado de pneus proporcional ao ângulo de deslize.
- Ao largar, o carro dá a partida com motor de arranque e aceleração.
- Ao final, toca a música `music_endrace.mp3` (arquivo em `resources/`, publicado em `public/sounds/`).
- O botão 🔊 no HUD liga/desliga todos os sons do jogador.
- No telão, o botão de som fica ao lado dos controles de câmera.
- O navegador exige uma interação para liberar áudio; clique na página ou no botão de som se necessário.

## 14. Conquistas

- 🏆 **Campeão da Corrida** — 1º lugar.
- 🥇 **Pódio** — top 3.
- 🪙 **Colecionador de Moedas** — mais moedas na corrida.
- 🧠 **Cérebro Turbo** — mais desafios corretos.
- 🚀 **Foguete Humano** — usou foguete.
- 🛡️ **Inabalável** — usou escudo.
- 💪 **Na Pista** — participou, mas não concluiu antes do encerramento.

## 15. Quedas de conexão

- O servidor mantém a vaga por **25 s**.
- O veículo fica parado durante a queda.
- O cliente tenta reconectar automaticamente até 5 vezes.
- Ao reconectar, o piloto retorna com a mesma sessão, posição, volta e pontuação.
- Após o prazo, o jogador é removido e o campeonato continua com os demais.

## 16. Telão

O telão é um espectador independente, com:

- câmeras geral, líder, disputa e chegada;
- troca automática a cada 9 s;
- classificação ao vivo, cronômetro, volta, pista e eventos;
- notificações de ultrapassagem, liderança, itens e chegada;
- contagem de pilotos respondendo aos desafios;
- pódio final e classificação do campeonato;
- controle manual pelas teclas **1–4** e modo automático com **A**.

