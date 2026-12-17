const crypto = require('crypto');
const { readTable, writeTable } = require('./db');

function hashPassword(senha, salt) {
  salt = salt || crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(senha, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(senha, salt, hash) {
  const check = crypto.scryptSync(senha, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(check, 'hex'), Buffer.from(hash, 'hex'));
}

function createToken(userId, role) {
  const token = crypto.randomBytes(24).toString('hex');
  const tokens = readTable('tokens');
  tokens.push({ token, userId, role, criadoEm: new Date().toISOString() });
  writeTable('tokens', tokens);
  return token;
}

function getSession(token) {
  if (!token) return null;
  const tokens = readTable('tokens');
  return tokens.find(t => t.token === token) || null;
}

function destroyToken(token) {
  const tokens = readTable('tokens').filter(t => t.token !== token);
  writeTable('tokens', tokens);
}

function tokenFromRequest(req) {
  const header = req.headers['authorization'] || '';
  const parts = header.split(' ');
  if (parts.length === 2 && parts[0] === 'Bearer') return parts[1];
  return null;
}

module.exports = {
  hashPassword, verifyPassword, createToken, getSession, destroyToken, tokenFromRequest
};
