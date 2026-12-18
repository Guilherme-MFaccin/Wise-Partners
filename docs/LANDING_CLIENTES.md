# Landing page do cliente do parceiro

Página pública `/c/:codigo`, aberta pelo link de cada parceiro SaaS. Desde 18/12/2026 o link usa o nome do parceiro (`/c/pluggmehub`, migração 82: `links_cliente.apelido`, tirado do nome fantasia sem acento, espaço nem símbolo); o código antigo continua valendo, e o cadastro sempre grava o código. O cliente do parceiro recebe a consultoria comercial incluída: cadastro de qualificação, diagnóstico e acesso ao Wise Hub. Decisões no FO-10 (`mapeamentos/wise-partners-to-be/respostas/FO-10/`).

## Como funciona

1. O parceiro pega o link em **Indicar**, no portal (cartão "Consultoria para os seus clientes"), com a mensagem pronta e o envio do logo.
2. O cliente abre a página, que tem o logo do parceiro ao lado da Wise Makers, e faz o cadastro: nome, cargo, e-mail, WhatsApp, empresa, CNPJ, faixa de faturamento, pessoas que vendem, segmento e principal desafio.
3. O banco decide o caminho pela regra do ICP (Configurações, Landing page dos clientes; padrão: mais de 3 vendedores, sem faturamento mínimo):
   * **No ICP:** a página mostra a agenda do Google para a reunião de diagnóstico. Sem agenda configurada, avisa que a equipe chama no WhatsApp.
   * **Fora do ICP:** autodiagnóstico pela Matriz 5x5 (25 frases, notas de 1 a 5). O resultado sai na hora: nível, percentual por pilar e o pilar mais frágil. Só depois aparece o link do Wise Hub.
4. O parceiro vê no portal quem entrou pelo link: empresa, data e andamento. O resultado só aparece quando o cliente marcou a autorização no cadastro.
5. O parceiro e o responsável interno recebem notificação no portal. O e-mail sai pelo envio de notificações quando o Resend estiver configurado.

## O que foi construído (06/11/2026)

| Parte | Arquivo |
| --- | --- |
| Migração 24 | `supabase/migrations/20261106000024_landing_clientes.sql`: logo do parceiro (bucket público `logos`), `links_cliente`, `config_landing_cliente`, `cadastros_cliente`, `cadastrar_cliente_parceiro`, `resultado_matriz_5x5`, `registrar_diagnostico_cliente`, `clientes_do_link` |
| Função pública | `supabase/functions/cliente-parceiro/index.ts` (sem verificação de JWT) |
| Página | `src/pages/publico/LandingCliente.tsx` e `src/components/landing/Autodiagnostico.tsx` |
| Blocos comuns | `src/components/landing/Blocos.tsx`: logos, vídeo, quadro de valor do Hub, depoimentos, foto do evento (usados nas duas páginas) |
| Perguntas do diagnóstico | `src/lib/diagnostico.ts` |
| Administração | `src/components/config/LandingCliente.tsx`: Configurações, aba "Landing page dos clientes" |
| Portal do parceiro | `src/components/portal/LinkClientes.tsx`, dentro de Indicar |
| Testes | `tests/db/landing_clientes.test.ts` (7 testes) |

O link de indicação de projeto (`/i/código`) continua como estava (FO-10: dois links).

## Estado em 06/11/2026: publicada

* Migração 24 aplicada no projeto `eiozuvnzvqlqslihyooz` e registrada em `supabase_migrations.schema_migrations`.
* Função `cliente-parceiro` publicada; link inexistente responde "Link inválido." sem gravar nada.
* Site publicado na Netlify. Nenhum cadastro real foi feito, para não criar cliente de teste em produção; o link de cada parceiro nasce quando ele abre Indicar no portal.

## Teste com a PluggMe Hub (06/11/2026)

* Migração 25: `links_cliente.liberado_sem_contrato` abre a página de um parceiro que ainda não tem contrato. Hoje só a PluggMe Hub tem a marca (link `/c/pluggmehub`, ou o antigo `/c/dpqyk0qcql`).
* Cliente teste feito pela página publicada: "Cliente Teste PluggMe (apagar)", fora do ICP, autodiagnóstico 40% (Em estruturação), mais frágil: expansão e retenção. Para apagar: `delete from public.cadastros_cliente where id = 'ab69592d-df65-4b36-90d6-8f7c7967c7e6';`
* Para tirar a exceção: `update public.links_cliente set liberado_sem_contrato = false where codigo = 'dpqyk0qcql';`

## Revisão com a skill landing-page-anatomy (06/11/2026)

Ordem das 12 seções: topo, logos, três passos, benefícios em profundidade (onde trava, uso do sistema do parceiro, plano de 90 dias, com visuais ilustrativos), cinco pilares, chamada do meio com a foto do evento, o que está incluído (quatro entregas e o quadro de R$ 15.000 do Hub), depoimentos em vídeo, comparação (sozinho, contratando à parte, incluído pelo parceiro), perguntas frequentes, faixa de fotos (time, aula de BANT e Igor, do site do Wise Hub) e o cadastro.

## Mudanças na página dos parceiros

* Reunião individual: "mais de 3 vendedores" no lugar de "R$ 250 mil por mês e duas pessoas" (FO-10).
* Novo item "O Wise Hub com a sua marca" (FO-10: já funciona hoje).

## Pendências

* **Perguntas do autodiagnóstico:** as 25 frases são uma proposta a partir dos pilares e critérios da Matriz 5x5. Precisam da revisão do Guilherme; a versão da pesquisa depende do Comitê de Ética da UniCesumar.
* **Consentimento da pesquisa:** o aviso com a marca da UniCesumar, que autoriza o uso do diagnóstico na pesquisa, só entra depois da aprovação do CEP e do texto do TCLE. A página não cita a UniCesumar.
* **"Por tempo limitado" no título:** o FO-10 também diz que o acesso ao Hub não tem prazo. Confirmar a que o prazo se refere.
* **Wise Hub com a marca do parceiro:** a página promete; falta saber como o Hub reconhece o parceiro quando o cliente cria a conta sozinho (link com código?).
* **Política de privacidade:** a página usa a política da landing dos parceiros. Ela precisa cobrir o diagnóstico do cliente e o compartilhamento com o parceiro (revisão jurídica).
* **Agenda:** colar o endereço da página de agendamento do Google Agenda em Configurações.
* **Resumo semanal por e-mail para o parceiro:** depende do Resend.
* **Vídeo:** Igor com um trecho de depoimento (a página mostra a capa até lá).

## E-mail já cadastrado no formulário guiado (18/12/2026, migração 83)

O passo Acesso confere o e-mail antes de pedir a senha (`situacao_email_cliente`), e a função `cliente-parceiro` confere de novo ao concluir:

* **Nova:** ninguém usa o e-mail. Cria a conta como antes.
* **Cliente:** conta ativa de cliente de parceiro (`tipo_acesso` = `cliente_parceiro`). A pessoa digita a senha dela; a função confere a senha, e o diagnóstico novo vai para a empresa dessa conta. O plano novo é publicado e o anterior vai para o histórico (as tarefas feitas ficam).
* **Outra:** qualquer outra conta (gestão, time, parceiro, empresa da comunidade, conta inativa ou login sem perfil). Nada é criado; a tela pede outro e-mail (`formulario_cliente_trocar_email`).

Antes disso, o formulário concluía com qualquer e-mail e mandava a pessoa para a conta que já existia, sem senha e sem o resultado. Também trocava a senha de login sem perfil sem pedir a atual, o que deixou de acontecer.
