# 🧑‍🏫 Painel do professor

O painel é uma área protegida por senha, servida em:

```text
http://IP-DO-SERVIDOR:2567/admin
```

Senha padrão: **`professor123`** (definida por `ADMIN_PASSWORD`).

> ⚠️ Troque a senha antes de usar na escola. Exemplo:
> `ADMIN_PASSWORD="minha-senha-forte" npm start` ou ajuste no `docker-compose.yml`/`.env`.

## 1. Login

- A senha gera um token aleatório válido por **8 horas**, guardado no navegador.
- O botão **Sair** revoga o token.
- A sessão não é compartilhada entre navegadores.
- Em caso de esquecimento, reinicie o servidor com a variável `ADMIN_PASSWORD` desejada.

## 2. Painel (dashboard)

Mostra:

- salas abertas;
- jogadores conectados;
- tempo de atividade do servidor;
- partidas registradas;
- formulário de criação de partida;
- salas ao vivo com ações rápidas;
- últimas partidas com vencedor, número de pilotos e pontos.

O status de conexão com o servidor aparece no topo e no rodapé da barra lateral. A página atualiza sozinha a cada **2,5 s**.

## 3. Criar uma partida

| Campo | Padrão | Descrição |
|---|---|---|
| Nome da sala | Corrida Turbo Kids | Aparece no telão e no lobby |
| Código | automático | 4 caracteres (A–Z, 2–9). Pode ser personalizado |
| Modo | Corrida única | Corrida única ou Campeonato (várias pistas) |
| Pistas | Parque Turbo | Uma pista na corrida única; lista com ordem no campeonato |
| Voltas | 3 | 1 a **15** |
| Máximo de pilotos | 30 | 1 a 30 |
| Tempo máximo | 4 min | 1 a 60 min por corrida |
| Dificuldade | Fácil | Filtra o banco de perguntas |
| Desafios educativos | Ligado | Podem ser desligados |

No campeonato, todas as 10 pistas vêm marcadas por padrão. Desmarque as que não quiser e mantenha a ordem desejada (o painel usa a ordem exibida).

Ao criar, o painel mostra o código. Compartilhe com os alunos:

- Código: ex.: `ABCD`
- Link direto: `http://IP-DO-SERVIDOR:2567/?code=ABCD`

O botão **🔗 Link** copia o link de entrada para a área de transferência.

## 4. Controlar a corrida

Cada sala possui botões contextuais:

| Ação | Quando aparece | Efeito |
|---|---|---|
| ▶ **Iniciar corrida** | Aguardando | Contagem 3, 2, 1 e largada somente com pilotos PRONTOS (ou roster do campeonato) |
| ⏸ **Pausar** | Em corrida | Congela cronômetro, física e efeitos |
| ▶ **Retomar** | Pausada | Continua de onde parou |
| ⏹ **Encerrar** | Em corrida/pausada/contagem | Vai direto para o pódio |
| ➡ **Próxima pista** | Campeonato encerrado | Troca a pista, volta ao hall e mantém a pontuação |
| ↺ **Reiniciar sala** | Após iniciar | Volta ao lobby; no campeonato, zera e volta à primeira pista |
| 🔒 **Bloquear / 🔓 Desbloquear** | Sempre | Impede/permite novas entradas |
| 📺 **Telão** | Sempre | Abre `/screen?code=CODIGO` em nova aba |
| ✕ **Excluir** | Sempre | Fecha a sala e desconecta os clientes |

Observações:

- A partida só começa com pelo menos 1 jogador PRONTO.
- Jogadores que não clicarem em PRONTO ficam no hall e não entram na pista atual.
- No campeonato, os pilotos da primeira rodada formam o roster e são incluídos automaticamente nas rodadas seguintes.
- Durante a corrida, novos jogadores entram apenas como espectadores.
- Reiniciar a sala não reinicia o servidor nem apaga o histórico.

## 5. Participantes

Na aba **Salas e partidas**, cada sala mostra a lista de pilotos:

- personagem e apelido;
- prontidão;
- se está na pista ou no hall;
- se participa do campeonato;
- volta atual e pontuação;
- botão **remover**.

Jogadores desconectados aparecem esmaecidos/offline. A remoção de um jogador o desconecta imediatamente; ele não pode reconectar com o mesmo token.

## 6. Campeonato

1. Crie a sala no modo **Campeonato** e marque as pistas na ordem desejada.
2. Os alunos entram e marcam **PRONTO**.
3. Ao iniciar, os pilotos prontos formam o roster e correm a primeira pista.
4. **Próxima pista** aparece no painel ao final da corrida: clique para trocar a pista e devolver todos ao hall.
5. No hall, os pilotos podem abrir a **Garagem** e comprar acessórios com as moedas do perfil.
6. Clique em **Iniciar corrida** novamente. Os inscritos entram automaticamente; não é necessário marcar PRONTO de novo.
7. Ao final da última pista, o telão mostra a classificação final do campeonato.
8. **Reiniciar sala** zera o campeonato e volta para a primeira pista.

A pontuação de cada corrida (colocação + moedas + desafios) é somada ao total. O painel mostra a pista atual e a rodada (ex.: 3/10).

## 7. Banco de perguntas

Aba **Banco de perguntas**:

- criar pergunta;
- editar;
- excluir;
- definir categoria, dificuldade e quatro alternativas;
- indicar a resposta correta (A–D);
- ativar/desativar sem excluir.

Categorias iniciais:

- Matemática
- Português
- Ciências
- Conhecimentos Gerais
- Raciocínio Lógico

O banco vem com **27 perguntas** adequadas a crianças de 6 a 8 anos. A dificuldade da sala funciona como teto: uma sala “fácil” usa perguntas fáceis; “média” usa fáceis e médias; “difícil” usa todas.

As perguntas são gravadas em `data/questions.json` (ou no volume Docker). Você pode fazer backup desse arquivo.

## 8. Histórico

Aba **Histórico**:

- data/hora de término;
- sala e código;
- vencedor;
- voltas e quantidade de pilotos;
- classificação completa (posição, moedas, pontos e se concluiu);
- as últimas **300** partidas ficam em `data/history.json`.

O dashboard exibe as 6 partidas mais recentes.

## 9. Telão

- Abra em outra janela/projetor: **📺 Abrir telão**.
- Passe o código na URL: `/screen?code=ABCD`.
- Teclas:
  - **1** visão geral
  - **2** líder
  - **3** disputa
  - **4** chegada
  - **A** modo automático
  - **F** tela cheia
- O modo automático troca de câmera a cada 9 s e prioriza a chegada quando alguém termina.
- Se o telão perder a conexão, recarregue a página; ele não interfere na corrida.

## 10. Roteiro rápido para a aula

1. Ligue o servidor e abra o painel.
2. Crie a sala/campeonato com as configurações desejadas.
3. Abra o telão no projetor com o código.
4. Peça aos alunos para acessarem o endereço e digitarem o código.
5. Confira a lista de pilotos e peça para clicarem em **ESTOU PRONTO**.
6. Clique em **Iniciar corrida**; quem não estiver pronto fica no hall.
7. Acompanhe pelo telão; use **Pausar** se precisar de silêncio/organização.
8. No campeonato, ao final de cada pista clique em **Próxima pista**, permita a compra de acessórios e inicie a próxima.
9. Ao final, mostre o pódio e clique em **Reiniciar sala** para a próxima turma.

## 11. Segurança e boas práticas

- Use uma senha forte e exclusiva da escola.
- Não exponha o painel diretamente na internet sem HTTPS e autenticação adicional.
- Faça backup de `data/` antes de atualizar o sistema.
- Revise as perguntas para alinhar ao conteúdo da turma.
- Evite bloquear a sala com alunos já conectados sem avisar.
- Monitore o número de jogadores; o limite é 30 por sala.


