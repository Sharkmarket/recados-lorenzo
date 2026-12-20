// Página dos convidados
import { CONFIG } from './config.js';
import { DEMO, enviarRecado } from './firebase.js';

const $ = id => document.getElementById(id);
const MAX = CONFIG.maxSegundos;
const BEBE = `${CONFIG.artigo} ${CONFIG.bebe}`;
const LIMITE_MB = 150;

document.querySelectorAll('[data-bebe]').forEach(e => (e.textContent = BEBE));
document.querySelectorAll('[data-pequeno]').forEach(e => (e.textContent = CONFIG.pequeno || 'pequeno(a)'));
document.querySelectorAll('[data-max]').forEach(e => (e.textContent = MAX));
document.title = `Deixe seu recado para ${BEBE}`;
if (DEMO) $('demoAviso').hidden = false;

const PARENTESCOS = ['Avó', 'Avô', 'Tia', 'Tio', 'Prima', 'Primo', 'Amiga do casal', 'Amigo do casal', 'Outro'];
const IDEIAS = [
  ['Um desejo', 'Eu desejo para você '],
  ['Quando crescer', 'Quando você crescer, saiba que '],
  ['Um conselho', 'Um conselho para a vida: '],
  ['Para os papais', 'Papais, uma dica de quem já passou por isso: '],
  ['Mal posso esperar', 'Mal posso esperar para ']
];

const estado = { parentesco: '', tipo: '', foto: null };

/* ---------- 1. quem é você ---------- */
$('parentescos').innerHTML = PARENTESCOS.map(p =>
  `<button type="button" class="chip" aria-pressed="false" data-p="${p}">${p}</button>`).join('');
$('parentescos').addEventListener('click', e => {
  const b = e.target.closest('.chip'); if (!b) return;
  const ja = b.getAttribute('aria-pressed') === 'true';
  $('parentescos').querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', 'false'));
  estado.parentesco = ja ? '' : b.dataset.p;
  if (!ja) b.setAttribute('aria-pressed', 'true');
  $('outro').hidden = estado.parentesco !== 'Outro';
  if (!$('outro').hidden) $('outro').focus();
});

/* ---------- ideias para o texto ---------- */
$('ideias').innerHTML = IDEIAS.map(([r, t]) => `<button type="button" data-t="${t}">${r}</button>`).join('');
$('ideias').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  const ta = $('texto');
  ta.value = (ta.value.trim() ? ta.value.trimEnd() + '\n\n' : '') + b.dataset.t;
  ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length);
});

/* ---------- gravador (vídeo e áudio) ---------- */
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

function escolherMime(tipo) {
  const op = tipo === 'video'
    ? ['video/mp4;codecs=avc1,mp4a', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
    : ['audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];
  return op.find(t => window.MediaRecorder?.isTypeSupported?.(t)) || '';
}

function duracao(arquivo, tipo) {
  return new Promise(ok => {
    const el = document.createElement(tipo);
    el.preload = 'metadata';
    el.onloadedmetadata = () => { ok(el.duration); URL.revokeObjectURL(el.src); };
    el.onerror = () => ok(NaN);
    el.src = URL.createObjectURL(arquivo);
  });
}

function criarGravador(tipo) {
  const raiz = $('p-' + tipo);
  const tela = raiz.querySelector('.tela');
  const midia = raiz.querySelector('.midia');
  const msg = raiz.querySelector('.tela-msg');
  const tempo = raiz.querySelector('.tempo');
  const barra = raiz.querySelector('.barra i');
  const acoes = raiz.querySelector('.acoes');
  const arquivoInput = raiz.querySelector('.alt input');
  const disp = tipo === 'video' ? 'câmera' : 'microfone';
  const suporta = !!(navigator.mediaDevices?.getUserMedia && window.MediaRecorder);

  let stream = null, rec = null, partes = [], blob = null, url = null, t0 = 0, relogio = null;
  let camera = 'user', fase = 'off';

  function desenhar() {
    const b = [];
    if (fase === 'off' && suporta) b.push(`<button type="button" class="btn" data-a="ligar">Ligar ${disp}</button>`);
    if (fase === 'pronto') {
      b.push(`<button type="button" class="btn rec" data-a="gravar">● Começar a gravar</button>`);
      if (tipo === 'video') b.push(`<button type="button" class="btn sec" data-a="virar">Virar câmera</button>`);
    }
    if (fase === 'gravando') b.push(`<button type="button" class="btn rec" data-a="parar">■ Parar</button>`);
    if (fase === 'gravado') b.push(`<button type="button" class="btn sec" data-a="refazer">Gravar de novo</button>`);
    acoes.innerHTML = b.join('');

    const textos = {
      off: suporta ? `Toque em “Ligar ${disp}” para começar` : 'Este navegador não grava por aqui. Use a opção logo abaixo.',
      pronto: tipo === 'video' ? `Tudo pronto! Você tem até ${fmt(MAX)}` : `Microfone pronto. Você tem até ${fmt(MAX)}`,
      gravando: tipo === 'video' ? '' : 'Gravando… pode falar',
      gravado: 'Ficou bom? Se quiser, grave de novo.'
    };
    msg.textContent = textos[fase];
    msg.hidden = !textos[fase];
    tempo.hidden = fase !== 'gravando';
    tela.classList.toggle('gravando', fase === 'gravando');
    if (tipo === 'audio') midia.hidden = fase !== 'gravado';
  }

  function soltarCamera() {
    stream?.getTracks().forEach(t => t.stop());
    stream = null;
  }

  async function ligar() {
    soltarCamera();
    try {
      stream = await navigator.mediaDevices.getUserMedia(tipo === 'video'
        ? { video: { facingMode: camera, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: { echoCancellation: true, noiseSuppression: true } }
        : { audio: { echoCancellation: true, noiseSuppression: true } });
      if (tipo === 'video') {
        midia.removeAttribute('src');
        midia.srcObject = stream; midia.muted = true; midia.controls = false;
        midia.classList.toggle('espelho', camera === 'user');
        midia.play().catch(() => {});
      }
      fase = 'pronto';
    } catch (e) {
      console.warn(e);
      fase = 'off';
      desenhar();
      msg.textContent = `Não conseguimos acessar o ${disp}. Permita o acesso no navegador ou use a opção logo abaixo.`;
      return;
    }
    desenhar();
  }

  function gravar() {
    partes = [];
    const mime = escolherMime(tipo);
    const opcoes = { audioBitsPerSecond: 96000 };
    if (mime) opcoes.mimeType = mime;
    if (tipo === 'video') opcoes.videoBitsPerSecond = 1500000;
    rec = new MediaRecorder(stream, opcoes);
    rec.ondataavailable = e => e.data.size && partes.push(e.data);
    rec.onstop = () => {
      const t = rec.mimeType || partes[0]?.type || `${tipo}/webm`;
      soltarCamera();
      usar(new Blob(partes, { type: t }));
    };
    rec.start(1000);
    t0 = Date.now();
    barra.style.width = '0';
    tempo.textContent = `${fmt(0)} / ${fmt(MAX)}`;
    relogio = setInterval(() => {
      const s = (Date.now() - t0) / 1000;
      tempo.textContent = `${fmt(s)} / ${fmt(MAX)}`;
      barra.style.width = Math.min(100, (s / MAX) * 100) + '%';
      if (s >= MAX) parar();
    }, 200);
    fase = 'gravando';
    desenhar();
  }

  function parar() {
    clearInterval(relogio);
    if (rec?.state === 'recording') rec.stop();
  }

  function usar(arquivo) {
    blob = arquivo;
    if (url) URL.revokeObjectURL(url);
    url = URL.createObjectURL(arquivo);
    if (tipo === 'video') {
      midia.srcObject = null;
      midia.classList.remove('espelho');
      midia.muted = false; midia.controls = true;
    }
    midia.src = url;
    fase = 'gravado';
    desenhar();
  }

  function zerar() {
    clearInterval(relogio);
    if (rec?.state === 'recording') { rec.onstop = null; rec.stop(); }
    soltarCamera();
    if (url) URL.revokeObjectURL(url);
    url = null; blob = null;
    midia.removeAttribute('src'); midia.srcObject = null; midia.load?.();
    barra.style.width = '0';
    fase = 'off';
    desenhar();
  }

  acoes.addEventListener('click', e => {
    const a = e.target.closest('button')?.dataset.a;
    if (a === 'ligar') ligar();
    if (a === 'gravar') gravar();
    if (a === 'parar') parar();
    if (a === 'virar') { camera = camera === 'user' ? 'environment' : 'user'; ligar(); }
    if (a === 'refazer') { zerar(); if (suporta) ligar(); }
  });

  arquivoInput.addEventListener('change', async () => {
    const f = arquivoInput.files[0]; arquivoInput.value = '';
    if (!f) return;
    zerar();
    if (f.size > LIMITE_MB * 1024 * 1024) {
      msg.hidden = false; msg.textContent = `Esse arquivo é grande demais (máx. ${LIMITE_MB} MB). Grave um mais curto.`;
      return;
    }
    const d = await duracao(f, tipo);
    if (d > MAX + 2) {
      msg.hidden = false; msg.textContent = `Esse ${tipo === 'video' ? 'vídeo' : 'áudio'} tem ${fmt(d)}. O limite é ${fmt(MAX)}, grave um mais curto.`;
      return;
    }
    usar(f);
  });

  desenhar();
  return { arquivo: () => blob, zerar };
}

const gravadores = { video: criarGravador('video'), audio: criarGravador('audio') };

/* ---------- foto ---------- */
async function comprimir(arquivo) {
  try {
    const img = await createImageBitmap(arquivo, { imageOrientation: 'from-image' });
    const k = Math.min(1, 1600 / Math.max(img.width, img.height));
    const c = document.createElement('canvas');
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return await new Promise(ok => c.toBlob(b => ok(b || arquivo), 'image/jpeg', 0.85));
  } catch { return arquivo; }
}

$('foto').addEventListener('change', async () => {
  const f = $('foto').files[0]; $('foto').value = '';
  if (!f) return;
  estado.foto = await comprimir(f);
  const prev = $('fotoPrev');
  if (prev.src) URL.revokeObjectURL(prev.src);
  prev.src = URL.createObjectURL(estado.foto);
  prev.hidden = false;
  $('fotoBtn').firstChild.textContent = 'Trocar foto';
});

/* ---------- 2. escolher o tipo ---------- */
const TITULOS = { texto: 'Escreva seu recado', video: 'Grave seu vídeo', audio: 'Grave seu áudio', foto: 'Sua foto e sua mensagem' };

$('tipos').addEventListener('click', e => {
  const b = e.target.closest('.tipo'); if (!b) return;
  const novo = b.dataset.tipo;
  if (novo === estado.tipo) return;
  Object.entries(gravadores).forEach(([k, g]) => k !== novo && g.zerar());
  estado.tipo = novo;
  $('tipos').querySelectorAll('.tipo').forEach(t => t.setAttribute('aria-pressed', String(t === b)));
  $('passo3').hidden = false; $('areaEnviar').hidden = false;
  $('titulo3').textContent = TITULOS[novo];
  $('p-texto').hidden = !(novo === 'texto' || novo === 'foto');
  $('p-foto').hidden = novo !== 'foto';
  $('p-video').hidden = novo !== 'video';
  $('p-audio').hidden = novo !== 'audio';
  $('erro').hidden = true;
  $('passo3').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ---------- enviar ---------- */
function oQueFalta() {
  if (!$('nome').value.trim()) return 'Escreva o seu nome no passo 1.';
  if (!estado.tipo) return 'Escolha como quer deixar seu recado no passo 2.';
  if (estado.tipo === 'texto' && !$('texto').value.trim()) return 'Escreva sua mensagem.';
  if (estado.tipo === 'foto' && !estado.foto) return 'Escolha ou tire uma foto.';
  if ((estado.tipo === 'video' || estado.tipo === 'audio') && !gravadores[estado.tipo].arquivo())
    return estado.tipo === 'video' ? 'Grave seu vídeo antes de enviar.' : 'Grave seu áudio antes de enviar.';
  return '';
}

$('form').addEventListener('submit', async e => {
  e.preventDefault();
  const falta = oQueFalta();
  const erro = $('erro');
  if (falta) { erro.textContent = falta; erro.hidden = false; return; }
  erro.hidden = true;

  const parentesco = estado.parentesco === 'Outro' ? $('outro').value.trim() : estado.parentesco;
  const tipo = estado.tipo;
  const dados = {
    nome: $('nome').value.trim(),
    parentesco,
    tipo,
    texto: tipo === 'texto' || tipo === 'foto' ? $('texto').value.trim() : ''
  };
  const arquivo = tipo === 'foto' ? estado.foto : tipo === 'texto' ? null : gravadores[tipo].arquivo();

  const btn = $('btnEnviar'), prog = $('prog');
  btn.disabled = true; btn.textContent = 'Enviando…';
  prog.hidden = false;
  const mostrar = p => {
    const pc = Math.round(p * 100);
    prog.querySelector('i').style.width = pc + '%';
    prog.querySelector('span').textContent = `Enviando… ${pc}%`;
  };
  mostrar(0);

  try {
    await enviarRecado(dados, arquivo, mostrar);
    $('obTitulo').textContent = `Obrigado, ${dados.nome}!`;
    $('form').hidden = true;
    $('obrigado').hidden = false;
    window.scrollTo({ top: 0, behavior: 'smooth' });
    limpar();
  } catch (err) {
    console.error(err);
    erro.textContent = 'Não foi possível enviar agora. Confira a internet e toque em “Enviar recado” de novo — seu recado continua aqui.';
    erro.hidden = false;
  } finally {
    btn.disabled = false; btn.textContent = 'Enviar recado';
    prog.hidden = true;
  }
});

function limpar() {
  Object.values(gravadores).forEach(g => g.zerar());
  estado.tipo = ''; estado.foto = null;
  $('texto').value = '';
  $('fotoPrev').hidden = true; $('fotoPrev').removeAttribute('src');
  $('fotoBtn').firstChild.textContent = 'Tirar ou escolher foto';
  $('tipos').querySelectorAll('.tipo').forEach(t => t.setAttribute('aria-pressed', 'false'));
  $('passo3').hidden = true; $('areaEnviar').hidden = true;
}

$('outroRecado').addEventListener('click', () => {
  $('obrigado').hidden = true;
  $('form').hidden = false;
  window.scrollTo({ top: 0, behavior: 'smooth' });
});
