-- Tríade Digital e Swallow Filmes como empresas parceiras (10/12/2026, pedido do gerente de parcerias).
-- As duas são empresas do Grupo Tríade e até aqui existiam só em empresas_grupo (regras de comissão). Agora também são
-- empresas parceiras: ficha em parceiros, página própria na Comunidade e link da página do cliente (/c/código).
-- O cadastro em empresas_grupo continua como está (comissões das indicações para elas não mudam).
--
-- Parceria ativa: o banco exige data de assinatura. As duas não têm contrato à parte por serem do mesmo grupo; a data
-- usada é a da decisão (10/12/2026) e a ficha registra isso em origem e origem_detalhe.
-- Nível: Select (C), o de entrada; a carteira no ICP não está preenchida, então o banco não sugere outro.
-- Texto das páginas: escrito a partir dos sites oficiais (fontes em paginas_comunidade.fontes).
-- Logo e capa: public/comunidade/<id>/logo.png e banner.jpg, tirados dos sites oficiais (sobem com o site).
-- Roda uma vez: se alguma das duas já estiver no portal, para sem mudar nada.
begin;

do $$
declare
  v_triade constant uuid := '16291d5a-8821-4a26-90fc-a85f2e6a1890';
  v_swallow constant uuid := 'abbafe37-51d7-4366-b50d-bae27cf564af';
  v_guilherme constant uuid := '3acc7634-bd1e-41a5-8230-a6d7e29ef647';
  v_cat_digital uuid;
  v_cat_audiovisual uuid;
begin
  if exists (select 1 from public.parceiros
              where id in (v_triade, v_swallow)
                 or public.normalizar_texto(nome_fantasia) in (public.normalizar_texto('Tríade Digital'), public.normalizar_texto('Swallow Filmes'),
                                                               public.normalizar_texto('Tríade'), public.normalizar_texto('Swallow'))) then
    raise exception 'A Tríade ou a Swallow já está no portal. Nada foi mudado.';
  end if;

  -- Categoria que faltava para a Swallow, na área de vendas e marketing do filtro da Comunidade
  insert into public.categorias (nome, tipo, ordem, area, nome_curto)
  values ('Produção audiovisual', 'comercial', 126, 'vendas', 'Vídeo e fotografia')
  on conflict (tipo, nome) do nothing;
  select id into strict v_cat_audiovisual from public.categorias where tipo = 'comercial' and nome = 'Produção audiovisual';
  select id into strict v_cat_digital from public.categorias where nome = 'Design e tecnologia digital';

  insert into public.parceiros (id, nome_fantasia, tipo_parceria, natureza_juridica, site, cidade, uf, redes_sociais, etapa, data_assinatura,
                                origem_tipo, origem, origem_detalhe, responsavel_id, created_by, logo_caminho, banner_caminho, nivel)
  values
    (v_triade, 'Tríade Digital', 'comercial', 'privada', 'grupotriadedigital.com', 'Maringá', 'PR',
     jsonb_build_object('instagram', 'https://www.instagram.com/triade_digital/',
                        'linkedin', 'https://www.linkedin.com/company/tr%C3%ADade-digital-marketing/',
                        'youtube', 'https://www.youtube.com/@triade_digital'),
     'parceria_ativa', date '2026-12-10', 'indicacao_interna', 'Empresa do Grupo Tríade',
     'Empresa do Grupo Tríade, incluída como parceira por decisão interna em 10/12/2026, sem contrato à parte.',
     v_guilherme, v_guilherme, '/comunidade/16291d5a-8821-4a26-90fc-a85f2e6a1890/logo.png',
     '/comunidade/16291d5a-8821-4a26-90fc-a85f2e6a1890/banner.jpg', 'C'),
    (v_swallow, 'Swallow Filmes', 'comercial', 'privada', 'swallowfilmes.com.br', 'Maringá', 'PR', '{}'::jsonb,
     'parceria_ativa', date '2026-12-10', 'indicacao_interna', 'Empresa do Grupo Tríade',
     'Empresa do Grupo Tríade, incluída como parceira por decisão interna em 10/12/2026, sem contrato à parte.',
     v_guilherme, v_guilherme, '/comunidade/abbafe37-51d7-4366-b50d-bae27cf564af/logo.png',
     '/comunidade/abbafe37-51d7-4366-b50d-bae27cf564af/banner.jpg', 'C');

  insert into public.parceiro_categorias (parceiro_id, categoria_id, principal) values
    (v_triade, v_cat_digital, true),
    (v_swallow, v_cat_audiovisual, true),
    (v_swallow, v_cat_digital, false);

  -- Página na Comunidade
  insert into public.paginas_comunidade (parceiro_id, chamada, o_que_faz, para_quem, diferenciais, solucoes, segmentos, regioes,
                                         ano_fundacao, clientes_ativos, fontes, gerada_em)
  values
    (v_triade,
     'Aceleradora de marketing e vendas para indústrias, com sede em Maringá',
     'A Tríade Digital é uma aceleradora de marketing e vendas para indústrias, fundada em 2020 em Maringá, PR. Faz do digital um canal de demanda previsível para a fábrica, com estratégia, tráfego pago, conteúdo em vídeo e páginas de captura, e mede todo o processo até o custo por lead qualificado. A equipe, com mais de 40 pessoas, reúne estratégia, criação, audiovisual, tráfego e tecnologia e atende indústrias do Paraná, de Santa Catarina, do Rio Grande do Sul, de São Paulo, do Rio de Janeiro, de Minas Gerais e do Paraguai.',
     'Indústrias B2B e B2C que querem atrair franqueados, captar revendas e distribuidores, vender mais no e-commerce ou fazer o consumidor final procurar a marca pelo nome.',
     jsonb_build_array(
       'Dedicada à indústria, com cases em franquias, revendas, e-commerce e consumidor final',
       'Medição de todo o processo, até o custo por lead qualificado',
       'Estratégia, criação, audiovisual, tráfego e tecnologia na mesma equipe',
       'Indústrias atendidas em seis estados e no Paraguai'),
     jsonb_build_array(
       jsonb_build_object('titulo', 'Atrair franqueados qualificados', 'descricao', 'Investidores com perfil e capital procurando a marca para abrir a próxima unidade da rede.'),
       jsonb_build_object('titulo', 'Captar revendas e distribuidores', 'descricao', 'Lojistas e distribuidores pedindo para revender os produtos, e quem já revende fazendo pedidos maiores.'),
       jsonb_build_object('titulo', 'Expandir o e-commerce', 'descricao', 'A loja virtual recebendo os compradores certos todos os dias, e as visitas virando pedidos.'),
       jsonb_build_object('titulo', 'Fazer o consumidor final comprar mais', 'descricao', 'Clientes procurando a marca pelo nome e o time de vendas com a agenda cheia.')),
     jsonb_build_array('Alimentos e bebidas', 'Metalúrgica e metalmecânica', 'Química e farma', 'Moveleira', 'Têxtil', 'Embalagens'),
     'PR, SC, RS, SP, RJ, MG e Paraguai',
     2020, null,
     array['https://grupotriadedigital.com/', 'https://grupotriadedigital.com/nossa-historia/', 'https://grupotriadedigital.com/cases/protectpool/'],
     now()),
    (v_swallow,
     'Produtora audiovisual de Maringá, do roteiro ao filme pronto',
     'A Swallow Filmes é uma produtora audiovisual de Maringá, PR, licenciada pela ANCINE. Nasceu da parceria entre a Tríade Digital e o produtor Lucas Suniga e entrega o projeto inteiro na mesma casa: pesquisa, roteiro, captação, animação, edição e fotografia publicitária. Produz campanhas, filmes institucionais, vídeo e foto de produto, cobertura de eventos corporativos, conteúdo para redes sociais, vídeos para anúncios e cursos online.',
     'Empresas e indústrias que querem comunicar a marca com autoridade: campanhas, histórias da empresa, catálogo de produtos e presença constante nas redes.',
     jsonb_build_array(
       'Da pesquisa à entrega final: roteiro, captação, animação e edição na mesma casa',
       'Produtora licenciada pela ANCINE',
       'Mais de 40 marcas atendidas na região',
       'Contrato mensal de produção por diárias, com planejamento de conteúdo recorrente',
       'Resposta ao pedido de orçamento em até um dia útil'),
     jsonb_build_array(
       jsonb_build_object('titulo', 'Campanhas', 'descricao', 'Filmes publicitários e outras entregas para fortalecer a marca.'),
       jsonb_build_object('titulo', 'Institucional', 'descricao', 'Conteúdo documental para empresas que querem contar a história, as pessoas e as conquistas.'),
       jsonb_build_object('titulo', 'Swallow Flow', 'descricao', 'Contrato mensal de produção por diárias, de meia a quatro por mês, com planejamento de conteúdo recorrente.'),
       jsonb_build_object('titulo', 'Cobertura de eventos corporativos', 'descricao', 'Convenções, lançamentos, premiações e celebrações registrados por inteiro, com entrega rápida para as redes e um filme resumo.'),
       jsonb_build_object('titulo', 'Vídeo e foto de produto', 'descricao', 'Imagens para catálogo, e-commerce ou lançamento.'),
       jsonb_build_object('titulo', 'Social Content', 'descricao', 'Conteúdo para quem precisa estar sempre ativo nas redes sociais.'),
       jsonb_build_object('titulo', 'Vídeo Ads', 'descricao', 'Criativos para as campanhas de tráfego pago performarem melhor.'),
       jsonb_build_object('titulo', 'Cursos online', 'descricao', 'Cursos e treinamentos online com o conhecimento da empresa.')),
     '[]'::jsonb,
     'Maringá e região',
     null, null,
     array['https://lp.swallowfilmes.com/', 'https://swallowfilmes.com.br/quem-somos/'],
     now());

  -- Link da página do cliente, liberado sem depender do contrato
  insert into public.links_cliente (parceiro_id, codigo, liberado_sem_contrato) values
    (v_triade, '4u18qx3i1v', true),
    (v_swallow, 'xkrhnrobh5', true);
end $$;

commit;

-- Conferência: as duas na Comunidade, com página e link
select json_agg(json_build_object(
  'nome', p.nome_fantasia, 'etapa', p.etapa, 'nivel', p.nivel, 'na_comunidade', public.na_comunidade(p),
  'categorias', (select json_agg(c.nome order by pc.principal desc) from public.parceiro_categorias pc join public.categorias c on c.id = pc.categoria_id where pc.parceiro_id = p.id),
  'pagina', (select chamada from public.paginas_comunidade where parceiro_id = p.id),
  'link', (select '/c/' || codigo from public.links_cliente where parceiro_id = p.id)))
  from public.parceiros p
 where p.id in ('16291d5a-8821-4a26-90fc-a85f2e6a1890', 'abbafe37-51d7-4366-b50d-bae27cf564af');
