# 🛠️ Instalação

Este guia cobre a instalação do TURBO KIDS em Windows e Linux, com ou sem Docker, além da configuração da rede local da escola.

## 1. Requisitos

### Servidor

| Recurso | Mínimo | Recomendado |
|---|---|---|
| Processador | 4 núcleos | 4+ núcleos modernos |
| Memória | 8 GB | 16 GB |
| Disco | 2 GB livres (SSD) | SSD |
| Rede | Ethernet 100 Mbps | Ethernet Gigabit |
| Sistema | Windows 10/11, Ubuntu 22.04+ ou similar | Ubuntu Server 24.04 LTS |
| Software | Node.js 20+ **ou** Docker | Node.js 22 LTS / Docker Compose |

### Clientes (alunos)

- Navegador atualizado: Chrome, Edge ou Firefox.
- WebGL habilitado (padrão na maioria dos computadores).
- Teclado com setas e barra de espaço.
- Conexão com o servidor pela rede local.

> Não é necessário instalar nada nos computadores dos alunos.

## 2. Instalação com Node.js

### Windows

1. Instale o **Node.js 22 LTS** em <https://nodejs.org>.
2. Abra o **PowerShell** na pasta do projeto.
3. Execute:

```powershell
npm install
npm run build
npm start
```

Ou use o script pronto:

```powershell
./scripts/start.ps1 -Port 2567 -AdminPassword "minha-senha"
```

4. Libere a porta no firewall (execute como Administrador):

```powershell
New-NetFirewallRule -DisplayName "TURBO KIDS" -Direction Inbound -Protocol TCP -LocalPort 2567 -Action Allow
```

5. Descubra o IP do servidor:

```powershell
ipconfig
```

6. Nos computadores dos alunos, acesse `http://IP-DO-SERVIDOR:2567/`.

### Linux (Ubuntu/Debian)

```bash
# Node.js 22 via NodeSource
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

cd /opt
sudo git clone https://github.com/ricardoambdev/turbo-kids.git
sudo chown -R $USER:$USER turbo-kids
cd turbo-kids
npm install
npm run build
ADMIN_PASSWORD="minha-senha" npm start
```

Liberar a porta:

```bash
sudo ufw allow 2567/tcp
```

Acesse `http://IP-DO-SERVIDOR:2567/`.

Para manter o jogo rodando após fechar o terminal, veja [Implantação](implantacao.md) (systemd ou Docker).

## 3. Instalação com Docker (recomendada)

Pré-requisito: Docker Engine + Docker Compose plugin.

```bash
git clone https://github.com/ricardoambdev/turbo-kids.git
cd turbo-kids

# opcional: criar .env com ADMIN_PASSWORD
cp .env.example .env

docker compose up -d --build
docker compose logs -f
```

O jogo fica em `http://IP-DO-SERVIDOR:2567/`.

O volume `turbo-kids-data` guarda perguntas e histórico. Para trocar a senha:

```bash
ADMIN_PASSWORD="minha-senha-forte" docker compose up -d
```

Comandos úteis:

```bash
docker compose ps
docker compose restart
docker compose down          # para o serviço (mantém dados)
docker compose down -v       # apaga também perguntas e histórico
```

## 4. Variáveis de ambiente

| Variável | Padrão | Descrição |
|---|---|---|
| `PORT` | `2567` | Porta HTTP e WebSocket |
| `HOST` | `0.0.0.0` | Interface de escuta |
| `ADMIN_PASSWORD` | `professor123` | Senha do painel do professor |
| `DATA_DIR` | `./data` | Pasta de perguntas/histórico |
| `CLIENT_DIST` | `apps/game-client/dist` | Arquivos compilados do cliente |
| `VITE_SERVER_URL` | — | URL do servidor usada pelo Vite em desenvolvimento |

Copie `.env.example` para `.env` e ajuste. O servidor lê variáveis do ambiente (o Docker Compose já faz isso).

> ⚠️ **Sempre altere `ADMIN_PASSWORD` em produção.**

## 5. Rede local

### IP fixo no servidor

Configure um IP fixo ou reserva DHCP para o servidor. Exemplo: `192.168.0.10`.

### DNS local (opcional)

Para os alunos digitarem `http://turbo-kids.local` em vez do IP:

**Windows Server / roteador com DNS local:** crie um registro A `turbo-kids.local → 192.168.0.10`.

**Solução simples com arquivo hosts (em cada cliente):**

- Windows: `C:\Windows\System32\drivers\etc\hosts`
- Linux/macOS: `/etc/hosts`

```text
192.168.0.10   turbo-kids.local
```

### Firewall

| Sistema | Comando |
|---|---|
| Windows | `New-NetFirewallRule -DisplayName "TURBO KIDS" -Direction Inbound -Protocol TCP -LocalPort 2567 -Action Allow` |
| Ubuntu (ufw) | `sudo ufw allow 2567/tcp` |
| Fedora (firewalld) | `sudo firewall-cmd --permanent --add-port=2567/tcp && sudo firewall-cmd --reload` |

### Boas práticas

- Prefira **cabo** nos computadores que vão jogar; Wi-Fi congestionado aumenta a latência.
- Separe a rede dos alunos da rede administrativa, se possível.
- Evite proxies que façam buffering de WebSocket na rede local.
- Teste com 2–3 computadores antes da aula.

## 6. Funcionamento sem internet

O jogo foi projetado para operar **offline** após a instalação:

- Three.js, Colyseus e todo o código são servidos pelo próprio servidor.
- Não há fontes, imagens, modelos 3D ou bibliotecas carregadas de CDNs.
- As perguntas e o histórico ficam no servidor local.
- O único acesso externo necessário é durante a instalação (`npm install` / build da imagem Docker).

Checklist offline:

- [ ] `npm install` e `npm run build` já foram executados (ou a imagem Docker foi construída).
- [ ] O servidor inicia sem consultar a internet.
- [ ] O firewall libera a porta 2567.
- [ ] Teste abrindo as três telas em outro computador da rede.

## 7. Atualização

```bash
git pull
npm install
npm run build
# reinicie o serviço
npm start
```

Com Docker:

```bash
git pull
docker compose up -d --build
```

Os dados em `data/` (ou no volume Docker) são preservados.

## 8. Solução de problemas

| Sintoma | Causa provável | Solução |
|---|---|---|
| Página não abre em outro PC | Firewall ou IP errado | Libere a porta; confirme o IP com `ipconfig`/`ip addr` |
| "Nenhuma sala aberta" | Sala não criada, bloqueada ou já iniciada | Crie/libere uma sala no painel |
| Tela preta no jogo | WebGL desabilitado | Atualize o navegador; verifique aceleração de hardware |
| Som não toca | Bloqueio de áudio do navegador | Clique na página antes; use o botão 🔊 |
| Queda de conexão frequente | Wi-Fi instável | Use cabo; verifique switch/roteador |
| `EADDRINUSE` ao iniciar | Outro processo na porta 2567 | Pare o processo antigo ou use `PORT=2568` |
| Painel não entra | Senha incorreta | Veja `ADMIN_PASSWORD`; padrão `professor123` |
| Perguntas/histórico sumiram | `DATA_DIR` ou volume trocado | Restaure o diretório/volume usado antes |

Mais soluções em [FAQ](faq.md).

