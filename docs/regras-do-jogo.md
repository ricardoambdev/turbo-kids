# 🎮 Regras do jogo

## 1. Objetivo

Completar o percurso de **Parque Turbo** no menor tempo possível, acumulando pontos com moedas, itens e desafios educativos. Todos os pilotos terminam a corrida; não há eliminação.

Configuração padrão:

| Item | Valor |
|---|---|
| Voltas | 3 (configurável de 1 a 5) |
| Tempo máximo | 240 s (configurável de 60 s a 15 min) |
| Pilotos | até 30 |
| Pista | Parque Turbo (839 m) |
| Largura da pista | 18 m |
| Checkpoints | 8 por volta |

## 2. Controles

| Tecla | Ação |
|---|---|
| ↑ | Acelerar |
| ↓ | Frear / dar ré |
| ← | Virar à esquerda |
| → | Virar à direita |
| Espaço | Usar o item atual |
| R | Voltar para a pista (com recarga de 3 s) |

- O kart acelera continuamente enquanto a tecla estiver pressionada.
- Ao perder o foco da janela, os comandos são zerados para evitar aceleração involuntária.
- **Assistência infantil:** fora da pista e sem comando de direção, o kart reaponta suavemente para o sentido do traçado, ajudando as crianças a retornar.

## 3. Física (arcade)

| Parâmetro | Valor |
|---|---|
| Velocidade máxima | 32 m/s (~115 km/h) |
| Aceleração | 20 m/s² |
| Frenagem | 34 m/s² |
| Ré máxima | −11 m/s |
| Desaceleração livre | 5,5 m/s² |
| Velocidade máxima fora da pista | 14 m/s |
| Taxa de direção | 2,15 rad/s (ajustada pela velocidade) |
| Raio de colisão | 1,6 m |

A física é intencionalmente **arcade**: o objetivo é ser fácil e previsível para crianças de 6 a 8 anos, não simular um veículo real.

### Colisões

- Karts se empurram e perdem velocidade ao colidir.
- Com **escudo**, o piloto protegido quase não perde velocidade e o outro é desacelerado.
- Colisões fortes geram efeito visual, som e vibração de câmera.

### Fora da pista

- A velocidade máxima cai para 14 m/s.
- Após 4 s fora da pista (ou muito longe do traçado), o kart é resgatado automaticamente.
- A tecla **R** resgata imediatamente, com recarga.

## 4. Voltas e checkpoints

- A pista é amostrada em **720 pontos**; o progresso contínuo é calculado pela distância percorrida no traçado.
- Há **8 checkpoints** por volta.
- A volta só é contabilizada se o piloto passou por pelo menos **5 checkpoints** antes de cruzar a linha.
- Atalhos que cortam a pista não validam a volta.
- A classificação usa progresso autoritativo (`volta × comprimento + posição na pista`), não a posição visual.

## 5. Itens especiais

As caixas coloridas espalhadas pela pista entregam um item aleatório. Cada piloto carrega **um item por vez**. O item é usado com **Espaço**.

| Item | Efeito | Duração | Peso |
|---|---|---|---|
| ⚡ Turbo | +55% de velocidade | 2,4 s | 30% |
| 🛡️ Escudo | Protege contra colisões | 8 s | 20% |
| 🚀 Foguete | +95% de velocidade | 2,2 s | 15% |
| 🧲 Ímã | Atrai moedas em um raio de 16 m | 9 s | 15% |
| ⭐ Estrela | +30 pontos imediatos | 2,5 s (efeito visual) | 20% |

- As caixas ficam indisponíveis por **4 s** após o uso.
- Placas de turbo no chão dão um impulso curto de 1,4 s.

### Moedas

- **106 moedas** espalhadas pela pista.
- Cada moeda vale **2 pontos**.
- Reaparecem após **9 s** (2,5 s durante a chuva de moedas).
- O ímã coleta moedas em um raio maior.

## 6. Eventos especiais

Acontecem globalmente para todos os pilotos. O primeiro surge por volta dos **22 s** de corrida; depois, a cada **42 s**, com duração de 8–12 s.

| Evento | Efeito |
|---|---|
| 🌟 Chuva de Estrelas | Todos ganham +3 pontos a cada 1,5 s |
| 🧊 Pista Escorregadia | Direção reduzida pela metade |
| 🔥 Superaceleração | Velocidade máxima +25% para todos |
| 🪙 Chuva de Moedas | Moedas reaparecem rápido e todos ganham moedas periodicamente |
| 🌀 Portal Surpresa | Todos avançam 18 m na pista com impulso |
| ⚡ Desafio Relâmpago | Dispara imediatamente um desafio educativo |

O evento é decidido e cronometrado pelo servidor. Cliente e telão apenas exibem o evento ativo.

## 7. Desafios educativos

O primeiro desafio aparece por volta dos **12 s** de corrida; depois, a cada **26 s**. Cada desafio fica aberto por **12 s**.

- Categorias: Matemática, Português, Ciências, Conhecimentos Gerais e Raciocínio Lógico.
- Quatro alternativas (A–D), clicáveis ou pelas teclas **1–4**.
- Resposta correta: **+25 pontos** e um turbo de 1,8 s.
- Resposta errada: nenhuma penalidade.
- A resposta certa é revelada ao final do desafio.
- O professor pode criar, editar, desativar e excluir perguntas no painel.
- A dificuldade da sala filtra as perguntas: fácil, médio ou difícil.

## 8. Pontuação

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
| Moeda | +2 |
| Desafio correto | +25 |
| Estrela | +30 |
| Chuva de estrelas | +3 a cada 1,5 s |
| Chuva de moedas | +1 moeda (+2) a cada 2 s |

A pontuação final é calculada no servidor e exibida no pódio. O navegador não pode alterá-la.

## 9. Conquistas

Ao final da corrida, o servidor distribui reconhecimentos:

- 🏆 **Campeão da Corrida** — 1º lugar.
- 🥇 **Pódio** — top 3.
- 🪙 **Colecionador de Moedas** — mais moedas da sala.
- 🧠 **Cérebro Turbo** — mais desafios corretos.
- 🚀 **Foguete Humano** — usou foguete.
- 🛡️ **Inabalável** — usou escudo.
- 💪 **Na Pista** — participou, mas não concluiu antes do encerramento.

## 10. Início, pausa e fim

- O professor inicia quando quiser; o servidor faz contagem de **3, 2, 1**.
- Durante a pausa, o cronômetro e os efeitos ficam congelados.
- A corrida termina quando:
  - todos os pilotos conectados concluíram as voltas;
  - o tempo máximo é atingido;
  - o professor clica em **Encerrar**.
- Quem não completou aparece no resultado como “não concluiu”, mantendo a pontuação conquistada e a colocação calculada pelo progresso.
- O professor pode **Reiniciar sala** e começar outra corrida sem reiniciar o servidor.

## 11. Quedas de conexão

- O servidor mantém a vaga do jogador por **25 s**.
- O veículo fica parado durante a queda.
- O cliente tenta reconectar automaticamente até 5 vezes.
- Ao reconectar, o jogador retorna com a mesma sessão, posição, volta e pontuação.
- Após o prazo, o jogador é removido da sala.

## 12. Telão

O telão é um espectador independente, com:

- câmera geral, do líder, de disputa e de chegada;
- troca automática de câmera a cada 9 s;
- classificação ao vivo, cronômetro, volta e eventos;
- notificações de ultrapassagem, liderança, itens e chegada;
- pódio final com tempos, moedas e pontos;
- controle manual pelas teclas **1–4** e modo automático com **A**.

