import { supabase } from '../supabaseClient.js';
import { state, atividadesVisiveisParaMim } from '../state/appState.js';
import { badgeFor } from './StatusBadge.js';

// Card exibido no topo da aba "Registrar handover" com o que ficou em
// aberto (Com pendência / Bloqueado) antes da pessoa começar a preencher o
// próprio turno — pensado pra quem troca de turno (ex: aprendizes) não
// precisar ir manualmente em "Ver handovers" pra saber o que foi deixado.
//
// Regra: pega, por atividade visível ao usuário atual, o registro mais
// recente com status em aberto. Ignora o próprio registro de hoje do
// usuário logado (isso é o rascunho que ele está prestes a editar agora,
// não "o que o turno anterior deixou").
export async function renderResumoAnterior(container) {
  if (!container) return;
  container.innerHTML = '<div class="resumo-loading">Verificando pendências do turno anterior…</div>';

  try {
    const nomesVisiveis = new Set(
      [...atividadesVisiveisParaMim('diaria'), ...atividadesVisiveisParaMim('pontual')].map((a) => a.nome)
    );

    const hoje = new Date().toISOString().split('T')[0];
    const { data, error } = await supabase
      .from('handovers')
      .select('*')
      .in('status', ['Com pendência', 'Bloqueado'])
      .order('created_at', { ascending: false })
      .limit(200);
    if (error) throw error;

    const jaInclui = new Set();
    const itens = [];
    for (const h of data) {
      if (!nomesVisiveis.has(h.atividade)) continue;
      if (jaInclui.has(h.atividade)) continue; // já pegamos a ocorrência mais recente dessa atividade
      jaInclui.add(h.atividade);

      const ehMeuRascunhoDeHoje = h.usuario_id === state.profile?.id && h.data_handover === hoje;
      if (ehMeuRascunhoDeHoje) continue;

      itens.push(h);
    }

    if (!itens.length) {
      container.innerHTML = `
        <div class="resumo-card resumo-ok">
          <div class="resumo-title">📌 Resumo do turno anterior</div>
          <div class="resumo-empty">✅ Nenhuma pendência ou bloqueio deixado pelo turno anterior.</div>
        </div>`;
      return;
    }

    container.innerHTML = `
      <div class="resumo-card">
        <div class="resumo-title">📌 Resumo do turno anterior <span class="badge b-amber resumo-count">${itens.length}</span></div>
        <div class="resumo-sub">O que ficou em aberto antes de você começar o seu turno.</div>
        <div class="resumo-lista">${itens.map(resumoItemHtml).join('')}</div>
      </div>`;
  } catch (e) {
    container.innerHTML = `<div class="resumo-card resumo-erro">❌ Não foi possível carregar o resumo do turno anterior: ${escapeHtml(e.message)}</div>`;
  }
}

function resumoItemHtml(h) {
  const texto = h.pendente || h.impedimento || h.obs || '';
  return `
    <div class="resumo-item">
      <div class="resumo-item-top">
        <span class="resumo-item-nome">${escapeHtml(h.atividade)}</span>
        ${badgeFor(h.status)}
      </div>
      <div class="resumo-item-meta">Deixado por ${escapeHtml(h.usuario || '—')} · ${formatarData(h.data_handover)}</div>
      ${texto ? `<div class="resumo-item-texto">${escapeHtml(texto)}</div>` : ''}
      ${h.pessoas_pendentes ? `<div class="resumo-item-pessoas">👥 ${escapeHtml(h.pessoas_pendentes)}</div>` : ''}
    </div>`;
}

function formatarData(dataStr) {
  if (!dataStr) return '—';
  const partes = dataStr.split('-');
  if (partes.length !== 3) return dataStr;
  const [, m, d] = partes;
  return `${d}/${m}`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
