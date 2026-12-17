const http = require('http');
const fs = require('fs');
const path = require('path');
const url = require('url');

const { readTable, writeTable, nextId } = require('./db');
const auth = require('./auth');

const PORT = process.env.PORT || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

function sendJSON(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
  });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      if (chunks.length === 0) return resolve({});
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf-8')));
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function requireAuth(req, res, rolesPermitidos) {
  const token = auth.tokenFromRequest(req);
  const session = auth.getSession(token);
  if (!session) {
    sendJSON(res, 401, { erro: 'Não autenticado. Faça login novamente.' });
    return null;
  }
  if (rolesPermitidos && !rolesPermitidos.includes(session.role)) {
    sendJSON(res, 403, { erro: 'Sem permissão para esta acção.' });
    return null;
  }
  return session;
}

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
};

function serveStatic(req, res, pathname) {
  let filePath = pathname === '/' ? '/index.html' : pathname;
  filePath = path.join(PUBLIC_DIR, filePath);
  if (!filePath.startsWith(PUBLIC_DIR)) {
    res.writeHead(403); return res.end('Proibido');
  }
  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      return res.end('Não encontrado');
    }
    const ext = path.extname(filePath);
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
    res.end(data);
  });
}

async function handleApi(req, res, pathname, query) {
  if (pathname === '/api/registo' && req.method === 'POST') {
    const { nome, email, senha } = await readBody(req);
    if (!nome || !email || !senha) {
      return sendJSON(res, 400, { erro: 'Nome, email e senha são obrigatórios.' });
    }
    const users = readTable('users');
    if (users.find(u => u.email.toLowerCase() === email.toLowerCase())) {
      return sendJSON(res, 409, { erro: 'Já existe uma conta com este email.' });
    }
    const { salt, hash } = auth.hashPassword(senha);
    const novo = {
      id: nextId(users), nome, email, salt, hash,
      role: 'candidato', criadoEm: new Date().toISOString(),
    };
    users.push(novo);
    writeTable('users', users);
    return sendJSON(res, 201, { mensagem: 'Conta criada com sucesso. Pode agora entrar.' });
  }

  if (pathname === '/api/login' && req.method === 'POST') {
    const { email, senha } = await readBody(req);
    const users = readTable('users');
    const user = users.find(u => u.email.toLowerCase() === (email || '').toLowerCase());
    if (!user || !auth.verifyPassword(senha || '', user.salt, user.hash)) {
      return sendJSON(res, 401, { erro: 'Email ou senha incorrectos.' });
    }
    const token = auth.createToken(user.id, user.role);
    return sendJSON(res, 200, { token, role: user.role, nome: user.nome, userId: user.id });
  }

  if (pathname === '/api/logout' && req.method === 'POST') {
    const token = auth.tokenFromRequest(req);
    if (token) auth.destroyToken(token);
    return sendJSON(res, 200, { mensagem: 'Sessão terminada.' });
  }

  if (pathname === '/api/vagas' && req.method === 'GET') {
    const session = requireAuth(req, res, ['candidato', 'admin']);
    if (!session) return;
    const vagas = readTable('vagas');
    return sendJSON(res, 200, vagas);
  }

  if (pathname === '/api/vagas' && req.method === 'POST') {
    const session = requireAuth(req, res, ['admin']);
    if (!session) return;
    const { titulo, descricao, requisitos, categoria, prazo } = await readBody(req);
    if (!titulo || !descricao || !prazo) {
      return sendJSON(res, 400, { erro: 'Título, descrição e prazo são obrigatórios.' });
    }
    const vagas = readTable('vagas');
    const nova = {
      id: nextId(vagas), titulo, descricao,
      requisitos: requisitos || '', categoria: categoria || 'Geral',
      prazo, estado: 'Aberta', criadoEm: new Date().toISOString(),
    };
    vagas.push(nova);
    writeTable('vagas', vagas);
    return sendJSON(res, 201, nova);
  }

  const vagaMatch = pathname.match(/^\/api\/vagas\/(\d+)$/);
  if (vagaMatch && (req.method === 'PUT' || req.method === 'DELETE')) {
    const session = requireAuth(req, res, ['admin']);
    if (!session) return;
    const id = Number(vagaMatch[1]);
    let vagas = readTable('vagas');
    const idx = vagas.findIndex(v => v.id === id);
    if (idx === -1) return sendJSON(res, 404, { erro: 'Vaga não encontrada.' });

    if (req.method === 'DELETE') {
      vagas = vagas.filter(v => v.id !== id);
      writeTable('vagas', vagas);
      return sendJSON(res, 200, { mensagem: 'Vaga eliminada.' });
    }
    const corpo = await readBody(req);
    vagas[idx] = { ...vagas[idx], ...corpo, id };
    writeTable('vagas', vagas);
    return sendJSON(res, 200, vagas[idx]);
  }

  if (pathname === '/api/candidaturas' && req.method === 'POST') {
    const session = requireAuth(req, res, ['candidato']);
    if (!session) return;
    const { vagaId } = await readBody(req);
    const vagas = readTable('vagas');
    const vaga = vagas.find(v => v.id === Number(vagaId));
    if (!vaga) return sendJSON(res, 404, { erro: 'Vaga não encontrada.' });

    const candidaturas = readTable('candidaturas');
    const jaExiste = candidaturas.find(
      c => c.vagaId === vaga.id && c.candidatoId === session.userId
    );
    if (jaExiste) {
      return sendJSON(res, 409, { erro: 'Já se candidatou a esta vaga.' });
    }
    const users = readTable('users');
    const candidato = users.find(u => u.id === session.userId);
    const nova = {
      id: nextId(candidaturas),
      vagaId: vaga.id,
      vagaTitulo: vaga.titulo,
      candidatoId: session.userId,
      candidatoNome: candidato ? candidato.nome : '—',
      candidatoEmail: candidato ? candidato.email : '—',
      estado: 'Em análise',
      submetidoEm: new Date().toISOString(),
    };
    candidaturas.push(nova);
    writeTable('candidaturas', candidaturas);
    return sendJSON(res, 201, nova);
  }

  if (pathname === '/api/candidaturas/minhas' && req.method === 'GET') {
    const session = requireAuth(req, res, ['candidato']);
    if (!session) return;
    const candidaturas = readTable('candidaturas').filter(c => c.candidatoId === session.userId);
    return sendJSON(res, 200, candidaturas);
  }

  if (pathname === '/api/candidaturas' && req.method === 'GET') {
    const session = requireAuth(req, res, ['admin']);
    if (!session) return;
    let candidaturas = readTable('candidaturas');
    if (query.vagaId) {
      candidaturas = candidaturas.filter(c => c.vagaId === Number(query.vagaId));
    }
    return sendJSON(res, 200, candidaturas);
  }

  const estadoMatch = pathname.match(/^\/api\/candidaturas\/(\d+)\/estado$/);
  if (estadoMatch && req.method === 'PUT') {
    const session = requireAuth(req, res, ['admin']);
    if (!session) return;
    const id = Number(estadoMatch[1]);
    const { estado } = await readBody(req);
    const validos = ['Em análise', 'Aprovado', 'Rejeitado'];
    if (!validos.includes(estado)) {
      return sendJSON(res, 400, { erro: 'Estado inválido.' });
    }
    const candidaturas = readTable('candidaturas');
    const idx = candidaturas.findIndex(c => c.id === id);
    if (idx === -1) return sendJSON(res, 404, { erro: 'Candidatura não encontrada.' });
    candidaturas[idx].estado = estado;
    writeTable('candidaturas', candidaturas);
    return sendJSON(res, 200, candidaturas[idx]);
  }

  if (pathname === '/api/eu' && req.method === 'GET') {
    const session = requireAuth(req, res, ['candidato', 'admin']);
    if (!session) return;
    const users = readTable('users');
    const user = users.find(u => u.id === session.userId);
    return sendJSON(res, 200, { nome: user ? user.nome : '—', role: session.role, userId: session.userId });
  }

  sendJSON(res, 404, { erro: 'Rota da API não encontrada.' });
}

const server = http.createServer(async (req, res) => {
  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;

  if (pathname.startsWith('/api/')) {
    try {
      await handleApi(req, res, pathname, parsed.query);
    } catch (e) {
      console.error(e);
      sendJSON(res, 500, { erro: 'Erro interno do servidor.' });
    }
    return;
  }
  serveStatic(req, res, pathname);
});

server.listen(PORT, () => {
  console.log(`SRI a correr em http://localhost:${PORT}`);
  console.log(`Admin de exemplo -> email: admin@sri.ao   senha: admin123`);
  console.log(`Candidato de exemplo -> email: candidato@exemplo.ao   senha: candidato123`);
});
