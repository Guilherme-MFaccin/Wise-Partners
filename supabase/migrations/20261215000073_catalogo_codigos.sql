-- Códigos do catálogo (Anexo A do prompt de planejamento). O plano liga cada ação à aula pelo código,
-- e a publicação do plano cria a tarefa já com a aula vinculada. A Imersão (IMS) é uma trilha, não uma aula:
-- a tela liga o código IMS à trilha imersao-wise-makers.
update public.formacao_conteudos c set codigo = v.codigo
from (values
  ('A01', 'Planejamento Estratégico Comercial'),
  ('A02', 'Treinamento: Planejamento Estratégico Comercial'),
  ('A03', 'Construção de metas e comissionamento'),
  ('A04', 'Treinamento: Estruturando processos comerciais'),
  ('A05', 'Como construir um processo de vendas passivo e ativo'),
  ('A06', 'Inteligência comercial: Métricas do funil de vendas'),
  ('A07', 'Treinamento: Arquitetura de aquisição de clientes'),
  ('A08', 'Faça um bom alinhamento entre Marketing e Vendas'),
  ('A09', 'Treinamento: Arquitetura de retenção e expansão'),
  ('A10', 'Como bater metas de vendas com o time comercial'),
  ('A11', 'Aula: rotina de gestão comercial semanal'),
  ('A12', 'Treinamento: Máquina de recrutamento'),
  ('A13', 'Contratação, onboarding e rampagem de vendedores')
) as v(codigo, titulo)
where c.titulo = v.titulo and c.tipo = 'aula' and c.codigo is null;
