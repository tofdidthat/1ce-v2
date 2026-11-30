# 1CE v2 — Architecture, operations and release guide

> **TikTok publishing:** [TikTok integration](tiktok-integration.md) records the connection flow, the private R2 artifact delivery path, the shared publication worker, and the draft upload release gates.

> **Instagram connection R1 (PR candidate, 2026-11-15):** `docs/instagram-integration.md` defines new optional Meta Instagram Business Login credentials, encrypted per-account connections, backend OAuth state binding, and Upload connect/disconnect UI. **This does not enable Reel publishing**, public visibility, Meta media upload, or new queue workers. The active YouTube private-by-default workflow is unchanged. Never expose private R2 objects to Meta without a reviewed transfer strategy and per-target explicit public confirmation. Merge/deployment/Meta app configuration are separate steps; see the integration guide and verify CI before release.

> **Canonical technical reference.** Current-state checkpoint verified on **2026-11-08 UTC** against `main` commit `8b195df98ef062b01a9b6ea10abc9ecf9c8fa20c` (PR #83), before this documentation-only update. Historical plans below retain their original dates. GitHub, Railway and Vercel state may change; recheck them before any new release. Private environment settings, credentials, Cloudflare state and complete browser E2E coverage are not proven by this document. Keep historical notes recoverable through Git/PR history, without creating duplicate Markdown files.

## 0. Verified current baseline and next work (2026-11-08 UTC)

**Source of truth:** Public GitHub repository [`tofdidthat/1ce-v2`](https://github.com/tofdidthat/1ce-v2), current source commit **`8b195df98ef062b01a9b6ea10abc9ecf9c8fa20c`** from [PR #83](https://github.com/tofdidthat/1ce-v2/pull/83). Keep legacy v1 `tofdidthat/1ce` strictly read-only. The v2 API is TypeScript/Node 22 on Railway with v2 PostgreSQL and private Cloudflare R2; the React/TypeScript web app is on Vercel. Frontend: https://1ce-v2-tofdidthat.vercel.app. API: https://1ce-v2-production.up.railway.app.

**Verified progression (source/CI facts, not permission for another deployment):**

| PR | State | Result |
| --- | --- | --- |
| [#63](https://github.com/tofdidthat/1ce-v2/pull/63), [#64](https://github.com/tofdidthat/1ce-v2/pull/64) | Merged | Player/Home and shared CSS/Public Profile maintainability work; keep one persistent player and shared components |
| [#67](https://github.com/tofdidthat/1ce-v2/pull/67) | Merged | Previously successful CircleCI two-job pilot, retained for reference only |
| [#68](https://github.com/tofdidthat/1ce-v2/pull/68) | Merged | Return to GitHub Actions on public repo; every non-draft PR receives required full CI |
| [#66](https://github.com/tofdidthat/1ce-v2/pull/66) | Merged | Pack-tracks owner, media-kind and READY checks; owned empty pack returns 200, missing/foreign/deleted pack 404 |
| [#65](https://github.com/tofdidthat/1ce-v2/pull/65) | Merged | Read-contract characterization tests and disposable PostgreSQL coverage, reconciled with #66 |
| [#69](https://github.com/tofdidthat/1ce-v2/pull/69) | Merged | Removed stale API contract instructions from this guide |
| [#70](https://github.com/tofdidthat/1ce-v2/pull/70) | Merged, `c31c9a1` | First API-B extraction: four private metadata GET handlers into `apps/api/src/library-read-metadata.ts`, original dispatcher and all upload/streaming paths preserved |

**Current release and product checkpoint (verified 2026-11-08 UTC):** PR #72 extracted private streaming to `apps/api/src/library-streaming.ts` while keeping facade gates and uploads intact. PRs #73/#76/#78/#79 improved in-session refresh and reuse; caches remain memory-only. PRs #81?#83 restored inline pack details on Home and Profile, removed the Home header for an open pack, and aligned spacing and Back. PR #74 removed the Profile logo while retaining Back. Historical overlay experiments #77/#80 were superseded by #81?#83. Vercel deployment of `8b195df` was READY; the login-used `1ce-v2-tofdidthat.vercel.app` alias was directly verified on that deployment. Railway skipped frontend-only changes; deployed API commit `697a2b1` from #72 previously reported SUCCESS and `/health` returned `{ok:true,service:"1ce-v2-api"}` at this checkpoint. User reports describe observed behavior, not comprehensive authenticated E2E.

**Alias and login:** `1ce-v2.vercel.app` is the configured Vercel production domain; `1ce-v2-tofdidthat.vercel.app` is a separate manually assigned alias used by the current login flow. It can remain on an old deployment after new merges. Verify the alias against the intended production deployment after each release; changing production aliases, OAuth or Railway configuration requires user approval. The API uses a configured web origin for CORS and OAuth callback; cross-origin changes need an explicit plan and careful login/PKCE validation. Do not infer or disclose secret values.

**Reload and offline:** On F5, in-memory Home, owner-pack and viewer-scoped cover caches are lost; session, project metadata and cover authorization are requested again. Owner-only in-session reuse is not persistent offline capability. The owner has expressed interest in an Untitled-like experience for their own library; no persistent offline design or implementation is approved yet. A proposal must address storage limits/eviction, account separation, logout and shared devices, authorization and revocation, version synchronization/deletion, downloads deduplicated across packs, browser support and failure recovery before code or data policy changes. Never grant offline access to others' private media merely because a project is saved.

**Release evidence at that commit:** [GitHub Actions main run 42433343084](https://github.com/tofdidthat/1ce-v2/actions/runs/42433343084) completed **7/7 success**; Railway deployment of `c31c9a1` reported **SUCCESS**, including a successful `/health` deployment healthcheck; Vercel production deployment of the same commit reported **READY**. The user subsequently reported that the site was functioning correctly after the PR #70 deployment (**manual user report**, not an independently recorded two-account or exhaustive browser E2E test).

**CI and branch safety:** Active GitHub ruleset `1ce-main-protection` requires a PR, squash merge, prohibits deletion/force-push, and requires seven passing GitHub Actions checks: `dependency-audit`, `s2-local-s3-syntax-preflight`, `s2-postgres-migration-smoke`, `api-tests`, `railway-api-smoke`, `web-build (22)`, `web-build (26)`. CircleCI checks are no longer required; its three automated triggers were disabled **per user report**, not directly verified through CircleCI. `.circleci/` remains for rollback. A public repository is **not** permission to commit secrets or run destructive tests on real R2/DB.

**Next work (historical 2026-11-08 statement, superseded by 2026-11-15 checkpoint):** Priorizar os gates de migração de `1ce.lol`, observando `docs/domain-cutover-1ce-lol.md`. Experiência offline permanece futura; não confundir fase histórica com estado atual.

## 0A. Roadmap adotado — produto completo e substituição da v1 (2026-11-12)

Registro de planejamento autorizado pelo usuário a partir dos 15 itens fornecidos. Rust fica fora do escopo. Esta seção substitui a orientação anterior de priorizar a investigação offline em **Next work**; a baseline histórica acima permanece datada e não comprova o estado atual dos serviços. Prioridade imediata: waveform, depois sincronização dos domínios e Upload com fila persistente.

Estados permitidos: **Pendente**, **Em andamento**, **Em validação**, **Concluído**. Todos os itens começam como **Pendente**: funcionalidades existentes e PRs anteriores não demonstram a conclusão destes critérios. Em andamento exige responsável, branch e escopo; Em validação exige PR e evidências; Concluído exige revisão, checks e validação real aplicável. Registrar PRs, dependências, resultados e pendências neste guia a cada avanço. Nenhum item possui nova implementação ou validação operacional por este registro.

### Fase 1 — Melhorias e funcionalidades principais

#### R01 — Waveform instantânea
- Estado: **Em validação**. Responsável: BOSS (T021); integração na branch `agent/2/T025-v2-combined`, em uma única PR com as entregas coordenadas. Edu não executou alterações devido a falhas internas antes de iniciar.
- Escopo: gerar e persistir as 84 barras uma única vez por versão do áudio original; reutilizar em Home, packs e perfis, com acesso autorizado e sem duplicar mídia.
- Conclusão: após F5 e navegação, as barras vêm dos dados persistidos, sem baixar/decodificar o áudio inteiro só para desenhá-las; conferir pela rede. Cobrir acervo existente, mudança de áudio, falha de geração e tentativas idempotentes. Validar player, seek e isolamento entre contas.
- Implementação candidata: `GET /api/public/waveform/:owner/:file` reaplica a autorização de áudio existente em toda leitura e retorna somente 84 barras JSON. A primeira consulta de cada original gera a waveform no servidor; seguintes consultas, inclusive após F5/reinício da API, leem `v2_audio_waveforms` no PostgreSQL. Não há download/decodificação de áudio pelo frontend para desenhar. Acervo antigo é atendido sob demanda; não se trata de backfill antecipado de toda a biblioteca.
- Geração: worker isolado, MP3/WAV em streaming, envelope compacto incluindo ambos os canais, 90s de deadline, uma geração por processo e lease de arquivo com fencing/expiração entre réplicas. Versão inclui SHA quando disponível, chave imutável, bytes e algoritmo. Arquivos READY anteriores ao registro de SHA usam a identidade imutável e tamanho sem reescrever originais. SHA existente e tamanho são conferidos durante leitura de R2; erro não bloqueia playback e tem cooldown/retry. A tabela aditiva da migration `015_audio_waveforms.sql` também é inicializada de forma idempotente na primeira consulta autorizada, seguindo o padrão existente de módulos da API. Exclusão do arquivo elimina as barras por FK CASCADE.
- Evidências locais: API 199 testes, web 168 testes, typecheck/build web e API, política TypeScript e auditoria de dependências de produção sem vulnerabilidades conhecidas. MP3 sintético de 440Hz e WAV PCM estéreo são decodificados de verdade; testes de rota usam adaptador DB isolado. A suíte ZIP Windows exige `C:/Program Files/Git/usr/bin` no PATH para o `unzip` existente. CI acrescenta `waveform-pg-smoke.mjs` em PostgreSQL descartável para persistência, autorização, versão, fencing, recuperação e cascade. **Ainda pendentes:** resultado da CI na HEAD unificada e validação browser/R2 da versão candidata; testes locais não demonstram produção. Nenhuma publicação/merge de implementação foi executado neste checkpoint.


#### R02 — 1CE Upload real em TypeScript
- Estado: **Em validação — primeira entrega YouTube implementada na PR #93 (2026-11-14)**. BOSS: API, conexão, renderização e executor; Du/T026: interface e transporte de arquivos. Demais destinos/vídeo original continuam pendentes; R02 amplo não está concluído.
- A interface usa o init/PUT/complete v2 existente com SHA e deduplicação, sem criar beats/packs extras nem copiar originais. Aceita imagem + MP3/WAV para YouTube: Shorts 9:16 até 3 minutos e standard 16:9 até 20 minutos; áudio 150 MiB, imagem 15 MiB/32 Mpixels/8192 px por lado, render MP4 até 256 MiB. Não há corte silencioso de áudio. Limite de Shorts conferido na [documentação oficial](https://support.google.com/youtube/answer/15424877?hl=en).
- Conexão: POST autenticado e com Origin exato cria ticket; navegação top-level no backend instala cookie HttpOnly/Secure/SameSite=Lax e encaminha ao Google com state e PKCE. O callback já registrado do Google é reutilizado com state prefixado, sem mudar o login normal; exige o mesmo usuário ainda autenticado e consome o state uma vez. Escopos youtube.upload e youtube.readonly são verificados e o canal confirmado antes de gravar refresh token criptografado. Tokens de acesso não são persistidos.
- AES-256-GCM usa contexto por proprietário/finalidade e chave derivada de PUBLISH_TOKEN_KEY ou, se ausente, do segredo OAuth v2. Credenciais e URLs de sessão retomável jamais entram no JSON público, frontend, Git ou logs. Rotacionar a chave/segredo exige reconectar os canais. YOUTUBE_CLIENT_ID/SECRET (em conjunto) e YOUTUBE_REDIRECT_URI permitem um app separado; o padrão reaproveita GOOGLE_CLIENT_ID/SECRET/REDIRECT_URI existentes. Desconexão revoga a concessão Google; quando o client é compartilhado, outros escopos desse mesmo app também podem exigir novo consentimento.
- O runtime instala FFmpeg por railpack.json (deploy.aptPackages). Não troca build/start existentes. Configuração OAuth HTTPS, WEB_ORIGIN e R2 deve estar presente para a capacidade ficar disponível; FFMPEG_PATH permite teste local. Google Cloud precisa ter a API YouTube habilitada e permitir consentimento desses escopos. Nada provisiona uma conta Google/YouTube ou importa tokens v1.
- O executor renderiza imagem + áudio em H.264/AAC por argumentos locais (sem shell ou entradas de rede), usa originais READY do mesmo dono e cria somente artefatos derivados privados. Artefatos são registrados antes do PUT, persistidos para retomada e removidos após sucesso; abandonados/ambíguos expiram em 7 dias, com limpeza restrita ao prefixo publishing/users/ e sem remover artefatos usados por tentativas ativas. Os registros de limpeza sobrevivem à remoção da conta. Temporários ficam em diretório único e são removidos ao finalizar a tentativa.
- O adaptador YouTube inicia sessão retomável, faz probe e envia chunks. A URL criptografada é gravada antes de qualquer byte de vídeo. Confirmação final perdida leva a novo probe da mesma sessão, nunca à criação de outro vídeo. A visibilidade efetiva é consultada; restrição/rejeição do provedor vira needs_review com o ID conhecido, sem alegar publicação pública nem oferecer retry cego. Protocolo: [YouTube resumable](https://developers.google.com/youtube/data/guides/using_resumable_upload_protocol).
- QA de navegador local (2026-11-14): componente React real em fixture isolada, mídia sintética e transporte bloqueado para qualquer provedor real. Desktop e mobile 375×844: seleção de imagem/áudio e dois formatos, init/PUT/complete, um aceite, histórico/links, ausência de overflow e botão bloqueado após aceite para impedir submissão repetida do mesmo formulário. Não comprova consentimento Google, R2 real ou publicação externa. Fixture e processo de QA removidos ao terminar; não entram no deploy.
- Evidências candidatas: API local 217/217 e web 187/187; FFmpeg real gerou MP4 com áudio e dimensões corretas nos dois formatos usando PNG/WAV sintéticos, e rejeitou áudio acima do limite de Shorts. CI inicial do backend passou 7/7; CI na HEAD final com UI ainda será revalidada. Testes OAuth/YouTube/R2 usam transportes controlados, não um canal real. **Ainda falta:** consentimento no app Google real e publicação de mídia escolhida/autorizada pelo usuário, mais aceitação browser/R2 do runtime publicado. Nenhum vídeo externo foi enviado durante o desenvolvimento.

#### R03 — Fila e histórico de publicações
- Estado: **Em validação — execução durável YouTube ligada à API/UI na PR #93**. Migrations 016/017 são aditivas e inicializadas idempotentemente pelo módulo; nenhuma migração foi aplicada diretamente à produção neste checkpoint.
- POST /api/publishing/jobs aceita apenas dono autenticado, Origin exato, conexão e originais READY próprios. O aceite grava tarefa e destinos atomicamente no PostgreSQL. UUID idempotente é vinculado a metadados, mídia e privacidade; retry da submissão preserva o mesmo corpo/UUID e reutiliza IDs de arquivos. Até 10 jobs ativos e 30 novos jobs/hora por proprietário; replay idempotente não consome um novo job. O vínculo guarda a geração do canal escolhido no aceite, impedindo redirecionar tarefas antigas ao reconectar outro canal.
- O loop de execução inicia apenas no processo principal da API quando a capacidade está configurada; testes/imports não abrem workers nem publicam. Fechar a página após o aceite não interrompe a fila. SKIP LOCKED, token e heartbeat de lease isolam tentativas entre réplicas; cada destino possui estado/erro/tentativas próprios. Estado persistido é relido após F5 e mudança de conta cancela operações de frontend. A API nunca retorna credenciais, chaves R2 ou URLs de sessão.
- Reinício do executor recupera claims YouTube vencidas e consulta o checkpoint da mesma sessão; falhas seguramente repetíveis têm backoff, até 30 tentativas. Sessão expirada/inconclusiva, troca de canal, integridade inválida após início ou privacidade não confirmada exigem revisão. Retry manual nunca atua em destino concluído, remoto já identificado ou needs_review e não refaz destinos bem-sucedidos.
- A suíte publishing-e2e-smoke.mjs executa PostgreSQL e filesystem reais descartáveis com Google/R2 simulados: dono/segunda conta, aceite sem browser, replay e conflito de nonce, dois formatos, falha parcial, ACK final perdido sem reenviar mídia, restart com ledger de tentativas, limpeza de derivados, restrição de privacidade, troca de canal sem novos envios e original removido sem claim preso. Isso comprova os contratos exercitados, não publicação real ou OAuth real.
- Conclusão ampla continua exigindo prova real autorizada de conexão/revogação, publicação, fechamento/F5, reinício e falha parcial no ambiente candidato. Os demais quatro provedores não são reivindicados pelo worker YouTube.

#### R04 — Desempenho de Home, Library e Profile
- Estado: **Em validação, parcial**. Responsável: Du, T024, origem `7a74bc4`; integração por BOSS na [PR #93](https://github.com/tofdidthat/1ce-v2/pull/93). Dependência: alinhar cache com R01.
- Entrega estreita: Profile retido/inativo não inicia fetch; sair aborta a requisição e ignora resposta tardia; voltar revalida uma vez sem bump redundante. Baseline executável do efeito real: 1 request inativo/sem abort antes, 0 requests inativos e abort ao sair depois. Transporte/setters controlados com três identidades de fixture, não DOM React completo nem autorização real do servidor. Conjunto com waveform: web 174/174 e API 199/199 locais, build aprovado. Frio/quente/F5 com acervo real e jornadas de player/World/permissões continuam pendentes; esta correção não conclui R04/R05 amplos.
- Escopo: capas, cache, paginação, requisições duplicadas, navegação e experiência após F5; preservar o player único e reprodução contínua.
- Conclusão: registrar baseline e metas mensuráveis antes de implementar; comparar carregamentos frios/quentes e F5 com o mesmo acervo. Demonstrar redução de espera/requisições sem perdas na paginação, capas obsoletas, vazamento entre contas ou interrupção do player ao navegar.

#### R05 — World e perfis públicos
- Estado: **Pendente**. Prioridade: alta. Responsável/branch/PR: a definir.
- Escopo: publicar/despublicar, catálogo, saves, followers, compartilhamento, permissões, menus e visitantes.
- Conclusão: validar matriz proprietário/segunda conta/anônimo para projetos públicos, privados, compartilhados e despublicados. Um save nunca concede acesso a projeto privado; validar também endpoints diretos e revogação. Conferir menus, navegação, reprodução, follow e compartilhamento sem duplicar os objetos originais.

### Fase 2 — Preparação para substituir a v1

#### R06 — Sincronização automática dos domínios Vercel
- Estado: **Em validação — associação operacional aplicada em 2026-11-14**. Responsável: BOSS; preparação Du/T022 `f672eee` na [PR #93](https://github.com/tofdidthat/1ce-v2/pull/93). A draft #92 não recebe merge separado.
- Autorização do usuário: “primeiro faz a sincronizacao”. BOSS revalidou projeto/team e divergência, depois executou somente a associação de `1ce-v2-tofdidthat.vercel.app` aos domínios de produção do projeto `1ce-v2` pela API da Vercel. Resposta e releitura: `verified:true`, `gitBranch:null`, `customEnvironmentId:null`, `redirect:null`. O hostname deixa de depender apenas de atribuição manual de alias e passa a ser um domínio de produção do projeto.
- Antes: principal `1ce-v2.vercel.app` no deploy `dpl_A2jVuGrSz3ff5Kk5Fwce2qFi9m6Q` e login em `dpl_8MS5pLRx1p5uSioAmkQpn8ramfNL`; project-domain do login ausente (404). Depois: ambos aliases no mesmo `dpl_A2jVuGrSz3ff5Kk5Fwce2qFi9m6Q` (produção já existente, commit `bbedcbd`), sem redirect; HTTP 200 nos dois hosts e mesmo bundle `/assets/index-CpPTpnAy.js`. Nenhum novo deploy, merge ou alteração de OAuth, callbacks, CORS, cookies ou WEB_ORIGIN foi necessário.
- `scripts/domain-sync-plan.mjs` permanece um planner somente leitura; a operação acima foi aplicada diretamente pela ferramenta Vercel, não pelo script. Evidência de associação aceita substitui a incerteza anterior sobre suporte a este hostname gerado.
- **Aceitação ainda pendente:** conferir ambos hosts após o próximo deployment de produção autorizado, comprovando acompanhamento sem reassignment manual; validar login Google completo, logout/sessões e PKCE em navegador. HTTP 200 e igualdade de deployment/bundle não provam login autenticado. Não criar deployment adicional só para essa prova.
- Recuperação: o alias anterior foi registrado acima. Reverter associação/roteamento somente se houver falha comprovada e plano correspondente; preservar o mesmo hostname de login evita trocar a origem do verifier PKCE durante o fluxo.

#### R07 — Auditoria completa antes da migração
- Estado: **Pendente — gates autenticados faltantes, mesmo com PRs #93/#94 merged e CI green**. Prioridade: bloqueante para migração. Responsável/branch/PR: a definir. Dependências: R01–R06; validar recuperação de R09.
- Escopo: Google, sessões, duas contas, uploads reais, packs, stems, player, saves, compartilhamento, lixeira e exclusões permanentes R2.
- Conclusão: registrar versão, ambiente, matriz de testes e evidências; executar fluxos de sucesso e falha com dados isolados e duas contas. Revisar autorização, concorrência, restauração e exclusão de objetos ainda referenciados; nenhum bloqueador crítico de segurança ou integridade aberto. Build ou mocks não substituem validação ponta a ponta.

#### R08 — Migração de `1ce.lol` da v1 para a v2
- Estado: **Em preparação — NO-GO (auditoria somente leitura em 2026-11-15)**. Prioridade: após os gates de migração. Dependências: R06, R07 e R09. Runbook e evidências: [`docs/domain-cutover-1ce-lol.md`](domain-cutover-1ce-lol.md).
- Verificado diretamente: `1ce.lol` pertence ao project domain `1ce` v1 (mesma equipe Vercel do `1ce-v2`), `autoshorts-nine.vercel.app` é alias READY de fallback da v1, Cloudflare opera nameservers externos, o domínio raiz foi considerado `ipStatus=no-change` pela Vercel. `www.1ce.lol` não foi encontrado como project domain e seu diagnóstico Vercel retornou `misconfigured=true`; exigir decisão antes de alterar. A antiga falta de permissão para associação Vercel descrita abaixo foi resolvida nesta auditoria, mas **nenhuma transferência foi executada**.
- Crítico: `apps/api/src/server.ts` usa `WEB_ORIGIN` como única origem CORS e retorno Google, e `login.tsx` retém verifier PKCE no sessionStorage da origem. `YOUTUBE_REDIRECT_URI` e `PUBLISH_TOKEN_KEY` não constam como variáveis Railway; código usa fallback em Google OAuth/segredo. NÃO rotacionar segredos para a migração, pois podem proteger tokens de publicação. O URI de callback Google é backend (não presumir alteração de callback porque o frontend muda); checar valor real e console Google antes do corte. Com origem única, prever janela e validação pós-corte, nunca redirecionar um fluxo PKCE entre origens.
- Conclusão: preparar associação/DNS, inventário de callbacks Google/Meta/demais plataformas, cookies, CORS, backup e rollback testado; obter aprovação explícita antes da troca. Após a troca autorizada, validar TLS, login, uploads, player e publicações; preservar acesso à v1 e aos dados antigos. Registrar critérios e procedimento de retorno.

#### R09 — Backup, recuperação e manutenção
- Estado: **Pendente — gate NO-GO para migração (2026-11-15)**. Prioridade: bloqueante para migração. Responsável/branch/PR: a definir.
- Verificado no Railway: Postgres v2 SUCCESS, volume persistente de 5.000 MB; isso não prova backup. Este guia registra dump verificável em 2026-11-03 e restore isolado em 2026-11-04, **mas nenhum backup novo, restauração recente ou rotina agendada foi comprovada nesta auditoria**. O runbook de cutover exige backup atualizado, checksum e restauração isolada sem dados reais públicos ou exclusão R2.
- Escopo: backups recorrentes, restauração, objetos órfãos, uploads pendentes, outbox de exclusão R2 e lixeira após falhas/retries.
- Conclusão: definir frequência, retenção e metas de perda/tempo de recuperação; comprovar backup recorrente e restauração em ambiente isolado com integridade e referências de mídia. Validar retomada e observação de tarefas pendentes, proteção de objetos compartilhados e lixeira. Registrar evidências e runbook; não agendar rotinas ou excluir dados apenas por este planejamento.

### Fase 3 — Evolução depois da migração

#### R10 — Uso de armazenamento e limite nas configurações
- Estado: **Pendente**. Prioridade: média. Responsável/branch/PR: a definir.
- Conclusão: mostrar uso e limite autoritativos por conta; validar contagem de mídia deduplicada, uploads pendentes, lixeira e liberação após exclusão efetiva. O pedido usa “10 GB”; a baseline técnica registra **10 GiB**. Confirmar unidade e rotulagem antes da implementação, sem mudar a quota silenciosamente.

#### R11 — Mobile e consistência visual
- Estado: **Pendente**. Prioridade: média. Responsável/branch/PR: a definir.
- Conclusão: definir e testar matriz de viewports, toque e teclado; corrigir overflow, CSS e layout mantendo componentes compartilhados, menus, upload, packs e player acessíveis e funcionais.

#### R12 — Monitoramento de erros, desempenho e publicações
- Estado: **Pendente**. Prioridade: alta. Responsável/branch/PR: a definir.
- Conclusão: instrumentar erros e métricas com correlação de tarefa/destino/tentativa sem credenciais ou mídia privada; induzir falhas controladas e comprovar detecção, diagnóstico e alerta. Medir desempenho com baseline. Introduzir os sinais mínimos de R03/R09 antes da migração; ampliar a observabilidade nesta fase.

#### R13 — Library parcialmente offline
- Estado: **Pendente**. Prioridade: futura. Responsável/branch/PR: a definir.
- Conclusão desta avaliação: documentar proposta e decisão para projetos próprios, downloads explícitos, quotas/evicção, deduplicação, suporte dos navegadores, logout, contas/dispositivos compartilhados, revogação, sincronização e exclusão. Implementação requer escopo posterior; interesse em offline não prova disponibilidade nem autoriza cache de mídia privada de terceiros.

#### R14 — Limites comerciais e planos pagos
- Estado: **Pendente**. Prioridade: futura. Responsável/branch/PR: a definir.
- Conclusão deste planejamento: registrar custos, limites técnicos e alternativas comerciais para decisão posterior, com premissas identificadas. Não implementar cobrança, preços ou assinaturas prematuramente.

#### R15 — Guia de arquitetura e acompanhamento
- Estado: **Pendente** (manutenção contínua; roadmap registrado nesta edição). Prioridade: alta, transversal. Responsável/branch/PR: a definir.
- Conclusão por entrega: atualizar neste guia os estados reais, responsável, branch, PR, dependências, checks, evidências funcionais e bloqueios; separar planejamento, relato do usuário e verificação direta. Não marcar as fases concluídas pela simples inclusão deste roadmap.

### Ordem, divisão de PRs e gates de conclusão

1. R01 — waveform.
2. R06 — domínios temporários e login.
3. R03 + R02 — fila persistente e YouTube, seguidos pelos demais destinos.
4. R04 + R05 — desempenho, Home/World/Profile e funcionalidades existentes.
5. R09 + R07 — recuperação, auditoria e segurança; antecipar backup e sinais operacionais conforme as dependências exigirem.
6. R08 — transferir `1ce.lol` apenas com as dependências validadas e aprovação explícita.
7. R10–R14 — evolução pós-migração; R12 e R15 acompanham as entregas quando necessários.

Cada tarefa de execução deve receber ID único, um responsável, branch exclusiva, escopo de arquivos, dependências e PR. Dividir mudanças independentes e agrupar apenas mudanças relacionadas; evitar deployments desnecessários. Registrar aqui os links e resultados ao atribuir trabalho, sem inventar owners ou PRs.

Antes de concluir um PR de implementação: revisão de código, testes/typecheck/build aplicáveis e os sete checks obrigatórios registrados na baseline (`dependency-audit`, `s2-local-s3-syntax-preflight`, `s2-postgres-migration-smoke`, `api-tests`, `railway-api-smoke`, `web-build (22)`, `web-build (26)`), revalidando as regras então vigentes. Quando houver autenticação, uploads, R2, banco ou player, anexar evidência de comportamento real, incluindo falhas e permissões. Merge e deployment exigem aprovação; este roadmap autoriza somente o registro do plano.

### Registro histórico da aceitação anônima após a PR #10

- Em 2–3 de novembro de 2026, a landing e o login abriram e a Biblioteca redirecionou ao login. O perfil público falhou em um alias Vercel com resposta 403 da API e outro alias exigiu autenticação Vercel. [Auditoria](https://github.com/tofdidthat/1ce-v2/pull/12)
- Outro registro de verificação anônima confirmou resposta do perfil público, do manifesto de reprodução e da capa de um beat publicado. A auditoria ficou parcial. A matriz autenticada de proprietário e outra conta, incluindo mídia privada e ações de edição, ficou fora dessa verificação. [Verificação anônima](https://github.com/tofdidthat/1ce-v2/pull/11)

## 0B. Checkpoint de migração 2026-11-15 (read-only, sem alterar produção)

- A `main` está em `1703803` (PR #94, menu de beats públicos e Buy visual desabilitado); PR #93 de waveform persistente + publicação YouTube inicial merged na main `2aa6c89`. Workflow main `43729772922` = 7/7; Vercel `1ce-v2.vercel.app` e `1ce-v2-tofdidthat.vercel.app` associados ao mesmo deployment READY; Railway API v2 release `94eee2e6…` = SUCCESS. Os dados são evidência de CI/deploy, não autenticação real.
- Usuário confirmou **upload real bem-sucedido no YouTube** e **waveform bem mais rápida** na v2. Ainda faltam matriz owner/segunda conta/anônimo, recuperação de falhas, backup recente e validação do novo hostname.
- A v1 continua atendendo `1ce.lol`; o destino v2 está em projeto separado da mesma equipe. O registro público de domínio não foi transferido, nenhum DNS/OAuth/WEB_ORIGIN foi alterado; **GO/NO-GO: NO-GO** até os gates G1–G8 do [runbook dedicado](domain-cutover-1ce-lol.md).
- Nota de segurança: v2 expõe apenas uma `WEB_ORIGIN`. Não fazer transferência de domínio e trocar Origem em momentos aleatórios; coordenar a janela e exigir rollback. Não confundir o fallback do `GOOGLE_REDIRECT_URI` no fluxo YouTube com frontend URL.
- O backup/restore de 03–04/11 registrado abaixo é um marco **histórico**; o volume atual do PostgreSQL não comprova backup válido atual. Consultas atuais não permitiram confirmar configurações do Google Cloud nem valores secretos do Railway (conexão exibe somente nomes).

## 1. Mission, boundaries and product decisions

- **v1 is strictly read-only.** Do not change the v1 repository `tofdidthat/1ce`, production site, database, bucket, tokens, OAuth clients, domains or sessions while working on v2. Migration of approved identity/user data requires a separate plan and authorization; never import v1 sessions or OAuth tokens.
- **v2 repositories:** frontend + API source in `tofdidthat/1ce-v2`; Vercel project `1ce-v2`, Railway project `courteous-spontaneity` and a separate v2 PostgreSQL database.
- **UI labels and design:** Home is the former Library, World is the former Discover. The app UI is English. Reuse existing components, iconography and CSS. Do not split beats and packs into redundant Library sections. The music player/queue, waveform and current playback must survive navigation and data refresh.
- **Original media, no copies:** packs reference their member beats; publication, saves and sharing create relationships rather than duplicate audio/cover/stems objects.
- **Storage plan:** the provisional technical default is **10 GiB per account** in the database plan model; this does not authorize paid tiers, pricing, billing or Stripe integration.
- **Files and operations:** prioritize safe, reversible batches and explicit server-side ownership validation. Production API source is now TypeScript, compiled under `strict:true` and `allowJs:false` to `apps/api/dist/`.

## 2. Code map

| Responsibility | Current paths |
| --- | --- |
| Frontend routes and session entry | `apps/web/src/main.tsx` |
| Workspace, Home, World, upload views | `apps/web/src/workspace-v1.tsx`, `world-v2.tsx`, `library-upload-v1.tsx` |
| Home UI and persistent playback owner | `apps/web/src/library-items-v2.tsx` |
| Source-authorized Home/pack read adapter | `apps/web/src/library-home-api-v2.ts`; normalization in `project-read-v2.ts` |
| Stateless global player UI | `apps/web/src/player-dock-v2.tsx`; player CSS remains in `library-items-v2.css` |
| Owner-keyed waveform preload and React hook | `apps/web/src/player-waveform-v2.ts` |
| Shared project grid tokens and menu styles | `apps/web/src/project-grid-tokens-v2.css` (imported by `project-card-v2.tsx`), `project-context-menu-v2.css` (imported by `project-context-menu-v2.tsx`) |
| Project menu and actions | `apps/web/src/project-context-menu-v2.tsx`, `project-action-dialog-v2.tsx`, `project-requests-v2.ts` |
| Cover and project data | `apps/web/src/project-cover-v2.tsx`, `project-cover-cache-v2.ts`, `project-read-v2.ts` |
| Profile views / presentation | `apps/web/src/public-profile-v2.tsx`, `public-profile-v2.css`, `edit-profile-panel-v2.tsx` |
| Viewer-target-scoped Follow/Following state | `apps/web/src/use-profile-follows-v2.ts` (frontend), `profile-follows-v2.ts` (transport) |
| Settings and Trash UI | `apps/web/src/account-settings-v2.tsx`, `trash-settings-v2.tsx` |
| Frontend data refresh | `apps/web/src/data-refresh-v2.ts` |
| API entry, auth/sessions/OAuth | `apps/api/src/server.ts` |
| Private Library facade, upload and completion | `apps/api/src/library-files.ts`, `upload-security.ts`, `upload-leases.ts` |
| Private library GET handlers | `apps/api/src/library-read-metadata.ts` (metadata), `apps/api/src/library-streaming.ts` (audio/stems/cover); called after facade method/auth/R2 gates |
| Project mutations | `apps/api/src/project-actions.ts` |
| Trash, restoration and R2 outbox | `apps/api/src/trash.ts` |
| Public profiles, saves, publications, links | `apps/api/src/public-profiles.ts`, `profile-identity.ts`, `profile-follows.ts` |
| Access-controlled media and ranges | `apps/api/src/project-media.ts`, `audio-stream.ts` |
| Quotas and API rate limiting | `apps/api/src/storage-plans.ts`, `api-rate-limits.ts`, `login-admission.ts` |
| SQL migrations and isolated smokes | `history/database/`, `apps/api/scripts/`, `apps/api/test/`, `apps/web/test/` |

The entry point `apps/api/src/server.ts` (emitted as `dist/server.js`) delegates to feature handlers, which must perform authorization **again on the server**. File IDs and project IDs are not interchangeable; project identity should include owner, kind and project ID. Preserve existing HTTP routes until frontend consumers have migrated and been regression-tested.

### CI — GitHub Actions on public repository (cutover completed, 2026-11-08 UTC)

The repository is **public**. [PR #68](https://github.com/tofdidthat/1ce-v2/pull/68) enabled complete GitHub Actions checks for PR `opened`, `synchronize`, `reopened` and `ready_for_review`, without PR path filters, and cancels superseded PR runs. A `main` push workflow remains. GitHub-hosted **standard** Actions runners are free on public repositories; protect secrets from untrusted fork PRs.

The active `1ce-main-protection` ruleset (verified on 2026-11-08 UTC) requires all **seven** checks listed in §0 from the **GitHub Actions** app. Merges are via PR/squash; direct deletion/force-push are blocked. Do not weaken the checks or merge an untested final HEAD SHA. GitHub Actions API tests and PostgreSQL use disposable infrastructure; the real R2 canary remains a separate operator-controlled smoke test, **not** executed automatically.

CircleCI was used for pilot [PR #67](https://github.com/tofdidthat/1ce-v2/pull/67), but is no longer required for branch protection. Its three PR triggers were disabled according to the user; direct CircleCI settings verification is unavailable here. Retained `.circleci/` files may be removed in a later separate cleanup PR after confirming no trigger or required check depends on them. Do not reactivate duplicate CI without authorization.

### Frontend behavior and media access

- Home lists owned standalone beats and packs; a pack-only beat must not appear as an extra standalone card. A beat previously visible individually remains so when added to a pack.
- Profile Catalog/Saves/Following use viewer-appropriate visibility. A **Save** is not by itself a permission grant to stream a private asset; publishing or an explicit share grant establishes access. Private media stays in R2 and is served only through authorized backend endpoints.
- Audio streaming supports standard and byte-range responses; verify `200`, `206`, `416` and cache/security headers. Stems must remain owner-restricted until a separate access policy is expressly approved.
- Use shared refresh notifications and source-backed project identity. Do not reset upload destinations, player state or project listing on routine refresh. Test rapid navigation, playback, saves, shares and profile changes in two distinct browser sessions.


### Player and Home maintainability boundaries (PR #63 merged; user-confirmed in production 2026-11-05)

The v2 Home component is a **persistent playback coordinator**, not just a page. The Workspace renders **exactly one** `LibraryItemsV2` instance and keeps it mounted while switching Home, World, Upload, Settings, and Profile. Preserve the single `<audio ref={audioRef}>` portal and its owner-scoped `current`, queue, elapsed/duration, repeat/shuffle/volume, account-switch cleanup, and profile-origin requests. Do not move audio to a conditional per-page component or add a second audio element.

- **`player-dock-v2.tsx` is purely presentational.** It receives current playback data and typed callbacks; it renders the existing waveform/transport/volume/queue DOM with the same classes and accessible labels. No hook, storage write, fetch, new audio, or portal lifecycle belongs here. CSS values and design must remain unchanged in this refactor.
- **`player-waveform-v2.ts` owns the existing browser-only decoding and bounded 16-item waveform cache.** Cache/in-flight request IDs include both original owner and file ID. Closing the temporary `AudioContext` after decoding, silent visual waveform failure, and warming waveform before playback are intentional. Never cache private audio or cover bytes in persistent browser storage.
- **`library-home-api-v2.ts` reads the existing authorized v2 endpoints and normalizes pack tracks.** Do not use v1 endpoints or bypass auth with frontend assumptions. `LibraryItemsV2` still owns viewer-scoped `loadedViewerId`, abort-on-revalidation, handling HTTP 401/403 by clearing private Home metadata, refresh notifications, and retained cards during same-viewer revalidation. Only a verified current viewer's data becomes visible.
- **`playback-queue-v2.ts` remains the pure source-backed ordering/identity helper**; beat identity is `owner_id + id`, no duplicate media files, no accidental rearrangement of pack order. `project-card-v2.tsx` remains the one shared card for Home and Profile.

**Completed historical validation:** PR #63 (`af2817d` squash) merged with all 7 CI jobs passing and Vercel production READY. On 2026-11-05, the user reported that player/Home were functioning after testing, authorizing the next CSS/profile refactor. This report is not equivalent to automated multi-account browser E2E coverage; continue testing queue, seek, repeat, profile requests, session changes and upload refresh before further risky logic changes.



### Shared CSS and Public Profile maintainability (CSS/Profile refactor phase)

- `project-grid-tokens-v2.css` is the **single source of the approved ProjectCard grid geometry** for Home and Public Profile: desktop card 216px, 32px gap, 960px maximum grid, 14px artwork radius/title, and two-column mobile rules at 600px (20px row gap, 14px column gap). `ProjectCardV2` imports the token stylesheet so both consumers receive it. The structural selectors remain scoped to their own view; Home and Profile use `var(--onece-project-...)` rather than independent numeric overrides. When changing card dimensions, update tokens + both responsive tests and verify small screens. Do not enlarge only one view without an explicit product decision.
- `ProjectContextMenuV2` alone imports `project-context-menu-v2.css`. No other component should import Home's `library-items-v2.css` simply to obtain menu rules. Old unused `.onece-profile-context-menu` styles are retired. Keep the shared menu actions, owner/visitor authorization callbacks and order unchanged.
- `public-profile-v2.tsx` owns profile identity verification, visible Catalog/Saves state, owner-only project actions and rendering. `use-profile-follows-v2.ts` owns Follow/Following status, fetch cancellations, refresh subscriptions, stale viewer/target protection, follow/unfollow mutation, error retry and busy state; `profile-follows-v2.ts` remains its network adapter. Follow changes must never bypass server permissions, leak stale users, allow owner follow, or create access grants.
- **No visual redesign:** same avatar/tab positions, link placement, play button, media access behavior, 1CE purple palette, mobile card geometry and player single-instance state. CSS-specific and profile hook tests must remain green. Version the architecture and tests when moving source so that AI assistants see the *actual* code owner rather than copy obsolete logic into the view.
- A green static contract CI is not proof of actual browser rendering: test profile Follow/Unfollow, Catalog/Saves, viewer switch, card positioning and context actions plus player continuity on final production after approved merge.

### Pack-tracks owner and READY verification (PR #66 merged with 7/7 CI)

**Product decision requested 2026-11-05:** An existing, live pack belonging to the authenticated user may contain zero playable beats (for example after deletions) and returns `200 {beats:[]}`. A nonexistent, deleted or other-user pack now returns an indistinguishable `404 {error:'Pack not found'}`. Malformed pack UUIDs fail closed with the existing generic `404 {error:'Not found'}` **before** PostgreSQL casts; the new canonical UUID shape guard prevents malformed 36-character hex strings from becoming 500 errors. This is a **deliberate API contract change** from the former `200 {beats:[]}` for unknown packs; do not silently restore the old behavior. The frontend's `library-home-api-v2.ts` already checks `response.ok` and throws on 404, so a stale pack detail fails closed instead of appearing as someone else's empty pack. No change to the Home player, queue or other endpoints.

To avoid a two-query authorization race, `GET /api/library/files/pack-tracks/:uuid` uses **one SQL snapshot**, with an owner/deletion-scoped `library_packs` row and `LEFT JOIN LATERAL` for active, original beat memberships, sorted by `pb.position ASC`. It emits one null-track row for an authorized empty pack; the handler removes this row and returns only the original beat fields, never internal `pack_id`. No authorized pack row means 404 without distinguishing absent vs foreign vs deleted. All returned beats must be owned by the pack owner. The required READY audio join also enforces **same owner and `kind='audio'`**, not merely `status='ready'`. Optional beat cover and stems IDs are returned only via separate same-owner, same-kind, READY joins; wrong-owner, wrong-kind or pending references become `null`. This extra verification is intentional because `library_beats.*_file_id` foreign keys alone validate the referenced row's existence, not its owner or media type. The joins never grant visitors stems access and never read or modify R2.

**Acceptance tests:** `apps/api/test/library-pack-tracks-authorization.test.js` checks the SQL permission predicates, exactly one DB query, response headers and shapes, valid empty/foreign/deleted cases, no R2 access, original track ordering, and misowned/unready assets. The isolated `apps/api/scripts/s2-pg-library-integration.mjs` adds **real disposable-PostgreSQL** assertions including deliberately inconsistent owner/media refs that are restored in `finally`. This PR has no schema migration or storage mutation. PR #65 was subsequently updated against PR #66, including both unit and real disposable-PostgreSQL tests for **404 on inaccessible packs**, and merged after 7/7 GitHub Actions checks passed. The previous unknown-pack `200` contract is obsolete and must not be restored.

**Release gate:** Treat this as a backend/security behavior change, unlike the earlier frontend CSS refactor. Full API tests, disposable PG, S3 syntax, web builds and CI must run and pass; separately request merge/production deployment approval, and verify Railway read endpoints plus Home pack navigation after release. Browser smoke alone is not sufficient.

### Cautious API refactor — isolated, test-gated implementation; no mixed CSS/Profile changes

**Motivation:** `apps/api/src/library-files.ts` is roughly 368 lines but is a security-critical dispatcher. It combines owner-only beat/pack writes; authorized audio/stems/cover/items/pack reads; R2 signed `init`; verification and concurrent `complete` with DB leases. **A file length alone is not authorization to change these behaviors.** The other existing boundary modules (`upload-security.ts`, `upload-leases.ts`, `project-media.ts`, `project-actions.ts`, `trash.ts`) should remain separate, not be folded into another facade.

**Sequence (new, independent branches and review checkpoints):**

1. **Read-only inventory and response contracts.** Map every `/api/library/files/*` route, method, input parser, ownership filter, R2 operation, DB transaction, status code, cache/security header and consumer. Verify current PostgreSQL schema and CI source before designing changes. Record whether access requires owner, published, share grant or explicit owner-only stems. Identify existing tests and missing cases.
2. **Characterization tests, before any extraction.** On disposable PostgreSQL, test malformed payloads, wrong owners/two accounts, session expiry (401/403), pack-only vs standalone, shared covers and stems, no duplicate media, ordering, quota, expired signed URLs, invalid content type and file dimensions, hash/dedup and request limits. Add deterministic tests for concurrent `complete` with lease fencing and stale ETag/CopySourceIfMatch, `200/206/416` audio range and R2 error handling. Establish baseline responses and timestamps before making code moves.
3. **Extraction by behavior, not wholesale rewrite.** Prefer small pure validation/response helpers and `GET` handlers first. Retain `handleLibraryFiles(req,res,pathname,pool,currentUser)` as the stable route facade, with the same endpoint names, response shapes, checks and authorization order. Do not move the single source of ownership enforcement into the browser. No SQL migrations.
4. **Only after read paths pass:** isolate beat/pack project creation transactions, then `init` upload validation and quota reservation. Keep DB advisory locks, readiness checks, owner+kind-scoped object identity, pending expiry, and verification immutable.
5. **`complete` is the final/highest-risk batch.** Never loosen lease-token fencing, share PG locks across long R2 requests, skip object signature/hash/size checks, or turn a failed or uncertain copy into READY. Require independent review of all terminal transitions and reconciliation semantics. No automatic deletion or write to old v1 media.
6. **Isolated integration and deployment.** Every batch: TypeScript strict build, Node 22/26 web CI, API suite, disposable PG tests and dedicated temporary R2 canary only with opt-in credentials. Test real signed PUT, HEAD, conditional copy, Range, corrupt objects, concurrent completion, wrong-owner access and sibling-object survival. Check response parity, production health and logs. User approval separately before any production merge/deploy; automatic Vercel/Railway builds from main should be considered. Never conduct destructive smoke tests against users' production objects. Preserve a rollback commit and distinguish reversible code rollback from non-reversible media deletion.

**Separate phase dependency:** Do not mix this API refactor with OAuth, social publishing, domain cutover, Create Video or new storage plans. First lock current contracts; publication workers and job queues require their own architecture and separate acceptance criteria.


#### Phase API-A — read-only inventory and characterization (PR #65 merged, 7/7 CI)

The current `apps/api/src/library-files.ts` exports **one stable** `handleLibraryFiles` dispatcher. The `server.ts` gateway performs origin/CORS handling and invokes multiple feature handlers; **do not** expose these private owner-only routes through `/api/public/*`. The dispatcher first checks path/method, then the session via `currentUser(req)`, then R2 configuration, and only then dispatches. Unknown GETs return 404 JSON. JSON helper responses set `Cache-Control: no-store` and `Content-Type: application/json; charset=utf-8`. Unsupported methods on this prefix return 405 before user lookups; anonymous requests on valid methods return 401 before database/storage operations.

**GET route inventory — current contracts, not a proposal to change them:**

| Method and relative path under `/api/library/files` | Authorization and owner scope | Response / R2 behavior |
| --- | --- | --- |
| `GET /` | Authenticated owner; `library_files.user_id=$1 AND status='ready'` | `200 {files:[{id,kind,original_name,content_type,byte_size,created_at}]}`; limit 100, `no-store`; **no object keys** |
| `GET /items` | Authenticated owner; filtered nondeleted beats/packs; beats require READY audio | `200 {beats:[],packs:[]}`; up to 200 beats/100 packs; beats include `library_visible`, optional asset IDs and pack_count; `no-store` |
| `GET /beat/:uuid` | Authenticated beat owner, nondeleted and READY audio | `200 {beat:{id,title,audio_file_id,stems_file_id}}` or `404 {error:'Beat not found'}`; stems ID is owner-only metadata, **not** a public stems permission |
| `GET /pack-tracks/:uuid` | Authenticated pack owner, nondeleted pack/beat, READY member audio; ordered by `pb.position ASC` | `200 {beats:[{id,title,audio_file_id,cover_file_id,stems_file_id}]}`; **live owned empty pack: `200 {beats:[]}`; nonexistent, deleted or other-owner pack: `404 {error:'Pack not found'}`**, after PR #66 |
| `GET /audio/:positive-id` | Authenticated owner, original READY audio through `resolveAuthorizedMediaFile` | `200` or `206` private stream, `416` invalid range; missing/inaccessible `404`; `private, no-store`, `nosniff` and Range headers; R2 GET only after auth |
| `GET /stems/:positive-id` | Authenticated owner, original READY stems; **never public** | Same streaming statuses/cache/range and generic `404 {error:'Stems not found'}` if denied |
| `GET /cover/:positive-id` | Authenticated owner, original READY cover; never broad/anonymous | `200` private bytes, `private, max-age=300`, `nosniff`; `404` denied or `503` unreadable R2 body |
| Other GET on exact prefix | Authenticated owner | `404 {error:'Not found'}` JSON, `no-store` |

**POST inventory — preserve unchanged in the test-first stage:**

| Method and relative route | Validation, transactions and R2 safety | Current primary outcomes |
| --- | --- | --- |
| `POST /beats` | Owner advisory lock + READY owner audio/cover/stems; reused audio beat links one original file; trashed beat cannot be recreated | `201 {id}`, `200 {id,reused:true}`, 400 malformed/foreign/not READY, 409 trashed |
| `POST /packs` | Owner advisory lock; 2–100 distinct owned live beat UUIDs; optional READY owned cover; preserve `pb.position`, hide only `newBeatIds` | `201 {id}`, 400 invalid, 403 foreign beat or cover |
| `POST /init` | Bounded JSON, validated extension/MIME/kind/size/hash, rate limits, owner advisory lock, 10-GiB default quota incl. recent pending, READY-only owner/kind/hash reuse | `200 {id,uploadUrl,expiresIn:300}` (temporary staging PUT), `200 {id,reused:true}`, 400 invalid, 429 limits/quota; no client can sign a READY key |
| `POST /:positive-id/complete` | Owner scoped pending file, 30-min validity, rate limit, fenced lease; R2 staging HEAD, ETag-gated CopySourceIfMatch, verify final signature/size/hash, promote READY with same lease token, clean staging only after safe outcome | `200 {ok:true,id}` or dedup `{ok:true,id,reused:true}`; 404 missing, 409 in-progress/changed, 410 expired, 422 invalid bytes, 429 rate, 503 verification unavailable |

**Existing related modules:** `project-media.ts` decides owner/public/share/save audio-cover entitlements; `audio-stream.ts` implements `200/206/416`; `upload-security.ts` validates byte contents and ZIP limits; `upload-leases.ts` fences concurrent finalize transitions; `storage-plans.ts` accounts quota; `api-rate-limits.ts` throttles requests. **Do not extract or duplicate the security policy** into a second helper during the read phase.

**New baseline tests in PR #65:** `apps/api/test/library-read-contracts.test.js` characterizes the existing JSON shapes, cache/no-sniff headers, two viewers, READY-only metadata, pack order, generic 404, private media and byte ranges, using an R2 **in-memory stub** with zero real writes. `apps/api/scripts/s2-pg-library-integration.mjs` extends the isolated CI PostgreSQL exercise with two-account read results, pending exclusion, pack-only/standalone visibility and anonymous denial, without touching live PostgreSQL or R2. Existing `upload-lifecycle.test.js`, `upload-leases.test.js`, `upload-security.test.js`, and isolated S3 syntactic smoke are untouched.

**Remaining security-review checkpoints before extracting GET:** the pack-tracks SQL join now enforces same-owner, correct-kind, READY file predicates and returns 404 for unauthorized or nonexistent packs (PR #66; confirmed by disposable-PostgreSQL tests in #66 and #65). Continue reviewing all response headers and out-of-scope paths, two sessions with session revocation, query cancellations, read errors and streamed R2 interruption. Preserve the **current** 404/200 contracts rather than the obsolete unowned-pack 200 behavior; no further server contract change is authorized by these notes.

**Completed API-A gate:** PR #65 contained tests and documentation only; it was merged after 7/7 GitHub Actions checks passed, including disposable PostgreSQL, with PR #66's authorization fix already integrated. The first four metadata GET handlers were subsequently extracted in merged PR #70 behind the original dispatcher; the server's upload init and completion handlers remain untouched.



#### Phase API-B — first metadata GET extraction (PR #70 merged, CI 7/7, user smoke reported)

- [PR #70](https://github.com/tofdidthat/1ce-v2/pull/70) extracted **four** authenticated owner-only metadata GETs (`/api/library/files`, `/items`, `/beat/:uuid`, `/pack-tracks/:uuid`) into `apps/api/src/library-read-metadata.ts`. `library-files.ts` remains the sole HTTP facade: check path and method, validate `currentUser`, obtain R2 configuration, then pass an already-authorized owner ID to the private read handler. Preserve exact SQL owner/kind/READY predicates, 404 responses and 200 empty-pack semantics, order, JSON fields and cache headers. The helper is **not** a public route or a new authentication authority.
- **Excluded and preserved byte-for-byte in that PR:** R2 GET `audio`/`stems`/`cover` streaming blocks and POST `beats`/`packs`/`init`/`complete`, along with lease fencing, R2 object verification, storage quotas, login and other endpoint behavior. No SQL migration and no real R2 test operations were introduced.
- **Checks:** All seven required GitHub Actions checks passed at PR HEAD and again after the merge in [main run 42433343084](https://github.com/tofdidthat/1ce-v2/actions/runs/42433343084). Railway `SUCCESS` and Vercel `READY` for `c31c9a1`. User reported the deployed site working correctly; specific two-account adversarial browser tests and real R2 error-path coverage are not established by that report.
- **Follow-up completed:** PR #72 extracted private streaming GET routes with coverage. Keep this entry as historical context; see ?0 and `library-streaming.ts` for current state.

## 3. Database, storage and migrations

**Primary relational model:** `account_users`, `account_sessions`, `library_files`, `library_beats`, `library_packs`, `library_pack_beats`, and public/saves/access/share relationship tables. A beat references its original audio plus optional cover and stems. Packs reference existing beats and optionally a cover; ordering lives in `library_pack_beats`. `library_files` stores owner, object key, kind, size, hash/status and other metadata — **not binary media**. Deduplication is scoped to account and file kind; shared references must not cause a second R2 upload.

All versioned SQL stays in `history/database/`. **Do not rename, reorder or delete those files** during documentation housekeeping. The sequence contains `001` through `012` and two historical `004_...` files with distinct purposes; always inspect exact filenames and previously applied state instead of inferring from a number alone.

**Dated production v2 evidence (2026-11-03):**

- `010_api_rate_limits.sql` applied in v2 production, for API/login quotas and rate limits.
- `011_storage_plans_completion_leases.sql` applied in v2 production, adding default 10-GiB plans and per-file completion leases.
- `012_trash_and_r2_delete_outbox.sql` applied and checked **6/6** against v2 production PostgreSQL; the temporary Railway executor was removed. The guarded `012_trash_and_r2_delete_outbox_safe_psql.sql` is for reviewed, operator-controlled use with `psql`, **not** a reason to apply the migration again.
- These production migration statements are historical **observed** evidence; verify current database state read-only before any new migration. Never execute them on v1.

**R2 contract:** store each user's media beneath `users/<numeric-owner-id>/` using verified audio/cover/stems object keys. Signed staging uploads must be verified before promoting immutable READY media. No client-supplied object key may authorize deletion. The R2 `staging/` lifecycle expiration after 24 hours was **reported configured by the user**; it is separate from Trash's 30-day restore window and does not authorize expiration under `users/` or `verified/`. Keep R2 credentials, bucket policy, signed URLs and backups private.

**Upload safety:** check ownership, verified media signatures, size/limits, hash-based deduplication, concurrent-completion leases, advisory locking and rate limits; fail closed on validation/ETag mismatch. A read-only orphan audit exists at `apps/api/scripts/s2-orphan-audit.mjs`; it lists only candidates. It is **not** a destructive sweeper and does not substitute for a separately authorized cleanup design.

## 4. Trash: behavioral contract and permanent-deletion safety

[PR #28](https://github.com/tofdidthat/1ce-v2/pull/28) is **merged into main** as of 2026-11-04 UTC. This is a source-control fact, **not** proof the feature was independently verified end to end or that a specific production deployment is running it.

- **Delete** soft-deletes a beat or pack (`deleted_at`), hides it from Home/public lists/playback, and revokes publishing, saves, grants and share links. The owner has a **30-day restore window**. Restore does not republish or reinstate revoked grants.
- **Pack cascade:** deleting a pack also soft-deletes beats that were not standalone and have no other live pack; standalone/shared beats are preserved. The parent and cascaded beats share a deletion marker. Restoring the pack revives only beats that were automatically cascaded, not beats the owner had manually deleted.
- **Empty Trash:** owner-only, requires typed `EMPTY TRASH`. The metadata transaction removes trashed projects, checks all remaining beat/pack references and retires only unreferenced **READY** `library_files` with an owner-matching `verified/` key. Foreign keys (`ON DELETE RESTRICT`), owner-level advisory locks and the transactional `v2_r2_delete_jobs` outbox protect shared objects.
- **R2 deletion happens after COMMIT:** worker processes bounded jobs (at most 12 per request), claims jobs with a lease, validates strict owner-scoped keys and records completion or retry state. A partial R2 failure is **not success**; remaining jobs are reported and retried by an explicit subsequent Empty Trash. No automatic expiry purge and no historical orphan sweep are implemented.
- **Do not ever** delete a whole `users/` prefix, a different owner's object, `staging/`, an attached file or an unverified key. An R2 DeleteObject that succeeds cannot be undone by a Git revert, SQL rollback or deploying an older API.

**Required full application acceptance (not established by the infrastructure canary):** test Delete → Trash → Restore and Delete → Empty Trash from the UI and API in an isolated environment with disposable assets. Include pack-only vs standalone/shared beats, shared covers and stems, published/saved/shared links, unauthorized users, player/queue, quota changes, pending/failed R2 jobs, simultaneous project writes, stale session, R2 5xx retry and private media access after soft delete. Independently review destructive SQL and races. Never use real user media for acceptance testing.

## 5. Auth, access and API release health

- Backend login/session credentials belong only in Railway secrets, never Git or frontend code. Google OAuth is wired in the API; it depends on correctly scoped OAuth secrets and redirect URI. Password recovery and signup must not be claimed complete without source and E2E verification.
- `GET /health` should return `200`, `{"ok":true,"service":"1ce-v2-api"}`; `GET /health/db` should return `200`, `{"ok":true,"database":"connected"}`. `GET /auth/me` without a session should return `401`; untrusted browser Origins should be refused. Inspect cookie, CORS, `Cache-Control: no-store`, runtime logs and error rates.
- v2 frontend uses `VITE_API_URL` pointing to the HTTPS API; the API uses a v2-only `DATABASE_URL`, private R2 credentials, `WEB_ORIGIN` and relevant Google OAuth configuration. Never paste any values into documentation.
- Public account profiles accept approved usernames and numeric IDs; avatar identity changes must not alter project covers or ownership. Username constraints and the associated migration are defined by current identity handlers and `007_profile_identity.sql`.
- Before deploy, check actual commit SHA, GitHub CI, Railway staged changes, current deployment/rollback candidates, correct v2 database/bucket and Vercel production configuration. **Merging `main` may automatically trigger Railway/Vercel builds.** A green CI run alone does not prove a successful deployment or browser acceptance.

## 6. Verified release evidence and remaining unknowns

| Evidence (UTC) | Result | Scope and limitations |
| --- | --- | --- |
| [PR #27](https://github.com/tofdidthat/1ce-v2/pull/27), 2026-11-03 | **Merged** | Upload/R2 security, 010/011 quota/lease protections. Source merge is distinct from runtime verification. |
| [PR #28](https://github.com/tofdidthat/1ce-v2/pull/28), 2026-11-04 | **Merged** | Settings Trash, migration 012 and transactional R2 outbox code. |
| [Main workflow 41757434555](https://github.com/tofdidthat/1ce-v2/actions/runs/41757434555), 2026-11-04 | **Success** | Main-branch API/web/dependency and disposable PostgreSQL checks at `9f0bd2c...`. Not a live E2E test. |
| Migration 012 production verification, 2026-11-03 | **Pass (6/6)** | V2 database only; no user-media purge performed as part of applying the schema. |
| Private v2 DB backup, 2026-11-03 | **Archive verified** | Custom PostgreSQL dump in private R2; downloaded/compared; checksum below. |
| Full isolated restore, 2026-11-04 UTC | **`RESTORE_FULL_SUCCESS`** | PostgreSQL 18 disposable container, restored and inspected schema + row counts; no production database writes. |
| Dedicated R2 smoke canary, 2026-11-04 UTC | **`CANARY_SUCCESS_SIBLING_PRESERVED`** | Two uniquely named objects in `onece-s2-smoke-27`; verified delete of one and survival of the other. **Not** a full Trash API/UI test. |

**Backup recovery reference:** R2 private object `db-backups/1ce-v2/20261103T215852Z/postgres-custom.dump`, size **57,413 bytes**, SHA-256 `83dcaa6dc51e580fb4e54d21741b0d24ae488da590f15740b177eb4ead07e0fb`. Backup deployment `ab27fb87-4e14-467d-8bbe-bd6dedbcdedc`; full-restore deployment `1670bf99-b544-49a5-a167-cfd8f5807e3d`. The isolated restore contained 18 public tables, 2 accounts, 11 beats, 1 pack, 23 media records and 24 foreign-key constraints. **This is a point-in-time backup, not continuous backups or a guarantee of zero data loss.** Limit credentials to approved operators; never put a dump in Git.

**Infrastructure R2 canary reference:** disposable bucket `onece-s2-smoke-27`; one-shot Railway deployment `f6b88b41-afab-4ffc-8ee1-c30a16908db5`; PUT, GET, DeleteObject, not-found readback and sibling-object integrity passed. Earlier 403/AccessDenied attempts used the wrong credentials and produced no R2 mutations; scoped test-bucket credentials resolved that. Temporary services were removed.

**Outstanding validation:** independent review of permanent deletion and concurrency behavior, full isolated application-level Trash/Restore/Empty Trash acceptance, and confirmation of the exact Railway/Vercel revisions and manual player/profile/upload checks. Do not silently mark these done because the PRs were merged. CI and GitHub PR state should be rechecked at the then-current HEAD.

**Historical audit:** the full implementation ledgers (old `docs/trash-v2-release.md`, `docs/release-s2-upload-security.md`, S1 rollback checklist, Phase A inventory, identity and playback notes) remain accessible through Git history before this documentation consolidation and through [PR #27](https://github.com/tofdidthat/1ce-v2/pull/27), [PR #28](https://github.com/tofdidthat/1ce-v2/pull/28). This single guide supersedes their old planning checklists; **never execute a historical command without verifying its environment and present applicability**.

## 7. Safe batch, release and rollback protocol

1. **Read before editing:** inspect the current `README.md`, this guide, relevant modules/tests and recent merged PRs. Determine exact product requirement, affected files, permissions, state changes and v1 references. Prefer reusing CSS and components.
2. **Scope the change:** one coherent batch on a dedicated branch. Avoid unrelated frontend files, migration edits or test rewrites. Document intentional changes to product behavior and any unresolved risks.
3. **Validate:** API unit tests, frontend tests, TypeScript typecheck/build, dependency audit and GitHub workflow. Add isolated PostgreSQL/R2 test cases for database/storage behavior. Do not confuse mock tests or successful uploads with production approval.
4. **Before merging/releasing:** verify base/head SHAs and the precise diff, review authorization/storage race paths and assess CI at final HEAD. Obtain explicit user permission for any merge and **separate permission** for runtime/migration changes. Check whether `main` auto-deploys and batch changes to minimize unnecessary deploys.
5. **Post-release smoke:** check Railway API and DB health, Vercel app, sign-in, Home/World, library refresh after uploads, pack and beat context menus, project saves/shares, profile avatar, player/queue/waveform, CORS, privacy and R2/DB pending job counts.
6. **Rollback:** prefer returning API/frontend to a known-good deployment after checking its database compatibility; additive migrations may remain in place. Rollbacks **cannot recreate permanently deleted R2 objects**. If deletion safety is uncertain, disable further destructive operations and preserve evidence before investigating.

### Quick source navigation: v1 visual reference only

The v1 repo `tofdidthat/1ce` is read-only. For a requested visual reference, inspect the actual JSX/CSS there rather than reusing its API endpoints or tokens.

| v1 source (read-only) | Historical responsibility |
| --- | --- |
| `src/workspace/WorkspaceShell.jsx` | Header, Home menu, Discover/World navigation |
| `src/LibraryPage.jsx`, `src/LibraryPage.css` | Library cards, beats/packs, contextual menus |
| `src/GlobalPlayer.jsx`, `src/GlobalPlayer.css`, `src/playback.jsx` | Player bar, queue, Add file behavior |
| `src/upload/LibraryUploadPage.jsx`, `src/upload/LibraryUploadPage.css` | Private library upload UI |
| `src/BeatProfile.jsx`, `src/PublicProfilePage.jsx` | Project details, public profile |
| `src/workspace/ProfileEditor.jsx`, `src/AccountPanel.jsx` | Edit Profile, account Settings |
| `src/routes/AppRouter.jsx` | Legacy app routes |

**Documentation policy:** keep just `README.md` and `docs/architecture.md`. Add new, verified decisions to the appropriate section of this guide; avoid chronological dumps, redundant files and speculative implementation claims. Preserve sensitive operational evidence outside the repo and use Git/PR history to recover older notes.

---

## 8. Plano completo — migração gradual do backend para TypeScript (2026-11-04)

> **Historical migration plan:** the 8.1 inventory describes the starting condition, not the current source tree. Current source paths are in §2; integration checkpoints are in §8.7.

> **Fonte:** transcrição técnica consolidada da resposta e do planejamento aprovados para consulta nas próximas etapas. **Não é autorização de merge/deploy.** Este plano registra a ordem, o esforço, as integrações e as regras que devem ser verificadas antes de cada lote. Atualizar o andamento aqui, sem criar outros arquivos Markdown.

Revisei a estrutura da `main`, módulos do backend, testes, GitHub Actions e configuração Railway. **Recomendação: migrar a aplicação inteira para TypeScript sem conversão em massa.** Agrupar módulos simples, isolando autenticação, permissões, uploads e exclusões permanentes. A API existente precisa continuar funcionando durante toda a migração.

### 8.1 Situação de partida

| Área | Inventário no planejamento | Situação |
| --- | --- | --- |
| Frontend | 27 arquivos `.ts`/`.tsx` | Já usa TypeScript, React e verificação de tipos |
| Backend | 16 módulos `.js` | Executado diretamente pela Railway, sem compilação TypeScript |
| Testes | 39 arquivos (15 API + 24 web) | JavaScript/MJS; testes de API importam `src/*.js` |
| Operação | Build Railway via `node --check apps/api/src/server.js`; start via `pnpm --filter @1ce/api start` | Não basta renomear arquivos para `.ts`; é preciso adaptar build, imports, testes e runtime |

**Primeiro objetivo:** configurar a API compilada e prová-la no CI antes de qualquer troca da entrada em produção.

### 8.2 Prioridades, impacto, tamanho, dificuldade e conectores

Esforço: **P** = pequeno; **M** = médio; **G** = grande; **GG** = muito grande. Impacto crítico significa risco maior se houver regressão, não que o módulo esteja defeituoso.

| Ordem | Migração | Impacto | Esforço | Dificuldade | Conectores |
| --- | --- | --- | --- | --- | --- |
| 1 | Compilação TypeScript da API, CI e execução Railway | Muito alto | M | Alta | Sim; deploy controlado |
| 2 | Tipos compartilhados: Beat, Pack, Project, File e User | Muito alto | M | Média | Sim |
| 3 | Utilitários menores: limites, planos, login admission e profile links | Médio | P–M | Baixa | Sim |
| 4 | Streaming, auditoria de órfãos e follows | Médio | M | Média | Parcial; R2 real |
| 5 | Identidade e permissões de mídia (`profile-identity`, `project-media`) | Muito alto | G | Alta | Parcial; autorização real |
| 6 | Perfis públicos e ações de projetos | Muito alto | G | Alta | Parcial; testes entre contas |
| 7 | Segurança e concorrência de uploads | Crítico | G | Muito alta | Parcial; R2/DB isolados |
| 8 | `library-files.js`, gerenciamento completo de arquivos | Crítico | GG | Muito alta | Parcial; integração real |
| 9 | `trash.js`, lixeira e exclusão permanente | Crítico | G | Muito alta | Parcial; R2 descartável |
| 10 | `server.js`, autenticação/OAuth/servidor principal | Crítico | GG | Muito alta | Parcial; login real |
| 11 | Testes e scripts auxiliares restantes | Médio | G | Média | Sim, quase tudo |

### 8.3 Fases de implementação

#### Fase 1 — Preparar TypeScript sem alterar funcionalidades (infraestrutura isolada)

1. Configurar `tsconfig` da API para Node.js ESM e compilação de JavaScript/TypeScript.
2. Preparar build que gera JavaScript em `dist/`.
3. Adaptar CI e testes que dependem diretamente de `src/`; manter testes de código-fonte e validar também o artefato compilado.
4. Testar a API compilada e **só então**, com aprovação explícita, trocar a execução na Railway.

**Resultado:** infraestrutura de compilação pronta para migração incremental. **Gate especial:** a troca do processo de produção é um release separado; não presumir que autorização para criar branch concede deploy.

#### Fase 2 — Contratos compartilhados e módulos pequenos (lotes conjuntos)

Definir contratos para projetos, usuários, beats, packs, arquivos e respostas da API. Migrar juntos `login-admission.js`, `storage-plans.js`, `api-rate-limits.js` e `profile-links.js`. Em segundo lote, migrar `audio-stream.js`, `orphan-audit.js` e `profile-follows.js`. Verificar exports, `.js` specifiers ESM, tipos e testes existentes.

**Resultado:** contratos centrais e sete módulos convertidos sem redesenhar comportamento.

#### Fase 3 — Identidade, projetos e permissões (quatro revisões separadas)

Migrar `profile-identity.js` (identidade, username, avatar); `project-media.js` (acesso por usuário e recurso); `public-profiles.js` (publicações, compartilhamentos, saves); `project-actions.js` (mutações de beats e packs), com testes em duas contas. Não alterar a política de acesso nem as rotas durante a conversão.

**Resultado:** autorização tipada e contratos existentes preservados.

#### Fase 4 — Uploads e R2 (três revisões separadas)

Migrar individualmente `upload-security.js` (validação e integridade), `upload-leases.js` (concorrência e fencing) e `library-files.js` (uploads, deduplicação, R2, referências). `library-files.js` concentra várias consultas SQL e operações S3, por isso precisa de testes de concorrência em PostgreSQL e R2 descartáveis. Não misturar novos recursos de upload.

**Resultado:** armazenamento tipado sem alterar chaves, mídia, deduplicação ou dados de usuários.

#### Fase 5 — Lixeira e exclusão permanente (exclusiva)

Migrar `trash.js` em branch/revisão própria depois dos contratos e arquivos. Preservar transações, advisory locks, leases, FKs, outbox e limitações de owner-scoped `verified/` keys. Validar Delete → Trash → Restore → Empty Trash com ativos descartáveis; falhas/retries e autorizações negativas. Nunca testar exclusão de mídias reais.

**Resultado:** lixeira tipada com revisão especial de segurança.

#### Fase 6 — Servidor principal e autenticação (núcleo por último)

Migrar `server.js` quando handlers já estiverem tipados. Revalidar HTTP, sessões, cookies, rate limit, Google OAuth, login por senha, health e CORS. Aplicar testes adversariais e verificação de rotas em ambiente autorizado antes de qualquer rollout.

**Resultado:** todos os 16 módulos de produção da API em TypeScript.

#### Fase 7 — Testes, scripts e acabamento (lotes opcionais)

Migrar testes JavaScript que ganhem valor com tipos, e avaliar scripts `.mjs` usados em manutenção. Cobertura necessária ao comportamento deve ser criada **durante** as fases anteriores; a fase 7 apenas completa a padronização conveniente.

### 8.4 Capacidades dos conectores e limitações

| Atividade | Execução pelos conectores | Condição |
| --- | --- | --- |
| Editar arquivos, branches, commits, PRs | Sim | GitHub |
| Executar testes e builds | Sim | GitHub Actions |
| Configurar build/start da API | Sim | Railway; exige autorização de deploy |
| Acompanhar deploys | Sim | Vercel/Railway |
| PostgreSQL e R2 descartáveis | Em grande parte | Isolamento e credenciais adequadas |
| Login Google, interações e reprodução em navegador | Parcial | Algumas etapas exigem sessão/teste manual |
| Garantia de zero regressões | Não | TypeScript, testes e CI reduzem risco, não o eliminam |

Maior dependência externa: **validação de comportamentos reais entre contas, R2 e banco**, com ambientes isolados e credenciais instaladas diretamente nos serviços, sem exposição em chat ou Git.

### 8.5 Lotes, deploys e pontos de aprovação

- **Marco A — infraestrutura pronta:** compilação TypeScript e CI funcionando; publicar a troca de runtime somente após teste da API compilada e autorização.
- **Marco B — módulos de menor risco:** contratos e utilitários migrados, agrupando alterações relacionadas em poucas publicações.
- **Marco C — módulos críticos:** permissões, uploads, lixeira e autenticação revisados isoladamente; não forçar tudo em um deploy para economizar builds.
- Cada fase tem branch/PR e teste próprio. Nenhum merge ou deploy automático por iniciativa do assistente. A infraestrutura pode ter deploy automático ao mesclar `main`; checar o mecanismo antes de autorizar merges.

### 8.6 Regras permanentes da migração

1. **Sem alteração intencional de comportamento:** mudar a linguagem/contratos, não adicionar funções.
2. **Sem migration SQL por padrão:** TypeScript não exige mudar as tabelas.
3. **Sem `any` indiscriminado:** usar tipos, `unknown` e validação em runtime nas fronteiras.
4. **Preservar R2 e autorização:** sem reprocessar arquivos ou mudar keys, grants, dedupe e política de acesso.
5. **Só dois Markdown:** `README.md` e `docs/architecture.md`; documentar progresso nesta seção.
6. **Validação por lote:** API, testes web, compilação, CI e testes PostgreSQL/R2 conforme risco; distinguir mock de teste real.
7. **Sem merge/deploy sem autorização específica:** a migração precisa preservar as funcionalidades em produção durante o trabalho.

### 8.7 Recomendação e andamento

**Historical TypeScript migration snapshot (2026-11-04 UTC); see §0 for current Phase API-B status.** Os registros abaixo distinguem CI, compatibilidade R2 real, disponibilidade de produção e testes manuais. O status efetivo de cada PR deve ser conferido no GitHub.

- **Fases 1 e 2 — publicadas:** PR #30 (https://github.com/tofdidthat/1ce-v2/pull/30, 5e75afb) e PR #31 (https://github.com/tofdidthat/1ce-v2/pull/31, eb505e6): API compilada em TypeScript, iniciada com node dist/server.js, contratos compartilhados, tipagens Node e módulos básicos convertidos.
- **Fase 3 — publicada em ordem controlada:** PR #32 (f190278), #33 (8930f34), #35 (535899b) e #34 (fd27b7e): permissões, mídia, identidade, perfis, Saves/shares e projetos. CI main 41773946388: 6/6; Railway SUCCESS, frontend preservado.
- **Fase 4A — publicada:** PR #36, merge e64936c2dc594947be89bdb645e55808121aac07. upload-security.ts preserva SHA-256, MP3/ZIP/imagens, limites de expansão, GET Range e deadlines. CI main 41775809348: 6/6; Railway SUCCESS.
- **Fase 4B — publicada:** PR #37, merge 3c1a5663040536c4c9ef49bf96d35134be64ccbe. upload-leases.ts preserva fencing por proprietário/token, FOR UPDATE, clock_timestamp(), expiração e transições READY/FAILED. CI main 41776026915: 6/6; Railway SUCCESS.
- **Fase 4C — publicada e verificada em produção:** [PR #38](https://github.com/tofdidthat/1ce-v2/pull/38), squash d06a0d20bbbcd629429ac0737677ce730d962c4c. library-files.ts protege quotas e locks por proprietário, deduplicação READY, referências únicas para beats/packs, staging PUT assinado, verified COPY condicional com ETag, verificação SHA, lease fencing e limpeza restrita. Testes cobrem permissões, ownership de capas/stems, beats existentes e visibilidade em packs. Integração em PostgreSQL 16 descartável verifica 11 inicializações concorrentes frente ao limite de 10, isolamento entre contas e referências sem cópias duplicadas. [CI PR 41778848610](https://github.com/tofdidthat/1ce-v2/actions/runs/41778848610): 7/7. [CI main 41903125266](https://github.com/tofdidthat/1ce-v2/actions/runs/41903125266): SUCCESS. Railway deployment 9647d629-07b9-449b-98ca-c8740f122c02: SUCCESS; GET /health e GET /health/db aprovados.
- **Cloudflare R2 real da Fase 4C — PASS confirmado pelo operador em 2026-11-04:** teste local apps/api/scripts/s2-r2-smoke.mjs executado com token restrito ao bucket isolado onece-s2-smoke-27, sem acessar mídia de produção. O operador relatou saída PASS no PowerShell. O script valida PUT assinado, HEAD/ETag, CopyObject com CopySourceIfMatch, GET Range, SHA-256, isolamento de verified após sobrescrita de staging, rejeição de ETag antigo 412 e limpeza DELETE dos próprios objetos. A saída bruta não foi capturada pelo CI: registrar como validação real atestada pelo operador, NÃO como teste automatizado. Credenciais não foram inseridas no repositório. O job s2-local-s3-syntax-preflight continua APENAS sintático e distinto do teste real R2.
- **Fase 5 — publicada e verificada em produção:** [PR #39](https://github.com/tofdidthat/1ce-v2/pull/39), squash a27835c93f1857a4644799c49589f47ade448d5a. trash.ts mantém restauração de 30 dias, cascata de tracks, retenção de arquivos compartilhados e outbox durável para exclusão, com fencing por proprietário/token. Checkpoints 5A 30e91af, 5B 588f30f e 5C f0519c5; testes negativos de ownership e concorrência. [CI PR 41780547080](https://github.com/tofdidthat/1ce-v2/actions/runs/41780547080): 6/6. [CI main 41903740692](https://github.com/tofdidthat/1ce-v2/actions/runs/41903740692): SUCCESS. Railway deployment 9960cd9a-21ac-4a26-af7e-14b381af31e5: SUCCESS; GET /health e GET /health/db aprovados, sem alterações de esquema ou mídia real durante testes.
- **Fase 6 — [PR #40](https://github.com/tofdidthat/1ce-v2/pull/40), merged 2026-11-04:** server.js passa a server.ts com tipagens Node/PostgreSQL oficiais (@types/pg 8.15.5), preservando CORS, autenticação Google state/PKCE, sessão de código single-use, cookies Secure/HttpOnly/SameSite, login scrypt, rate limiting, /health, /health/db e porta do Railway. Testes de OAuth/sessões/seguidores e compilação devem passar no estado reconciliado com as fases 4C e 5. A reconciliação deve preservar os jobs PostgreSQL real e preflight S3 da 4C, garantir zero arquivos JavaScript em apps/api/src e atualizar tsconfig allowJs:false com strict:true. Após qualquer merge, verificar CI da main, Railway SUCCESS e os dois endpoints. O status do merge deve ser conferido no GitHub.
- **Composição previamente validada:** [PR #41](https://github.com/tofdidthat/1ce-v2/pull/41) é SOMENTE uma branch de verificação (NÃO MERGE); integrou em teste os três módulos 4C+5+6 com allowJs:false e [CI 41782458089](https://github.com/tofdidthat/1ce-v2/actions/runs/41782458089) 7/7. Serviu de referência para a reconciliação, não para deploy direto.
- **Política TypeScript-first:** após a Fase 6, zero arquivos .js na pasta apps/api/src; a compilação usa allowJs:false e strict:true, com guarda CI. Scripts .mjs e testes .js fora da pasta src não são módulos da API de produção e podem permanecer. Manter arquitetura monorepo, v1 ativa, dados por proprietário no Cloudflare R2 e mídia deduplicada por referência.
- **Limites e próxima validação de produto:** CI + /health + /health/db não equivalem a testes manuais completos de login Google, uploads reais, streaming, share links, permissões entre duas contas, restores/packs/stems e exclusão. Essas jornadas exigem validação adicional não destrutiva. Não realizar exclusões de produção para demonstrar comportamento.
- **Protocolo de lotes e rollback:** consultar este guia antes de implementar; alterações em branches pequenas, build/testes, CI na HEAD da PR, merge individual somente quando autorizado, CI da main + Railway SUCCESS + HTTP health + banco conectados sem alertas antes da PR seguinte. Preservar rollback por commit e reduzir rebuilds Vercel desnecessários. Manter apenas README.md e docs/architecture.md como Markdown no repositório.

**Status histórico em 2026-11-04 (não é o status atual da §0):** Fases 4C, 5 e 6 receberam merge individual (#38, #39, #40). A CI da PR #40 passou 7/7. A compilação `src/server.ts` → `dist/server.js` é intencional. A validação completa da interface e do armazenamento ainda não pode ser inferida do CI. Nenhuma operação destrutiva em R2 de produção foi autorizada.


### TypeScript hardening follow-up (2026-11-04; PR branch, not a release)

- All **production** modules in `apps/api/src/` use `.ts`; tests (`apps/api/test/*.js`) and maintenance scripts (`apps/api/scripts/*.mjs`) intentionally stay as JavaScript. NodeNext `.js` import specifiers inside TypeScript refer to compiled output and must not be renamed blindly.
- `scripts/check-typescript-policy.mjs` recursively forbids JavaScript production source under API/web `src/` and `packages/shared/`, requires `strict:true` and `allowJs:false`, and rejects suppression directives. The frontend typing follow-up removes both temporary `@ts-nocheck` exemptions. All future exceptions require an explicit architecture decision rather than silently weakening checks.
- Keep branch/CI checks required for merge (branch-protection settings must be verified through authorized GitHub administration). Check behavior after removing exemptions, especially navigation, audio player, uploads and identity refresh. No merge or deployment is implied by this documentation change.


### Contract-oriented frontend typing review (draft Lot B)

- `AccountUserV2` belongs to shared contracts and network identity JSON is validated by `isAccountUserV2` before state is updated. The API remains the sole authority for sessions, access and media.
- Workspace navigation uses known route targets. A dead edit-profile action in the normal workspace header is removed because that header never renders on profile routes; the actual profile toolbar remains unchanged.
- Upload file IDs are numbers, beat/pack project IDs are UUID strings, and neither are converted across categories. Upload/R2, dedup, player, queue, pack visibility and playback flow are preserved.
- CI compilation cannot substitute for manual browser acceptance of navigation, account sessions and private media operations.


### Verified TypeScript audit criteria (draft Lot C)

- Negative policy tests cover nested JavaScript source under API, web and shared contracts, compiler strictness, block and line comment suppressions, and stale exceptions.
- The authenticated identity parser tests both minimal valid session objects and malformed user JSON; no client value replaces API ownership checks.
- CI at the final branch head is necessary but not sufficient for browser-level sign-in, Home, uploads, profile navigation and player acceptance. Keep the PRs in Draft until explicit merge and release approval.

### Permanent architecture-first acceptance criterion (1CE v2)

A green TypeScript build, a passing source-pattern test and a visually correct screen are **insufficient** to mark any feature complete.

1. **Domain ownership first:** identify the authoritative layer (web, API, database, R2) and the relevant behavioral contract in this guide before editing. Frontend state must not grant media access; all authorization belongs to the API. Saved, shared and published objects have distinct access semantics.
2. **Preserve media identity:** beats/packs refer to original files without extra R2 copies; owner and project UUID relationships must remain explicit; numeric file IDs must not be substituted for project IDs; streams, uploads, leases, deletion outbox and Trash must preserve ownership/integrity.
3. **Types must reflect runtime:** share canonical identity/project/media contracts, validate untrusted JSON at the boundary, avoid broad assertions and unchecked source. Do not leave unreachable branches solely to silence TS errors.
4. **Prove behavior beyond presentation:** CI and unit/type tests plus negative permission cases, isolated PostgreSQL/R2 checks where applicable, and approved browser acceptance for authentication, player and queue continuity, project visibility, shares, uploads and Trash. Pattern tests alone prove only the specific source invariant.
5. **Separate release statuses:** implemented, validated in CI, browser-tested, merged, deployed and manually verified are different states. Follow the gated batch/rollback protocol and never claim user-media safety solely from a green CI run.

**Known debt beyond these PRs:** some existing frontend profile helpers still contain broad `any` types. These lots do not make every feature fully typed, and they do not establish full multi-account browser/R2 acceptance. Address such work in scoped, behavior-tested follow-ups, not unrelated refactors.


### Tarefa 1 — typed profiles and playback contracts (branch review; no deploy)

- Scope: remove remaining explicit frontend `any` in public profile, editor, avatar and public playback adapters; reuse the canonical `AccountUserV2` model.
- The public profile response is verified at the browser boundary and invalid identity data cannot establish a successful profile load. User-initiated profile mutations must return a confirmed account object before the editor signals success.
- The public playback manifest is validated as untrusted JSON, enforcing original project UUIDs, positive numeric audio-file IDs and matching ownership. Client-side validation never grants access: the API alone authorizes playback and byte streams. Public manifests deliberately omit stems from download metadata.
- No SQL, R2 object, media duplication, OAuth, permissions, route or visual design changes are authorized in this lot. The new pure validation helpers receive negative regression tests.
- CI typechecking/unit/source checks are necessary but not browser acceptance for two accounts, session refresh, player continuity or real R2 upload. Mark these statuses separately and request merge/deploy approval after review.


### Tarefa 2 — API DB types and compatibility adapters (draft, not deployed)

- The API models pack metadata separately from playable beat rows; a pack has no audio/stems file ID. Validate PostgreSQL media/project rows at the API boundary rather than forcing unrelated shapes with `as unknown as`.
- Remove the historic public playback signature adapter and narrow project kind at the route. Keep owner/grant/publication/saves SQL, R2 keys, bytes, HTTP paths and deduplication behavior unchanged.
- Reject malformed ready media metadata before streaming and reject corrupt/mismatched project rows instead of fabricating IDs. The private Library audio route passes the real typed HTTP request without casting.
- Unit tests cover corrupt DB rows and inherited owner/visitor/media rules; mocks do not replace PostgreSQL/R2 acceptance. This draft makes no SQL, R2, OAuth, route or storage changes and requires separate permission for merge and deploy.


### Tarefa 2 — upload metadata and private R2 stream boundaries (stacked draft)

- Check actual AWS SDK GetObject Body at runtime with `isR2ReadableBody` before private cover streaming or bounded media verification. Invalid or absent streams fail closed without a falsely successful response.
- PENDING upload rows are validated for the right owner's staging prefix, supported kind, SHA-256, file ID, nonempty content type and positive byte size **before** lease acquisition, verification or R2 commands. READY retries remain idempotent.
- JSON parsing only accepts top-level objects, not unchecked arrays/strings. No changes to SQL, R2 object lifecycle, deduplication, endpoint routes, Trash, authorization or deletion are intended.
- Operator reported manual navigation/functionality checks passing after PR #46 (2026-11-04). This does not prove cross-account permission negatives, R2 races or upload/delete integration; those require isolated acceptance.
- This stacked PR is not merged and does not authorize deployment. Continue separate scrutiny of auth and remaining assertion-style casts, especially OAuth payloads and non-user-facing DB rows.


### Tarefa 2 — auth boundary typing (third stacked draft, no release)

- Google token/userinfo JSON is decoded from `unknown`: nonempty access tokens, verified email flag, user subject/email and optional name/picture shapes must pass runtime checks before any account linking or session creation. No changes to OAuth state, cookies, PKCE, database commands or URL paths are intended.
- The profile-follows handler now uses the real request type through a generic callback contract; this removes a server-side forced cast while preserving anonymous GET, owner/other-account restrictions and PostgreSQL-only follows.
- Errors remain fail-closed; negative tests check malformed token and userinfo data. Existing OAuth flow, CI and mock Postgres regression suites remain mandatory. This is stacked above #47 and #48, not merged and not deployed.
- Deliberately retained noncritical Node callback-overload assertions and error-log narrowing are not external authorization shortcuts; address further changes only with scoped tests.


### Reported Profile/Saves player and duplicate-queue defects (2026-11-04, proposed fix)

- **Operator evidence:** Home audio plays, but Play from own and third-party profiles and Saves fails; Add to queue duplicates entries. Do not treat earlier navigation-only acceptance as a playback acceptance.
- One persistent Workspace-owned audio player serves Home, Catalog, Saves and authorized shared projects. The player dock, audio node and errors render outside the offscreen, collapsed Home container without spawning a second player. Playback state should persist across navigation and reset on account changes.
- Profile Play and Add to queue both call the existing server-authorized project manifest endpoint with the original project/owner identity, using the same runtime-validated parser. Do not derive audio-file ownership from the viewer, duplicate media or create new grants.
- The queue has one entry per `owner_id + beat UUID`; repeated Add to queue cannot append duplicates. The active track is shown in the Now playing area rather than repeated as Up next. Pack ordering, cover fallback and queue-origin state survive Next/Previous/selection.
- CI/unit tests verify cross-owner identities, manifest/cover/pack ordering, duplicates and integration source contracts. Manual browser acceptance is still required for own profile, foreign published profile, Saved projects, queue additions, browser audio policy and denial of unauthorized projects. Saves alone do not mint R2 media grants.
- Scope: frontend, tests, this guide only. No API/SQL/R2/permission changes, merge or deploy without approval.


### Production incident — Profile/Saves pack playback HTTP 500 (PostgreSQL BIGINT boundary)

- **Observed in Railway production HTTP/runtime logs:** `GET /api/public/play/:owner/pack/:uuid` repeatedly returned HTTP 500. The server recorded `Invalid database pack metadata`. Audio and cover endpoints in the same sessions returned 200. A previous frontend player PR passed CI but could not repair this backend failure.
- **Root cause:** `library_packs.cover_file_id`, `library_beats.audio_file_id`, `cover_file_id` and `stems_file_id` are PostgreSQL `BIGINT` columns. Node-postgres returns these as decimal strings by default; the Tarefa 2 decoder incorrectly accepted JavaScript numbers only. Earlier mocked unit tests used numeric IDs, hiding the production incompatibility.
- **Fix (API-only candidate):** decode positive decimal string IDs into safe integers, retain valid safe numeric IDs and null optional fields; reject malformed, fractional, leading-zero, negative or unsafe integer IDs. Keep strict project UUID, owner, publication/share/Save authorization and the original file references unchanged. No database schema/R2 changes.
- **Regression gate:** unit tests must cover actual pg-string-shaped beat/pack responses and unauthorized owners; the disposable PostgreSQL migration smoke calls the real `resolvePlayableProject` on inserted `BIGINT` columns and checks ordered tracks and denial to another account. Compilation alone does not establish real browser playback.
- **Release status:** branch/PR candidate only until explicit merge approval. After release, independently verify `/api/public/play` succeeds for the owner's pack and authorized visitor, and unauthorized projects remain 404. Never log R2 secrets, signed URLs, private media or raw auth tokens.


### Profile card left-click — original project detail regression (PR candidate, 2026-11-04)

- Operator reports: Home cards open, Profile Catalog/Saves cards do not; their right-click menus and play buttons work. Root cause is frontend: shared `ProjectCardV2` receives `onOpen` in Home but not in Profile. It is **not** evidence of duplicated projects or R2 media.
- Catalog and Saves are authorized **read projections of the original** `library_beats`/`library_packs` UUID and owner ID. `v2_public_projects`, `v2_public_saves`, and grants contain relationships; never clone beats, packs, covers, audio, stems or project metadata into another storage object.
- The Workspace forwards the original `owner_id + kind + UUID` from any Profile card into the **already mounted Home detail renderer**. The existing pack detail JSX is shared for Home and Profile overlays, and the existing beat modal is portaled outside the hidden Home container. **No second detail implementation or audio player.**
- The Profile path obtains detail metadata only from the existing `/api/public/play/:owner/:kind/:uuid` endpoint, using validated server-authorized manifest, correct cover owner and member order. The backend remains solely authoritative for permissions. Nonowners may not acquire owner-only edit/delete rights by opening project details.
- Close/Back returns to the same Profile, including Saves. Profile identity changes or account changes close stale details and abort pending requests, without interrupting authorized ongoing audio.
- Cover click or keyboard Enter/Space opens detail; Play remains a separate action; right-click menu remains unchanged. Regression tests protect shared ID, original media references and same UI renderer. CI cannot substitute authenticated two-account browser acceptance.
- This proposed fix modifies frontend/tests/docs only. No SQL, API, R2, permissions, uploads, copy, new media route or merge/deploy without explicit release authorization.
- **Pack detail decision (2026-11-08):** Home and Profile open packs as the original inline Home detail page, not an overlay. Both use the original Back control and return to their originating Home/Profile tab. The global player, queue and existing pack actions remain unchanged.


### Settings reference layout and consistent workspace top chrome (same proposed PR #52)

- **Reference:** user's first screenshot supplies relative column width, alignment, rounded card groupings and discreet top controls. The current 1CE screenshot is the before-state. Apply the composition, not a clone of another service's subscription, referral, payment or marketing features.
- Settings desktop column widths are **230px / 308px** with a **58px gap**, centered beneath the shared workspace header; the left account card has a larger avatar and clear username/edit link; the right side groups the existing functional Profile, Trash, Terms, Privacy and Logout actions. Responsive layout collapses to one column with the same real actions.
- The UI must **not invent join dates, subscription state, memberships, purchases, referrals or billing counters** absent from the authoritative account model. The avatar fallback is visual only; avatar edit, username save and trash confirmation remain unchanged.
- Every authenticated workspace view—Home, World, Upload and Settings—uses the same anchored 1CE logo and consistent subdued rounded icon controls. The Profile keeps its own Back, Follow, Copy and Edit actions without a duplicate logo. Subviews include an actionable back control. Preserve the persistent player and existing nav-menu semantics; do not turn a real option into an inert icon merely to imitate the reference.
- Changes are purely layout/interaction and retain existing auth, API, asset ownership and authorization. The profile-card opening fix in this PR remains separate from the visual treatment; both require build/regression checks and browser review before merge or production deployment.


### PR #53 — restore Home menu and align lower player to v1 reference

- Home again uses the same `CompactWorkspaceNav` and dropdown as World/Upload/Settings. Do not replace the Home menu trigger with a direct Settings shortcut; retain Home, World, Upload and Settings as real navigation destinations.
- Player screenshot comparison (reference vs 1CE): the **reference waveform is shorter** and the transport/option buttons are **more evenly spaced**. Preserve the reference capsule maximum width of 860px, but bound the waveform to a roughly 150–190px desktop column and give the seven controls adequate hit areas instead of squeezing them together.
- Keep the established order: Previous, Play/Pause, Next, Shuffle, Repeat, Playback queue, Volume. Group the first three transport actions separately from the last four utility actions in the single persistent player; do not create a second player or modify any callback.
- At <=760px retain the v1-inspired three-row mobile layout with waveform stretching across its own row; a compact intermediate breakpoint avoids overflow on narrower laptops. The purple vertical Volume popup must still open upwards.
- Eliminate duplicate `.onece-player-dock` and `.onece-global-player` declarations in `workspace-v1.css`; `library-items-v2.css` is the single player stylesheet. Audio decoding, seek, volume, order, queue identity, access permissions, R2, SQL, API and navigation routes remain unchanged.
- This is a **visual/layout correction** with source-contract tests; CI and builds do not replace browser acceptance of desktop, laptop, and mobile spacing/seek/volume. No merge or deploy without explicit authorization.


### Contextual Back arrow (2026-11-05)

- The 1CE logo is the permanent Home shortcut. A top-left Back arrow adds no value when the route entry was reached directly from Home: hide it on World, Upload, Settings, and Profile in that case, while preserving the same logo position.
- Internal navigation records the origin pathname in the browser history entry (`oneceFromPath`, via React Router state). For routes entered from other pages, retain the Back arrow and return to the preceding entry. Direct links/reloads without a known origin keep a fallback Back control to Home.
- Public and own Profile use their existing shared navbar and Back callback; hiding the button does not modify Follow, Copy, Edit, user identity, player state, account access, project IDs, or authorization.
- This UI-only change has no SQL, R2, media, uploads, or API changes. Requires CI and browser verification of Home → Settings/Profile/World and World → Profile/Settings, including browser Back/Forward and reloads. No merge/deploy without approval.


### 2026-11-05 — logo-only header on World, Upload, Settings

- On World (`discover`), Upload, and Settings (`account`), **always render only the clickable 1CE logo at the top-left**, regardless of prior navigation route, direct deep link or reload; remove the redundant Back arrow for these three workspace views. The logo continues navigating to Home.
- Preserve the header's right-side Profile and shared navigation buttons, including hover, keyboard, click and mobile behavior; preserve existing logo geometry and the persistent player.
- Home already uses logo-only on the left; Profile has its own header and retains contextual Back behavior from PR #54; the independent `edit-profile` placeholder route may retain contextual Back when applicable.
- Keep the `oneceFromPath` origin tracking for contextual Profile behavior and browser history; only change the left workspace header arrow visibility. No API, R2, database, auth, upload or playback changes.
- This is a UI-only regression fix. Confirm builds and tests before merge, then verify actual Vercel deployment and browser navigation.


### Profile visual hierarchy and shared Home card wrapping (2026-11-05)

- Visual reference supplied: profile photo and username should appear lower beneath the fixed header, with Catalog/Saves/Following tabs slightly wider, taller, and larger in icon size. The visual proportions apply equally to own and third-party profiles.
- Desktop profile top: 120px avatar, top padding 58px, section min-height 330px; tabs width up to 560px, 56px hit height, 20px icons. Mobile keeps centered identity with 108px avatar and a smaller vertical offset. Content below tabs has 38px top padding.
- Catalog and Saves must follow **the Home grid geometry**, not a separate fixed 6/4/3-column grid: flex-wrap, center alignment, fixed 160px card width, 32px desktop gap and 960px maximum content width. At <=600px the same Home breakpoints apply: 20px vertical / 14px horizontal gap, up to two fluid cards per row with 160px maximum width. Short lists naturally center with the same gaps as Home. Remove the profile-specific is-compact branch.
- ProjectCardV2 remains the single semantic card for both contexts with original kind/owner/UUID; covers, project opening, playback, Save, context menus, access rules and player instance do not change. Following remains an independent narrow list and the Profile navbar is not changed.
- Scope frontend visual styles and regression tests only. No migrations, API, auth, R2, player behavior, or deployment without separate authorization. Validate desktop/mobile browser views after builds.


### Proposed owner downloads and Upload/Download Stems — separate batch after PR #56

- The v2 visual Profile changes from PR #56 were published first and validated by Vercel (commit be45c5f, production READY). The features in this section belong to a separate review PR; do not deploy them alongside the visual update before validation.
- Existing, private R2 `library_files` assets remain **one reference per original file**. No downloads create new files, no beat is duplicated when it appears in Home, Catalog, Saves or packs. Pack membership comes from `library_pack_beats.position`.
- Owner beat context menu: **Download MP3** (original MP3, or WAV when the original was WAV; no conversion). Owner pack context menu: **Download** (browser-created ZIP with one top-level folder, ordered original audio files and each member's attached stems ZIP under `stems/`). File titles are sanitized, numbered to avoid collisions, and limited to 750 MiB for browser memory/ZIP32 safety. Larger packs must download tracks individually until a streaming archive is implemented.
- Nonowner profile menu preserves its existing **Download MP3** and pack track picker. Third parties cannot access stems just because an item is public, shared or saved.
- **Upload/Download Stems** (owner beats only) uses exactly the already-verified private R2 init/PUT/complete pipeline with SHA-256 and the existing 250 MB ZIP cap. Attachment/detachment is `PATCH /api/library/projects/beat/:id {stemsFileId}`, inside the existing owner-advisory-lock transaction; only READY stems owned by the same account may be linked. Detaching only changes a reference; the R2 file is not prematurely deleted.
- **GET /api/library/files/beat/:id** returns the original owner beat's relevant file IDs; **GET /api/library/files/stems/:id** requires current authentication and the original owner and streams verified ZIP with Range support. Never serve presigned URLs to readers or expose bucket keys in public read-models.
- Download ZIP is a client-side ZIP32/STORE writer with standard CRC32, UTF-8 filenames and central directory; it uses existing authorized endpoints, no archive persisted on R2 and no new third-party package. Failure must remain visible; no false-success toasts. Browser-memory and per-file byte caps apply.
- Regression focus: unauthorized owner-vs-other account behavior, confirmed READY stems, no cross-user linking, no ZIP/asset duplication, pack order, correct ZIP folder layout, unchanged player and third-party permissions. Full production use needs smoke tests with real authenticated R2 objects, including a pack with stems; CI alone is not proof of live byte integrity.
- New feature PR remains unmerged/unpublished until CI and explicit approval. Client/server releases must be coordinated because new UI calls new API routes.


#### PR #57 — pre-release evidence and isolated R2 procedure

- The CI web tests now generate genuine PCM WAV files and a nested stems ZIP, assemble a pack via the production ZIP writer, open both archives with an independent `unzip` reader, and compare SHA-256 against the original audio/stems bytes. This is **not** a cloud R2 or browser authorization test.
- Optional real R2 probe: `node --experimental-strip-types apps/api/scripts/pr57-r2-zip-stems-smoke.mjs` from repo root, after `pnpm install --frozen-lockfile`. It requires the four `R2_SMOKE_ACCOUNT_ID`, `R2_SMOKE_KEY_ID`, `R2_SMOKE_SECRET`, `R2_SMOKE_BUCKET` environment variables and a dedicated `onece-s2-smoke-*` bucket. It rejects the configured production bucket, generates unique keys, removes those test objects, and does not modify the app database or any real project.
- The R2 probe writes two genuine WAVs and a valid stems ZIP via presigned PUT; checks HEAD, immutable conditional copy, R2 GET, byte-range read and SHA-256; then builds and parses the ZIP pack locally from the retrieved R2 bytes, checks nested stems, folder order, CRC32 and SHA-256, and checks unsigned S3 API access is denied. CI only syntax-checks this opt-in probe; no secret is used by the CI job.
- Remaining **release blockers** after that script passes: exercise a non-production deployment with authenticated owner and second account, real user MP3/WAV and stems ZIP; confirm stems upload/replace/detach persistence in DB, ZIP extraction, authorization 401/404 for foreign asset IDs, no public stems disclosure, error handling for oversized archives, and unchanged playback. This requires an API + frontend candidate running together; do not treat the storage-only probe as that end-to-end approval.
- Never merge or deploy PR #57 based solely on a green CI or the R2 storage-only test. Coordinate API and frontend release after final user approval.

#### PR #57 — real R2 PASS recorded (2026-11-05)

- User executed `node --experimental-strip-types apps/api/scripts/pr57-r2-zip-stems-smoke.mjs` with their dedicated, isolated R2 smoke credentials and reported `PR57 REAL R2 SMOKE PASS`. Observed PASS output explicitly confirmed 3 signed PUTs; HEAD and conditional copy; GET/Range; SHA-256; nested stems ZIP extraction; ordered pack ZIP; CRC32; original WAV bytes; unauthenticated S3 endpoint denied. Credential values were **not** shared in chat. Treat as **isolated Cloudflare R2 object/ZIP verification**, not a browser or production media test.
- A previous 403 `SignatureDoesNotMatch` was resolved by checking/re-entering the dedicated credentials; the smoke now runs sequential uploads and omits cleanup for rejected PUTs. Never copy these credentials to frontend or GitHub Actions.
- Additional disposable PostgreSQL CI coverage added for PR #57: real DB attach -> replace -> unlink stems references on the canonical beat; verify owner/private status, foreign/anonymous 401/404, READY-only and own-user restrictions, pack independence, and retention of original `library_files` rows. This provides database-level test evidence, but it is **not** a substitute for authenticated browser E2E.
- **Still pending before deployment:** run the candidate frontend and compiled API together in an isolated nonproduction environment with test accounts and test objects, confirm upload/replacement/removal/re-download and persistence after refresh, reject access by second account, download real original WAV/MP3 and pack ZIP from the UI, verify missing/oversized error states and playback unaffected. Production publishing and merge require separate explicit authorization.


### Profile reference geometry fine-tuning (2026-11-05; post-PR #57)

- The user compared two 844px-wide side-by-side screenshots: 1CE v2 on the left and the desired reference on the right. The public-profile avatar is visually slightly too high, and the Catalog/Saves/Following underline/icons are approximately 30px too low. The profile's fixed logo/actions also sit higher and closer to the outer edges than the reference.
- Desktop-only profile adjustments in `public-profile-v2.css`: top section from `min-height:330px; padding:58px 0 46px` to `min-height:294px; padding:68px 0 5px`. This nudges the avatar down ~10 CSS px while lifting the tabs ~30–35 CSS px by shortening empty space **below** profile identity; do not move avatar and tabs together.
- Desktop fixed header (Profile page **only**, viewport >=681px): respect safe-area insets with `max(80px,env(safe-area-inset-* ))` horizontal gutters; lower logo/back and actions with `translateY(18px)`, and tighten icon-action gap to `8px`. The shared HeaderV2 CSS, mobile <=680px header, button behavior, follow/copy/edit/back actions and other workspace pages stay unchanged. Do not recreate global header overrides.
- This is visual-only CSS and regression assertions. Preserve shared Home grid/card spacing, public visibility and saves, player and waveform, navigation, auth, API/R2 and stems behavior. Run Node 22/26 frontend builds and tests, review CI and Vercel preview before any explicitly approved merge/deployment.


### Shared workspace header geometry and Settings shortcut (2026-11-05)

- The approved desktop Profile header geometry (PR #58: 80px safe-area-aware edge gutters, logo/actions lowered by `translateY(18px)`, 8px horizontal gap between action controls) is now **owned by the shared HeaderV2 stylesheet** in `apps/web/src/workspace-v1.tsx` for viewport widths >=681px. All workspace pages—Home, World, Upload, Settings, Profile and edit view—use the same header position. Duplicate Profile-only geometry was removed from `public-profile-v2.css`. The <=600px mobile breakpoint and intermediate narrow widths remain untouched.
- On the Settings route (`view==='account'`) only, omit the header `library-profile-trigger` button that navigates to Profile. Keep the clickable 1CE logo, compact Home/World/Upload/Settings nav, and Settings page's own profile-management card/link unchanged. On Home, World and Upload, retain the profile trigger and existing navigation.
- This batch is frontend-only; no change to auth, API/R2, database, stems/downloads, playback, queue, waveform or project grid. Check regression tests and Vercel preview before merging to avoid unnecessary production deployments.


### Global project-card/player scale and final profile tab alignment (2026-11-05)

- Based on a side-by-side screenshot of 1CE (left) and reference (right), at comparable scale the current 160px square project cards appear ~130px wide versus ~173px in the reference. Increase **both** Home and Profile/Catalog/Saves shared `ProjectCardV2` layout widths from 160 to **216 CSS pixels**; retain the 32px desktop wrap gap, centered max-960px collection, shared play/open/context behavior and responsive two-card layout using `min(216px, calc(...))` under 600px. The `library-page` narrow-screen override must match so card widths cannot diverge by selector order.
- Profile tabs alone: widen desktop Catalog/Saves/Following bar from 560px to 620px, raise it 20px relative to the unchanged avatar/username via negative margin, increase tab icons from 20px to 24px. Increase the project panel top padding from 38px to 70px to preserve/add appropriate separation between tabs and cards; on <=680px cancel the negative tab margin and keep mobile panel spacing. Do not move the avatar/header, which were already approved.
- One **shared** global audio player (portal from LibraryItemsV2) appears on Home and across profile navigation: raise dock by 8px (bottom inset from 24px to 32px, maintaining safe-area max). Match reference vertical volume tower silhouette with the longer graphite capsule extending behind the **existing single** speaker icon, retaining the 1CE purple slider, input range behavior, accessible labels, and playback logic. Maintain existing queue/shuffle/repeat controls, waveform geometry and dock-responsive breakpoints.
- Entire batch is CSS and regression-test only; no file storage, API, migrations, account access, uploads/downloads, WAV/MP3 conversion or player state changes. Validate builds/test CI and browser preview before a user-authorized merge.


### Profile links and shared volume tower spacing (2026-11-05, follow-up to PR #60)

- The user compared the 1CE profile and player against the reference and identified two residual layout issues. **Profile only:** the link icon row nearly overlaps the newly raised Catalog/Saves/Following tabs. Decrease the compact social links' top margin from 20px to 8px, making link icons sit more evenly between the username and the tabs. Preserve profile top's 294px minimum height, avatar, header, tab-bar position and mobile rules; the link row moves independently.
- **One shared bottom player for Home and Profile:** the graphite volume capsule extends too far below the speaker, while the purple slider track stops early with dead space above that speaker. Keep capsule top approximately fixed while lengthening the vertical track (track 106 -> 126px; input 100 -> 120px), reducing unused bottom padding (73 -> 45px), and moving the capsule bottom from -13px to -6px relative to its existing anchor. This brings the bar closer to the **single existing speaker button** and raises the capsule's lower edge. Do not duplicate the speaker or change volume state, slider input logic, waveform, transport, queue, or playback.
- Scope to existing CSS and CSS-contract regressions; no API, database, R2, permissions, card changes, playback actions or migrations. Require green CI and browser preview before any approved production merge.

### Pack detail audio drop (PR #109, 2026-11-18)

- Home/Library and own Public Profile share the **same** `LibraryItemsV2` pack detail. File drag-and-drop and `Add tracks` permit MP3/WAV uploads only when `openedPack.owner_id === userId`. Foreign-owner packs are read-only; default browser file navigation is suppressed.
- The web client reuses the SHA-256, signed PUT, verified READY R2 upload service. The authenticated owner submits `POST /api/library/projects/pack/:packId/audio` with `{audioFileId,title}`.
- The API checks target pack ownership and READY audio ownership under the per-owner transaction lock; it links existing beats by reference without changing their Home visibility. For a genuinely new beat, insertion and pack membership are **atomic**, with `library_visible=FALSE`, respecting the 100-beat limit and avoiding orphan standalone cards.
- Pack tracks refresh without F5, do not replace the shared playback element, and per-file failures are reported. Closing/changing pack or account aborts pending web requests. Authorization is enforced on the server, not only by the drop UI.
- Validate with PR CI and a real browser smoke (Home, own Profile, other user's Profile, multiple files, duplicates, invalid files, partial errors, player preserved) before production promotion.

### T083 — Five cards and static pack cover (after merged PR #125, PR #126 candidate)

- **Home and Profile card grids:** keep the same `216px` ProjectCardV2 cards, `32px` gaps, shared `project-grid-tokens-v2.css` and flex-wrap behavior. Expand shared maximum grid width from `960px` to `1208px` (five cards plus four gaps), widening Home's content container and Profile's outer width to `1320px`. Narrow screens still wrap naturally, and mobile retains the two-across rules.
- **Open pack layout:** reuse the original `LibraryItemsV2` detail in both Home and Profile. Keep its fixed **Back** button at the upper-left and **Copy pack link** at upper-right, unchanged. Add only a fixed transparent header *surface* that mirrors the existing workspace header's 80px/76px height, background opacity, gradient mask and blur, without a bottom border or horizontal divider.
- **Mobile headers (user follow-up):** at widths `<=680px` the shared workspace/Profile header and pack header surface must have no background, opacity layer, blur, mask or bottom border. Preserve all existing navigation controls and fixed Back/Copy actions. Only desktop keeps the translucent/faded header treatment.
- **Desktop scrolling:** keep the cover outside the scrolling right-side region. Wrap title/Add tracks/statuses and `PackTrackListV2` in one `v2-pack-right` scroller. Remove the redundant 44px reserved grid header row, starting the cover and title closer to the top. Constrain the page's own overflow only while the pack detail is open; reserve room for the persistent player. Scrolling the right region must never move the cover, and audio playback, file drop, drag-to-reorder and owner authorization stay intact.
- **Responsive:** up to 760px, restore normal vertical document scrolling and stacked cover/list arrangement; do not trap mobile touch scrolling. Closing the pack restores the standard page/header scrolling.
- **Validation:** `t005-pack-card-v2.test.mjs` covers unchanged header actions and right-only scrolling; `profile-responsive-grid-v2.test.mjs` asserts five cards and responsive shared tokens. Check Node 22/26 CI, and manually inspect wide desktop + mobile, Home/own Profile/other Profile, 12+ tracks, drag/drop, reordering, player dock and native scrollbar before production.

### T084 — Remove unintended desktop header divider (after PR #126)

- The thin horizontal separator introduced by the shared `:is(.onece-workspace-header,.v2-pack-header-surface)` border rule was not part of the approved design; remove that rule entirely. Keep desktop opacity/fade/blur, mobile header transparency, fixed Back/Copy buttons, scrolling and layout unchanged. The mobile `border-bottom:0` rule stays as a defensive override.

### T085 — Hide the pack track scrollbar (after PR #127)

- The right column in an open pack continues scrolling with mouse wheel, trackpad, touch and keyboard, but its scrollbar is visually hidden using `scrollbar-width:none`, `-ms-overflow-style:none` and the scoped `::-webkit-scrollbar` rule. Do not change `overflow-y:auto`, the fixed cover, track ordering, mobile fallback, header, dock, or any backend permissions.

### T086 — Correct dark-tinted open-pack header (after PR #128)

- The desktop pack header's separate `v2-pack-header-surface::before` was too dark relative to the user's other 1CE pages. Keep the transparent fixed header surface, soft mask and 10px backdrop blur, but reduce only its pack-specific dark gradient/fallback opacity. Do not change the shared `HeaderV2` styling, fixed Back/Copy buttons, mobile <=680px fully-transparent headers, pack cover position, scroll, or player.
- The web test verifies the reduced opacity and retained header controls/mobile behavior; verify the visual contrast in an authenticated pack after rollout.

### T087 — Pack tracks scroll *beneath* the header (after PR #129)

- Previous `overflow-y:auto` on `v2-pack-right` made the tracks scroll **only below** the header: the workspace main's 80px top padding, section clipping, and the grid's `overflow:hidden` clipped anything moving toward the fixed header before it could appear underneath it. A lighter header alone does not fix this geometry.
- On desktop, reset the opened-pack main's top padding and put the same inset on its content section; expand the right-hand scrollport upward with a matching negative `margin-top` and positive `padding-top`. The initial title/Add tracks/list alignment remains unchanged at `scrollTop=0`, but scrolling allows tracks to move behind the fixed translucent/blurred header. Keep the cover outside this scrollport, fixed in its normal grid column; retain the invisible scrollbar and safe bottom spacing above the dock.
- Scope the adjustment to `onece-pack-scroll-contained` only. At <=760px, reset the negative margin/positive padding and return the regular document flow; use the existing desktop/mobile header inset. Do not alter Back/Copy buttons, OAuth, uploads, drag-to-reorder, player, or R2/API flows.
- Cover this in layout regression tests and verify in-browser by opening a 12+ track pack and scrolling the right-hand list until beat rows visually cross under the blurred header while the cover stays still.

### T088 — Reference-sized cards, single-beat CD, and 1CE cover fallback (after PR #130)

- **Shared Home/Profile card geometry:** match the supplied visual reference (approximately 192px square artworks with 48px gaps). Keep the same ProjectCardV2 instance, flex-wrap and five-card desktop behavior; the new max grid width is 1152px (= 5 × 192px + 4 × 48px). Responsive mobile two-up remains based on the shared variable.
- **Card media:** packs remain square. Single beats in Home, Profile Catalog and Saves use a circular CD silhouette with an overlaid central spindle hole. Only the cover artwork is clipped; Play stays overlapped at lower right and keeps its 44px rounded dark design, but has a smaller 16px glyph like the reference.
- **Missing covers:** the repository's existing `/1ce-logo.png` is the brand fallback for single beats. Preserve all valid authorized project-cover image URLs and the viewer-scoped cover cache; do not hardcode or store remote URLs, and do not replace pack placeholders unnecessarily. `RecordCoverV2` also uses this logo when there is no artwork, including the rotating CD in the single-beat detail and the dock.
- **Compatibility:** no changes to playback, authentication, file storage, uploads, context menus or pack cover treatment. Both visual variants share code, and the CSS selectors keep the circular artwork independent of the Play button and tap target.
- **Validation:** source-pattern regression tests assert shared dimensions, CD markup, fallback reuse and unaffected Play interaction; test visual output with real and missing artwork in Home and Profile, open a single beat with no artwork, and check narrow screens before production.

### T089 — Restore the original large transparent 1CE logo on coverless CDs

- User prefers the older v1-style `/1ce-logo.png` treatment: the PNG itself fills the cover surface with transparent surroundings, rather than a small center logo over a purple radial-gradient disc. The v1 widget used `openBeat.cover || '/1ce-logo.png'` with a full-surface `.cover` image and a separate spindle hole.
- In shared Home/Profile single-beat cards, clear the fallback disc background (including the old square parent) and render the existing PNG at 100% width/height with `object-fit:contain`; keep the card's CD shape and a small spindle hole. Packs and beats with actual cover artwork stay unchanged.
- In shared `RecordCoverV2` (single-beat detail and bottom player dock), mark the no-cover state to make the disc/inner image background transparent and enlarge the logo PNG to fill the record area. Preserve spinning, cover transitions, playback, and accessibility. This is strictly a visual fallback change.
- Keep verified owner-cover fetching unchanged; the fallback must never overwrite or replace authorized cover URLs. Regression tests assert the old gradient is absent and the logo fills both disc contexts.

### T090 — Spin the playing single-beat card artwork (after PR #132)

- The shared `ProjectCardV2` runs a single CSS rotation only on the circular `.v2-project-disc-media`, not the card, Play button, title, or pack artwork. Keep the 1CE transparent fallback PNG and existing real covers exactly as rendered; the spindle hole remains part of the rotating disc.
- Playback is the only animation input: all other beat discs stay still. CSS keeps the animation mounted in `paused` state between plays, so pause/resume preserves the current angular position. Under `prefers-reduced-motion: reduce`, the animation is disabled.
- Home single-beat cards match the current audio track by both beat ID and owner ID. The Workspace playback signal additionally carries `trackId` and `trackOwnerId` alongside the existing pack/beat context, so Profile Catalog/Saves can animate the beat that is actually playing even when sourced from a pack's queue, without changing the Play control semantics for that pack.
- Do not change the underlying audio, queue, cover cache, drag/drop, player dock, or server/API contracts. Tests cover selector scoping and the true owner/track playback identity. Verify in a desktop browser and mobile at playback, pause, skip, cross-owner profile, and reduced-motion settings before production signoff.

### T091 — Album sleeve reveal for packs, phase-locked card disc rotation

- **Pack visual from supplied screen recording (2026-11-29):** a round silver/gray disc sits behind the square album cover and slides a small distance to the right when a pack plays or is hovered/focused. The disc rotates gently while its pack is playing. The opened pack shows the partially exposed disc even at rest, while the cover stays fixed on the left and the independent right-column track scroller remains unchanged. This is the same `v2-pack-sleeve-record` visual in Home cards, Profile cards and opened packs. Keep the original cover fully visible in front and Play controls clickable.
- **Beat CD drift bug:** PR #133 used an independent 9-second CSS keyframe for cards, while the actual `RecordCoverV2` used `--v2-record-rotation` derived from `audio.currentTime % 75`. That produced different angles and velocities. The existing audio animation frame now publishes its **single** calculated angle to the root document and the original player surface, so every CD consumes the same CSS property without launching another animation/clock.
- The current single-beat card remains selected by beat **and owner** even when audio is paused; it retains exactly the dock's paused angle. Profile Catalog/Saves also recognize the currently selected track inside a playing or paused pack. When another track starts the previous card stops being selected.
- Respect `prefers-reduced-motion`: no record rotation or sleeve slide transitions. Keep the 1CE transparent PNG fallback intact, existing signed cover/cache logic unchanged, and do not change the API/database/audio pipeline.
- Verify with Home, Profile, Catalog/Saves, a pack of multiple beats, opened pack, autoplay next, pause/resume, seek, low bandwidth, mobile and reduced-motion. CI source regression tests protect the single-source rotation property and reuse of the sleeve UI in all three pack locations.

### T092 — Compact, cover-colored pack disc (after PR #134)

- The round record behind pack artwork was too large and projected too far right. Its diameter is now 94% of the square cover (3% inset), with a shorter offset in the Home/Profile grid, the open pack, and mobile. Keep the album cover square and in front; the translucent record highlights, rotation linked to the actual player, Play controls, and opened-pack scroll arrangement remain unchanged.
- The previous record material used fixed silver/gray colors even for bright album art. `ProjectCoverV2` now samples a tiny 36×36 bitmap **only after an already-authorized cover image loads**. RGB colors are grouped into coarse buckets, with the most representative prominent bucket chosen for `--v2-pack-disc-color` on the *local* sleeve element. A small brightness lift keeps nearly-black covers legible. The disc material's subtle gradients use that variable rather than a hard-coded silver palette.
- No additional API calls, no persisted palette or pixels, and no reuse across different covers/viewers. The cover's URL continues through the existing viewer-scoped Blob cache. An effect removes the CSS variable whenever owner/file/URL changes or the component unmounts. If cover loading or canvas sampling fails, the disc uses a neutral fallback.
- Shared behavior covers the same `ProjectCoverV2` in Home pack cards, Profile Catalog/Saves and opened packs. Without a cover, keep the neutral fallback; do not alter the oversized transparent `/1ce-logo.png` for **single beats**, or the playback/queue contract.
- Validate with saturated red/blue/green and near-black covers, changing/clearing a cover, switching accounts, no cover, responsive cards, open pack and reduced-motion preferences.

### T093 — Open-pack animation and owner edits directly on artwork/title (after PR #135)

- The Home/Profile pack cards and the open pack now use the same `v2-pack-sleeve-record > v2-pack-sleeve-vinyl` structure. The outer record handles the subtle horizontal sleeve reveal; the inner vinyl (colored using the existing per-cover dominant palette) rotates as a **complete disc** at the already-shared `--v2-record-rotation` calculated from `HTMLAudioElement.currentTime`. Separating translation from rotation makes the visible grooves/label move without shifting the cover or Play control. `is-current` retains the paused angle; `is-playing` controls the reveal while playback continues. Reduced-motion preferences disable the rotation.
- The open pack's large cover has the same hover zoom as the library project cards (scale 1.025 over 160ms); reduced-motion disables it. The square cover, palette, disc, fixed Back/Copy actions and right-column-only scroll remain unchanged.
- **Owner-only shortcuts:** clicking the open pack's artwork opens the existing `ProjectActionDialogV2` `'cover'` action; clicking the title opens its `'rename'` action. Both use the existing authorized PATCH, upload validation, lifecycle notifications and `onProjectChanged` updates. No duplicate upload/rename endpoint or manual file-picker implementation. Non-owners see noninteractive cover/title and cannot call these owner shortcuts. Keyboard-accessible buttons have descriptive labels and focus styles.
- Validate Home/Profile pack state, pause/seek animation, open pack cover hover, cover change and title rename with an owner, permission behavior for a visitor, mobile, responsive layout and reduced-motion. Do not alter player, pack track order, drag/drop, back button, copy link or DB schema.

### T094 — Owner-only drag/drop to combine project references (approved 2026-11-29)

- User-approved interaction: drag a **beat onto a beat** to create a new pack with exactly both beats (show a small name dialog); drag a **beat onto a pack** to append that beat; drag a **pack onto a pack** to flatten and append distinct beat references to the target pack; drag a **pack onto a beat** to add that beat to the dragged pack. No source project is deleted, hidden, or moved. No audio/R2 copy or stems duplication. The destination pack keeps its existing title/cover and track order; new references append after existing members. Existing backend max: 100 distinct beats per pack.
- In Home and the logged-in user's own **Catalog**, cards can be dragged. Other artists' profiles, Saves, public cards without owner auth, settings and the open pack's own track-reordering gestures do not become merge sources/targets. The shared workspace merge provider keeps a single owner-scoped session for Home and Profile. Native HTML5 drag follows the whole card thumbnail; long-press touch (420 ms) uses the already-cached cover art preview; normal touch scrolling cancels a pending press when movement exceeds 10px. Play buttons, navigation, right-click menu and pack track reorder remain independent; Escape cancels drag or naming.
- **Deliberate NO CONTOUR rule:** a valid target has only subtle scale and an unobtrusive transient label ("Create pack", "Add to pack", "Combine packs"). It never receives a highlighted border, stroke or outline. Invalid targets and drops outside projects do nothing. Reduced-motion preferences disable scale transitions. The drag is copy-like; originals stay available.
- The existing owner-checked `POST /api/library/projects/pack/:targetId/add` handles beat→pack, pack→pack and pack→beat (with inverted target). A new owner-checked `POST /api/library/projects/packs/pair` accepts two distinct beat IDs and one valid title, then creates the pack and both references inside a **single owner-advisory-locked transaction**, rolling back on any unavailable beat. Existing audio files are never duplicated. On success, `notifyV2DataChanged` refreshes Home/Profile without F5; on failure, a dismissible error reports the reason.
- Regression coverage includes four directional combinations, no-border target, touch/desktop ownership behavior, Play/menu protection and API transaction rollback/no-file-copy behavior. Before production verification, test desktop and mobile drag, different owner profiles, navigation, two-beat title confirmation, pack-of-pack with duplicates and >100-beat rejection, player, public profile, and keyboard fallback via existing **Add to...** menu.

### T095 — Gray Plus blur for merge targets; Remove from pack without deleting beats

- **Approved merge visual:** while dragging an owned beat or pack onto a valid destination, show a restrained `backdrop-filter:blur(7px)` over the destination artwork with a centered `Plus` icon in **muted 1CE gray (`#aaa6b1`)**, not solid white. The overlay is pointer-transparent and follows the existing cover shape (round for beat CDs, rounded square for packs). Remove the previous labels, scale effects and any destination outline/border. The overlay is transient, hidden after moving off or releasing the drag, with reduced-motion support.
- **Remove from pack (owner only):** show a distinct non-destructive `Remove from pack` action with a folder-minus icon in the right-click menu of a beat inside the currently opened pack and in that beat's detail actions for mobile access. No such action on standalone cards, other owners' packs or during conflicting pack writes. Keep `Delete` as a separate trash action.
- **Scoped API:** `DELETE /api/library/projects/pack/:packId/beat/:beatId` checks ownership of *both* the live pack and beat and that their membership exists, then unlinks exactly one row in `library_pack_beats` inside the existing owner-advisory-locked transaction. No beat, pack, file or R2 object is deleted. When a beat previously hidden from Home has no remaining memberships in **live** packs, set `library_beats.library_visible=TRUE`, exposing it as a standalone beat; otherwise its visibility is unchanged. Deleted-pack memberships do not keep an orphaned beat hidden.
- **Frontend lifecycle:** abort stale remove requests on pack/account changes, show inline failures, disable concurrent reorder/upload while removal is in flight, remove only that row from the opened pack immediately on success, clear the pack cache, and use the existing library/publication/saves invalidation events to refresh Home/Profile without F5. Do **not** pause the currently playing audio, reset the deck, mutate the queue or rewrite unrelated pack membership.
- **Regression checks:** ownership and missing membership must fail with rollback; last-pack-only hidden beats become visible; membership in other live packs remains; previously visible beats remain visible; playback continues and no media deletion occurs. Test mouse/touch blur, no outline/text label, pack menu and mobile beat detail after deployment.

### T096 — Visible active Shuffle/Repeat state in the persistent player

- The dock already supplies `is-active` and `aria-pressed` from its actual shuffle/repeat state (including both `all` and `one` repeat modes). No playback state or event handlers were changed.
- The later, more specific `.v2-active-player .onece-player-controls .onece-player-icon` CSS rule inadvertently forced all icons gray, masking the active purple. A narrowly scoped override for `.onece-player-options .onece-player-icon[aria-pressed="true"]` restores the 1CE purple (`#a78bfa`) even on hover and focus, without recoloring inactive controls, the volume popover, queue, or transport.
- Test both Shuffle on/off and Repeat off/all/one in desktop and mobile dock, including hover and keyboard focus. The CSS source test covers the selector, state bindings, and cycle.

### T097 — Match the attached open-pack video reference and hide the vinyl on pause (2026-11-29)

- Verified the user's `Recording 2026-11-29 130641.mp4` reference: the stationary cover and right-hand track header begin at the same vertical level, roughly **40px lower** than the current 1CE open-pack view. The horizontal cover width (~400 CSS px) and existing 48px grid gap are already near the reference; preserve them rather than adding unnecessary horizontal repositioning. On desktop the shared `--v2-pack-content-top` offsets both columns together, while the right-column scroller's negative margin and top padding consume the **same** variable to keep the scroll viewport extending behind the fixed translucent header. On narrow screens, preserve the existing one-column document scroll.
- In the reference the cover shifts subtly **left** as its own pack starts playing and the tinted vinyl peeks out behind its right edge. On the open pack only, add the small `translateX(-20px)` playing shift; preserve the existing `scale(1.025)` hover response, combining both when playing+hovered. Mobile stays centered.
- **Strict playback visibility:** unlike Home/Profile pack card effects, the open-pack record remains completely concealed at rest, while hovered/focused, when paused, when another pack is playing, or when no track is selected. Only `activePackId===openedPack.id && current.owner_id===openedPack.owner_id && playing` sets `is-playing` and reveals/slides the vinyl; on pause or track switch it retracts and disappears. `is-current` still carries the shared audio-time rotation angle, but it cannot make the record visible on its own.
- Keep 94%-diameter, cover-derived disc hue, existing signed cover cache, cover/title click-to-edit, fixed Back/Copy controls, player/queue and track reorder intact. Reduced-motion preference removes the slide transition and stops visual rotation.
- Tests cover hidden-at-rest/pause/hover states, active-pack match, ref-aligned cover/right header, right-only scroll and mobile stacking. Verify visually after deploy in both Home and Profile pack details.

### T098 — Measured open-pack cover and column proportions (2026-11-29)

- The user supplied a new three-second recording (`Recording 2026-11-29 131936.mp4`) after reporting no perceived change. Comparing it to the earlier 23-second reference (`Recording 2026-11-29 130641.mp4`) showed a concrete, still-unfixed dimension difference: roughly **410px** cover versus **375px** in the reference, and about **43px** versus **40px** cover-to-track spacing. The previous PR #140 affected the vertical offset and disc visibility, but did **not** change these horizontal dimensions.
- Match the real reference using **375px cover column**, **40px grid gap**, **880px maximum centered detail width** (375 + 40 + 465) across all three CSS rule variants: `.library-page .library-pack-detail`, `.onece-v2-library .v2-pack-detail`, and the scroll-contained desktop override. This avoids one later selector silently retaining the old 400px/48px/960px geometry.
- Keep the existing playing-only vinyl visibility, cover/title edit shortcuts, scrolling behind the translucent header, sticky cover, mobile one-column layout, and player unchanged. The recording shows the right list scrolling while the cover stays fixed; that is intentional and not a regression.
- Source regression tests assert all three selector variants so an outdated CSS rule cannot silently cancel the geometry update. Production Vercel was already confirmed READY on #140; a browser visual test remains necessary after the new deployment.

### T099–T102 — Retired layout experiment (historical)

PRs #142–#145 introduced and iterated on an alternate Samply-inspired pack layout. The user withdrew this experiment in T103. The alternate layout, animation, toggle and browser preference are no longer part of the active design; the Git history retains the original implementation.

### T103 — Restore the single Classic pack layout

- Restore the T098 layout (375px cover, 40px gap, 880px maximum width), original Shuffle action and full Add tracks button. Preserve right-column scrolling, playing-only vinyl, hover and owner editing.
- Remove the alternate layout CSS, DOM wrapper, state, browser preference reads/writes, FLIP animation, and obsolete alternate-layout tests. Any old saved browser value is ignored.
- Retain the independent T100 metadata improvement: author · track/tracks count · total duration below the title. The signed-in owner's name comes from workspace account data; other owners resolve through the authorized profile endpoint. A cancellable sequential metadata probe reads actual audio duration, with bounded in-memory cache cleared on viewer change. Incomplete totals display a placeholder, not a fabricated sum. Persisted duration remains a possible backend optimization.
- No changes to the header, bottom player, audio queue semantics, API, database, or stored media. Regression tests verify the original Shuffle action, direct list, metadata, and absence of alternate-layout code.


### T104 — A2 Glass shared project dialogs (candidate, 2026-11-29)

- Approved direction: dark translucent graphite, 24px backdrop blur, 20px surface radius, compact typography using the existing font, monochrome pill actions, neutral focus outlines, subtle 150ms entry animation with reduced-motion support. Red is reserved for destructive actions and errors.
- Share the dialog surface, overlay and file selection UI across drag-to-create pack, rename, cover, delete beat/pack, add to/new pack, upload/download stems, public pack MP3 selection and Post to profile. Keep the existing Edit profile drawer and single-beat details unchanged.
- Existing request functions, authorization, upload checks, Trash retention and deletion consequences, publication toggles and player remain unchanged. The file drop zone uses the same validation and upload path as browsing. Existing pack selection uses authorized cover references. No API, R2, schema or deployment configuration changes.
- Validate typecheck/build and required CI before merge; authenticated browser acceptance still required for keyboard, mobile, upload/download, destructive confirmations and uninterrupted playback. This candidate does not claim those checks have passed.


### T105 — Home multi-project selection (candidate, 2026-11-29)

- Home only, no new permanent controls. Ctrl/Cmd click toggles, Shift click selects a visual range, Ctrl/Cmd+A selects visible projects, empty-space drag draws a marquee, Escape/empty click clears. Touch long press starts selection and long press on an already selected card opens the group menu; tap toggles while selecting. Home touch long press is now selection rather than the earlier single-card touch drag; profile touch drag remains unchanged.
- The monochrome context menu supports Create pack, Add to existing pack, Add to queue, Publish, Download and Delete. Desktop dragging a selected group onto an unselected beat opens Create pack with the additional beat; dragging onto a pack opens Add confirmation. Existing single-card drag remains unchanged on desktop. A2 Glass confirmation surfaces report progress and errors.
- POST /api/library/projects/batch uses the existing account advisory transaction, validates all source ownership before writes, flattens ordered pack membership, deduplicates original beats, limits packs to 100 tracks, publishes idempotently, and uses the existing Trash cascade/revocation logic. No media copy, schema change or R2 mutation. Download uses the existing authorized originals/stems with 100-track/750 MB bounds. Queue appends distinct tracks without replacing current playback; Trash removes affected tracks only.
- Verify desktop mouse/keyboard, touch, selection reset on viewer/navigation, actual owner authorization, transaction rollback, duplicate pack memberships, public flags and playback in authenticated E2E. CI and production release are separate gates.


### Home multi-selection — continuous marquee scrolling (2026-11-29)

- While a desktop empty-space marquee is active, use the actual vertical scroll container (document in normal Home), with a proportional edge zone at the visible top/bottom. Continue on animation frames even when the pointer is held stationary near an edge. The fixed header and active player dock bound the visible overlay.
- Store the origin relative to the Home content so scrolling never loses already encompassed rows; recompute intersections across the full rectangle and support reversing direction to shrink the selection. The selected-count label is positioned without changing card geometry. Stop animation/listeners on release, cancellation, Escape, blur, or navigation.
- Frontend only. Keep touch selection, existing project drag, player, batch API and media unchanged. Tests cover both scroll directions, offscreen hit geometry and cancellation wiring; authenticated browser validation remains necessary.

- Selection visual refinement (same candidate PR): replace the hard outline flush against the card with a rounded, padded, low-opacity graphite highlight rendered behind artwork and text. The highlight is decorative and does not affect layout or hit-testing. The marquee uses a thin neutral border, 6px rounded corners and an extremely light translucent fill without backdrop blur. Disable card hover zoom only during active marquee selection, so hit bounds stay stable. No menu, player, API or project geometry changes.


### Home visibility, Trash selection and pack fallback (candidate)

- Home context menus expose Remove from Home only for owned standalone beats in active packs (group action requires every selected item eligible). Add to Home is available on hidden beats inside owned packs. The existing batch endpoint handles hide-home/show-home under the account transaction, checks each owner and active membership before hiding, updates only library_visible, and leaves files, membership, publication and playback intact. Pack track reads include the visibility bit.
- Trash supports individual checkboxes, Select all recoverable listed items (up to 300), and atomic Restore selection with existing 30-day eligibility and owner lock. Explicit beats restore before packs, automatic cascade recovery is shared with single restore, and orphaned explicit recovered beats become visible. Public/share edges remain revoked. Empty Trash confirmation and R2 outbox unchanged.
- Shared cover fallback uses the original /1ce-logo.png centered at 50% of the square cover only for explicitly identified pack covers; the existing full-size beat disc logo, other beat thumbnails and custom covers are preserved. No schema change. Verify CI and authenticated browser behavior before release.


### Shared sleeve disc and dock artwork (candidate)

- Coverless opened packs retract their disc on pause using the same transform-only transition as closed cards, keeping the disc visible and mounted. Custom-cover opened packs retain their earlier reveal behavior.
- The shared sleeve disc has a transparent center aperture. The player dock renders exactly that same CSS disc, including its color and audio-time rotation; standalone tracks use their own authorized cover palette and pack playback uses the pack cover palette (neutral #514c59 if absent). The beat detail retains its existing image/brand artwork. No independent animation timer.
- Queue entries carry the source pack cover reference, not a second media object. This follows explicit play/shuffle/queue paths and owner cover updates, and uses the existing viewer-scoped cover lease and palette algorithm. No changes to API, R2, database, or audio transport. Validate desktop/mobile visual appearance and pause/next/previous behavior in an authenticated session.


### Immersive single-beat detail (candidate)

- Replace the framed standalone beat modal with a transparent focus stage: record, original project author (shared profile metadata resolver), and title only. All project actions remain in the existing contextual menus; no duplicate buttons, edit overlays or close icon.
- Full-viewport blur (18px) and light dimming live in the existing body portal below the independent dock. Outside click/Escape dismiss; clicking the stage does not. Keyboard focus moves to the stage without trapping the dock. Existing audio element, playback queue, source cover and audio-time rotation are unchanged. Responsive record size leaves the dock clear.
- Remove obsolete single-beat-specific card CSS and update regression tests; retain pack/detail and dock CSS. Frontend only; authenticated visual acceptance still needed.


### Upload page — remove publishing history panel (candidate)

- Remove the historical list and empty-state from 1CE Upload. Show only the current accepted submission inline, including target status, allowed retries and provider review instructions. Repeating the identical submission recovers an existing request; previous jobs are not displayed by default.
- Preserve status polling, request-ID reconciliation, worker queue, provider-specific safeguards, backend history and all stored records. No API, schema, R2 or destination-picker changes. Frontend-only change.


### Direct shared project opening (candidate)

- A valid token is redeemed with the existing authenticated POST; immediately replace the interstitial with the owner profile's numeric project deep link. The Workspace resolves the original authorized playable manifest and renders the same opened pack/beat detail as card clicks, independently of Catalog visibility. Public project URLs now open the same details directly; no autoplay, auto-save, copy, publication or new access rule.
- Signed-out recipients keep a strictly validated, short-lived share token in tab session storage and resume redemption after successful login (Google, email or existing session); consume it once. Invalid links and inaccessible projects keep explicit error states. A visitor can still explicitly save the opened pack via the existing save mutation. No backend/auth policy or storage changes.

### Browser favicon consistency (candidate)
- All SPA routes share explicit root-relative ICO/PNG and Apple touch icons derived from the original 1CE logo (16/32/48/64/180px). Versioned URLs refresh stale browser icon caches. Exclude these files from the SPA fallback so icon requests never return HTML. No branding, auth, API or storage changes.

### Current beat context menu from the global player (candidate, same favicon batch)
- Right-click the dock disc, track metadata or waveform to open the shared beat action menu for the current original owner/UUID, including when paused. Resolve richer owned metadata when present; do not change owner/visitor authorization. Preserve seek and transport callbacks. The menu opens above the pointer in a body portal, closes on track change, and uses the existing project action dialogs (body portal prevents clipping in contained pack layouts). No extra buttons, duplicate playback, API or data changes. Regression coverage for callback wiring, track identity and placement; authenticated visual acceptance pending.
