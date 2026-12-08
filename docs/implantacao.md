# 🚀 Implantação no servidor da escola

Este documento descreve a instalação permanente do TURBO KIDS em um servidor local.

## 1. Opções de implantação

| Opção | Indicada para | Complexidade |
|---|---|---|
| Node.js + systemd (Linux) | Servidor dedicado Ubuntu/Debian | Média |
| Docker Compose (Linux/Windows) | Instalação padronizada e fácil atualização | Baixa |
| Node.js + tarefa agendada (Windows) | Servidor Windows | Média |

Em todos os casos, apenas a porta **2567/tcp** precisa estar acessível na LAN.

## 2. Docker Compose (recomendado)

### Instalação

```bash
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-plugin
sudo systemctl enable --now docker

sudo mkdir -p /opt/turbo-kids
sudo chown -R $USER:$USER /opt/turbo-kids
cd /opt/turbo-kids
git clone https://github.com/ricardoambdev/turbo-kids.git .
cp .env.example .env
```

Edite `.env`:

```dotenv
PORT=2567
ADMIN_PASSWORD=uma-senha-forte-da-escola
```

Suba o serviço:

```bash
docker compose up -d --build
docker compose ps
docker compose logs -f --tail=100
```

Teste:

```bash
curl http://localhost:2567/api/health
```

### Atualização

```bash
cd /opt/turbo-kids
git pull
docker compose up -d --build
```

O volume `turbo-kids-data` preserva perguntas e histórico.

### Backup dos dados

```bash
docker run --rm \
  -v turbo-kids-data:/data \
  -v "$PWD/backups:/backup" \
  alpine sh -c "tar czf /backup/turbo-kids-$(date +%F).tar.gz -C /data ."
```

Restaure parando o serviço e extraindo o arquivo no volume.

### Logs e saúde

```bash
docker compose logs --tail=200
curl -s http://localhost:2567/api/health
docker inspect --format='{{json .State.Health}}' turbo-kids
```

## 3. Linux com systemd

### Preparação

```bash
sudo useradd --system --home /opt/turbo-kids --shell /usr/sbin/nologin turbokids
sudo mkdir -p /opt/turbo-kids
sudo chown -R turbokids:turbokids /opt/turbo-kids
sudo -u turbokids git clone https://github.com/ricardoambdev/turbo-kids.git /opt/turbo-kids
cd /opt/turbo-kids
sudo -u turbokids npm install
sudo -u turbokids npm run build
sudo -u turbokids mkdir -p data
```

### Serviço

Copie o arquivo de exemplo e ajuste a senha:

```bash
sudo cp infrastructure/systemd/turbo-kids.service /etc/systemd/system/
sudo nano /etc/systemd/system/turbo-kids.service
```

O arquivo usa:

```ini
WorkingDirectory=/opt/turbo-kids
Environment=ADMIN_PASSWORD=troque-esta-senha
ExecStart=/usr/bin/node apps/game-server/dist/index.js
```

Ative:

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now turbo-kids
sudo systemctl status turbo-kids
sudo journalctl -u turbo-kids -f
```

Após alterações:

```bash
sudo systemctl restart turbo-kids
```

### Atualização

```bash
cd /opt/turbo-kids
sudo systemctl stop turbo-kids
sudo -u turbokids git pull
sudo -u turbokids npm install
sudo -u turbokids npm run build
sudo systemctl start turbo-kids
```

## 4. Windows como serviço

### Opção A — NSSM

1. Baixe o NSSM.
2. Execute `nssm install TURBO-KIDS`.
3. Configure:
   - Path: `C:\Program Files\nodejs\node.exe`
   - Startup directory: `C:\turbo-kids`
   - Arguments: `apps\game-server\dist\index.js`
   - Environment: `PORT=2567`, `ADMIN_PASSWORD=...`, `DATA_DIR=C:\turbo-kids\data`
4. `nssm start TURBO-KIDS`.

### Opção B — Agendador de Tarefas

1. Crie uma tarefa “Ao iniciar o computador”.
2. Ação: iniciar `powershell.exe`.
3. Argumentos:

```powershell
-NoProfile -ExecutionPolicy Bypass -File "C:\turbo-kids\scripts\start.ps1" -Port 2567 -AdminPassword "SUA-SENHA"
```

4. Marque “Executar estando o usuário conectado ou não” e “Executar com privilégios mais altos”.
5. Libere a porta 2567 no firewall.

## 5. Nginx como proxy reverso (opcional)

Útil para usar um domínio amigável (`http://turbo-kids.local`) ou HTTPS.

```bash
sudo apt-get install -y nginx
sudo cp infrastructure/nginx/turbo-kids.conf /etc/nginx/sites-available/turbo-kids
sudo ln -s /etc/nginx/sites-available/turbo-kids /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl reload nginx
```

O arquivo já configura o upgrade de WebSocket:

```nginx
proxy_set_header Upgrade $http_upgrade;
proxy_set_header Connection $connection_upgrade;
proxy_read_timeout 3600s;
proxy_buffering off;
```

### DNS local

No DNS da escola, crie:

```text
A    turbo-kids.local    192.168.0.10
```

Ou, em cada cliente, adicione ao arquivo `hosts`:

```text
192.168.0.10   turbo-kids.local
```

### HTTPS opcional

Para usar HTTPS na rede local, gere um certificado interno e ajuste:

```nginx
listen 443 ssl;
ssl_certificate     /etc/ssl/turbo-kids/cert.pem;
ssl_certificate_key /etc/ssl/turbo-kids/key.pem;
```

O jogo funciona em HTTP na LAN; HTTPS é recomendado apenas se o painel for exposto além da rede local.

## 6. IP fixo e firewall

- Reserve um IP fixo no roteador (DHCP reservation) ou configure manualmente.
- Libere a porta `2567/tcp`:

```bash
sudo ufw allow 2567/tcp
sudo ufw status
```

```powershell
New-NetFirewallRule -DisplayName "TURBO KIDS" -Direction Inbound -Protocol TCP -LocalPort 2567 -Action Allow
```

- Prefira rede cabeada para o servidor e para os computadores dos alunos.
- Evite NAT/proxy entre alunos e servidor na mesma LAN.

## 7. Backup e restauração

Dados importantes:

```text
data/questions.json
data/history.json
```

Backup simples (Linux, instalação direta):

```bash
tar czf /var/backups/turbo-kids-$(date +%F).tar.gz \
  -C /opt/turbo-kids data
```

Docker: veja a seção 2.

Restauração:

1. pare o serviço;
2. substitua os arquivos em `data/` (ou no volume);
3. inicie o serviço;
4. confira o painel.

## 8. Monitoramento

- `GET /api/health` retorna salas, jogadores, uptime e versão.
- O Docker Compose já possui healthcheck.
- Para monitorar de outro computador:

```bash
watch -n 5 'curl -s http://192.168.0.10:2567/api/health'
```

- Acompanhe o log do servidor para erros de WebSocket e desconexões.

## 9. Desempenho

Metas e recomendações:

| Indicador | Meta |
|---|---|
| Jogadores simultâneos | 30 |
| Simulação | 30 Hz |
| Atualização de estado | 20 Hz |
| Latência LAN | < 50 ms |
| FPS dos clientes | 30–60 |

- Use **qualidade gráfica Baixa** em computadores antigos (menos partículas/sombras).
- No telão, prefira resolução 1080p e qualidade Média/Alta.
- Evite Wi-Fi congestionado no horário da aula.
- O servidor de referência (4 núcleos, 8 GB) atende com folga o teste de 30 pilotos.

## 10. Checklist de homologação

- [ ] `curl /api/health` responde `ok: true` no servidor.
- [ ] Outro computador abre o jogo pelo IP.
- [ ] Login do professor funciona com a senha alterada.
- [ ] Criar sala, entrar com 2 alunos, marcar PRONTO e iniciar corrida.
- [ ] Verificar que quem não marcou PRONTO fica no hall.
- [ ] Testar uma pista com curvas fechadas e a derrapagem.
- [ ] Coletar moedas, abrir a Garagem e comprar um acessório.
- [ ] Responder um desafio errado e confirmar que outra pergunta aparece.
- [ ] Criar um campeonato com pelo menos 2 pistas e avançar com **Próxima pista**.
- [ ] Telão conecta com o código, mostra a pista e o ranking.
- [ ] Pausa/retomada/encerramento funcionam.
- [ ] Resultado e classificação do campeonato aparecem e são salvos no histórico.
- [ ] Reiniciar sala permite uma segunda corrida/campeonato.
- [ ] Teste com 30 conexões (opcional, recomendado).
- [ ] Funcionamento após desligar a internet.
- [ ] Backup dos dados configurado.

