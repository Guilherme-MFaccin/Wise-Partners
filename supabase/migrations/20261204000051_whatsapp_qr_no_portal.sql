-- Migração 51 (04/12/2026): o código QR do WhatsApp aparece no portal (Tarefas, Conversas), não só na janela do robô.
-- O robô continua no computador da Wise: ele avisa o estado da conexão e, enquanto espera, o código para ler com o celular.
-- Só a Gestão vê o código (a regra de leitura da tabela já é is_parcerias); ninguém do portal escreve nela, só a função do robô.
alter table public.whatsapp_robo add column if not exists conexao text check (conexao in ('aguardando_qr', 'conectado', 'desconectado'));
alter table public.whatsapp_robo add column if not exists conexao_em timestamptz;
alter table public.whatsapp_robo add column if not exists qr text;
alter table public.whatsapp_robo add column if not exists qr_em timestamptz;
alter table public.whatsapp_robo add column if not exists numero text;
