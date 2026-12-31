# Consultoria integral

Pedida pelo patrocinador em 31/12/2026, para começar a usar em 04/01/2027. Banco: migrações 115 e 116. Telas: `src/pages/app/consultoria/` e `src/pages/parceiro/MinhaConsultoria.tsx`.

## O que é, e o que não é

| | Consultoria de parceiros | Consultoria integral |
|---|---|---|
| Quem é o cliente | Empresa indicada por um parceiro | Qualquer cliente que um consultor da Wise conduz |
| Quem faz o trabalho | A empresa, com um plano pronto e aulas | O consultor, junto com a empresa, reunião a reunião |
| Aulas | As da formação, abertas para a empresa | As do método da Wise, só para o consultor |
| Diagnóstico | 5 pilares por 5 dimensões | 8 pilares, nota de 0 a 3, com o que acontece, por que e o que prova |
| Duração | 6 meses, tarefas nos 3 primeiros | A que foi combinada com o cliente |
| Onde fica | `/app/hub/empresas` | `/app/consultoria` |

## Quem vê

- **Consultor** (`perfis.atende_consultoria`): a própria carteira e os clientes em que está de apoio.
- **Diretoria** (`is_diretor`): todas as carteiras, os pedidos de ajuda e o estudo de cada consultor.
- **Cliente**: a página Minha consultoria, com a próxima reunião (assunto, pauta e aula para ver antes), as tarefas dele, o resumo que o consultor mandou e, depois de "Mostrar ao cliente", o plano. A conta principal vê também reuniões e números.
- **Os outros**: nada. Vale no site e no banco.

A marcação de consultor fica em Usuários, na edição da conta.

## O ciclo

1. **Hoje** mostra a próxima reunião, o que fazer e em que ordem.
2. **Antes** da reunião: o preparo, o que o cliente traz, a pauta e as aulas para rever.
3. **Durante**: a pauta, o que fazer junto e as anotações.
4. **Depois**: o texto pronto para o Claude organizar a transcrição, a resposta colada de volta, o registro e o resumo para mandar.
5. As tarefas das próximas reuniões vêm da etapa do método que está em andamento.

Não há chamada de IA no portal: ele junta os dados e monta o texto, e a leitura acontece no Claude.

## O lado do cliente (migração 116)

A primeira tela dele responde: em que ponto estamos e o que vem na próxima reunião.

- **Assunto**: as etapas ligadas às tarefas daquela reunião. Sem nenhuma, as que estão em andamento, só na primeira reunião da fila. Com os nomes escritos para o cliente, nunca os do método.
- **Prévia em vídeo**: uma aula já publicada do Wise Hub, ligada à etapa. Se não há aula do assunto, a tela não promete nada. O banco recusa rascunho, conteúdo sem vídeo e qualquer aula que use o mesmo vídeo de uma aula do método.
- **Pedido de assunto**: o cliente escreve, o consultor vê em Hoje e na reunião, e põe na pauta ou marca que respondeu.
- **Etapas**: o caminho inteiro, com o que já foi feito, o que está em andamento e o que vem depois. Só depois de "Mostrar ao cliente".

## Regras que saem do banco

- **Sinal do cliente**: Parado é quem passou o dobro do intervalo combinado sem reunião e está sem a próxima data. Pede atenção tem sempre um motivo escrito. O resto está Em dia.
- **Prazo da tarefa** acompanha a data da reunião até alguém mudar à mão. A partir do segundo adiamento, a tela mostra.
- **Número** tem ponto de partida, meta, prazo e a origem. Sem medição, a tela diz que ainda é o ponto de partida.
- **Resumo por mandar** só é cobrado das reuniões feitas depois que o cliente entrou no portal.
- **Abrir a área do cliente** usa a empresa que já existe no portal com o mesmo nome. Só cria outra se não houver.

## O que nunca vem para o repositório

O conteúdo do método, os links das aulas e os dados da carteira. O `seed_demo.sql` tem só um método genérico e duas empresas de demonstração.
