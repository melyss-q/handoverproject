import { supabase } from '../supabaseClient.js';
import { state, diretoriasVisiveisParaMim, souGestor } from '../state/appState.js';
import { badgeFor } from '../components/StatusBadge.js';

// Aba "Painel": visão de leitura pra quem supervisiona (admin, ou cargo
// COORDENADOR/GERENTE — ver souGestor em appState.js). Mostra um resumo do
// dia e os itens em aberto (Com pendência / Bloqueado), escopados pelas
// diretorias que essa pessoa supervisiona (mesma tabela usuario_diretorias
// já usada no formulário de handover — se a pessoa não tem escopo próprio,
// vê todas as diretorias). Diferente da aba Configurar, aqui não dá pra
// editar nada — é só consulta.
export async function renderPainelPage(container) {
  if (!souGestor()) {
    container.innerHTML = `
      <div class="config-pw-card">
        <h3>🔒 Área restrita</h3>
        <p>Esta área é visível apenas para administração, coordenação e gerência.</p>
      </div>`;
    return;
  }

  container.innerHTML = '<div class="resumo-loading">Carregando painel…</div>';

  try {
    const minhasDiretorias = diretoriasVisiveisParaMim().map((d) => d.nome);
    const escopoTotal = minhasDiretorias.length === state.diretorias.length;

    const { data, error } = await supabase
      .from('handovers')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(500);
    if (error) throw error;

    const noEscopo = (h) => !h.diretoria || minhasDiretorias.some((nome) => h.diretoria.includes(nome));

    const hoje = new Date().toISOString().split('T')[0];
    const deHoje = data.filter((h) => h.data_handover === hoje && noEscopo(h));
    const total = deHoje.length;
    const concluidas = deHoje.filter((h) => h.status === 'Concluído').length;
    const pct = total ? Math.round((concluidas / total) * 100) : 0;

    // Itens em aberto: a ocorrência mais recente de cada combinação
    // atividade+diretoria+equipe que ainda esteja "Com pendência" ou
    // "Bloqueado" — evita repetir o mesmo item de dias diferentes.
    const vistos = new Set();
    const abertos = [];
    for (const h of data) {
      if (!noEscopo(h)) continue;
      if (h.status !== 'Com pendência' && h.status !== 'Bloqueado') continue;
      const chave = `${h.atividade}|${h.diretoria}|${h.equipe}`;
      if (vistos.has(chave)) continue;
      vistos.add(chave);
      abertos.push(h);
    }
    const pendentesAbertas = abertos.filter((h) => h.status === 'Com pendência').length;
    const bloqueadasAbertas = abertos.filter((h) => h.status === 'Bloqueado').length;

    container.innerHTML = `
      <div class="painel-escopo">Escopo: <strong>${escapeHtml(escopoTotal ? 'Todas as diretorias' : minhasDiretorias.join(', ') || 'Nenhuma diretoria configurada')}</strong></div>

      <div class="kpi-grid">
        <div class="kpi-tile">
          <div class="kpi-num">${total}</div>
          <div class="kpi-label">Atividades registradas hoje</div>
        </div>
        <div class="kpi-tile kpi-green">
          <div class="kpi-num">${pct}%</div>
          <div class="kpi-label">Concluídas hoje</div>
        </div>
        <div class="kpi-tile kpi-amber">
          <div class="kpi-num">${pendentesAbertas}</div>
          <div class="kpi-label">Com pendência em aberto</div>
        </div>
        <div class="kpi-tile kpi-red">
          <div class="kpi-num">${bloqueadasAbertas}</div>
          <div class="kpi-label">Bloqueadas em aberto</div>
        </div>
      </div>

      <div class="section-title">Itens em aberto no seu escopo</div>
      <div class="painel-lista">
        ${abertos.length ? abertos.map(painelItemHtml).join('') : '<div class="empty-inline">Nenhum item em aberto no momento. 🎉</div>'}
      </div>`;
  } catch (e) {
    container.innerHTML = `<div class="resumo-card resumo-erro">❌ Não foi possível carregar o painel: ${escapeHtml(e.message)}</div>`;
  }
}

function painelItemHtml(h) {
  const texto = h.pendente || h.impedimento || h.obs || '';
  const tags = [
    ...(h.diretoria ? h.diretoria.split(',').map((d) => `<span class="badge b-blue">${escapeHtml(d.trim())}</span>`) : []),
    ...(h.equipe ? [`<span class="badge b-gray">${escapeHtml(h.equipe)}</span>`] : []),
  ].join(' ');

  return `
    <div class="resumo-item">
      <div class="resumo-item-top">
        <span class="resumo-item-nome">${escapeHtml(h.atividade)}</span>
        ${badgeFor(h.status)}
      </div>
      <div class="resumo-item-meta">${escapeHtml(h.usuario || '—')} · ${formatarData(h.data_handover)}${tags ? ' · ' + tags : ''}</div>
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
