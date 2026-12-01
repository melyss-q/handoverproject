-- ============================================================
-- Handover Portovale — Migração Fase 5 (notas no Supabase)
-- Rode este arquivo inteiro de uma vez no SQL Editor do Supabase
-- (projeto handover-portovale-v2) e clique em "Run".
-- ============================================================

-- Antes as notas ficavam só no localStorage do navegador — por isso não
-- apareciam em outro computador e sumiam se alguém limpasse os dados do
-- navegador. Agora viram uma tabela de verdade, com dois níveis de
-- visibilidade:
--   'privada' -> só quem criou a nota vê (igual ao comportamento de antes)
--   'equipe'  -> registro visível pra qualquer pessoa autenticada no app
-- Edição e exclusão continuam sempre restritas a quem criou (ou admin),
-- mesmo numa nota 'equipe' — ninguém mexe no registro de outra pessoa.
create table public.notas (
  id uuid default gen_random_uuid() primary key,
  usuario_id uuid not null references public.usuarios(id) on delete cascade,
  titulo text not null default '',
  conteudo text not null default '',
  visibilidade text not null default 'privada' check (visibilidade in ('privada', 'equipe')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index notas_usuario_id_idx on public.notas(usuario_id);

alter table public.notas enable row level security;

-- Leitura: a própria nota, ou qualquer nota marcada como 'equipe'.
create policy "notas_select_own_or_equipe" on public.notas
  for select to authenticated
  using (usuario_id = auth.uid() or visibilidade = 'equipe');

-- Criação: só em nome de si mesmo (ninguém cria nota "por" outra pessoa).
create policy "notas_insert_own" on public.notas
  for insert to authenticated
  with check (usuario_id = auth.uid());

-- Edição e exclusão: só quem criou, ou admin — mesmo padrão já usado em
-- handovers/atividades/diretorias no resto do app.
create policy "notas_update_own_or_admin" on public.notas
  for update to authenticated
  using (usuario_id = auth.uid() or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.is_admin = true))
  with check (usuario_id = auth.uid() or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.is_admin = true));

create policy "notas_delete_own_or_admin" on public.notas
  for delete to authenticated
  using (usuario_id = auth.uid() or exists (select 1 from public.usuarios u where u.id = auth.uid() and u.is_admin = true));

-- Sem isso o RLS nem chega a ser avaliado (mesma lição da Fase 1).
grant select, insert, update, delete on public.notas to authenticated;

-- Pronto! Depois de rodar, confira com:
-- select id, usuario_id, titulo, visibilidade, updated_at from public.notas order by updated_at desc;
