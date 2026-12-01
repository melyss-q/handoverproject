import { state } from '../state/appState.js';
import { fetchNotas, criarNota, atualizarNota, removerNota } from '../auth/authService.js';
import { trunc } from '../components/StatusBadge.js';

// Notas agora vivem em public.notas (Supabase), não mais no localStorage
// (ver supabase-migration-fase5-notas.sql). Cada nota tem visibilidade
// 'privada' (só quem criou vê) ou 'equipe' (qualquer autenticado vê) — a
// pessoa escolhe isso ao salvar, clicando num dos dois botões no rodapé
// do editor, e pode trocar de ideia depois (salvar de novo com o outro
// botão). Edição/exclusão continuam restritas a quem criou ou admin,
// mesmo numa nota 'equipe' — ver RLS na migração.
let autoSaveTimer = null;

export async function renderNotasPage(container) {
  container.innerHTML = `
    <div class="notas-layout">
      <div class="notas-sidebar">
        <div class="notas-sidebar-header">
          <span class="notas-sidebar-title">📝 Notas</span>
          <button class="btn btn-primary btn-sm" id="btn-nova-nota">+ Nova</button>
        </div>
        <div class="notas-list" id="notas-list"><div class="loading"><div class="spinner"></div>Carregando...</div></div>
      </div>
      <div class="notas-editor" id="notas-editor">
        <div class="nota-no-selection" id="nota-no-selection">
          <div class="icon">📝</div>
          <p>Selecione uma nota ou crie uma nova<br>para começar a escrever.</p>
          <button class="btn btn-primary btn-sm" id="btn-nova-nota-2">+ Nova nota</button>
        </div>
        <div id="nota-edit-area" style="display:none;flex:1;flex-direction:column;"></div>
      </div>
    </div>`;

  document.getElementById('btn-nova-nota').addEventListener('click', novaNota);
  document.getElementById('btn-nova-nota-2').addEventListener('click', novaNota);
  document.getElementById('notas-list').addEventListener('click', (e) => {
    const item = e.target.closest('[data-nota-id]');
    if (item) abrirNota(item.dataset.notaId);
  });

  state.notaAtual = null;
  await recarregarDoServidor();
}

async function recarregarDoServidor() {
  try {
    state.notas = await fetchNotas();
  } catch (e) {
    document.getElementById('notas-list').innerHTML =
      `<div class="notas-empty-sidebar">Erro ao carregar notas.<br>${e.message || ''}</div>`;
    return;
  }
  renderNotasList();
}

function renderNotasList() {
  const list = document.getElementById('notas-list');
  if (!state.notas.length) {
    list.innerHTML = `<div class="notas-empty-sidebar">Nenhuma nota ainda.<br>Clique em "+ Nova" para começar.</div>`;
    return;
  }
  const sorted = [...state.notas].sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  list.innerHTML = sorted
    .map((n) => {
      const isActive = state.notaAtual && state.notaAtual.id === n.id;
      const dateStr = new Date(n.updated_at).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        hour: '2-digit',
        minute: '2-digit',
      });
      const ehEquipe = n.visibilidade === 'equipe';
      const souAutor = n.usuario_id === state.profile?.id;
      const tag = ehEquipe
        ? `<span class="nota-tag nota-tag-equipe">Equipe${!souAutor && n.usuarios?.nome ? ' · ' + n.usuarios.nome.split(' ')[0] : ''}</span>`
        : '';
      return `<div class="nota-item ${isActive ? 'active' : ''}" data-nota-id="${n.id}">
        <div class="nota-item-title-row">
          <div class="nota-item-title">${n.titulo || 'Sem título'}</div>
          ${tag}
        </div>
        <div class="nota-item-date">${dateStr}</div>
        <div class="nota-item-preview">${trunc(n.conteudo, 60) || 'Nota em branco'}</div>
      </div>`;
    })
    .join('');
}

function novaNota() {
  state.notaAtual = {
    id: null,
    titulo: '',
    conteudo: '',
    visibilidade: 'privada',
    usuario_id: state.profile.id,
    usuarios: { nome: state.profile.nome },
  };
  renderEditor();
  renderNotasList();
}

function abrirNota(id) {
  const nota = state.notas.find((n) => n.id === id);
  if (!nota) return;
  state.notaAtual = nota;
  renderEditor();
  renderNotasList();
}

function rotuloStatus(nota, podeEditar) {
  if (!podeEditar) return nota.visibilidade === 'equipe' ? '👥 Registro da equipe' : '';
  if (!nota.id) return '📝 Ainda não salva';
  return nota.visibilidade === 'equipe' ? '💾 Salvo · visível para todos' : '💾 Salvo · só você vê';
}

function renderEditor() {
  document.getElementById('nota-no-selection').style.display = 'none';
  const editArea = document.getElementById('nota-edit-area');
  editArea.style.display = 'flex';

  const nota = state.notaAtual;
  const ehNova = !nota.id;
  const souAutor = ehNova || nota.usuario_id === state.profile.id;
  const podeEditar = souAutor || state.profile.is_admin;
  const tituloEscapado = (nota.titulo || '').replace(/"/g, '&quot;');

  editArea.innerHTML = `
    <div class="notas-editor-header">
      <input class="nota-title-input" id="nota-title-input" type="text" placeholder="Título da nota..." value="${tituloEscapado}" ${podeEditar ? '' : 'disabled'}>
      ${
        podeEditar && !ehNova
          ? `<button class="btn btn-ghost btn-sm" id="btn-deletar-nota" title="Excluir" style="color:var(--red-light);border-color:var(--red-dim)">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
        </button>`
          : ''
      }
    </div>
    <div class="notas-editor-body">
      <textarea class="nota-textarea" id="nota-textarea" placeholder="Comece a escrever sua nota aqui...&#10;&#10;Use este espaço para registrar o que você acompanhou durante o dia, pontos de atenção, lembretes, etc." ${podeEditar ? '' : 'disabled'}>${nota.conteudo || ''}</textarea>
    </div>
    <div class="notas-editor-footer">
      <span class="nota-saved-label" id="nota-saved-label">${rotuloStatus(nota, podeEditar)}</span>
      <span id="nota-char-count" style="font-size:11px;color:var(--text3);font-weight:500;"></span>
    </div>
    ${
      podeEditar
        ? `<div class="notas-editor-actions">
      <button class="btn btn-primary btn-sm" id="btn-salvar-privada">Salvar para mim</button>
      <button class="btn btn-ghost btn-sm" id="btn-salvar-equipe" style="border-color:var(--purple);color:var(--purple)">Adicionar para todos</button>
    </div>`
        : `<div class="notas-editor-readonly-hint">Somente leitura — registro de ${nota.usuarios?.nome || 'outra pessoa'}. Só quem criou (ou admin) pode editar ou excluir.</div>`
    }
  `;

  atualizarCharCount();

  if (!podeEditar) return;

  const titleInput = document.getElementById('nota-title-input');
  const textarea = document.getElementById('nota-textarea');
  titleInput.addEventListener('input', aoDigitar);
  textarea.addEventListener('input', aoDigitar);
  document.getElementById('btn-salvar-privada').addEventListener('click', () => salvarAgora('privada'));
  document.getElementById('btn-salvar-equipe').addEventListener('click', () => salvarAgora('equipe'));
  if (!ehNova) {
    document.getElementById('btn-deletar-nota').addEventListener('click', deletarNotaAtual);
  }
}

function aoDigitar() {
  atualizarCharCount();
  const nota = state.notaAtual;
  // Nota ainda não salva (nunca clicou em nenhum dos dois botões) não
  // salva sozinha — precisa escolher "para mim" ou "para todos" primeiro.
  if (!nota || !nota.id) return;
  clearTimeout(autoSaveTimer);
  const label = document.getElementById('nota-saved-label');
  if (label) label.textContent = '✏️ Editando...';
  autoSaveTimer = setTimeout(() => salvarAgora(nota.visibilidade), 800);
}

async function salvarAgora(visibilidade) {
  const nota = state.notaAtual;
  if (!nota) return;
  clearTimeout(autoSaveTimer);
  const titulo = document.getElementById('nota-title-input').value;
  const conteudo = document.getElementById('nota-textarea').value;
  const label = document.getElementById('nota-saved-label');
  if (label) label.textContent = '💾 Salvando...';

  try {
    let salva;
    if (!nota.id) {
      salva = await criarNota({ titulo, conteudo, visibilidade, usuario_id: state.profile.id });
      state.notas.unshift(salva);
    } else {
      salva = await atualizarNota(nota.id, { titulo, conteudo, visibilidade });
      const idx = state.notas.findIndex((n) => n.id === salva.id);
      if (idx >= 0) state.notas[idx] = salva;
    }
    state.notaAtual = salva;
    renderEditor();
    renderNotasList();
  } catch (e) {
    if (label) label.textContent = '⚠️ Erro ao salvar: ' + (e.message || '');
  }
}

function atualizarCharCount() {
  const el = document.getElementById('nota-textarea');
  const out = document.getElementById('nota-char-count');
  if (!el || !out) return;
  const val = el.value;
  const words = val.trim().split(/\s+/).filter(Boolean).length;
  out.textContent = val ? `${words} palavra${words !== 1 ? 's' : ''}` : '';
}

async function deletarNotaAtual() {
  const nota = state.notaAtual;
  if (!nota || !nota.id) return;
  if (!confirm('Excluir esta nota? Esta ação não pode ser desfeita.')) return;
  try {
    await removerNota(nota.id);
    state.notas = state.notas.filter((n) => n.id !== nota.id);
    state.notaAtual = null;
    document.getElementById('nota-no-selection').style.display = 'flex';
    document.getElementById('nota-edit-area').style.display = 'none';
    renderNotasList();
  } catch (e) {
    alert('Erro ao excluir: ' + (e.message || ''));
  }
}
