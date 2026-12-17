const API = (() => {
  function token() { return localStorage.getItem('sri_token'); }

  async function req(method, path, body) {
    const headers = { 'Content-Type': 'application/json' };
    const t = token();
    if (t) headers['Authorization'] = 'Bearer ' + t;
    const res = await fetch(path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    let data = {};
    try { data = await res.json(); } catch (e) { /* sem corpo */ }
    if (!res.ok) {
      throw new Error(data.erro || `Erro ${res.status}`);
    }
    return data;
  }

  return {
    registo: (nome, email, senha) => req('POST', '/api/registo', { nome, email, senha }),
    login: (email, senha) => req('POST', '/api/login', { email, senha }),
    logout: () => req('POST', '/api/logout'),
    eu: () => req('GET', '/api/eu'),

    listarVagas: () => req('GET', '/api/vagas'),
    criarVaga: (v) => req('POST', '/api/vagas', v),
    editarVaga: (id, v) => req('PUT', `/api/vagas/${id}`, v),
    eliminarVaga: (id) => req('DELETE', `/api/vagas/${id}`),

    candidatar: (vagaId) => req('POST', '/api/candidaturas', { vagaId }),
    minhasCandidaturas: () => req('GET', '/api/candidaturas/minhas'),
    todasCandidaturas: (vagaId) => req('GET', '/api/candidaturas' + (vagaId ? `?vagaId=${vagaId}` : '')),
    mudarEstado: (id, estado) => req('PUT', `/api/candidaturas/${id}/estado`, { estado }),

    setToken: (t) => localStorage.setItem('sri_token', t),
    clearToken: () => localStorage.removeItem('sri_token'),
    temToken: () => !!token(),
  };
})();

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[c]));
}

function formatarData(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function badgeEstado(estado) {
  const map = { 'Em análise': 'analise', 'Aprovado': 'aprovado', 'Rejeitado': 'rejeitado' };
  const cls = map[estado] || 'analise';
  return `<span class="badge ${cls}">${escapeHtml(estado)}</span>`;
}
