// Chrome persistente da aplicação autenticada: header, avatar do usuário,
// abas principais e os painéis de conteúdo + modal de detalhes.
// Renderizado uma única vez; a troca de aba é feita pelo router alternando
// a classe "active" nos elementos já existentes (sem recriar o DOM).
//
// A lista de abas não é mais fixa aqui — quem decide quais abas aparecem é
// state.tabsDisponiveis() (regra de permissão), e é recebida via o
// parâmetro "tabs" de mountAppShell. Guardamos os ids numa variável de
// módulo (TAB_IDS) só pra setActiveTab saber quais elementos existem.
//
// A barra de abas tem duas seções visuais: as abas principais (à esquerda)
// e a aba "config" isolada numa seção própria à direita, separada por uma
// divisória — ela não entra mais na fileira de abas comuns, e o botão de
// engrenagem que antes ficava solto no header foi incorporado aqui.
let TAB_IDS = [];

// Ícones de linha (SVG) no lugar dos emojis que cada aba usava antes.
const ICONS = {
  handover:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><rect x="8" y="2" width="8" height="4" rx="1" ry="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><line x1="9" y1="12" x2="15" y2="12"/><line x1="9" y1="16" x2="13" y2="16"/></svg>',
  view:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
  notas:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
  painel:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="15" height="15"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  config:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="15" height="15"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
};

export function mountAppShell({ onTab, onTrocar, onSair, tabs }) {
  TAB_IDS = tabs.map((t) => t.id);
  const principais = tabs.filter((t) => t.id !== 'config');
  const config = tabs.find((t) => t.id === 'config');
  const root = document.getElementById('app');
  root.innerHTML = `
    <header>
      <div class="logo">
        <img src="/logo-porto-vale-full.png" class="logo-img" id="header-logo-img" alt="Porto Vale Consórcio">
        <span class="logo-gre">GRE</span>
        <span class="logo-divider"></span>
        <span class="logo-badge">INTELIGÊNCIA COMERCIAL</span>
        <span class="logo-text">Handover Diário</span>
        <span class="logo-date" id="header-date"></span>
      </div>
      <div class="header-right">
        <div class="user-pill" id="user-pill">
          <div class="user-avatar" id="user-avatar"></div>
          <div>
            <div class="user-name" id="user-name-display"></div>
            <div class="user-turno" id="user-turno-display"></div>
          </div>
        </div>
        <button class="btn btn-ghost btn-sm" id="btn-trocar" title="Trocar usuário" style="gap:5px;">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><polyline points="16 11 18 13 22 9"/></svg>
          Trocar
        </button>
        <button class="btn btn-ghost btn-sm" id="btn-sair" title="Sair" style="color:#ffe1e1;border-color:rgba(255,255,255,.4);">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="14" height="14"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>
          Sair
        </button>
      </div>
    </header>

    <div class="main-tabs">
      <div class="main-tabs-primary">
        ${principais.map((t, i) => `<button class="main-tab ${i === 0 ? 'active' : ''}" id="tab-${t.id}" data-tab="${t.id}">${ICONS[t.id] || ''}<span>${t.label}</span></button>`).join('')}
      </div>
      ${
        config
          ? `<div class="main-tabs-secondary">
        <span class="main-tabs-divider"></span>
        <button class="main-tab main-tab-settings" id="tab-${config.id}" data-tab="${config.id}" title="${config.label}">
          ${ICONS.config}<span>${config.label}</span>
        </button>
      </div>`
          : ''
      }
    </div>

    <main>
      ${tabs.map((t, i) => `<div class="panel ${i === 0 ? 'active' : ''}" id="panel-${t.id}"></div>`).join('')}
    </main>

    <div class="modal-bg" id="modal">
      <div class="modal" id="modal-inner"></div>
    </div>`;

  document.getElementById('header-logo-img').addEventListener('error', (e) => {
    e.target.style.display = 'none';
  });

  document.querySelectorAll('.main-tab').forEach((btn) => {
    btn.addEventListener('click', () => onTab(btn.dataset.tab));
  });
  document.getElementById('btn-trocar').addEventListener('click', onTrocar);
  document.getElementById('btn-sair').addEventListener('click', onSair);

  document.getElementById('modal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });

  setDateDisplay();
}

export function setDateDisplay() {
  document.getElementById('header-date').textContent = new Date().toLocaleDateString('pt-BR');
}

export function updateHeaderUser(profile) {
  if (!profile) return;
  const avatar = document.getElementById('user-avatar');
  avatar.textContent = profile.iniciais;
  avatar.style.background = profile.cor + '22';
  avatar.style.color = profile.cor;
  document.getElementById('user-name-display').textContent = profile.nome;
  document.getElementById('user-turno-display').textContent = profile.turno || '—';
}

export function setActiveTab(tabId) {
  TAB_IDS.forEach((t) => {
    document.getElementById('tab-' + t)?.classList.toggle('active', t === tabId);
    document.getElementById('panel-' + t)?.classList.toggle('active', t === tabId);
  });
}

export function openModal(html) {
  document.getElementById('modal-inner').innerHTML = html;
  document.getElementById('modal').classList.add('open');
}

export function closeModal() {
  document.getElementById('modal').classList.remove('open');
}
