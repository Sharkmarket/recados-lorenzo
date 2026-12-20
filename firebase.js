// Conexão com o Firebase (carregado só quando configurado)
import { CONFIG } from './config.js';

export const DEMO = !CONFIG.firebase.apiKey;
const VERSAO = '11.0.2';
const BASE = `https://www.gstatic.com/firebasejs/${VERSAO}/`;
let cache = null;

export async function fb(comLogin = false) {
  if (!cache) {
    const [app, fs, st] = await Promise.all([
      import(BASE + 'firebase-app.js'),
      import(BASE + 'firebase-firestore.js'),
      import(BASE + 'firebase-storage.js')
    ]);
    const a = app.initializeApp(CONFIG.firebase);
    cache = { app: a, fs, st, db: fs.getFirestore(a), storage: st.getStorage(a) };
  }
  if (comLogin && !cache.au) {
    cache.au = await import(BASE + 'firebase-auth.js');
    cache.auth = cache.au.getAuth(cache.app);
  }
  return cache;
}

const EXT = {
  'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov',
  'audio/mp4': 'm4a', 'audio/webm': 'webm', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav',
  'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/heic': 'heic'
};
const PADRAO = { video: 'video/mp4', audio: 'audio/mp4', foto: 'image/jpeg' };

// Salva um recado: o arquivo vai para o Storage e os dados para o Firestore
export async function enviarRecado(dados, arquivo, aoProgredir = () => {}) {
  if (DEMO) {
    for (let p = 0; p <= 1; p += 0.1) { aoProgredir(p); await new Promise(r => setTimeout(r, 120)); }
    return;
  }
  const { fs, st, db, storage } = await fb();
  const ref = fs.doc(fs.collection(db, 'recados'));
  let midia = null, tipoMidia = null;

  if (arquivo) {
    let ct = (arquivo.type || '').split(';')[0];
    if (!/^(video|audio|image)\//.test(ct)) ct = PADRAO[dados.tipo];
    const caminho = `recados/${ref.id}.${EXT[ct] || 'bin'}`;
    const tarefa = st.uploadBytesResumable(st.ref(storage, caminho), arquivo, { contentType: ct });
    await new Promise((ok, erro) =>
      tarefa.on('state_changed', s => aoProgredir(s.bytesTransferred / s.totalBytes), erro, ok));
    midia = caminho; tipoMidia = ct;
  }

  await fs.setDoc(ref, {
    nome: dados.nome,
    parentesco: dados.parentesco,
    tipo: dados.tipo,
    texto: dados.texto,
    midia, tipoMidia,
    criadoEm: fs.serverTimestamp()
  });
  aoProgredir(1);
}
