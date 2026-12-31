import type { Canal, EtapaGuia, ProcessoGuia, Toque } from "./tipos";

// Os processos que não são funil: a página na Comunidade, os níveis, a consultoria, as comissões, as campanhas, a reunião de apresentação,
// a rotina do gerente e as contas. Mesma forma dos funis, para a página do Guia ser uma só.
const G = "Gerente de parcerias";
const t = (dia: number, quando: string, canal: Canal, faz: string): Toque => ({ dia, quando, canal, faz });
const regra = (texto: string) => ({ texto, base: "regra" as const });
const meta = (texto: string) => ({ texto, base: "inicial" as const });
const um = (id: string, nome: string, etapas: EtapaGuia[]) => [{ id, nome, etapas }];

export const REUNIAO: ProcessoGuia = {
  id: "reuniao-de-apresentacao", nome: "Reunião de apresentação", grupo: "Rotina", foto: "conversas",
  pergunta: "Como conduzir os 45 minutos com um possível parceiro?",
  resumo: "Um roteiro em cinco partes. A maior delas é ouvir: é ali que você descobre que clientes a empresa tem e o que a Wise pode levar a ela.",
  comeca: "A reunião está marcada, com quem decide", termina: "Próximo passo combinado, com data",
  onde: { rotulo: "Abrir Novos parceiros", to: "/app/candidatos/funil?tipo=parceiro" },
  regras: ["Não mande material antes. Mostre ao vivo.", "Se quem decide não estiver, mande um resumo de uma página e ofereça participar da conversa seguinte.", "A reunião deu certo se você saiu com: quem ela atende, o que cada lado ganha, a comissão entendida e a data do próximo passo."],
  modelos: um("roteiro", "O roteiro", [
    { id: "contexto", titulo: "Contexto", chegou: "Todos entraram.", falta: "Dizer quem é a Wise e por que o programa existe.", passa: "ela entender por que está ali", quem: G, tempo: regra("De 0 a 3 minutos"),
      precisa: ["Quem é a Wise, em uma frase.", "Por que parcerias: o cliente da Wise precisa de soluções que a Wise não faz.", "O que vamos decidir hoje."], sequencia: [] },
    { id: "ela-fala", titulo: "Ela fala", chegou: "O contexto está dado.", falta: "Entender a empresa e a carteira dela.", passa: "você souber quem ela atende", quem: "A empresa fala, você pergunta", tempo: regra("De 3 a 18 minutos"),
      precisa: ["Quantos clientes tem e quantos vendem pelo menos R$ 300 mil por mês?", "Por onde fala com os clientes e com que frequência?", "Já tentou comunidade, evento ou formação? O que aconteceu?", "Tem alguém com tempo para cuidar desse relacionamento?", "Qual dor comercial mais escuta?", "Tem programa de parceiros próprio?"], sequencia: [], evite: "Interromper para vender. Quinze minutos de escuta decidem o resto." },
    { id: "comunidade", titulo: "Comunidade e RFP", chegou: "Você conhece a carteira dela.", falta: "Mostrar como a Wise leva clientes a ela.", passa: "ela se ver na Comunidade", quem: G, tempo: regra("De 18 a 32 minutos"),
      precisa: ["Abrir a Comunidade e mostrar a página de uma empresa.", "Explicar o pedido de proposta: três opções por cliente.", "Mostrar o quadro que ela acompanha no portal."], sequencia: [] },
    { id: "formacao", titulo: "Formação e Base Ativa", chegou: "Ela entendeu o que recebe.", falta: "Mostrar o que os clientes dela ganham.", passa: "ela pensar em alguém da base", quem: G, tempo: regra("De 32 a 40 minutos"),
      precisa: ["A mentoria mensal, aberta à carteira dela.", "O portal com a marca dela para o cliente que ela indicar.", "O Base Ativa, para voltar a falar com a base."], sequencia: [] },
    { id: "fechamento", titulo: "Fechamento", chegou: "Os dois lados estão claros.", falta: "Combinar o próximo passo com data.", quem: G, tempo: regra("De 40 a 45 minutos"),
      precisa: ["Níveis e comissão, em um minuto.", "Quem mais precisa aprovar.", "O próximo passo, com dia e hora."],
      sequencia: [t(0, "No mesmo dia", "whatsapp", "Agradeça e escreva em três linhas o que ficou combinado."), t(1, "No dia seguinte", "whatsapp", "Mande o resumo de uma página.")],
      sozinho: "Se a reunião foi gravada no Read AI, ela aparece em Conferir reuniões." },
  ]),
};

export const PAGINA_COMUNIDADE: ProcessoGuia = {
  id: "pagina-na-comunidade", nome: "Página na Comunidade", grupo: "Entrega e dinheiro", foto: "comunidade",
  pergunta: "Como uma empresa ganha a própria página?",
  resumo: "A empresa só preenche o básico. A Wise pesquisa, monta a página e entrega pronta. Depois, a empresa edita quando quiser.",
  comeca: "A empresa preenche o formulário", termina: "A página está no ar e a empresa confere",
  onde: { rotulo: "Abrir a Lista de empresas", to: "/app/parceiros?falta=pagina" },
  regras: ["Sem os termos aceitos, não há página.", "A página não depende da prova. A prova libera a indicação.", "Só entra o que está publicado pela empresa ou foi dito por ela. Nada de número ou cliente sem confirmação.", "Quem se interessa pela empresa fala com o gerente de parcerias, nunca direto com ela."],
  modelos: um("pagina", "A página", [
    { id: "formulario", titulo: "Formulário", chegou: "A empresa quer fazer parte.", falta: "Preencher os dados básicos.", passa: "o cadastro chegar no funil", quem: "A empresa", segue: { pct: 50, base: "inicial" }, tempo: meta("Cinco minutos"), precisa: ["Nome, CNPJ, site, cidade e contato.", "O que ela faz, em uma categoria."], sequencia: [] },
    { id: "termos", titulo: "Termos aceitos", chegou: "A empresa recebeu o acesso.", falta: "Aceitar os termos de serviço no portal.", passa: "o aceite acontecer", quem: "A empresa", segue: { pct: 85, base: "inicial" }, tempo: regra("Até 10 dias úteis"), precisa: ["Quem responde pela empresa entra e lê.", "O aceite fica registrado com data e versão."],
      sequencia: [t(2, "2 dias úteis", "whatsapp", "Pergunte se conseguiu entrar."), t(5, "5 dias úteis", "ligacao", "Entre junto pelo telefone.")] },
    { id: "montagem", titulo: "A Wise monta", chegou: "Os termos estão aceitos.", falta: "Pesquisar e montar a página.", passa: "a página estiver completa", quem: "Wise", segue: { pct: 100, base: "inicial" }, tempo: regra("Até 2 dias úteis"),
      precisa: ["Ler o site, o Instagram e o LinkedIn da empresa.", "Escrever a frase de abertura, o que faz, para quem é e as soluções.", "Escolher as etiquetas certas, porque elas definem o processo no RFP.", "Separar logo, capa e fotos."],
      sequencia: [t(0, "No mesmo dia", "grupo", "Peça logo, imagens e o que não pode faltar."), t(2, "2 dias úteis", "grupo", "Mande o link da página pronta.")],
      mensagem: "Olá, [nome]! A página da [empresa] está pronta na Comunidade Wise Partners. Veja se está do jeito de vocês. Dá para mudar textos, fotos e soluções no seu perfil, quando quiser." },
    { id: "conferencia", titulo: "A empresa confere", chegou: "A página está no ar.", falta: "A empresa ler e ajustar.", passa: "ela aprovar", quem: "A empresa", segue: { pct: 90, base: "inicial" }, tempo: meta("Até 5 dias úteis"), precisa: ["Conferir textos, soluções e contatos.", "Incluir casos e depoimentos reais, com autorização."],
      sequencia: [t(3, "3 dias úteis", "grupo", "Pergunte se mudaria algo.")], sozinho: "A empresa edita na própria página, no portal dela, e a mudança aparece na hora." },
    { id: "atualizar", titulo: "Manter em dia", chegou: "A página foi conferida.", falta: "Rever quando algo mudar.", quem: "A empresa e o gerente", tempo: meta("A cada 6 meses"), precisa: ["Soluções e preços ainda valem?", "Há um caso novo para contar?"], sequencia: [t(20, "A cada 6 meses", "whatsapp", "Mande o link e pergunte o que mudou.")] },
  ]),
};

export const NIVEIS: ProcessoGuia = {
  id: "niveis", nome: "Níveis do parceiro", grupo: "Entrega e dinheiro", foto: "termos",
  pergunta: "O que faz um parceiro subir e o que ele ganha em cada nível?",
  resumo: "São quatro níveis. O portal sobe sozinho quando o parceiro cumpre a regra. Descer é uma decisão da Wise, conversada com ele.",
  comeca: "A empresa aceita os termos", termina: "Ela chega ao Elite e entra na fila do Base Ativa",
  onde: { rotulo: "Abrir a Lista de empresas", to: "/app/parceiros" },
  regras: ["Contam só as indicações para a Wise Makers.", "Fale do nível pelo nome, nunca por letra.", "Não há meta de indicação nem exclusividade, e a conta de ninguém é encerrada por falta de indicação.", "A comissão é a mesma em todos os níveis. O Base Ativa é só do Elite."],
  modelos: um("niveis", "Os níveis", [
    { id: "aspirante", titulo: "Aspirante", chegou: "Aceitou os termos.", falta: "Passar na prova.", passa: "uma pessoa da empresa passar na prova, com 70% de acerto", quem: "O parceiro", segue: { pct: 70, base: "inicial" }, tempo: regra("Até 14 dias"), precisa: ["Tem a página na Comunidade e pode passar contatos para a Wise.", "As seis aulas ajudam na prova e são opcionais."], sequencia: [t(5, "5 dias úteis", "whatsapp", "Convide para a prova."), t(10, "10 dias úteis", "ligacao", "Ajude a marcar o dia.")] },
    { id: "select", titulo: "Select", chegou: "Passou na prova.", falta: "Um cliente dele fazer o diagnóstico com a Wise.", passa: "um cliente indicado fizer o diagnóstico (reunião marcada não conta)", quem: "O parceiro, com o gerente", segue: { pct: 50, base: "inicial" }, tempo: regra("Conversa a cada 90 dias"), precisa: ["Tem o link para indicar e o portal com a marca dele para o cliente.", "Precisa de ajuda para escolher o primeiro nome."], sequencia: [t(5, "Na primeira semana", "reuniao", "Escolha com ele o primeiro cliente."), t(60, "A cada 90 dias", "ligacao", "Conversa de acompanhamento.")] },
    { id: "premium", titulo: "Premium", chegou: "Um cliente dele já fez o diagnóstico.", falta: "Cinco contratos da consultoria acompanhada e carteira no perfil.", passa: "5 clientes dele contratarem a consultoria acompanhada e a carteira ter 50 empresas no perfil", quem: "O parceiro, com o gerente", segue: { pct: 20, base: "inicial" }, tempo: regra("Conversa a cada 30 dias"), precisa: ["A Wise também indica a empresa aos clientes dela.", "Pode concorrer nos pedidos de RFP. Antes do Premium, não.", "Registrar no portal como está cada venda que a Wise passou."], sequencia: [t(20, "Uma vez por mês", "ligacao", "Clientes em andamento, próximos nomes e o que ele precisa.")] },
    { id: "elite", titulo: "Elite", chegou: "Cinco contratos e carteira de 50 empresas.", falta: "Fazer o Base Ativa.", quem: "Gerente de parcerias", tempo: regra("Conversa a cada 30 dias, ou 15 durante o Base Ativa"), precisa: ["Entra na fila do Base Ativa sozinho.", "Combinar quem conduz do lado dele e o primeiro encontro."], sequencia: [t(1, "1 dia útil", "ligacao", "Dê os parabéns e apresente o Base Ativa.")] },
  ]),
};

export const CONSULTORIA: ProcessoGuia = {
  id: "consultoria", nome: "Consultoria de parceiros", grupo: "Consultoria", foto: "empresa",
  pergunta: "Como acompanhar as empresas que estão com um plano da Wise?",
  resumo: "Cada empresa tem um plano com objetivos, cronograma e tarefas. O seu trabalho é ver quem parou e ajudar a voltar antes que o plano esfrie.",
  comeca: "O plano é publicado para o cliente", termina: "Os 6 meses acabam e o cliente decide como continuar",
  onde: { rotulo: "Abrir Consultoria de parceiros", to: "/app/hub/empresas" },
  regras: ["Empresa sem atividade há 14 dias aparece como Parou.", "Meça os objetivos todo mês, com os números que a empresa mandou.", "Só a conta principal da empresa vê o faturamento.", "São 50 vagas de consultoria. Cada unidade usa uma, e só o diagnóstico feito conta. Depois delas, tudo é pago.", "O plano tem 6 meses, e o portal fica aberto pelo mesmo tempo."],
  modelos: um("consultoria", "O acompanhamento", [
    { id: "preparo", titulo: "Em preparo", chegou: "A empresa tem conta e o plano está sendo montado.", falta: "Publicar o plano.", passa: "o plano ficar visível para o cliente", quem: "Consultor", segue: { pct: 95, base: "inicial" }, tempo: regra("Até 5 dias úteis"), precisa: ["Objetivos com número de hoje e número de chegada.", "Cronograma com datas.", "Tarefas com responsável e aula de apoio."], sequencia: [t(2, "2 dias úteis", "grupo", "Marque a apresentação.")] },
    { id: "usando", titulo: "Usando o plano", chegou: "O cliente já viu o plano e mexe nele.", falta: "Fazer as tarefas de cada semana.", passa: "as tarefas terminarem", quem: "O cliente, com o consultor", segue: { pct: 60, base: "inicial" }, tempo: meta("Uma conversa por semana"), precisa: ["Comentar o que foi feito.", "Tirar o que trava.", "Registrar as vendas do mês e a medição de cada objetivo."], sequencia: [t(5, "Toda semana", "grupo", "O que foi feito e o que vem agora."), t(20, "Todo mês", "reuniao", "Medição dos objetivos com a liderança.")] },
    { id: "parou", titulo: "Parou", chegou: "Faz 14 dias sem atividade.", falta: "Descobrir o motivo e combinar uma volta.", passa: "a empresa voltar a usar", quem: "Consultor", segue: { pct: 60, base: "inicial" }, tempo: regra("Agir no dia em que aparece"), precisa: ["Ligar para quem decide, não só para quem usa.", "Escolher uma tarefa pequena para recomeçar.", "Avisar o parceiro que indicou."],
      sequencia: [t(0, "No mesmo dia", "ligacao", "Pergunte o que mudou na empresa."), t(2, "2 dias úteis", "grupo", "Combine uma tarefa só, com data."), t(5, "5 dias úteis", "parceiro", "Peça ajuda a quem indicou.")], mensagem: "Olá, [nome]! Vi que o plano está parado há duas semanas. Aconteceu alguma coisa por aí? Escolhi uma tarefa pequena para recomeçar: [tarefa]. Conseguem até sexta?" },
    { id: "resultado", titulo: "Resultado", chegou: "O plano terminou.", falta: "Mostrar o antes e o depois e decidir como seguir.", quem: "Consultor", tempo: meta("Até 5 dias úteis"), precisa: ["Comparar cada objetivo com o começo.", "Usar o Relatório do projeto.", "Conversar sobre o próximo ciclo e pedir um depoimento."], sequencia: [t(5, "5 dias úteis", "reuniao", "Apresente o resultado à liderança.")] },
  ]),
};

// A consultoria que o consultor da Wise conduz (31/12/2026, migração 115). Aqui só o jeito de trabalhar no portal: o método e as aulas ficam no banco,
// só para os consultores
export const CONSULTORIA_INTEGRAL: ProcessoGuia = {
  id: "consultoria-integral", nome: "Consultoria", grupo: "Consultoria", foto: "diagnostico", carteira: true,
  pergunta: "Como cuidar dos clientes que a Wise conduz de perto?",
  resumo: "O consultor monta o plano, conduz as reuniões e cobra as tarefas dos dois lados. O portal diz o que preparar, o que registrar e quem ficou sem data.",
  comeca: "O contrato com a Wise é assinado", termina: "O cliente segue com as próprias rotinas",
  onde: { rotulo: "Abrir Consultoria", to: "/app/consultoria" },
  regras: ["É diferente da Consultoria de parceiros, em que o cliente segue um plano pronto com as aulas dele.", "Cliente ativo nunca fica sem a próxima reunião marcada.", "O cliente vê as tarefas dele, o assunto e a pauta da próxima reunião e o que o consultor liberar. O método, as aulas e as anotações são só da Wise.", "Antes da reunião, o cliente recebe uma aula publicada do Wise Hub sobre o assunto, quando existe uma. Dá para trocar ou tirar em Antes, na reunião.", "O assunto que o cliente pedir aparece em Hoje. Ponha na pauta ou responda antes da reunião.", "Cada número diz de onde veio: do sistema do cliente, de uma conta ou do que ele contou.", "Fica Parado quem passou o dobro do intervalo combinado sem reunião e está sem a próxima data."],
  modelos: um("integral", "O trabalho com um cliente", [
    { id: "preparacao", titulo: "Em preparação", chegou: "O contrato foi assinado e o cliente está na carteira.", falta: "Fazer o diagnóstico e montar o plano.", passa: "o diagnóstico estiver no portal e o plano tiver a primeira etapa em andamento", quem: "Consultor", tempo: meta("Até a segunda reunião"), precisa: ["Cadastro com quem decide, o que o cliente quer e o que foi contratado.", "Diagnóstico com o que acontece, por que acontece e o que prova.", "Plano com poucas etapas em andamento ao mesmo tempo."], sequencia: [t(0, "No mesmo dia", "portal", "Cadastre o cliente e marque a primeira reunião."), t(1, "1 dia útil", "whatsapp", "Confirme a data e peça os números que faltam.")] },
    { id: "em_dia", titulo: "Em dia", chegou: "Há plano, próxima reunião marcada e nada vencido.", falta: "Preparar, conduzir e fechar cada reunião.", quem: "Consultor", tempo: meta("No ritmo combinado com o cliente"), precisa: ["Antes: fazer o preparo, rever a aula da etapa e mandar a pauta.", "Durante: seguir a pauta e anotar quem ficou com o quê.", "Depois: gravar o resumo, as decisões e as tarefas, e mandar ao cliente no mesmo dia."], sequencia: [t(1, "1 dia útil antes", "whatsapp", "Confirme a reunião com a pauta.")], sozinho: "O texto para o Claude organizar a transcrição já sai pronto na reunião, em Depois." },
    { id: "atencao", titulo: "Pede atenção", chegou: "Algo venceu ou falta: reunião sem registro, resumo por mandar, tarefa atrasada, contrato perto do fim ou cliente sem data.", falta: "Resolver o motivo que aparece no cartão.", passa: "o motivo for resolvido", quem: "Consultor", tempo: meta("Até 2 dias úteis"), precisa: ["Começar pelo primeiro motivo da lista.", "Cobrar o cliente com uma tarefa por vez, sempre com data."], sequencia: [t(0, "No mesmo dia", "portal", "Abra Hoje e faça na ordem da lista."), t(2, "2 dias úteis", "whatsapp", "Se depende do cliente, combine uma data nova.")] },
    { id: "parado", titulo: "Parado", chegou: "Passou o dobro do intervalo combinado sem reunião, e não há próxima data.", falta: "Falar com quem decide e marcar.", passa: "a próxima reunião ficar marcada", quem: "Consultor, com a Diretoria", tempo: meta("Agir no dia em que aparece"), precisa: ["Ligar para quem decide.", "Se não houver resposta, tocar em Pedir ajuda à Diretoria."], sequencia: [t(0, "No mesmo dia", "ligacao", "Pergunte o que mudou e ofereça duas datas."), t(2, "2 dias úteis", "whatsapp", "Mande as duas datas por escrito."), t(5, "5 dias úteis", "portal", "Peça ajuda à Diretoria.")], mensagem: "Olá, [nome]! Ficamos sem data para a próxima reunião e não quero que o trabalho esfrie. Consigo na [dia] às [hora] ou na [dia] às [hora]. Qual fica melhor?" },
    { id: "encerrado", titulo: "Encerrado", chegou: "O trabalho combinado terminou.", falta: "Mostrar o resultado e deixar a rotina com o cliente.", quem: "Consultor", tempo: meta("Na última reunião"), precisa: ["Comparar cada número com o ponto de partida.", "Combinar quem mantém cada rotina.", "Conversar sobre a continuação."], sequencia: [] },
  ]),
};

export const COMISSOES: ProcessoGuia = {
  id: "comissoes", nome: "Comissões", grupo: "Entrega e dinheiro", foto: "comissoes",
  pergunta: "Como a comissão do parceiro sai do contrato e chega na conta dele?",
  resumo: "Cinco passos, do fechamento ao pagamento. O parceiro vê cada um no portal dele.",
  comeca: "O cliente indicado fecha", termina: "O valor cai na conta da empresa parceira",
  onde: { rotulo: "Abrir Comissões", to: "/app/comissoes" },
  regras: ["Projeto contínuo: 40% da primeira mensalidade. Projeto de escopo fechado: 6% do projeto.", "Paga depois que o primeiro pagamento do cliente compensar.", "Sempre para o CNPJ do parceiro, com nota fiscal. Fora do Brasil, com fatura.", "Uma vez por cliente novo. Não há valor mínimo nem devolução.", "Diagnóstico pago: 6%, em todos os níveis. Ele não conta entre os 5 contratos do Elite.", "Diagnóstico sem custo e acesso ao portal não geram comissão."],
  modelos: um("comissao", "O caminho", [
    { id: "aguardando_fechamento", titulo: "Se fechar", chegou: "O cliente está em conversa com a Wise.", falta: "Fechar o contrato.", passa: "a venda for registrada como fechada", quem: "Quem vende pela Wise", tempo: meta("O tempo da venda"), precisa: ["Valor e prazo registrados na página do cliente."], sequencia: [] },
    { id: "aguardando_compensacao", titulo: "A caminho", chegou: "O cliente fechou.", falta: "O primeiro pagamento compensar.", passa: "o pagamento compensar", quem: "Financeiro", tempo: meta("Até o vencimento da primeira parcela"), precisa: ["Conferir valor mensal, prazo e tipo de projeto.", "Contar ao parceiro quanto é e quando sai."], sequencia: [t(1, "1 dia útil", "grupo", "Conte ao parceiro que fechou e qual é o valor.")] },
    { id: "a_pagar", titulo: "Liberada", chegou: "O pagamento do cliente compensou.", falta: "Receber a nota fiscal.", passa: "a nota chegar", quem: "Gerente de parcerias", tempo: meta("Até 5 dias úteis"), precisa: ["Pedir a nota com os dados da Wise.", "Conferir CNPJ e valor."], sequencia: [t(0, "No mesmo dia", "whatsapp", "Avise que está liberada e peça a nota."), t(3, "3 dias úteis", "whatsapp", "Lembre da nota, com os dados para emitir.")],
      mensagem: "Olá, [nome]! A comissão do cliente [cliente] está liberada. Para pagar, preciso da nota fiscal em nome da [empresa parceira]. Mande por aqui ou pelo portal, em Comissões.", sozinho: "O aviso de pedir a nota aparece para a Wise e para o parceiro." },
    { id: "nf_recebida", titulo: "Nota recebida", chegou: "A nota chegou e está certa.", falta: "Fazer o pagamento.", passa: "o pagamento sair", quem: "Financeiro", tempo: meta("Até 5 dias úteis"), precisa: ["Pagar na conta da empresa, nunca na de uma pessoa.", "Marcar como paga no portal."], sequencia: [t(5, "5 dias úteis", "whatsapp", "Avise o parceiro que pagou.")] },
    { id: "paga", titulo: "Paga", chegou: "O valor está na conta do parceiro.", falta: "Agradecer e pedir o próximo nome.", quem: "Gerente de parcerias", tempo: meta("No mesmo dia"), precisa: ["Mandar o comprovante.", "Perguntar quem mais tem o mesmo problema."], sequencia: [t(0, "No mesmo dia", "grupo", "Agradeça e pergunte quem mais ele lembrou.")] },
  ]),
};

export const CAMPANHAS: ProcessoGuia = {
  id: "campanhas", nome: "Campanhas", grupo: "Funis", foto: "resultados",
  pergunta: "Como saber de onde vêm os melhores parceiros?",
  resumo: "Cada anúncio usa um link próprio. Com ele, o portal conta quem abriu, quem clicou, quem se cadastrou e quem virou parceiro.",
  comeca: "Você escolhe uma página para divulgar", termina: "Você decide onde investir mais",
  onde: { rotulo: "Abrir Campanhas", to: "/app/candidatos/campanhas" },
  regras: ["Um link por anúncio. Sem link próprio, não dá para comparar.", "Compare por cadastro que virou parceiro, não por visita.", "Mude uma coisa por vez: a imagem, o texto ou o público."],
  modelos: um("campanha", "A campanha", [
    { id: "link", titulo: "Criar o link", chegou: "Há uma ideia de campanha.", falta: "Gerar um link para cada anúncio.", passa: "o anúncio estiver no ar", quem: G, tempo: meta("Cinco minutos"), precisa: ["Escolher a página que combina com o público.", "Dizer onde vai anunciar e dar um nome curto ao anúncio."], sequencia: [] },
    { id: "abriu", titulo: "Abriu a página", chegou: "A pessoa tocou no anúncio.", falta: "Ela se interessar e tocar no botão.", passa: "ela tocar no botão", quem: "A página", segue: { pct: 20, base: "inicial" }, tempo: meta("Olhe depois de 7 dias"), precisa: ["O anúncio e a página precisam dizer a mesma coisa.", "Poucos cliques: mude a primeira frase da página ou o público."], sequencia: [] },
    { id: "clicou", titulo: "Tocou no botão", chegou: "A pessoa quer saber mais.", falta: "Terminar o formulário.", passa: "ela mandar o cadastro", quem: "A página", segue: { pct: 40, base: "inicial" }, tempo: meta("Olhe depois de 7 dias"), precisa: ["Muita gente parando aqui: o formulário está longo ou a promessa não ficou clara."], sequencia: [] },
    { id: "cadastrou", titulo: "Se cadastrou", chegou: "O cadastro caiu em Novos parceiros.", falta: "Chamar no mesmo dia.", passa: "ela receber o acesso", quem: G, segue: { pct: 20, base: "inicial" }, tempo: meta("Até 1 dia útil"), precisa: ["Chamar rápido vale mais do que anunciar mais."], sequencia: [t(0, "No mesmo dia", "whatsapp", "Primeira mensagem, com as duas perguntas.")], sozinho: "O nome da campanha vai junto no cadastro." },
    { id: "decidir", titulo: "Decidir", chegou: "Passaram pelo menos 30 dias.", falta: "Escolher o que continua.", quem: G, tempo: meta("Uma vez por mês"), precisa: ["Qual anúncio trouxe parceiro que aceitou os termos?", "Pare o que só trouxe visita."], sequencia: [] },
  ]),
};

export const ROTINA: ProcessoGuia = {
  id: "rotina-do-gerente", nome: "Rotina do gerente", grupo: "Rotina", foto: "tarefas", rotina: true,
  pergunta: "Por onde começar o dia e o que revisar toda semana?",
  resumo: "Quatro paradas por dia e uma revisão na semana. O portal junta o que precisa de você. A conversa é sua.",
  comeca: "Você abre o portal de manhã", termina: "Nenhum cartão passa do tempo sem alguém saber",
  onde: { rotulo: "Abrir Tarefas", to: "/app/tarefas" },
  regras: ["Primeiro o que venceu, depois o que vence hoje.", "Registre logo depois de cada conversa: é o registro que move os quadros.", "O portal não usa IA paga. O texto pronto é para você colar no Claude."],
  modelos: um("dia", "O dia e a semana", [
    { id: "tarefas", titulo: "Tarefas", chegou: "O dia começou.", falta: "Resolver o que venceu e o que vence hoje.", quem: G, tempo: meta("Primeira meia hora"), precisa: ["Comece pelas atrasadas.", "Conclua ou mude a data: tarefa aberta sem data vira ruído."], sequencia: [], sozinho: "Os funis criam as tarefas sozinhos, com prazo." },
    { id: "mensagens", titulo: "Mensagens", chegou: "Há conversas novas nos grupos.", falta: "Responder parceiros e clientes.", quem: G, tempo: meta("De manhã e no fim da tarde"), precisa: ["Primeiro quem está com cartão esperando resposta.", "Mensagem nova para quem não conhece a Wise: só entre 9h e 11h."], sequencia: [] },
    { id: "reunioes", titulo: "Conferir reuniões", chegou: "O Read AI gravou uma reunião.", falta: "Ligar a reunião à empresa certa.", quem: G, tempo: meta("No mesmo dia"), precisa: ["Conferir de qual empresa é.", "Copiar o texto pronto e pedir ao Claude o resumo e os próximos passos."], sequencia: [] },
    { id: "claude", titulo: "Preparar para o Claude", chegou: "Você tem uma novidade para registrar.", falta: "Montar o texto e colar no Claude.", quem: G, tempo: meta("Dois minutos"), precisa: ["Escolha o tipo de ajuda e a empresa.", "Complete o que só você sabe e copie."], sequencia: [] },
    { id: "semana", titulo: "Revisão da semana", chegou: "É sexta-feira.", falta: "Olhar os quadros inteiros.", quem: G, tempo: regra("Uma vez por semana"), precisa: ["O que andou em cada funil.", "Cartões com destaque: passaram do tempo.", "Parceiros sem contato e fila do Base Ativa.", "Indicações recebidas e feitas por parceiro.", "Quantos já aceitaram os termos, contra a meta."], sequencia: [] },
  ]),
};

export const CONTAS: ProcessoGuia = {
  id: "contas", nome: "Contas e acessos", grupo: "Rotina", foto: "equipe",
  pergunta: "Como dar, conferir e tirar o acesso de alguém?",
  resumo: "Cada pessoa tem a própria conta. O que ela vê depende do papel dela e da empresa em que está.",
  comeca: "Alguém precisa entrar no portal", termina: "A pessoa entra, ou o acesso é encerrado",
  onde: { rotulo: "Abrir Usuários", to: "/app/usuarios" },
  regras: ["Uma conta por pessoa. Nada de senha dividida.", "A senha provisória aparece uma vez só, na hora de criar.", "Cada empresa tem uma conta principal, que cuida das outras."],
  modelos: um("conta", "A conta", [
    { id: "criar", titulo: "Criar", chegou: "A empresa foi aprovada ou a pessoa entrou no time.", falta: "Criar a conta e mandar o login.", passa: "a pessoa receber a mensagem", quem: G, tempo: meta("No mesmo dia"), precisa: ["E-mail da própria pessoa.", "Copiar a mensagem pronta antes de fechar a janela."], sequencia: [t(0, "No mesmo dia", "whatsapp", "Mande a mensagem pronta.")] },
    { id: "primeiro-acesso", titulo: "Primeiro acesso", chegou: "O login foi enviado.", falta: "A pessoa entrar e criar a senha dela.", passa: "ela entrar", quem: "A pessoa", segue: { pct: 85, base: "inicial" }, tempo: meta("Até 5 dias úteis"), precisa: ["O filtro Nunca entraram mostra quem falta."], sequencia: [t(2, "2 dias úteis", "whatsapp", "Pergunte se conseguiu entrar."), t(5, "5 dias úteis", "ligacao", "Entre junto pelo telefone.")] },
    { id: "ver-como", titulo: "Ver como", chegou: "Alguém tem uma dúvida no portal.", falta: "Ver a mesma tela que a pessoa vê.", quem: G, tempo: meta("Um minuto"), precisa: ["Abra pela linha da pessoa.", "Você só olha: nada do que fizer vale como se fosse ela."], sequencia: [] },
    { id: "encerrar", titulo: "Encerrar", chegou: "A pessoa saiu da empresa.", falta: "Desativar a conta.", quem: G, tempo: meta("No mesmo dia"), precisa: ["Passe as tarefas dela para outra pessoa.", "Desative em vez de apagar: o histórico fica."], sequencia: [] },
  ]),
};
