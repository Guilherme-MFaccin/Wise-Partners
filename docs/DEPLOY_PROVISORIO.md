# Deploy provisório do Portal Wise Partners (antes do Lovable)

Banco, autenticação e Edge Functions num projeto Supabase novo; o site estático (pasta `dist`) na Netlify. Depois, o Lovable se conecta ao mesmo projeto Supabase e a Netlify pode ser desligada.

## Estado em 28/10/2026: deploy provisório concluído

* **GitHub:** `Guilherme-MFaccin/wise-partners`, branches `main` e `ux-fundacao`.
* **Netlify:** https://portal-wise-partners.netlify.app (site público).
* **Supabase** (`eiozuvnzvqlqslihyooz`, região us-east-1):
  * 22 migrações aplicadas pela API de gestão e registradas em `supabase_migrations.schema_migrations` (um `db push` futuro não as reaplica); a 22 (metas em cascata) em 28/10/2026, sem metas cadastradas: elas entram por Configurações, Metas;
  * Vault com `project_url` e `cron_secret`; 6 agendamentos no pg_cron;
  * 10 Edge Functions publicadas, segredos `APP_URL` e `CRON_SECRET`; sem `RESEND_API_KEY`, `EMAIL_FROM` e `AI_API_KEY` (e-mails próprios e IA desligados);
  * autenticação: Site URL e Redirect URLs do portal, cadastro aberto desligado; modelos de e-mail no padrão da Supabase (o plano gratuito só permite mudar com SMTP próprio);
  * usuário `guilherme@wisemakers.com.br` criado, perfil admin;
  * testes de acesso: sem login, todas as tabelas e funções recusam; logado, o painel responde;
  * carga real: 32 parceiros, 44 contatos, 33 interações, 81 h (R$ 1.656,82).
* **Acesso por e-mail e senha (28/10/2026):** migração `20261028000021` aplicada e registrada; funções `convidar-usuario` (cria a conta com senha provisória) e `redefinir-senha` publicadas. Contas de administrador: `guilherme@wisemakers.com.br`, `igormakoto97@gmail.com` (Diretor) e `makerswise@gmail.com`, todas com senha provisória e a faixa pedindo a troca.
* **Pendente:** SMTP do Resend (e-mails em português e "Esqueci minha senha" para quem não é da equipe da Supabase); chave de IA; registro da aprovação do Igor para a alteração 2.1.0 da constituição.

## Parte 1. O que o Guilherme faz (cerca de 15 minutos)

0. **Repositório no GitHub** (também necessário para o Lovable). Em github.com, New repository: nome `portal-wise-partners`, **Private**, sem README, sem .gitignore e sem licença (vazio). Avise no chat da sessão em que o código está, para o Claude enviar as branches `main` e `ux-fundacao`. Sem isso, uma sessão nova não encontra o código.
1. **Projeto Supabase.** Em supabase.com, entre com `guilherme@wisemakers.com.br` (importante: sem SMTP próprio, o Supabase só envia o link de acesso para e-mails da equipe do projeto). New project: nome `portal-wise-partners`, região South America (São Paulo), uma senha forte para o banco (guarde com você). Ao terminar, copie o **Reference ID** em Project Settings, General. Ele não é segredo: pode mandar no chat.
2. **Conta Netlify.** Em netlify.com, crie uma conta gratuita.
3. **Duas chaves de acesso**, que **não devem ser coladas no chat**:
   * Supabase: Account, Access Tokens, Generate new token (nome "deploy provisório").
   * Netlify: User settings, Applications, Personal access tokens, New access token.
4. **Guardar as chaves no ambiente do Claude Code:** no menu do ambiente na barra de título da sessão, Edit. Em Network secrets (ou API credentials; se não houver essa seção, em variáveis de ambiente), crie:
   * `SUPABASE_ACCESS_TOKEN` com a chave da Supabase;
   * `NETLIFY_AUTH_TOKEN` com a chave da Netlify.
5. **Nova sessão:** as chaves só aparecem numa sessão nova. Abra uma com o repositório `portal-wise-partners` e escreva: "Faça o deploy provisório seguindo `docs/DEPLOY_PROVISORIO.md`. O Reference ID é XXXX." Se quiser os dados reais já no deploy, anexe na mesma mensagem o arquivo `carga_real.sql` (a pasta `dados-reais/` fica fora do git e não existe numa sessão nova).

As duas chaves dão acesso de escrita às contas. Depois do deploy, apague-as nas próprias contas (Supabase e Netlify) e no ambiente.

## Parte 2. O que o Claude faz na sessão nova

Variáveis: `SUPABASE_ACCESS_TOKEN`, `NETLIFY_AUTH_TOKEN` e o Reference ID (`REF`) informado pelo Guilherme. Tudo por HTTPS (API de gestão da Supabase e API da Netlify); nenhuma conexão direta na porta 5432.

1. **Conferir acesso:** `GET https://api.supabase.com/v1/projects/$REF` e `GET https://api.netlify.com/api/v1/user`. Sem as variáveis, parar e pedir a Parte 1.
2. **Migrações:** aplicar `supabase/migrations/*.sql` em ordem, uma por chamada, com `POST /v1/projects/$REF/database/query` (corpo `{"query": "..."}`). Parar no primeiro erro e corrigir só com migração nova e aditiva (nunca editar uma aplicada). Antes da `20261023000009_agendamentos.sql`, gravar no Vault:
   `select vault.create_secret('https://REF.supabase.co', 'project_url'); select vault.create_secret('<CRON_SECRET>', 'cron_secret');`
   com `CRON_SECRET` aleatório (`openssl rand -hex 32`).
   **Nunca** rodar `supabase/seed_demo.sql` neste projeto.
3. **Chaves do projeto:** `GET /v1/projects/$REF/api-keys?reveal=true` para a chave pública (anon ou publishable) e a de serviço (service_role). A de serviço só é usada nos passos 5 e 7, nunca vai para o frontend nem para arquivos do repositório.
4. **Site na Netlify:** criar o site (`POST /api/v1/sites` com nome `portal-wise-partners` ou o primeiro livre) para saber o endereço final `https://NOME.netlify.app` (`APP_URL`).
5. **Edge Functions:** segredos com `POST /v1/projects/$REF/secrets`: `APP_URL`, `CRON_SECRET` e, se já houver, `RESEND_API_KEY`, `EMAIL_FROM` e `AI_API_KEY` (sem as chaves de e-mail e de IA o portal funciona, mas não envia e-mails próprios nem faz extração e resumos por IA). Publicar com `SUPABASE_ACCESS_TOKEN=... npx supabase functions deploy --project-ref $REF --use-api`, respeitando `verify_jwt` do `supabase/config.toml`.
6. **Autenticação:** `PATCH /v1/projects/$REF/config/auth` com `site_url` = `APP_URL`, `uri_allow_list` = `APP_URL/**` e cadastro aberto desligado (`disable_signup: true`). Modelos de e-mail de Magic Link e Invite em português, sem travessão.
7. **Primeiro usuário:** criar `guilherme@wisemakers.com.br` pela API de administração (`POST https://$REF.supabase.co/auth/v1/admin/users` com a chave de serviço, `email_confirm: true`). O perfil de administrador nasce do convite que a migração deixou. O Igor entra depois pela tela Usuários, quando o e-mail dele for informado.
8. **Frontend:** `VITE_SUPABASE_URL=https://$REF.supabase.co VITE_SUPABASE_PUBLISHABLE_KEY=<chave pública> npm run build`; compactar `dist` (já inclui `public/_redirects`, que manda todas as rotas para `index.html`) e publicar com `POST /api/v1/sites/<id>/deploys` (`Content-Type: application/zip`).
9. **Testes de acesso no projeto real** (a constituição pede antes de dados reais): `npm run test:db` passando no banco local; no projeto real, sem login, ler `parceiros`, `comissoes`, `perfis` e `remuneracoes` pela API REST com a chave pública deve devolver lista vazia ou 401; `rfp-publica` e `indicacao-publica` com token inválido devem devolver a resposta neutra; abrir `/entrar`, pedir o link e entrar como Guilherme.
10. **Dados reais (só com o arquivo anexado e depois do passo 9):** rodar `carga_real.sql` com a mesma API de consulta. Ela confere que não há seed de demonstração, exige o perfil do Guilherme, pula parceiros que já existam e não duplica horas.
11. **Entregar:** endereço do portal, o que ficou sem configurar (Resend, IA, e-mail do Igor) e o lembrete de apagar as chaves.

## Limites do deploy provisório

* E-mails de acesso pelo SMTP padrão da Supabase: poucos por hora e só para a equipe do projeto. Para convidar o Igor e parceiros, configure o SMTP do Resend (README, Implantação, passo 3).
* Endereço `*.netlify.app`. Um domínio da Wise (por exemplo `parceiros.wisemakers.com.br`) pode ser ligado depois na Netlify ou no Lovable.
* Plano gratuito da Supabase: o projeto pausa depois de uma semana sem uso e volta ao abrir o painel.

## Site novo na conta da Wise (06/11/2026)

* Conta da Netlify: Ferramentas Wise Makers (time `ferramentas-wise-makers`, plano Personal, 1.000 créditos por mês; cada publicação gasta 15).
* Site: `wisepartners` (id `693c7fd2-ae91-4168-bae7-726591407213`), em https://wisepartners.netlify.app, com o domínio partners.wisemakers.com.br (CNAME `partners` na Hostinger apontando para wisepartners.netlify.app). O primeiro site com esse nome foi recriado porque ficou preso tentando emitir certificado para wisepartners.com.br, que não chegou a existir.
* Sites novos da Netlify nascem privados (`sso_login`): o acesso público foi liberado pela API, e o selo "Powered by Netlify" está desligado.
* O site antigo (portal-wise-partners.netlify.app, na conta pessoal) fica como está até o domínio novo funcionar; depois recebe só um redirecionamento para o domínio novo.
* Publicação: build com `VITE_SUPABASE_URL` e `VITE_SUPABASE_PUBLISHABLE_KEY` e envio da pasta `dist` em zip para `POST /api/v1/sites/<id>/deploys`, com o token da conta nova guardado no ambiente como `NETLIFY_AUTH_TOKEN` (nunca no chat nem no repositório).

## Publicação de 19/11/2026

* Migrações `20261107000027` (fila de parceiros da página) e `20261119000028` (documentos internos) aplicadas e registradas.
* Função `cadastro-parceiro` publicada de novo; termo de adesão e política de privacidade na versão 2026-11-07.
* Documento "Modelo de negócio e arquitetura de processos" (v12) gravado em `documentos_internos` com `scripts/publicar-documento.py`; leitura só para o time interno (sem login, a API recusa).
* Perfil para a reunião de diagnóstico: 3 vendedores ou mais e faturamento a partir da faixa de R$ 250 mil a R$ 500 mil (`config_landing_cliente`), como decidido no FO-15. A pergunta sobre venda complexa e ciclo de venda depende do FO-18.
* Páginas dos parceiros e do cliente: reunião de cerca de 2 horas, plano de ação em até 2 dias úteis, valor de referência R$ 2.000 do diagnóstico e R$ 3.000 do Wise Hub (R$ 5.000) e os 8 cases com a média de +35%.

## Publicação de 20/11/2026 (portal v3)

* Migrações `20261120000029` (páginas editáveis, valores, cases) e `20261120000030` (fila de tarefas, diagnósticos com consultor, candidatos por origem) aplicadas e registradas.
* Funções `cadastro-parceiro` e `cliente-parceiro` publicadas: devolvem conteúdo, valores, perfil da reunião e cases; a do cliente não devolve mais nome nem logo do parceiro.
* Site publicado com a navegação nova (seis seções internas, cinco do parceiro), Tarefas, Candidatos, Diagnósticos e Programa, Páginas.
* Documento "Modelo e processos" na versão v13.
* Conferido no ar: páginas únicas em 375, 768 e 1440 px sem erro; a página do cliente não mostra o nome do parceiro do link; sem login, cases e fila de tarefas são recusados.

## Publicação de 21/11/2026 (wireframe e coerência da entrada)

* Migração `20261120000031` (etapas do onboarding, ativação no primeiro cliente pelo link, lembrete aos 14 dias, modo fila travado) aplicada e registrada.
* Função `cadastro-parceiro` publicada sem o caminho de acesso direto.
* Site publicado: Programa, Wireframe; raiz sem login abre /parceiros; criação de senha no primeiro acesso; Primeiros passos em seis etapas; tela Indicar com um link na frente.
* Documento "Modelo e processos" na versão v14.
* Conferido no ar: / leva a /parceiros; /entrar mostra o caminho para candidatos; o cadastro não pede senha; sem login, etapas e marcas do onboarding não aparecem.

## Publicação de 23/11/2026 (gerenciador de tarefas e Catálogo de parceiros)

* Migrações `20261121000032` (gerenciador de tarefas: tabela de tarefas, comentários e sincronização com as regras) e `20261122000033` (Catálogo de parceiros: ofertas, pedidos com protocolo, clientes do grupo, níveis pelo FO-19) aplicadas e registradas.
* Função `convidar-usuario` publicada: consultor e comercial criam o acesso de clientes do grupo.
* Site publicado: Tarefas em quadro, lista e calendário; seção Catálogo na área da Wise (Ofertas, Pedidos, Clientes do grupo) e na do parceiro (Catálogo, Minhas ofertas, Pedidos); Wireframe com a opção Ver como.
* Documento "Modelo e processos" na versão v15.
* Conferido no ar: /parceiros e /entrar em 375, 768 e 1440 px sem erro e sem rolagem lateral; sem login, tarefas, ofertas, pedidos e catálogo são recusados.

## Publicação de 23/11/2026 (Comunidade Wise Partners)

* Migração `20261123000034` (Comunidade: `config_comunidade`, `membros_comunidade`, cadastro com conta na hora, confirmação do cliente do grupo, catálogo em vitrine, link de indicação para clientes confirmados, minicurso aberto às empresas, tarefas novas) aplicada e registrada.
* Função `cadastro-comunidade` publicada (sem verificação de JWT, como as outras páginas públicas).
* Site publicado: `/comunidade` (a raiz sem login abre ela), `/comunidade/cadastro`, `/comunidade/termo`; área logada por tipo de acesso; seção Comunidade na área da Wise; aba Comunidade em Programa, Páginas.
* Documento "Modelo e processos" na versão v16.
* Conferido no ar: as quatro páginas em 375, 768 e 1440 px sem erro, sem rolagem lateral e sem travessão; a função devolve a configuração e recusa senha curta e CNPJ inválido sem gravar nada. O cadastro completo (criar conta e entrar) não foi testado em produção, para não criar dados de teste no banco real.

## Publicação de 26/11/2026 (entrada única pela página do portal)

* Migração `20261126000035` (fila única para qualquer empresa com o perfil declarado, aviso ao gerente, `aprovar_cadastro_comunidade`, termo de adesão exigido só para parceiro, cadastro com conta na hora da comunidade fechado) aplicada e registrada. Não havia cadastros da comunidade em produção.
* Função `cadastro-parceiro` publicada: devolve as empresas do grupo, os números do catálogo e a versão do termo de uso, e recebe o formulário único.
* Site publicado: página do portal (`/parceiros`) com Entrar e Cadastrar e textos para qualquer empresa; `/comunidade` leva a ela; fila com Adicionar (cliente do grupo, empresa da comunidade ou parceiro); Comunidade como primeira tela do cliente; seção Cadastros; termo de uso em Textos legais.
* Documento "Modelo e processos" na versão v17.
* Conferido no ar: raiz, `/parceiros`, `/comunidade`, `/comunidade/termo` e `/entrar` em 375, 768 e 1440 px sem erro, sem rolagem lateral e sem travessão; o formulário único abre com as três etapas; a função recusa CNPJ inválido sem gravar nada. Nenhum cadastro de teste foi criado no banco real.

## Publicação de 26/11/2026 (Ver como)

* Migração `20261126000036` (`tipo_acesso` e `contas_para_ver_como`, só para administrador e gerente) aplicada e registrada.
* Função `ver-como` publicada (com verificação de JWT): confere quem pede, gera o código de entrada de uso único e registra o uso no histórico. Sem login, responde "Não autenticado".
* Site publicado: Programa, Ver como; aba `/ver-como` com a sessão só nela e a faixa de aviso.
* Documento "Modelo e processos" na versão v18.
* Conferido no ar: `/ver-como` sem código mostra o aviso de link usado ou incompleto, sem erro, em 375 e 1440 px. A abertura de uma conta real não foi testada daqui (precisa do login de administrador).

## Publicação de 26/11/2026 (proposta comercial)

* Migração `20261126000037` (comissão da Wise por tipo de venda: pontual 6% e 1,5%, contínuo 40% e 10% sobre a primeira mensalidade; `comissoes.parcela`; campos da venda pontual na indicação; preços da jornada em `config_landing_cliente`; `jornada_wise()`; Chamego e Totonho fora dos cases ativos) aplicada e registrada. Não havia indicações nem comissões em produção.
* Funções `cadastro-parceiro` e `cliente-parceiro` publicadas de novo (o código comum das páginas passou a devolver os preços da jornada).
* Site publicado: seção "Depois do diagnóstico" nas duas páginas públicas, jornada com a comissão em Conhecer a Wise Makers, venda pontual e contrato contínuo na indicação e nas comissões, preços em Programa, Páginas, Valores.
* Documento "Modelo e processos" na versão v19.
* Conferido no ar: `/parceiros` e a página do cliente de um link ativo em 375, 768 e 1440 px sem erro, sem rolagem lateral e sem travessão, com os preços da jornada, "+40" empresas B2B e sem o depoimento da Cristal. No banco, a regra da Wise (6 e 1,5 no pontual, 40 no contínuo), os preços (4.997, 4.997 e 3.997) e os cases (6 ativos) conferem.

## Publicação de 26/11/2026 (contas de demonstração)

* Migração `20261126000039` (marca `demonstracao` em `parceiros` e `perfis`, regras de acesso restritivas, funções dos painéis, filas, rotinas, ranking, comunicados, pesquisas e catálogo lendo `parceiros_visiveis()`, nenhum e-mail para conta de demonstração, `contas_para_ver_como` com a marca) aplicada e registrada. As funções foram regeradas a partir das definições em produção.
* Dez contas criadas com `scripts/contas-demonstracao/` (passo 1 no banco, usuários no Auth com senha aleatória e e-mail confirmado, passo 3 no banco): cliente do grupo, empresa da comunidade, parceiro Elite, Premium, Select e em entrada, gerente de parcerias, consultor, comercial e financeiro. E-mails `demo.<tipo>@example.com`, que não recebem mensagens.
* Conferido em produção, como um administrador real (consulta desfeita no fim): nenhuma empresa de demonstração nas telas, as 33 empresas reais intactas, as dez contas no Ver como, ranking e fila de tarefas sem as empresas de demonstração; nenhuma notificação criada na operação.
* Site: o selo Demonstração na tela Ver como saiu na publicação seguinte (benefícios por nível).

## Publicação de 26/11/2026 (Swallow e benefícios por nível)

* Migração `20261126000038` (Swallow: 1,5% do projeto ao gerente de parcerias, antes 2%) aplicada e registrada.
* Migração `20261126000040` (hierarquia antiga fora: entregas, Wise Hub e tarefas de onboarding no nível; contrapartidas e ações da Wise por nível; régua `nivel:*`; funções sem pacote, regeradas das definições em produção; colunas, tabela e função de pacote removidas; e-mails, catálogo e regras publicadas corrigidos) aplicada e registrada.
* Funções `relatorio-semanal`, `backup` (sem verificação de JWT) e `ai-gateway` publicadas de novo.
* Site publicado logo depois da migração 40: telas sem pacote, benefícios por nível na área do parceiro, configuração de níveis com benefícios, contrato comercial com as cláusulas por nível e selo Demonstração no Ver como. O modelo antigo `comercial_v1.docx` saiu do site.
* Documento "Modelo e processos" na versão v21.
* Conferido em produção: migrações 37 a 40 registradas; nenhuma tabela, coluna, função, régua ou e-mail com pacote; entregas por nível (Elite 10, Premium 8, Select 4); regras publicadas com os benefícios por nível; Swallow com 1,5%; as 5 contrapartidas do parceiro de teste Wise (Select) mantidas. `/parceiros` e `/entrar` em 375 e 1440 px sem erro, sem rolagem lateral, sem travessão e sem pacote.
* Ficaram como estavam, à espera do patrocinador: anotações, ofertas, contatos e próximos passos escritos pela equipe sobre parceiros reais que ainda citam pacote.

## Publicação de 26/11/2026 (redesenho pela apple-design)

* Só o site, sem mudança no banco nem nas funções.
* Forma pela skill `apple-design` (regra número 1) e marca pela `wise-design-system`: fonte do sistema com espaçamento por tamanho, modo claro e escuro nas áreas logadas (Minha conta, Aparência), páginas públicas no escuro, barras translúcidas com borda de rolagem, resposta ao toque, menus que nascem do botão, diálogos e folhas com material, botões de 44 px em tela de toque, menos movimento, menos transparência e mais contraste. Logo com versão para o fundo claro. Sem fontes da web.
* Conferido no ar: `/parceiros`, `/entrar` e a página do cliente em 375 e 1440 px no escuro mesmo com o sistema no claro, com a fonte do sistema, sem fonte da web, sem erro, sem rolagem lateral e sem travessão; `/app` sem login leva ao `/entrar`; o logo novo responde. As telas logadas não foram abertas no ar (precisam de login); no ambiente de teste, as 75 rotas passaram nos dois temas, com contraste AA.

## Publicação de 28/11/2026 (simplificação do portal, campanhas e Comunidade)

* Migrações `20261128000041` (páginas por campanha, visitas com tempo e cliques, cadastro ligado à página, métricas), `20261128000042` (Gestão e Time do grupo, marcação Financeiro, Ver como com os tipos novos, avisos das regras que saíram desligados, e-mail só para o que pede ação) e `20261128000043` (Comunidade como vitrine de parceiros, página do parceiro, contato registrado pelo portal, entregas dos níveis sem a Prateleira, proposta sem exigir scorecard) aplicadas e registradas.
* Funções `cadastro-parceiro` (sem verificação de JWT; grava a página de origem do cadastro) e `convidar-usuario` (dois papéis e a marcação Financeiro) publicadas.
* Site publicado: `/parceiros/crm-erp`, Cadastros com Fila e Campanhas, menus enxutos, sino com painel, ficha em quatro abas, Regras com oito seções, Comunidade com busca, dores, filtros e página do parceiro.
* Conferido em produção: as três migrações registradas; papéis antigos passados para os novos (o financeiro de demonstração ficou como Time do grupo com a marcação); três páginas cadastradas; funções novas presentes; entregas dos níveis sem Prateleira. `/parceiros/crm-erp` e `/parceiros` abrem em 375 px sem erro e registram a visita; as duas visitas do teste foram apagadas.
* Fica com o patrocinador: conectar a conta de anúncios do Meta (token de leitura e número da conta) para gasto e custo por cadastro.

## Publicação de 28/11/2026 (Comunidade com todas as empresas, Resultados e áreas enxutas)

* Migração `20261128000044` (toda empresa ativa na Comunidade com página padronizada, ajuste da chamada e das soluções pela própria empresa, ofertas especiais para qualquer empresa da Comunidade, minicurso Como vender a Wise publicado com seis aulas e cinco perguntas, aulas para a página O que a Wise faz, Resultados por período) aplicada e registrada.
* Texto das páginas de 19 empresas, pesquisado nos sites delas, gravado com `scripts/paginas-comunidade/gerar_sql.py`. As outras empresas usam o texto montado do cadastro até ajustarem a própria página.
* Função `convidar-usuario` publicada sem o convite feito por parceiro: só a Wise cria contas.
* Site publicado: Comunidade com filtros por tipo e nível, Minha página, Resultados simples, Indicar com um botão, Minha parceria só com Capacitação e Regras, Time do grupo com Comunidade e Links importantes, Financeiro só com Comissões.
* Conferido em produção, com uma sessão simulada de uma pessoa real da Gestão (somente leitura, desfeita no fim): 33 empresas na Comunidade, nenhuma de demonstração, todas com chamada; seis aulas; Resultados respondendo. Rotas públicas abrem sem erro em 375 e 1440 px; rotas logadas levam para o login; endereços antigos redirecionam.

## Publicação de 29/11/2026 (IA no registro de contato, Cadastros e Comunidade reorganizados)

* Migração `20261129000045` (oferta publicada pela própria empresa, aviso de contato da comunidade apontando para a ficha, fim da aprovação do Diretor no funil, tabela `leituras_ia` e função `registrar_contato_lido`) aplicada e registrada.
* Função `ler-contato` publicada (com verificação de JWT). Ela usa o Claude e precisa do segredo `ANTHROPIC_API_KEY` nas Edge Functions do Supabase (Project Settings, Edge Functions, Secrets). Sem o segredo, a tela avisa que a leitura ainda não foi ligada. Modelo opcional em `CLAUDE_MODEL` (padrão `claude-opus-5-5`).
* Site publicado: Cadastros com Fila, Funil, Base Ativa e Campanhas; Comunidade com Vitrine, Empresas e Links importantes; fila com todos os dados do formulário; Registrar contato com Importar a conversa; ficha sem aprovação do Diretor, contrato só para parceiro e entidade.
* Conferido em produção: migração registrada; nenhuma oferta em validação; aprovação do Diretor sempre liberada; a função responde "Não autenticado" sem login; rotas novas levam ao login em 375 px sem erro. A sincronização de tarefas rodou e fechou as duas tarefas "Aprovar a assinatura" que tinham ficado abertas.
* Fica com o patrocinador: criar a chave da API da Anthropic e salvar como `ANTHROPIC_API_KEY` no Supabase.

## Ajuste de 30/11/2026 (Claude Haiku 5.5 como padrão da IA)

* Segredo `CLAUDE_MODEL = claude-haiku-5-5` gravado nas Edge Functions. As funções `ler-contato` (leitura de conversas) e `ai-gateway` (dossiê, RFP, leitura de print) usam esse modelo e a mesma chave `ANTHROPIC_API_KEY`. Para trocar de modelo, mude só o segredo (ex.: `claude-sonnet-5-5`), sem publicar nada.
* O Haiku 5.5 não tem reserva automática quando recusa um pedido; a reserva liga sozinha se o modelo for trocado para Opus 5.5 ou Sonnet 5.5.
* Funções publicadas de novo. Falta o patrocinador criar a chave da Anthropic e salvar como `ANTHROPIC_API_KEY`.

## Publicação de 30/11/2026 (funil com a fila, Base Ativa com proposta, Oportunidades e Resultados por jornada)

* Migrações `20261130000046` (Base Ativa com a situação "proposta", reunião de diagnóstico como tarefa na data marcada, `resultados_painel`) e `20261130000047` (jornada do diagnóstico em três etapas, depois de ver em produção uma reunião feita com cliente fora do perfil) aplicadas e registradas.
* Dado de produção pedido pelo patrocinador: Bioma Equilíbrio no Base Ativa como "Proposta feita" (interessado, sem contrato), sem data da proposta.
* Site publicado: Cadastros com Funil (a fila da página como primeira coluna), Base Ativa e Campanhas; filtros da vitrine com contagens que respeitam os outros filtros; Links importantes fora da Comunidade e Formação para o Time do grupo; Indicações só do grupo para parceiros, abertas ao Time do grupo; calendário de diagnósticos; Resultados por jornada.
* Conferido em produção, com sessão simulada de uma pessoa real da Gestão (somente leitura, desfeita no fim): `resultados_painel` responde com os sete indicadores e funis coerentes; uma proposta no Base Ativa. Rotas novas e antigas levam ao login em 375 px sem erro.

## Publicação de 04/12/2026 (conversas da Read AI e do WhatsApp)

* Migração `20261204000048` (origem e estado das leituras da IA, tarefa "Conferir conversa", regra `empresa_da_conversa`, grupos e mensagens do WhatsApp, sinal do robô) aplicada e registrada. Agendamentos novos: `wise-whatsapp-ler` (todo dia às 18h30 de Brasília) e `wise-whatsapp-limpar` (mensagens com mais de 120 dias saem).
* Segredos novos nas Edge Functions: `READAI_WEBHOOK_CHAVE` (vai na URL do webhook da Read AI) e `WHATSAPP_ROBO_SEGREDO` (vai no `config.json` do robô). Os valores foram entregues ao patrocinador em arquivos, fora do repositório.
* Funções publicadas: `ler-contato` e `ai-gateway` (com login), `readai-webhook`, `whatsapp-robo` e `whatsapp-ler` (sem verificação de JWT; conferem a chave, o segredo, a rotina ou o perfil por dentro).
* Site publicado com Tarefas, Conversas.
* Conferido em produção: chave e segredo errados são recusados; uma reunião de teste fora do programa foi descartada sem gravar nada; `whatsapp-ler` sem login é recusada; os dois agendamentos existem.
* Fica com o patrocinador: colar o webhook na Read AI e instalar o robô no computador da Wise (`ferramentas/robo-whatsapp/LEIAME.md`).

## Publicação de 04/12/2026, à noite (WhatsApp quase ao vivo e toda reunião da Read AI no portal)

* Migrações `20261204000049` (um cartão por grupo de WhatsApp até conferir; leitura a cada 10 minutos quando a conversa para por 15) e `20261204000050` (reunião da Read AI não reconhecida entra como solicitação, sem leitura da IA e sem tarefa; recusar apaga a transcrição; rotina `wise-solicitacoes-limpar` apaga as esquecidas há 30 dias) aplicadas e registradas.
* Funções publicadas: `whatsapp-ler` e `readai-webhook` (esta com a conferência da assinatura da Read AI em modo de observação: registra no log qual formato bateu, sem recusar).
* Site publicado com a seção Reuniões para decidir em Tarefas, Conversas.
* Conferido em produção: chave errada no webhook é recusada; os agendamentos `wise-whatsapp-ler` (a cada 10 minutos) e `wise-solicitacoes-limpar` existem; o site no ar é o mesmo pacote do build. Nenhuma reunião de teste foi enviada, para não deixar dado de teste na produção.
* Próximo passo: depois da primeira reunião real, ver no log da função o formato da assinatura e ligar `READAI_ASSINATURA_MODO=exigir`.

## Publicação de 04/12/2026, à noite (código QR do WhatsApp no portal)

* Migração `20261204000051` (estado da conexão do robô e código QR em `whatsapp_robo`; só a Gestão lê, ninguém do portal escreve) aplicada e registrada.
* Função `whatsapp-robo` publicada com a ação `conexao`. Site publicado com o código QR e o estado da conexão em Tarefas, Conversas.
* Conferido em produção: segredo errado é recusado (401), estado inválido é recusado (400), um envio de teste gravou o estado e o código; a linha do robô foi zerada logo depois, como estava antes do teste.
* Robô 1.1.0 entregue ao patrocinador em zip (com o `config.json`, fora do repositório), com instaladores para Mac e Windows que deixam o robô rodando escondido e abrindo com o computador.

## Publicação de 04/12/2026, à noite (grupos "| Wise Partners" ligados sozinhos)

* Robô 1.1.1 instalado pelo patrocinador no Mac da Wise e conectado pelo código QR do portal; 113 grupos vistos. A 1.1.0 não conectava (erro 405 do WhatsApp por versão antiga do WhatsApp Web); a 1.1.1 consulta a versão atual antes de conectar.
* Migração `20261204000052` aplicada e registrada: grupo com "| Wise Partners" no nome liga sozinho (o que o robô vê pela primeira vez ou o renomeado para o padrão) e a empresa é preenchida quando o nome antes do "|" bate com uma empresa só. Na aplicação, 13 grupos foram ligados, 9 já com a empresa.
* Site publicado: a lista de grupos se atualiza com o sinal do robô e a tela explica a regra.

## Publicação de 04/12/2026, à noite (Mensagens)

* Migração `20261204000053` aplicada e registrada: fila `whatsapp_envios` (mensagem, criar grupo, convite, foto), limites por minuto e por dia, balde privado `whatsapp` para as fotos dos grupos e para as fotos geradas no portal, modo rápido do robô com Mensagens aberta e a lista `mensageria_grupos`.
* Função `whatsapp-robo` publicada com as ações `ciclo`, `resultado` e `foto`. Conferido em produção: um ciclo vazio respondeu com os 13 grupos ligados, nenhum pedido na fila e intervalo de 30 segundos. O robô 1.1.1 segue funcionando com a função nova até ser trocado.
* Site publicado com a aba Tarefas, Mensagens (só Gestão).
* Robô 1.2.0 entregue ao patrocinador em zip (com o `config.json`, fora do repositório). A reinstalação mantém a sessão do WhatsApp.

## Publicação de 04/12/2026, à noite (mensagens anteriores)

* Migração `20261204000054` aplicada e registrada: pedidos `historico` (50 mensagens anteriores à mais antiga do grupo) e `reconectar` (desconecta o aparelho para o celular mandar o histórico recente ao conectar de novo), com limites.
* Função `whatsapp-robo` publicada: grava mensagens do histórico dos grupos ligados até 120 dias. Conferido com um ciclo vazio em produção.
* Site publicado com Carregar mensagens anteriores e Reconectar e trazer o histórico em Mensagens.
* Robô 1.3.0 entregue ao patrocinador em zip (com o `config.json`, fora do repositório).

## Publicação de 05/12/2026 (conversas no centro do portal)

* Migração `20261205000055` aplicada e registrada: conversas particulares em `whatsapp_grupos` (tipo, número, contato, triagem desde 10/11/2026, possível parceiro, pessoal), arquivos das mensagens no balde `whatsapp`, envio de arquivos pelo portal, participantes dos grupos, último contato da empresa contando o WhatsApp e as funções de ligar, marcar e sugerir conversas na ficha.
* Migração `20261205000056` aplicada e registrada: visão `oportunidades_recebidas` (cadastros pelo link e indicações do parceiro para o grupo) e função `resultados_interacao` (parceiros com mais interação e os que esfriaram).
* Funções `whatsapp-robo` e `whatsapp-ler` publicadas. Conferido em produção com um ciclo vazio: 13 conversas ligadas, nenhum envio na fila; segredo errado recusado (401).
* Site publicado: menu com Conversas primeiro, Mensagens com arquivos, áudio, filtros, triagem e conexão do robô, Oportunidades começando por Recebidas, Resultados com interação e a ficha com o bloco WhatsApp.
* Robô 1.4.0 entregue ao patrocinador em zip (com o `config.json`, fora do repositório).

## Publicação de 05/12/2026, à noite (mensagens por empresa e conversas como contexto)

* Migração `20261205000057` aplicada e registrada: pedido `procurar` (procurar no celular pelo nome ou número), `whatsapp_ligar_encontrada`, conversa particular ligada pela primeira vez a uma empresa lida inteira pela IA e `mensageria_empresas`.
* Dados: fichas novas de Starmeta IA, In Growth, Agendor, Oferta Nacional, Inteli Desk, Ecoty, Marconim Empresarial, Capitão Shop e Humberto Bauzá, com o contato principal; 12 conversas da triagem e 2 grupos ligados às empresas (Lenon na PluggMe Hub, Juliana na Consistem, com o número corrigido); Michael Green (Tubotec, Paraguai) em possíveis parceiros, como possível cliente da Expo.
* Função `whatsapp-robo` sem mudança. Conferido com um ciclo vazio em produção: 72 conversas ligadas, nenhum envio na fila.
* Site publicado: imagens com o link assinado corrigido e baixa direta como plano B, Mensagens por Conversas ou por Empresas, Procurar no celular na ficha e em Mensagens, WhatsApp no Contexto do parceiro.
* Robô 1.5.0 entregue ao patrocinador em zip (com o `config.json`, fora do repositório).

## Publicação de 05/12/2026, madrugada (áudio e arquivos do WhatsApp)

- Migração 58 aplicada na produção (`whatsapp_trazer_arquivo`): o Tentar de novo da bolha do arquivo que falhou pede ao celular, pelo robô, as mensagens daquele trecho, e o robô baixa o arquivo outra vez. Usa o pedido de histórico que já existia; o robô não muda.
- Site publicado: áudio do WhatsApp convertido no navegador quando ele não toca (Safari), Baixar em áudio, vídeo e documento, aviso com Baixar quando o navegador não abre o arquivo.
- Conferido: site no ar igual ao build, conversor de áudio servido sob demanda, função do robô respondendo.

## Publicação de 05/12/2026, tarde (contrato assinado pelo parceiro e contas dos parceiros)

- Migração 59 aplicada na produção (`contrato_aceite_portal`): tabela `contratos_aceites`, funções `contrato_do_parceiro`, `contrato_salvar_dados` e `contrato_aceitar`, regras para o parceiro gravar e ler os arquivos do próprio aceite e ler o modelo vigente.
- Site publicado: primeira tela do parceiro sem contrato é o formulário dos dados, depois o contrato para ler e o "Li e concordo com os termos do contrato"; contrato salvo em Minha parceria, Contrato; página Contrato padrão na Gestão (Cadastros, Contrato).
- 13 contas de parceiros criadas por SQL (script fora do repositório), papel parceiro e responsável pela empresa, senha provisória com troca obrigatória no primeiro acesso, sem e-mail enviado. Os 7 e-mails achados no WhatsApp foram gravados nos contatos das fichas.
- Conferido: site no ar igual ao build, login real com a senha provisória em uma conta comercial e uma institucional, contrato pedido para as duas, modelo do portal servido, função do robô respondendo.

## Publicação de 05/12/2026, fim da tarde (capa e logo das empresas na Comunidade)

- Migração 60 aplicada na produção (`comunidade_banner`): coluna `banner_caminho` em `parceiros`, função `definir_banner_parceiro` e banner devolvido por `comunidade_parceiros` e `comunidade_parceiro`.
- Dados: logo de 29 empresas e banner de 28, colhidos do site de cada uma (Sicredi Dexis e SMICQP com imagens públicas da Wikimedia), gravados como `/comunidade/<empresa>/logo.png` e `banner.jpg`, só onde estava vazio. Site preenchido para 9 empresas que não tinham (script fora do repositório).
- Site publicado com as imagens em `public/comunidade/`: cartão da vitrine com capa e logo sobre ela, página da empresa com capa; sem imagem, iniciais e degradê.
- Conferido: site no ar igual ao build (commit b3ae67f), imagens servidas como imagem, função do robô respondendo.
- 13 empresas seguem sem imagem por falta de site confiável.

## Publicação de 06/12/2026, tarde (ajustes da lista da Comunidade)

- Sem migração nova (a produção segue na 60).
- Dados: `scripts/comunidade-ajustes/ajustes_20261206.sql` aplicado. Saíram Elias, Arai Koshiba, a empresa de comércio exterior do Lenon Marcato, Registro Já, Wise e Setto Tecnologia, com os contatos exclusivos e o acesso de parceiro criado para a "Wise". O Edilson ficou só na Bioma Equilíbrio. Nomes, sites, cidades e categorias corrigidos (BAS Asesores y Asociados, Ambaction, InteliDesk, Marcomim Advocacia Empresarial, Alexandre Alves, Capitão Shop, Ecoty).
- Páginas da Comunidade geradas por `scripts/paginas-comunidade/gerar_sql.py` para as 8 empresas ajustadas (BAS e Oferta Nacional a partir das reuniões).
- Site publicado com logo e capa das 6 empresas com site; imagens de Setto e Wise removidas.
- Conferido: site no ar igual ao build, imagens servidas como imagem, função do robô respondendo.

## Publicação de 06/12/2026, noite (categorias em áreas, capas e páginas completas da Comunidade)

- Migração 61 (`20261206000061_categorias_areas.sql`) aplicada e registrada: categorias com área e nome curto, novas subcategorias Atendimento e WhatsApp e Instalação no Paraguai.
- Dados: `scripts/comunidade-ajustes/ajustes_20261206b.sql` aplicado. Alexandre Alves volta a aparecer como In Growth; Missão Consultoria, Sicredi Dexis, Oferta Nacional e In Growth ganharam capa; categorias das 36 empresas revistas.
- Páginas das 36 empresas regravadas por `scripts/paginas-comunidade/gerar_sql.py` com os textos novos.
- Site publicado com o filtro em dois níveis (área e subcategoria), nome curto no cartão e capa padrão por área para quem não tem banner.
- Conferido: site no ar igual ao build, capas servidas como imagem, função do robô respondendo.

## Dados de 06/12/2026, noite (níveis e etapas das empresas)

- `scripts/comunidade-ajustes/niveis_etapas_20261206.sql` aplicado. Todas as empresas reais em Select (as 4 institucionais em Institucional C), PluggMe Hub em Premium, com motivo registrado para o scorecard não sobrescrever.
- Etapas avançadas pelas conversas de novembro e dezembro (PluggMe Hub em Fechamento; Bioma e Marcomim em Proposta com o decisor; Agendor em Qualificação; BAS, Oferta Nacional e In Growth em Reunião realizada; Starmeta e Ecoty em Reunião agendada; InteliDesk em Retornou), com a data do fato como início da etapa.
- Último contato atualizado pelas mensagens das empresas no WhatsApp e pelos contatos registrados; status recalculado (35 ativas, 1 morna).
- Contas de demonstração não tocadas.

## Publicação de 07/12/2026, noite (Oportunidades em dois funis e Possíveis clientes)

- Migração 62 (`20261207000062_oportunidades_funil.sql`) aplicada e registrada: etapas Negociação e Nutrição, cartão do cliente (`oportunidades_ficha`), histórico da venda (`oportunidade_historico`), tarefas da oportunidade (etapa, follow-up, nutrição) e conversas de WhatsApp com situação `cliente` ligadas à oportunidade.
- Site publicado: Oportunidades com Para a Wise fechar e Para os parceiros (quadro por etapa, nutrição, encerradas), página de cada oportunidade e Conversas, Possíveis clientes. Recebidas e Indicações redirecionam.
- Transcrição do diagnóstico da Odonto Excellence no bucket privado `documentos` (`oportunidades/a8210e77-41d6-442c-8195-9f8b7e74ef55/`).
- Dados: `scripts/oportunidades/odonto_excellence.sql` aplicado depois de ensaio com rollback. Odonto Excellence em Proposta, indicada pela PluggMe Hub, com cartão, 5 registros no histórico (a reunião com o PDF anexado), 2 tarefas abertas e o grupo em Possíveis clientes.
- O grupo ainda não tem mensagem no portal: o pedido de mensagens anteriores precisa de uma mensagem nova como ponto de partida (ou Reconectar).
- Conferido: site no ar igual ao build, função do robô respondendo.

## Publicação de 07/12/2026, noite (termos de serviço no lugar do contrato)

- Migração 63 (`20261207000063_termos_servico.sql`): versões dos termos (`termos_servico`, texto público, código SHA-256 calculado pelo banco, versão aceita não muda) e aceites (`termos_aceites`, com nome, e-mail, data, IP, navegador e versão). Funções `termos_vigentes`, `termos_do_parceiro` e `termos_aceitar`. No primeiro aceite, a parceria começa: data de início, nível Select (ou o já combinado) e onboarding.
- Texto da versão 1 em `docs/textos-legais/termos-servico-2026-12-07.md`, pelo modelo de negócio atual. Também vira o texto da página pública `/parceiros/termo`.
- Site: o Início do parceiro sem aceite mostra os termos com o botão Aceito os termos de serviço; Minha parceria, Termos de serviço; Cadastros, Termos de serviço (quem aceitou e o link público); na ficha, Termos e onboarding, com o acesso ao portal antes do aceite e o contrato sob medida recolhido como opção.
- Publicado: migração 63 aplicada e registrada (versão 1 em vigor, nenhum aceite ainda), site no ar igual ao build, termos públicos respondendo sem login, função do robô respondendo.

## Publicação de 07/12/2026, noite (tarefas com a empresa e a sugestão da IA)

- Função `sugerir-tarefas` publicada (sem verificação de JWT no gateway: a rotina chama com `x-cron-secret` e o painel com o token de quem é do time, conferido dentro da função). Usa `ANTHROPIC_API_KEY` e `CLAUDE_MODEL`, os mesmos das leituras de conversa.
- Migração 64 (`20261207000064_tarefas_sugestao_ia.sql`): colunas `sugestao`, `sugestao_em`, `sugestao_pedida_em` e `sugestao_tentativas` em `tarefas`; gatilho que chama a função quando uma tarefa nasce; `tarefas_para_sugerir` (só a service_role) separa as tarefas sem leitura dupla e monta o contexto; rotina `wise-sugerir-tarefas` a cada 10 minutos, só quando há tarefa esperando. A sugestão não muda a data de atualização da tarefa. Empresas de demonstração ficam fora.
- Site: cartão do quadro com o banner e a logo da empresa, botão de concluir no cartão com Desfazer, primeiro passo da sugestão no cartão; painel com o banner, a logo, Como fazer (passos, mensagem pronta para copiar, Outra sugestão).
- Publicado: função antes da migração; migração aplicada e registrada (52 tarefas abertas na fila); primeira rodada disparada à mão gerou 15 sugestões; o resto sai nas rodadas seguintes. Site no ar igual ao build; a função recusa sem login (401) e sem tarefa (400); função do robô respondendo.

## Publicação de 09/12/2026 (RFP em funil, Pinheiro Papéis e Império Grill)

- Migração 65 (`20261209000065_rfp_funil.sql`): `pedidos_rfp` ganha título, empresa cliente (`cliente_parceiro_id`), etapa (Levantamento, Convites, Demonstrações, Avaliação, Decisão, Contratado, Cancelado), prazo de decisão, requisitos, investimento, origem e motivo de cancelamento. Tabelas `rfp_participantes` (fornecedores da Comunidade ou produtos do grupo, com situação, proposta, demonstração e nota interna) e `rfp_historico` (o que tem `visivel_cliente` aparece para o cliente). Uma tarefa por etapa para o consultor; em Contratado, a tarefa de registrar a venda em Para os parceiros. O cliente é avisado a cada etapa e o fornecedor quando entra ou muda de situação, sem nomes de concorrentes.
- Quem vê: a Gestão e o time (consultor e comercial) veem todos os pedidos; a Gestão e o consultor dono do pedido mudam etapa, fornecedores e histórico. O cliente vê o próprio pedido inteiro em `/parceiro/rfp` (`rfp_do_portal`), sem as notas internas. O fornecedor vê só a própria participação. A aba RFP do portal só aparece para quem está num RFP (`rfp_tem_portal`).
- Site: aba RFP com o quadro (`/app/rfp`), a página do pedido (`/app/rfp/:id`), o bloco RFP na ficha da empresa, `/parceiro/rfp` para cliente e fornecedor e o aviso no Início do parceiro.
- Dados, nesta ordem: `scripts/rfp/pinheiro_papeis.sql` (Pinheiro Papéis como cliente da Wise, RFP de CRM com PluggMe, Bioma Equilíbrio e Tríade OS, grupo de WhatsApp ligado), a conta da diretora (script fora do repositório, senha provisória como as contas de 05/12), o PDF da transcrição da Império Grill no Storage e `scripts/oportunidades/imperio_grill.sql` (lead do Lenon com cartão, histórico, tarefas e grupo de WhatsApp). As cargas usam `wise.rfp_sem_aviso`, então ninguém recebe e-mail.

## Publicação de 09/12/2026, tarde (RFP com trilha por fornecedor)

- Migração 66 (`20261209000066_rfp_trilhas.sql`): cada fornecedor do RFP ganha as datas da própria trilha (convite, conversa com o cliente, proposta, decisão) e a data da última notícia. A situação em andamento sai das datas (a demonstração marcada vira feita quando a data passa); finalista, escolhido, não escolhido e desistiu continuam escolhas explícitas. O histórico ganha o fornecedor de cada registro e o tipo "notícia". Nova função `rfp_registrar_andamento` (Gestão e consultor do pedido) registra o que o cliente contou, com a data em que aconteceu. `rfp_do_portal` passa as datas da trilha ao cliente e ao fornecedor.
- Dados que já estão na produção: a migração preenche as datas pelo que existe (convite pela data de entrada, proposta pela data da situação). Na Pinheiro Papéis, os três fornecedores ficam com convite em 09/12 e a Tríade OS com proposta em 09/12.
- Site: o cartão do quadro abre o RFP em outra aba; cada fornecedor mostra a trilha em miniatura e o aviso de quem está sem notícia. O quadro ganha o número "Fornecedores sem notícia há 7 dias" e o filtro "Perguntar ao cliente". Na página do pedido, a trilha de cada fornecedor vem primeiro, com "Perguntar ao cliente" (mensagem pronta para copiar, mandar pelo WhatsApp ou abrir o grupo em Mensagens) e "Registrar o que o cliente contou" (vários fornecedores de uma vez, cada um com a data). O cliente e o fornecedor veem a trilha em `/parceiro/rfp`.
- Nada é enviado sozinho: o WhatsApp abre com a mensagem para a pessoa mandar.

## Publicação de 09/12/2026, noite (Leads Wise e RFP dentro de Oportunidades)

- Migração 67 (`20261209000067_leads_wise.sql`): o funil que os parceiros trazem para a Wise vira **Leads Wise**, no caminho do Diagnóstico Comercial 360: Agendar diagnóstico, Diagnóstico, Coleta de dados, Plano de ação, Proposta e Negociação (mais Nutrição, Fechada e Perdida). A coluna "Nova" sai: o lead já nasce em Agendar diagnóstico. Campos novos `dados_ate` (até quando o cliente manda os dados) e `devolutiva_em` (dia de apresentar o plano). Cada etapa cria as tarefas dela, e a cadência de follow-up segue a etapa (tentativas de contato, cobrança dos dados no grupo, 2º a 5º follow-up da proposta, encerramento e decisão de nutrição ou perda).
- Grupo de WhatsApp do lead: com o grupo ligado, a mensagem nova do cliente vira a tarefa "Responder ... no grupo" (e fecha quando a Wise responde), o grupo sem mensagem há mais de 5 dias vira "Puxar a conversa ... no grupo" (rotina diária `wise-leads-rotina`), e o grupo criado pelo portal a partir do lead já nasce ligado a ele (`whatsapp_criar_grupo_lead`).
- A etiqueta "Para a Wise fechar" passa a "Leads Wise" nas tarefas abertas.
- Script `scripts/oportunidades/leads_wise_etapas.sql` (depois da migração): Odonto Excellence e Império Grill passam para Coleta de dados (dados até 15/12 e 22/12), com o registro do diagnóstico e a lista já mandada marcados como feitos.
- Site: Oportunidades fica com Leads Wise, RFP e Comissões. "Para os parceiros" e "Diagnósticos" saem (os endereços antigos levam ao RFP e aos Leads Wise). O cartão do lead mostra a data da etapa, o aviso "Cliente esperando resposta" e o botão do grupo do cliente e do parceiro (abre a conversa em outra aba ou o grupo no WhatsApp); sem grupo, "Ligar o grupo do cliente" liga uma conversa existente ou cria o grupo. A página do lead tem as datas que refazem as tarefas e a seção Grupo de WhatsApp. Os cartões do RFP, a página do pedido e o funil de parceiros ganham o botão do grupo de cada empresa.
- Função `sugerir-tarefas`: o texto que descreve o portal passa a citar Leads Wise e RFP (republicar a função).
- Nada é enviado sozinho: o convite do grupo abre no WhatsApp da pessoa para ela mandar.

## Publicação de 27/12/2026 (cliente do parceiro também pode ser parceiro)

- Migração 104 (`20270102000104_cliente_do_parceiro_vira_parceiro.sql`): a área da consultoria e a marca seguem `parceiro_origem_id`; o aceite dos termos converte o cliente em parceria comercial; o fim da parceria não fecha as contas da consultoria; o termo e o certificado saem no nome da pessoa; ninguém indica a própria empresa.
- Funções `convidar-usuario` e `redefinir-senha` republicadas com a mesma regra.
- Site: aba Tornar-se parceiro (termos, formação e prova) e, depois da prova, as abas de parceiro junto das de consultoria.

## Aplicação de 27/12/2026 (consultoria estruturada e portal do gestor): banco aplicado, site pendente

- Migrações 105 a 109 aplicadas em produção (`20270103000105` a `20270107000109`). Conferência: funções iguais às do ambiente de teste, regras de acesso ligadas nas tabelas novas, objetivos criados a partir dos planos publicados.
- Site: NÃO publicado. A Netlify recusou o envio (403, limite de créditos da conta). A versão anterior do site foi testada com o banco novo e as telas abrem sem erro. Publicar a partir do commit do portal do gestor assim que a conta voltar a aceitar publicações.
- Enquanto o site novo não entra, não mudar ciclos pela tela antiga do Base Ativa: ela grava direto na tabela, sem passar pelas funções `base_ativa_*`.
- Função `readai-webhook` (versão 4) sem IA paga e função `whatsapp-robo` (versão 7), que recebe a foto do perfil enviada pelo robô 1.6: publicadas em 27/12/2026. Nomes e cargos de contas corrigidos na mesma data.
- Publicação do site agendada para 06/01/2027, quando os créditos da Netlify renovam.

## Aplicação de 31/12/2026 (Tornar-se parceiro, Consultoria sem abas extras, Continuar a tarefa): banco aplicado, site pendente

* **Banco:** migrações 110, 111 e 112 aplicadas e registradas. Conferido: funções novas no lugar, nenhuma delas aberta para quem não tem login, 41 páginas da Comunidade e 16 registros de aula sem mudança.
* **Base Ativa:** PluggMe Hub incluída na etapa Proposta, com a data de entrada de 31/12/2026.
* **Site:** não publicado. A Netlify desativou o site por falta de pagamento da assinatura da equipe (aviso da própria conta, última mudança em 29/12/2026). O portal inteiro responde 404 até a assinatura voltar. A virada do mês não resolve sozinha.
* **Pronto para publicar:** a versão do commit 8e359e9, com todas as rodadas desde 27/12. Publicar assim que o site voltar, ou na tarefa agendada de 06/01/2027, às 8h40, que antes confere se o site foi reativado.

## Rodada de 31/12/2026, segunda parte (acordo, 50 vagas, Base de parceiros): banco e funções aplicados, site pendente

* **Autorização:** dada pelo patrocinador em 31/12/2026, para a migração 113, os dados, as cinco funções e a publicação do site.
* **Banco:** migração 113 (`20270110000113_vagas_acordo_base.sql`) aplicada e registrada. Conferido: 50 vagas livres, contagem parada até a aprovação do Comitê de Ética, dois textos de acordo e pesquisa no lugar. A próxima migração é a 114.
* **Funções no ar:** `cliente-parceiro`, `gerar-plano`, `formulario-lembretes`, `resumo-diario` e `backup`.
* **Dados:** responsáveis da Odonto Excellence e da Império Grill, dados da pesquisa e 29 conversas com parceiros, de 04/01 a 11/01/2027, cinco por dia. As tarefas automáticas antigas e repetidas foram fechadas, nenhuma apagada. O script fica fora do repositório.
* **Site:** não publicado. A Netlify recusou o pacote (405), porque o site segue desativado por falta de pagamento da assinatura da equipe. Pronto para publicar: a versão do commit d5d5d5c.
* **Agendamento:** a tarefa de 06/01/2027, às 8h40, passou a usar o commit d5d5d5c. Se a assinatura voltar antes, publicar na hora: com o pagamento, a versão antiga do site volta ao ar com o banco já novo.
* **Acesso do Financeiro e do Time do grupo:** resolvido na migração 114, na rodada seguinte.

## Rodada de 31/12/2026, terceira parte (acesso pelo menu e espera do aceite)

* **Autorização:** dada pelo patrocinador em 31/12/2026, para corrigir os dois pontos, aplicar a migração 114 e incluir tudo na publicação do site.
* **Migração 114** (`20270111000114_acesso_pelo_menu.sql`): o Financeiro e o Time do grupo passam a ler no banco só o que as telas do menu deles usam. No site, endereço fora do menu volta para a primeira tela da pessoa.
* **Espera do aceite:** quem não é a conta principal da empresa em consultoria vê quem precisa aceitar o acordo e entra sozinho quando o aceite chega.
* **Decisões do patrocinador:** PluggMe Hub e Bioma Equilíbrio seguem no Base Ativa mesmo sem o nível Elite, porque a promessa veio antes da regra. O contato para dúvidas da pesquisa é o do próprio pesquisador, gravado só na configuração do banco.
* **Banco:** migração 114 aplicada e registrada. Conferido lendo como as contas de demonstração: o Time do grupo e o Financeiro leem zero ficha interna, anotação de contato, contrato e Base Ativa; o Financeiro segue com as 6 comissões. Nenhuma empresa aceitou o acordo ainda, então as contas de unidade esperam o aceite da conta principal. A próxima migração é a 115.
* **Site:** não publicado, porque a Netlify segue com o site desativado. Pronto para publicar: a versão do commit 413a8fe, já na tarefa agendada de 06/01/2027, às 8h40.
