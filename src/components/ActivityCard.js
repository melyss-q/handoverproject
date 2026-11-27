import { state, diretoriasVisiveisParaMim } from '../state/appState.js';
import { badgeFor, classeFor } from './StatusBadge.js';
import { renderMultiSelect, updateMultiSelect, installMultiSelectDelegation } from './MultiSelect.js';

installMultiSelectDelegation();

function nomesDiretorias(diretorias) {
  return diretorias.map((d) => d.nome);
}

function equipesDeDiretorias(diretorias, nomesSelecionados) {
  return diretorias
    .filter((d) => nomesSelecionados.includes(d.nome))
    .flatMap((d) => (d.equipes || []).map((e) => e.nome));
}

// atividade.horario_limite vem do banco como "HH:MM:SS" (coluna `time`) ou
// null quando a atividade não tem prazo. Só é considerada atrasada se
// ainda não foi marcada como Concluído.
function estaAtrasada(atividade, status) {
  if (!atividade.horario_limite || status === 'Concluído') return false;
  const [h, m] = atividade.horario_limite.split(':').map(Number);
  const limite = new Date();
  limite.setHours(h, m, 0, 0);
  return new Date() > limite;
}

function formatarHora(horarioStr) {
  return (horarioStr || '').slice(0, 5); // "14:00:00" -> "14:00"
}

// atividade = { id, nome, tipo } vindo de state.atividades (banco). O card
// não guarda mais estado próprio de expandir/colapsar — fica sempre aberto
// (pedido da Melyssa: cards não devem exigir clique pra ver o conteúdo).
export function renderActivityCard(atividade, dados, onFieldChange) {
  const sid = atividade.id;
  // "dados" deve ser a MESMA referência de objeto guardada em
  // state.formData[atividade.id] (nunca uma cópia) — os callbacks abaixo
  // mutam esse objeto diretamente, como fazia o app original.
  const d = dados;
  const st = d.status || 'Não iniciada';
  const execReadonly = st === 'Concluído' ? 'readonly' : '';
  const execVal = d.executado || (st === 'Concluído' ? 'Atividade concluída.' : '');
  const pendVisible = st === 'Com pendência' ? 'visible' : '';
  const selDirs = d.diretorias || [];
  const selEquipes = d.equipes || [];
  const diretorias = diretoriasVisiveisParaMim();
  const equipesDisp = equipesDeDiretorias(diretorias, selDirs);

  const msDirId = `ms_dir_${sid}`;
  const msEqId = `ms_eq_${sid}`;
  const dirHtml = renderMultiSelect(msDirId, nomesDiretorias(diretorias), selDirs, (vals) => {
    const filtradas = refreshEquipeOptions(sid, vals, d.equipes || []);
    onFieldChange(atividade.id, 'diretorias', vals);
    onFieldChange(atividade.id, 'equipes', filtradas);
  });
  const eqHtml = renderMultiSelect(msEqId, equipesDisp, selEquipes, (vals) => {
    onFieldChange(atividade.id, 'equipes', vals);
  });

  const atrasada = estaAtrasada(atividade, st);

  return `
  <div class="ativ-card ${classeFor(st)} ${atrasada ? 'ativ-atrasada' : ''}" id="card-${sid}" data-ativ-id="${sid}">
    <div class="ativ-header">
      <div>
        <div class="ativ-name">${escapeHtml(atividade.nome)}</div>
        ${
          atividade.horario_limite
            ? `<div class="ativ-meta ${atrasada ? 'ativ-meta-atrasada' : ''}" id="ativ-meta-${sid}">${
                atrasada
                  ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="11" height="11"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Atrasada — prazo era ${formatarHora(atividade.horario_limite)}`
                  : `Prazo: ${formatarHora(atividade.horario_limite)}`
              }</div>`
            : ''
        }
      </div>
      ${badgeFor(st)}
    </div>
    <div class="ativ-body">
      <div class="ativ-form">

        <div class="fg">
          <label>Status *</label>
          <div class="status-sel">
            <div class="status-opt">
              <input type="radio" name="st_${sid}" id="st_c_${sid}" value="Concluído" ${st === 'Concluído' ? 'checked' : ''} data-action="status-change">
              <label for="st_c_${sid}" class="lc">✅ Concluído</label>
            </div>
            <div class="status-opt">
              <input type="radio" name="st_${sid}" id="st_p_${sid}" value="Com pendência" ${st === 'Com pendência' ? 'checked' : ''} data-action="status-change">
              <label for="st_p_${sid}" class="la">⏳ Com pendência</label>
            </div>
            <div class="status-opt">
              <input type="radio" name="st_${sid}" id="st_b_${sid}" value="Bloqueado" ${st === 'Bloqueado' ? 'checked' : ''} data-action="status-change">
              <label for="st_b_${sid}" class="lb">🚨 Bloqueado</label>
            </div>
          </div>
        </div>

        <div class="fg-row">
          <div class="fg">
            <label>Diretoria</label>
            ${dirHtml}
          </div>
          <div class="fg" id="fg_eq_${sid}">
            <label>Equipe</label>
            ${eqHtml}
          </div>
        </div>

        <div class="fg">
          <label>✅ O que foi executado</label>
          <textarea data-field="executado" ${execReadonly} placeholder="Descreva o que foi feito...">${escapeHtml(execVal)}</textarea>
        </div>

        <div class="fg fg-pendentes ${pendVisible}" id="fg_pend_${sid}">
          <label>👥 Pessoas com pendências</label>
          <input type="text" data-field="pessoasPendentes" value="${escapeAttr(d.pessoasPendentes || '')}" placeholder="Ex: João Silva, Maria Oliveira...">
        </div>

        <div class="fg-row">
          <div class="fg">
            <label>⏳ O que ficou pendente</label>
            <textarea data-field="pendente" placeholder="Liste o que precisa ser retomado...">${escapeHtml(d.pendente || '')}</textarea>
          </div>
          <div class="fg">
            <label>🚨 Impedimentos</label>
            <textarea data-field="impedimento" placeholder="Riscos ou bloqueios...">${escapeHtml(d.impedimento || '')}</textarea>
          </div>
        </div>

        <div class="fg">
          <label>💬 Observações</label>
          <textarea data-field="obs" placeholder="Contexto adicional...">${escapeHtml(d.obs || '')}</textarea>
        </div>

      </div>
    </div>
  </div>`;
}

export function updateCardStatusUI(sid, status) {
  const card = document.getElementById('card-' + sid);
  if (!card) return;
  card.className = card.className.replace(/status-\S+/g, '').trim();
  card.classList.add(classeFor(status));
  const header = card.querySelector('.ativ-header');
  const oldBadge = header?.querySelector('.badge');
  if (oldBadge) oldBadge.outerHTML = badgeFor(status);

  // Reflete imediatamente se a atividade deixou (ou não) de estar
  // atrasada ao trocar o status — sem isso, marcar como Concluído só
  // tiraria a etiqueta "Atrasada" depois de um re-render completo.
  const atividade = state.atividades.find((a) => a.id === sid);
  if (atividade?.horario_limite) {
    const atrasada = estaAtrasada(atividade, status);
    card.classList.toggle('ativ-atrasada', atrasada);
    const meta = document.getElementById('ativ-meta-' + sid);
    if (meta) {
      meta.classList.toggle('ativ-meta-atrasada', atrasada);
      meta.innerHTML = atrasada
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="11" height="11"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg> Atrasada — prazo era ${formatarHora(atividade.horario_limite)}`
        : `Prazo: ${formatarHora(atividade.horario_limite)}`;
    }
  }
}

// Ao trocar a diretoria selecionada, atualiza as opções do multiselect de
// equipe (mantendo só equipes válidas para as diretorias marcadas).
export function refreshEquipeOptions(sid, diretoriasSelecionadas, equipesSelecionadasAtuais) {
  const diretorias = diretoriasVisiveisParaMim();
  const equipesValidas = equipesDeDiretorias(diretorias, diretoriasSelecionadas);
  const equipesFiltradas = equipesSelecionadasAtuais.filter((e) => equipesValidas.includes(e));
  updateMultiSelect(`ms_eq_${sid}`, equipesValidas, equipesFiltradas);
  return equipesFiltradas;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function escapeAttr(s) {
  return escapeHtml(s);
}
