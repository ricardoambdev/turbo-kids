# ❓ FAQ e solução de problemas

## Instalação e execução

### O jogo precisa de internet?

Não, depois de instalado e compilado. Todos os recursos são servidos pelo servidor local. A internet é usada apenas para baixar dependências na instalação ou a imagem Docker.

### Qual Node.js devo usar?

Node.js **20+** (recomendado 22 LTS). O projeto foi testado com Node 26.

### Como troco a senha do professor?

Defina `ADMIN_PASSWORD` antes de iniciar:

```bash
ADMIN_PASSWORD="minha-senha" npm start
```

Com Docker:

```bash
ADMIN_PASSWORD="minha-senha" docker compose up -d
```

### Posso rodar em um notebook comum?

Sim, para até 30 jogadores recomenda-se 4 núcleos e 8 GB de RAM. Teste com a turma antes.

### `EADDRINUSE: address already in use 0.0.0.0:2567`

Já existe outro processo na porta 2567.

Windows:

```powershell
Get-NetTCPConnection -LocalPort 2567
Stop-Process -Id <PID>
```

Linux:

```bash
sudo lsof -i :2567
sudo kill <PID>
```

Ou use outra porta: `PORT=2568 npm start`.

### O cliente não conecta em `localhost:5173`

No modo `npm run dev`, o Vite roda em 5173 e o servidor em 2567. Verifique:

- o servidor está rodando;
- a variável `VITE_SERVER_URL` (se usada) aponta para o servidor correto;
- o firewall permite a porta 2567.

Em produção, use `npm run build && npm start` e acesse diretamente a porta 2567.

## Jogabilidade

### Não vejo minha sala na tela inicial

A tela inicial só entra automaticamente na sala aberta quando não há código. Digite o código informado pelo professor. Se a corrida já começou, aguarde a próxima ou entre como espectador.

### "A corrida já começou. Entre como espectador."

Novos pilotos só entram enquanto a sala está aguardando. Peça ao professor para reiniciar a sala.

### Meu kart está preso ou fora da pista

- Use as setas para voltar.
- Pressione **R** para retornar à pista (3 s de recarga).
- Fora da pista a velocidade máxima cai bastante.

### O item não é usado

- É preciso ter um item (indicador no canto inferior direito).
- Aperte **Espaço** durante a corrida.
- Itens não podem ser usados antes da largada ou depois de terminar.

### O desafio não aparece

- A sala precisa estar com **desafios educativos** ligados.
- O primeiro surge em torno de 12 s de corrida; depois a cada 26 s.
- Pilotos no hall ou já finalizados não recebem desafios.
- Corridas muito curtas (1 volta terminando antes) podem ter apenas um desafio.

### O kart parou no meio da corrida por causa de uma pergunta

É o comportamento correto. O desafio é **bloqueante**: o kart fica parado até o piloto acertar. Se errar, outra pergunta é enviada (tentativa 2, 3…). Ao acertar, recebe +25 pontos, um turbo e volta a correr.

### Onde ficam as moedas que eu coletei?

As moedas vão para o **perfil local** do navegador (`localStorage`). Abra o jogo no mesmo computador e clique em **🛠️ Garagem** no hall para gastá-las em acessórios.

### Comprei um acessório. Ele vale para esta corrida?

Acessórios comprados no hall valem para a próxima corrida em que o piloto entrar. Eles são permanentes naquele navegador. Se você comprar durante o hall de um campeonato, o efeito entra na próxima pista.

### Por que meu amigo entrou na corrida e eu fiquei no hall?

Somente quem clicou em **ESTOU PRONTO** entra. Quem não clicou permanece no hall até a próxima corrida. No campeonato, quem entrou na primeira rodada forma o roster e corre as pistas seguintes automaticamente.

### Quantas voltas posso configurar?

De **1 a 15** por corrida. Para turmas pequenas, 1–3 voltas costumam ser suficientes.

### O que é o modo campeonato?

O professor escolhe várias pistas; os pilotos correm todas em sequência e somam pontos. Entre as pistas, todos voltam ao hall, podem comprar acessórios e o professor clica em **Próxima pista** ao final de cada corrida.

### Por que o carro derrapa nas curvas?

É intencional. As pistas têm curvas fechadas e o kart desliza quando entra rápido demais. Freie antes da curva e acelere na saída. Pneus de Corrida e suspensão ajudam; o evento "Pista Escorregadia" aumenta a derrapagem.

### Quantas pistas existem?

**10**: Parque Turbo, Floresta Veloz, Deserto Ardente, Montanha Nevada, Fazenda Saltitante, Cidade Neon, Praia Radical, Castelo Mágico, Vulcão Turbulento e Espaço Sideral.

### O telão não mostra a corrida

- Confirme o código em `/screen?code=CODIGO`.
- Verifique se o servidor está acessível.
- Recarregue a página do telão; ele não afeta a corrida.
- Use os botões de câmera ou a tecla **A** para o modo automático.

### Câmera mudando de lado

A câmera acompanha a direção real do movimento com inércia e sem inclinação lateral brusca. Se o kart sair da pista e derrapar muito, a câmera pode acompanhar o deslize; pressione **R** para voltar ao traçado.

### O jogo está lento

- Mude a qualidade gráfica para **Baixa** antes de entrar.
- Feche outras abas/programas.
- Use rede cabeada.
- Evite 30 jogadores em computadores muito antigos; comece com 10–15.

## Áudio

### Não ouço som

O navegador exige interação para liberar áudio. Clique na página, use o botão 🔊 no HUD e verifique o volume do sistema.

### Não ouço o motor ou a derrapagem

- O som do motor só toca durante a corrida (não no lobby).
- O chiado de pneus aparece quando o kart derrapa de verdade; em curvas suaves pode não soar.
- Verifique se o botão 🔊 está ativo e se o navegador não está silenciando a aba.

### A música de fim de corrida não toca

- Ela é o arquivo `resources/music_endrace.mp3`, copiado para `public/sounds/music_endrace.mp3`.
- O navegador pode bloquear reprodução automática até o primeiro clique; clique no botão de som.
- No telão, use o botão de som ao lado dos controles de câmera.

## Sala e conexão

### Um aluno caiu. Ele perde a corrida?

Não. O servidor guarda a vaga por 25 s. O cliente tenta reconectar automaticamente e retorna com a mesma posição e pontuação. Após esse prazo, o jogador é removido.

### Quantos jogadores por sala?

Até **30 pilotos**. Espectadores (telão) não ocupam vagas de piloto e podem ser vários.

### Posso ter mais de uma sala ao mesmo tempo?

Sim. Cada sala tem código próprio, configurações e corrida independentes. O servidor suporta várias salas pequenas; para 30 jogadores simultâneos, use uma sala.

### O histórico desapareceu

Verifique se `DATA_DIR` aponta para a mesma pasta de antes (ou se o volume Docker foi mantido). Faça backup de `data/questions.json` e `data/history.json`.

## Administração

### Como faço backup?

Copie a pasta `data/` ou use o comando de backup do Docker descrito em [Implantação](implantacao.md).

### Posso editar perguntas durante a corrida?

Sim. A alteração vale para os próximos desafios; o desafio em andamento não muda.

### Como apagar o histórico?

Pare o servidor, apague `data/history.json` e reinicie. As perguntas ficam em `questions.json`.

### Como reiniciar tudo sem perder perguntas?

Use **Reiniciar sala** no painel. Para reiniciar o servidor, pare e inicie o processo; as salas em memória são encerradas, mas perguntas e histórico permanecem.

## Desenvolvimento

### Onde altero as cores/personagens?

- Personagens e veículos: `packages/shared/src/config.ts`.
- Pistas, temas, traçados e nomes: `packages/shared/src/track.ts`.
- Acessórios e preços: `packages/shared/src/config.ts` (`ACCESSORIES`).
- Cenário 3D: `apps/game-client/src/engine/world.ts`.
- Física/derrapagem: `packages/shared/src/config.ts` (`KART`) e `apps/game-server/src/RaceRoom.ts`.
- Interface: `apps/game-client/src/styles/*.css`.

### Como adicionar uma pergunta inicial?

Edite `packages/shared/src/questions.ts` (seed) ou use o painel. O seed só é usado quando `questions.json` ainda não existe.

### Como rodar os testes?

Veja [Testes](testes.md).

### Por que não há Laravel/MySQL?

O MVP priorizou uma corrida estável e instalação simples em um único serviço. O caminho de migração está descrito em [Arquitetura](arquitetura.md#8-decisões-técnicas-e-desvios-da-especificação).

## Ainda com problema?

1. Verifique os logs do servidor.
2. Abra `GET /api/health`.
3. Tente em outro computador/navegador.
4. Confirme firewall e IP.
5. Abra uma issue no repositório com: versão do Node, sistema, mensagem de erro e passos para reproduzir.

