# Monitoramento e alertas de queda

O backend expõe `GET /health` para que um monitor externo saiba se o serviço está de pé.

## O endpoint

| Situação | Resposta |
|---|---|
| API no ar e banco acessível | `200` com `{"status":"ok","database":"up","uptime":<segundos>}` |
| API no ar, mas banco fora | `503` com `{"status":"error","database":"down"}` |
| API fora do ar | Sem resposta (o monitor detecta por timeout) |

A rota nunca é servida do cache (`Cache-Control: no-store` e fora do `CacheInterceptor`) e não expõe nenhum dado, só o estado do serviço.

## O que configurar

### 1. Monitor de disponibilidade (externo)
Use um serviço gratuito como UptimeRobot ou Better Stack e crie dois monitores, ambos a cada 1 a 5 minutos:

| Monitor | URL | Condição de alerta |
|---|---|---|
| API | `https://<url-do-backend>/health` | status diferente de 200 |
| Site | `https://<url-do-site>/` | status diferente de 200 |

Envie os alertas para um canal que a equipe realmente vê (e-mail de mais de uma pessoa e, de preferência, um grupo de mensagens). Defina quem responde: na semana da SDC (01 a 07/03/2027), o plantão em dupla.

### 2. Healthcheck da Railway
No serviço do backend, em **Settings → Deploy → Healthcheck Path**, informe `/health`. Assim, um deploy que sobe mas não consegue falar com o banco não substitui a versão que está funcionando.

### 3. Notificações de deploy
Em **Settings → Notifications** do projeto na Railway, ative o aviso de falha de deploy para a equipe.

## Como validar a configuração
- [ ] Abrir `https://<url-do-backend>/health` no navegador e ver `status: ok`.
- [ ] Pausar o monitor por alguns minutos ou apontá-lo para uma URL inexistente e confirmar que o alerta chega a quem deve receber.
- [ ] Registrar abaixo quem recebe os alertas.

| Monitor | Quem recebe o alerta | Configurado em |
|---|---|---|
| | | |

## Pendente
Captura de **erros** da aplicação (stack traces do backend e do frontend, por exemplo com Sentry) ainda não está implementada. Ela exige uma conta no serviço e a inclusão de dependências nos dois pacotes, e deve ser decidida pela equipe.
