-- Links antigos do formulário (18/12/2026): cadastros feitos antes do Hub tinham o caminho 'autodiagnostico' (fora do perfil)
-- ou 'agenda' (no perfil). O questionário v2 só abre 'solo' e 'lead', então esses links davam "link inválido".
-- Os caminhos passam para os equivalentes de hoje; respostas, chave e link continuam os mesmos.
update public.cadastros_cliente set caminho = 'solo', atualizado_em = now() where caminho = 'autodiagnostico';
update public.cadastros_cliente set caminho = 'lead', atualizado_em = now() where caminho = 'agenda';
