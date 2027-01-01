// Login, conta e banco de dados (Firebase). O app em si está no index.html.
import { config } from './firebase-config.js?v=3';
const V = 'https://www.gstatic.com/firebasejs/11.6.1/';
const $ = i => document.getElementById(i);
const ERROS = {
  'auth/invalid-email': 'Confira o e-mail digitado.',
  'auth/missing-email': 'Digite seu e-mail.',
  'auth/invalid-credential': 'E-mail ou senha incorretos.',
  'auth/wrong-password': 'E-mail ou senha incorretos.',
  'auth/user-not-found': 'E-mail ou senha incorretos.',
  'auth/email-already-in-use': 'Esse e-mail já tem conta. Toque em "Já tenho conta".',
  'auth/weak-password': 'Use uma senha mais forte, com 8 caracteres ou mais.',
  'auth/password-does-not-meet-requirements': 'Use uma senha mais forte, com letras e números.',
  'auth/too-many-requests': 'Muitas tentativas. Espere um pouco e tente de novo.',
  'auth/network-request-failed': 'Sem conexão. Confira sua internet.',
  'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere e tente de novo.',
  'auth/popup-closed-by-user': 'A janela do Google foi fechada antes de terminar.',
  'auth/cancelled-popup-request': '',
  'auth/user-mismatch': 'Essa não é a conta que está aberta aqui.',
  'auth/unauthorized-domain': 'Este endereço ainda não foi liberado no Firebase.',
  'auth/operation-not-allowed': 'Esse tipo de login ainda não foi ativado no Firebase.'
};
const texto = e => ERROS[e?.code] ?? `Algo deu errado. Tente de novo. (${String(e?.code || e?.name || 'erro').slice(0, 60)})`;
const erro = t => { $('lr').textContent = t; };
let modo = 'entrar', ocupado = false;

function tela(m) {
  modo = m; erro('');
  $('lt').textContent = { entrar: 'Entrar no Obsesq', criar: 'Criar sua conta', senha: 'Recuperar senha' }[m];
  $('lb').textContent = { entrar: 'Entrar', criar: 'Criar conta', senha: 'Enviar link por e-mail' }[m];
  $('troca').textContent = m === 'entrar' ? 'Criar uma conta' : 'Já tenho conta';
  $('lg').hidden = $('lsl').hidden = m === 'senha';
  $('esqueci').hidden = m !== 'entrar';
  $('ls').autocomplete = m === 'criar' ? 'new-password' : 'current-password';
  $('ls').placeholder = m === 'criar' ? '8 caracteres ou mais' : '';
}
async function fazer(f, onde = erro) {
  if (ocupado) return;
  ocupado = true; onde('');
  document.querySelectorAll('#login button,#dx button').forEach(b => b.disabled = true);
  try { await f(); } catch (e) { onde(texto(e)); }
  ocupado = false;
  document.querySelectorAll('#login button,#dx button').forEach(b => b.disabled = false);
}
const limpar = () => { try { localStorage.removeItem('meta'); localStorage.removeItem('aba'); } catch {} };
const erroX = t => { $('dx').querySelector('.err').textContent = t; };
$('troca').onclick = () => tela(modo === 'entrar' ? 'criar' : 'entrar');
$('esqueci').onclick = () => tela('senha');
$('xc').onclick = () => $('dx').close();
$('dx').firstChild.onsubmit = e => e.preventDefault();
$('lf').onsubmit = e => e.preventDefault();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

if (!config.apiKey) semFirebase(); else comFirebase().catch(() => { $('login').hidden = false; erro('Não consegui carregar o login. Confira sua internet e abra de novo.'); });

// Sem configuração: só para experimentar, tudo fica neste aparelho.
function semFirebase() {
  const K = 'obsesq-teste', ler = () => JSON.parse(localStorage.getItem(K) || '{}');
  let cb;
  const foto = () => ({ metadata: { fromCache: false }, docs: Object.entries(ler()).map(([id, d]) => ({ id, data: () => d })) });
  const gravar = o => { localStorage.setItem(K, JSON.stringify(o)); cb(foto()); };
  const db = {
    collection: () => ({ onSnapshot: f => { cb = f; f(foto()); } }),
    doc: p => { const id = p.split('/').pop(); return { set: async d => gravar({ ...ler(), [id]: d }), delete: async () => { const o = ler(); delete o[id]; gravar(o); } }; }
  };
  const abrir = () => { $('login').hidden = true; $('email').textContent = 'Modo de teste: dados só neste aparelho.'; $('apagar').textContent = 'Apagar dados do teste'; window.obsesq.entrar(db, 'teste'); };
  $('demo').hidden = $('login').hidden = false;
  $('demo').onclick = () => { localStorage.setItem('obsesq-demo', '1'); abrir(); };
  $('google').onclick = $('lb').onclick = () => erro('O login ainda não foi configurado. Use o modo de teste abaixo.');
  $('sair').onclick = () => { localStorage.removeItem('obsesq-demo'); location.reload(); };
  $('apagar').onclick = () => { $('dn').close(); $('xl').hidden = true; erroX(''); $('dx').showModal(); };
  $('dx').firstChild.onsubmit = e => { e.preventDefault(); localStorage.removeItem(K); localStorage.removeItem('obsesq-demo'); limpar(); location.reload(); };
  if (localStorage.getItem('obsesq-demo')) abrir();
}

async function comFirebase() {
  const [A, U, F] = await Promise.all(['app', 'auth', 'firestore'].map(n => import(`${V}firebase-${n}.js`)));
  const app = A.initializeApp(config), auth = U.getAuth(app);
  auth.languageCode = 'pt-BR';
  const fs = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  const db = {
    collection: p => ({ onSnapshot: (ok, no) => F.onSnapshot(F.collection(fs, p), { includeMetadataChanges: true }, ok, no) }),
    doc: p => ({ set: d => F.setDoc(F.doc(fs, p), d), delete: () => F.deleteDoc(F.doc(fs, p)) })
  };
  const google = new U.GoogleAuthProvider();
  let aberto = null, parar = null, saindo = false;

  U.onAuthStateChanged(auth, u => {
    if (saindo) return;
    if (!u) { if (aberto) { limpar(); location.reload(); } else $('login').hidden = false; return; }
    if (aberto === u.uid) return;
    if (aberto) { location.reload(); return; }
    aberto = u.uid; $('login').hidden = true; $('ls').value = '';
    $('email').textContent = u.email || '';
    parar = window.obsesq.entrar(db, `usuarios/${u.uid}/itens`, (u.displayName || '').split(' ')[0]);
  });

  $('google').onclick = () => fazer(() => U.signInWithPopup(auth, google));
  $('lf').onsubmit = e => {
    e.preventDefault();
    const m = $('le').value.trim(), s = $('ls').value;
    if (!/^\S+@\S+\.\S+$/.test(m)) return erro('Confira o e-mail digitado.');
    if (modo === 'senha') return fazer(async () => { await U.sendPasswordResetEmail(auth, m).catch(x => { if (x.code !== 'auth/user-not-found') throw x; }); erro('Se esse e-mail tiver conta, o link chega em instantes. Olhe também o spam.'); });
    if (!s) return erro('Digite sua senha.');
    if (modo === 'criar' && s.length < 8) return erro('A senha precisa ter 8 caracteres ou mais.');
    fazer(async () => {
      if (modo === 'criar') { const c = await U.createUserWithEmailAndPassword(auth, m, s); U.sendEmailVerification(c.user).catch(() => {}); }
      else await U.signInWithEmailAndPassword(auth, m, s);
    });
  };

  // Apaga a cópia local para o próximo usuário do aparelho não ver nada.
  async function encerrar() { limpar(); try { await F.terminate(fs); await F.clearIndexedDbPersistence(fs); } catch {} location.reload(); }
  const conta = t => { $('dn').querySelector('.err').textContent = t; };
  $('sair').onclick = async () => {
    conta('Saindo…');
    const ok = navigator.onLine && await Promise.race([F.waitForPendingWrites(fs).then(() => true, () => false), new Promise(r => setTimeout(r, 6000, false))]);
    if (!ok) return conta('Ainda há dados sem salvar. Conecte-se à internet e tente de novo.');
    saindo = true; parar?.();
    try { await U.signOut(auth); } catch {}
    encerrar();
  };
  const temSenha = () => auth.currentUser.providerData.some(p => p.providerId === 'password');
  $('apagar').onclick = () => { $('dn').close(); $('xl').hidden = !temSenha(); $('xs').value = ''; erroX(''); $('dx').showModal(); };
  $('dx').firstChild.onsubmit = e => {
    e.preventDefault();
    const u = auth.currentUser, s = $('xs').value;
    if (temSenha() && !s) return erroX('Digite sua senha.');
    fazer(async () => {
      // Confirma a identidade antes de apagar qualquer coisa.
      if (temSenha()) await U.reauthenticateWithCredential(u, U.EmailAuthProvider.credential(u.email, s));
      else await U.reauthenticateWithPopup(u, google);
      saindo = true; parar?.();
      try {
        const q = await F.getDocsFromServer(F.collection(fs, `usuarios/${u.uid}/itens`));
        for (let i = 0; i < q.docs.length; i += 400) { const b = F.writeBatch(fs); q.docs.slice(i, i + 400).forEach(d => b.delete(d.ref)); await b.commit(); }
        await U.deleteUser(u);
      } catch (x) { saindo = false; parar = window.obsesq.entrar(db, `usuarios/${u.uid}/itens`); throw x; }
      await encerrar();
    }, erroX);
  };
}
