# 📚 Documentação do TURBO KIDS

Bem-vindo à documentação da plataforma de corrida 3D multiplayer para escolas.

## Comece por aqui

| Documento | Para quem | Conteúdo |
|---|---|---|
| [Instalação](instalacao.md) | Professor / TI | Passo a passo em Windows, Linux e Docker; rede, firewall e modo offline |
| [Implantação](implantacao.md) | TI | Docker Compose, systemd, Nginx, backup e atualização |
| [Arquitetura](arquitetura.md) | Desenvolvedores | Componentes, fluxo de dados, simulação e decisões técnicas |
| [Regras do jogo](regras-do-jogo.md) | Professor / Desenvolvedores | Controles, voltas, itens, eventos, desafios e pontuação |
| [Eventos WebSocket](eventos-websocket.md) | Desenvolvedores | Protocolo em tempo real e schema de estado |
| [Painel do professor](painel-do-professor.md) | Professor | Como criar salas, controlar corridas e gerenciar perguntas |
| [API REST](api.md) | Desenvolvedores | Endpoints, autenticação e exemplos |
| [Testes](testes.md) | Desenvolvedores / TI | Testes automatizados e resultados |
| [FAQ](faq.md) | Todos | Problemas comuns e soluções |

## Visão rápida

```text
Aluno  ─── navegador ─┐
Aluno  ─── navegador ─┼── HTTP + WebSocket ── Servidor Node.js/Colyseus
Telão  ─── navegador ─┤                         ├── simulação 30 Hz
Professor ─ navegador ┘                         ├── API administrativa
                                                └── data/*.json
```

- **Jogo:** `http://IP-DO-SERVIDOR:2567/`
- **Telão:** `http://IP-DO-SERVIDOR:2567/screen`
- **Professor:** `http://IP-DO-SERVIDOR:2567/admin`
- **Senha padrão:** `professor123` (altere com `ADMIN_PASSWORD`)

## Requisitos resumidos

| Item | Mínimo | Recomendado |
|---|---|---|
| Servidor | 4 núcleos, 8 GB RAM, SSD | 4+ núcleos, 16 GB RAM, SSD, Ethernet Gigabit |
| Clientes | Navegador moderno, WebGL | Chrome/Edge atualizados, rede cabeada |
| Rede | LAN com acesso ao servidor | Switch Gigabit, IP fixo, DNS local |

O servidor não precisa de internet durante as partidas.

