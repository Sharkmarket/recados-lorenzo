// Página privada dos papais
import { CONFIG } from './config.js';
import { DEMO, fb } from './firebase.js';

const $ = id => document.getElementById(id);
const BEBE = `${CONFIG.artigo} ${CONFIG.bebe}`;
document.querySelectorAll('[data-bebe]').forEach(e => (e.textContent = BEBE));

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const NOMES = { texto: 'Escrito', video: 'Vídeo', audio: 'Áudio', foto: 'Foto' };
const PLURAL = { todos: 'Todos', texto: 'Escritos', video: 'Vídeos', audio: 'Áudios', foto: 'Fotos' };
const dataHora = d => d ? d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : 'agora';

let recados = [], filtro = 'todos', ctx = null;
const urls = new Map();

/* ---------- login ---------- */
async function iniciar() {
  if (DEMO) return entrarDemo();
  ctx = await fb(true);
  ctx.au.onAuthStateChanged(ctx.auth, u => (u ? abrirLista() : mostrarLogin()));
}

function mostrarLogin() {
  $('telaRecados').hidden = true;
  $('telaLogin').hidden = false;
}

$('formLogin').addEventListener('submit', async e => {
  e.preventDefault();
  const err = $('erroLogin'); err.hidden = true;
  $('btnEntrar').disabled = true;
  try {
    await ctx.au.signInWithEmailAndPassword(ctx.auth, $('email').value.trim(), $('senha').value);
  } catch {
    err.textContent = 'E-mail ou senha incorretos.'; err.hidden = false;
  } finally { $('btnEntrar').disabled = false; }
});

$('sair').addEventListener('click', () => (DEMO ? location.reload() : ctx.au.signOut(ctx.auth)));

/* ---------- lista ---------- */
function abrirLista() {
  $('telaLogin').hidden = true;
  $('telaRecados').hidden = false;
  const { fs, db } = ctx;
  const q = fs.query(fs.collection(db, 'recados'), fs.orderBy('criadoEm', 'desc'));
  fs.onSnapshot(q, snap => {
    recados = snap.docs.map(d => ({ id: d.id, ...d.data(), data: d.data().criadoEm?.toDate?.() }));
    desenhar();
  }, e => {
    console.error(e);
    $('erroLista').textContent = e.code === 'permission-denied'
      ? 'Esta conta não tem acesso. Confira se o UID dela está nas regras do Firestore e do Storage (veja o LEIA-ME).'
      : 'Não foi possível carregar os recados.';
    $('erroLista').hidden = false;
  });
}

function desenhar() {
  const cont = { todos: recados.length, texto: 0, video: 0, audio: 0, foto: 0 };
  recados.forEach(r => cont[r.tipo]++);
  $('resumo').textContent = recados.length === 1 ? '1 recado recebido' : `${recados.length} recados recebidos`;
  $('contas').innerHTML = ['texto', 'video', 'audio', 'foto']
    .map(t => `<div class="conta"><b>${cont[t]}</b><span>${PLURAL[t]}</span></div>`).join('');
  $('filtros').innerHTML = Object.keys(PLURAL)
    .map(t => `<button type="button" class="chip" data-f="${t}" aria-pressed="${t === filtro}">${PLURAL[t]} (${cont[t]})</button>`).join('');

  const lista = recados.filter(r => filtro === 'todos' || r.tipo === filtro);
  $('grade').innerHTML = lista.length ? lista.map(cartao).join('') : '<p class="vazio">Nenhum recado aqui ainda.</p>';
  lista.forEach(r => r.midia && carregarMidia(r));
}

function cartao(r) {
  let midia = '';
  if (r.midia) {
    if (r.tipo === 'video') midia = `<video controls playsinline preload="metadata" data-m="${esc(r.id)}"></video>`;
    if (r.tipo === 'audio') midia = `<audio controls preload="metadata" data-m="${esc(r.id)}"></audio>`;
    if (r.tipo === 'foto') midia = `<img alt="Foto de ${esc(r.nome)}" data-m="${esc(r.id)}">`;
  } else if (r.tipo !== 'texto') {
    midia = `<p style="color:var(--mut)">(${NOMES[r.tipo].toLowerCase()} de exemplo)</p>`;
  }
  return `<article class="recado">
    <header><div><h3>${esc(r.nome)}</h3>${r.parentesco ? `<div class="quem">${esc(r.parentesco)}</div>` : ''}</div>
      <span class="etq">${NOMES[r.tipo] || ''}</span></header>
    ${midia}
    ${r.texto ? `<p>${esc(r.texto)}</p>` : ''}
    <div class="rodape"><span>${esc(dataHora(r.data))}</span>
      <span class="acts">${r.midia ? `<a class="mini" data-baixar="${esc(r.id)}" target="_blank" rel="noopener">Abrir</a>` : ''}
      <button type="button" class="mini perigo" data-apagar="${esc(r.id)}">Excluir</button></span></div>
  </article>`;
}

async function carregarMidia(r) {
  try {
    if (!urls.has(r.id)) urls.set(r.id, await ctx.st.getDownloadURL(ctx.st.ref(ctx.storage, r.midia)));
    const u = urls.get(r.id);
    document.querySelector(`[data-m="${CSS.escape(r.id)}"]`)?.setAttribute('src', u);
    document.querySelector(`[data-baixar="${CSS.escape(r.id)}"]`)?.setAttribute('href', u);
  } catch (e) { console.warn('Mídia', r.id, e); }
}

$('filtros').addEventListener('click', e => {
  const b = e.target.closest('[data-f]'); if (!b) return;
  filtro = b.dataset.f; desenhar();
});

/* excluir: toque duas vezes para confirmar */
$('grade').addEventListener('click', async e => {
  const b = e.target.closest('[data-apagar]'); if (!b) return;
  if (!b.dataset.confirmar) {
    b.dataset.confirmar = '1'; b.textContent = 'Confirmar exclusão';
    setTimeout(() => { if (b.isConnected) { delete b.dataset.confirmar; b.textContent = 'Excluir'; } }, 4000);
    return;
  }
  const r = recados.find(x => x.id === b.dataset.apagar);
  if (DEMO) { recados = recados.filter(x => x !== r); return desenhar(); }
  b.disabled = true;
  try {
    if (r.midia) await ctx.st.deleteObject(ctx.st.ref(ctx.storage, r.midia)).catch(() => {});
    await ctx.fs.deleteDoc(ctx.fs.doc(ctx.db, 'recados', r.id));
  } catch (err) { console.error(err); b.disabled = false; b.textContent = 'Erro, tente de novo'; }
});

/* exportar todos os textos num arquivo .txt */
$('exportar').addEventListener('click', async () => {
  const linhas = [`RECADOS PARA ${BEBE.toUpperCase()}`, ''];
  for (const r of [...recados].reverse()) {
    let link = '';
    if (r.midia && !DEMO) { await carregarMidia(r); link = urls.get(r.id) || ''; }
    linhas.push('—'.repeat(30),
      `${r.nome}${r.parentesco ? ' (' + r.parentesco + ')' : ''} · ${NOMES[r.tipo]} · ${dataHora(r.data)}`,
      r.texto || '', link ? `Arquivo: ${link}` : '', '');
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([linhas.join('\n')], { type: 'text/plain;charset=utf-8' }));
    a.download = `recados-${CONFIG.bebe.toLowerCase()}.txt`;
    a.click();
  } catch (e) { console.warn(e); }
});

/* ---------- demonstração ---------- */
function entrarDemo() {
  $('telaRecados').hidden = false;
  $('avisoDemo').hidden = false;
  const agora = Date.now();
  recados = [
    { id: 'd1', nome: 'Vovó Lúcia', parentesco: 'Avó', tipo: 'texto', texto: 'Meu netinho, você já é muito amado antes mesmo de chegar. Que a sua vida seja leve, cheia de abraços e de gente boa por perto.', data: new Date(agora - 36e5) },
    { id: 'd2', nome: 'Rafael', parentesco: 'Amigo do casal', tipo: 'video', texto: '', data: new Date(agora - 27e5) },
    { id: 'd3', nome: 'Tia Carol', parentesco: 'Tia', tipo: 'foto', texto: 'Um conselho para a vida: ria alto e não tenha medo de errar. A tia vai estar sempre aqui.', data: new Date(agora - 18e5) },
    { id: 'd4', nome: 'Marina', parentesco: 'Amiga do casal', tipo: 'audio', texto: '', data: new Date(agora - 9e5) }
  ].sort((a, b) => b.data - a.data);
  desenhar();
}

iniciar();
