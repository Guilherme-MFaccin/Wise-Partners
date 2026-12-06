"""Gera o SQL das páginas da Comunidade a partir de paginas.json (28/11/2026).

O conteúdo foi escrito a partir do site público de cada empresa (as fontes estão no arquivo) e entra em
public.paginas_comunidade. Empresas sem informação pública confiável não aparecem aqui: a página delas é montada pelo
banco com a categoria e a cidade. O texto que a própria empresa preencher na ficha tem prioridade sobre este.

Uso: python3 scripts/paginas-comunidade/gerar_sql.py [id ...] > /tmp/paginas.sql (rodar como sistema; pode rodar de novo).
Com ids, gera só as páginas dessas empresas.
Não sobrescreve a chamada e as soluções de quem já ajustou a própria página (atualizada_por preenchido).
"""
import json
import pathlib
import sys

def lit(v):
    if v is None:
        return "null"
    return "'" + str(v).replace("'", "''") + "'"

def js(v):
    return lit(json.dumps(v or [], ensure_ascii=False)) + "::jsonb"

dados = json.loads((pathlib.Path(__file__).parent / "paginas.json").read_text(encoding="utf-8"))
if sys.argv[1:]:
    dados = [x for x in dados if x["id"] in sys.argv[1:]]
print("begin;")
for x in dados:
    fontes = "array[" + ", ".join(lit(f) for f in x.get("fontes") or []) + "]::text[]" if x.get("fontes") else "'{}'::text[]"
    print(f"""insert into public.paginas_comunidade (parceiro_id, chamada, o_que_faz, para_quem, diferenciais, solucoes, segmentos, regioes,
  ano_fundacao, clientes_ativos, fontes, gerada_em)
select {lit(x['id'])}, {lit(x.get('chamada'))}, {lit(x.get('o_que_faz'))}, {lit(x.get('para_quem'))}, {js(x.get('diferenciais'))},
  {js(x.get('solucoes'))}, {js(x.get('segmentos'))}, {lit(x.get('regioes'))}, {x.get('ano_de_fundacao') or 'null'}, {x.get('clientes_ativos') or 'null'}, {fontes}, now()
 where exists (select 1 from public.parceiros where id = {lit(x['id'])})
on conflict (parceiro_id) do update set
  chamada = case when public.paginas_comunidade.atualizada_por is null then excluded.chamada else public.paginas_comunidade.chamada end,
  solucoes = case when public.paginas_comunidade.atualizada_por is null then excluded.solucoes else public.paginas_comunidade.solucoes end,
  o_que_faz = excluded.o_que_faz, para_quem = excluded.para_quem, diferenciais = excluded.diferenciais, segmentos = excluded.segmentos,
  regioes = excluded.regioes, ano_fundacao = excluded.ano_fundacao, clientes_ativos = excluded.clientes_ativos, fontes = excluded.fontes,
  gerada_em = excluded.gerada_em;""")
print("commit;")
