# Base Ativa: conceito, comunicação e gestão

Fonte do método: seção 10 do playbook (`specs/001-portal-wise-partners/referencias/programa/PLAYBOOK_WISE_PARTNERS_V3.1.md`).

## O que é

O Base Ativa é o programa em que a Wise acompanha um parceiro por 12 semanas para ele voltar a se relacionar com os clientes que já tem. No fim, a carteira parada vira um canal próprio, com conteúdo marcado no calendário e um evento feito.

O parceiro ganha relacionamento e venda na própria base. A Wise ganha clientes melhores para atender, porque a carteira aprende sobre gestão comercial junto com ela.

## O que oferecemos

| Parte | Como funciona |
| --- | --- |
| Duração | 12 semanas, com 6 encontros de 1 hora, um a cada 2 semanas |
| Quem conduz | A Wise conduz o método, dá formações, participa do evento e cede o Hub |
| Quem executa | Uma pessoa do parceiro, com nome definido, de 2 a 4 horas por semana |
| O que sai pronto | Base separada em A, B e C, canal ativo, calendário de conteúdo, um evento e formação com frequência |
| Evento | De preferência presencial, com fala da Wise e do parceiro, no mínimo 10 pessoas. O custo é do parceiro |
| Depois | Encontro de 45 minutos por mês, revisão a cada 6 meses e certificado |

Três regras não mudam:

1. **A lista de clientes fica com o parceiro.** A Wise recebe só totais: quantos são, quantos em A, B e C.
2. **O critério do A é do parceiro.** A Wise orienta, não classifica.
3. **Cada ciclo é individual.** Nunca dois parceiros no mesmo encontro.

## Os passos

| Coluna no portal | O que acontece | O que fecha o passo |
| --- | --- | --- |
| Proposta | A empresa recebeu a proposta e ainda não confirmou | Resposta da empresa |
| Fila | Confirmou, ou chegou ao Elite | Responsável, horas por semana e primeiro dia |
| Diagnóstico | Encontro 1: como o parceiro fala com a base hoje | Mapa da base e critérios |
| Categorias | Encontro 2: separação em A, B e C | Base separada e totais informados |
| Canal | Encontro 3: onde a comunidade vai existir | Canal criado e convite pronto |
| Conteúdo | Encontro 4: oferta e calendário | Calendário de quatro semanas, primeiro conteúdo enviado e formação marcada |
| Evento marcado | Encontro 5: tema, dia e lugar | Evento com data e lugar, e pauta com as duas falas |
| Preparação | Encontro 6: revisão final | Roteiro, lembretes e lugar confirmados |
| Evento | O parceiro reúne a base | Presentes contados e agradecimento enviado |
| Concluído | O canal segue vivo | Um encontro por mês |

A pauta, as entregas, a mensagem para o parceiro e o texto para o Claude de cada passo estão em `src/lib/baseAtiva.ts`.

## Como o portal gerencia

* **Quadro** (`/app/base-ativa`): cada empresa é um cartão na coluna do passo. Dá para arrastar ou usar o menu do cartão.
* **Página do ciclo** (`/app/base-ativa/:id`): o que fazer agora, o que precisa sair pronto, a pauta, dois textos para copiar e os dados do programa.
* **Entrada**: quem chega ao Elite entra na fila sozinho. Quem recebeu proposta sem ser Elite é incluído à mão. Exceção em 31/12/2026: PluggMe Hub e Bioma Equilíbrio, que receberam a promessa antes da regra.
* **Tarefa**: ao entrar em um encontro ou no evento, o portal cria uma tarefa com o dia. Na fila não cria, porque a subida de nível já cria a dela.
* **Sem IA paga**: o texto para o Claude é montado com lógica fixa, a partir dos dados do ciclo.
* **Quem vê**: só o time interno. As anotações do ciclo não aparecem para o parceiro.
* **Regras no banco**: migração `20270105000107_base_ativa_quadro.sql`. A tela grava só pelas funções `base_ativa_*`.

## Como comunicamos hoje

| Lugar | O que diz | Problema |
| --- | --- | --- |
| Aula 6 do curso | "Consultoria" de cerca de 12 semanas, com encontros a cada 2 semanas de 1 a 2 horas, ganho em venda e em tempo de cliente | Não fala da separação em A, B e C, do canal, das horas do parceiro, do evento no fim nem de quem paga |
| Regras do programa (parceiro) | O Elite dá acesso ao programa Base Ativa | Não explica o que é |
| Termos do Elite | Recebe o programa Base Ativa | Não explica o que é |
| Mensagem de subida de nível | A Wise vai combinar o início do programa | Não diz o que vem nem o que preparar |
| Páginas públicas | Nada | O maior benefício do Elite não aparece para quem está decidindo entrar |

O parceiro ouve o nome várias vezes e só encontra explicação na aula 6. É a maior falha de comunicação do programa.

### Texto curto sugerido

> No Base Ativa, a Wise trabalha com você por 12 semanas para reativar os clientes que você já tem. Você sai com a base organizada, um canal próprio, um calendário de conteúdo e um evento feito. A sua lista de clientes fica com você.

### Já corrigido nesta rodada

* Minha conta: o aviso de ciclo "suspenso" passou a dizer "pausado", como no quadro.

## O que depende de decisão

1. **Duração do encontro**: 1 hora (playbook, usado no portal) ou de 1 a 2 horas (aula 6)?
2. **Nome da entrega**: "consultoria" (aula 6) ou "programa"? "Consultoria" se confunde com o que a Wise vende.
3. **Custos e horas do parceiro**: ele só descobre depois do Elite que o evento é por conta dele e que precisa de 2 a 4 horas por semana de alguém. Avisar antes?
4. **Quem não é Elite**: há proposta feita fora do nível. É venda, cortesia ou exceção?
5. **Explicação para o parceiro**: publicar o texto curto em Regras e na página de parceiros?
6. **Área do parceiro**: mostrar a ele o passo, o próximo encontro e as entregas?
7. **Apresentação dos 6 encontros**: o playbook a marca como "a fazer" e diz que ela bloqueia o primeiro ciclo. As pautas do portal ajudam, mas não substituem a apresentação.
