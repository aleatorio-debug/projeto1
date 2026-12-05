
// =====================================================================
//  PRIMEIRA PESSOA: câmera nos olhos do herói (Batalha) ou do arqueiro (Muralha)
//  Batalha: arrastar na tela vira a visão, toque rápido ataca, joystick anda para onde se olha
// =====================================================================
let fpYaw = 0, fpPitch = -0.12, fpIniciada = false, fpYawMuralha = 0;
const fpPos = new T.Vector3(), _fpFrente = new T.Vector3(), _fpOlhar = new T.Vector3();
const btnVista = $('btnVista');
function lerVista() { try { return localStorage.getItem('arqueiro-vista') === '1'; } catch (e) { return false; } }
function definirVista(sim) {
  primeiraPessoa = sim;
  try { localStorage.setItem('arqueiro-vista', sim ? '1' : '0'); } catch (e) { /* sem armazenamento */ }
  document.body.classList.toggle('primeira-pessoa', sim);
  btnVista.textContent = sim ? '3P' : '1P';
  btnVista.setAttribute('aria-label', sim ? 'Voltar para a câmera de fora' : 'Primeira pessoa');
  btnVista.setAttribute('aria-pressed', String(sim));
  fpIniciada = false;
  if (jogador) { fpYaw = jogador.rumo; fpYawMuralha = jogo.miraYaw || 0; }
  fpPitch = jogo.modo === 'batalha' ? -0.12 : -0.2;
  camIniciada = false;
  redimensionar();
}
btnVista.addEventListener('click', () => definirVista(!primeiraPessoa));

function cameraPrimeiraPessoa(dt) {
  const h = jogador, cab = h.pts[P.head];
  if (!fpIniciada) { fpPos.copy(cab); fpIniciada = true; }
  fpPos.lerp(cab, 1 - Math.exp(-dt * 14));       // suaviza o balanço da cabeça do ragdoll
  let yaw;
  if (jogo.modo === 'batalha') yaw = fpYaw;
  else { fpYawMuralha += angDif(fpYawMuralha, jogo.miraYaw || 0) * (1 - Math.exp(-dt * 6)); yaw = fpYawMuralha; }
  const pitch = fpPitch;
  _fpFrente.set(Math.sin(yaw), 0, Math.cos(yaw));
  camera.position.copy(fpPos).addScaledVector(_fpFrente, 0.2 * h.k);
  camera.position.y += 0.04 * h.k;
  // arqueiro: olho à direita do arco, para o arco não tapar a mira
  if (jogo.modo !== 'batalha') camera.position.addScaledVector(_fpOlhar.set(-Math.cos(yaw), 0, Math.sin(yaw)), 0.2 * h.k);
  _fpOlhar.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).add(camera.position);
  camera.lookAt(_fpOlhar);
}

// toque na tela da Batalha: arrastar = olhar (em primeira pessoa); toque rápido = atacar
const toque = { id: null, x: 0, y: 0, ux: 0, uy: 0, t: 0, moveu: false };
function inicioToque(e) {
  toque.id = e.pointerId; toque.x = toque.ux = e.clientX; toque.y = toque.uy = e.clientY;
  toque.t = performance.now(); toque.moveu = false;
  try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sem captura */ }
}
canvas.addEventListener('pointermove', e => {
  if (e.pointerId !== toque.id) return;
  if (!toque.moveu && Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 10) toque.moveu = true;
  if (toque.moveu && primeiraPessoa && jogo.modo === 'batalha') {
    const s = 5.2 / Math.max(320, Math.min(window.innerWidth, window.innerHeight));
    fpYaw -= (e.clientX - toque.ux) * s;
    fpPitch = clamp(fpPitch - (e.clientY - toque.uy) * s, -1.0, 0.55);
  }
  toque.ux = e.clientX; toque.uy = e.clientY;
});
const fimToque = e => {
  if (e.pointerId !== toque.id) return;
  toque.id = null;
  if (e.type === 'pointerup' && !toque.moveu && performance.now() - toque.t < 450 && jogo.estado === 'jogando' && jogo.modo === 'batalha') toqueBatalha();
};
canvas.addEventListener('pointerup', fimToque);
canvas.addEventListener('pointercancel', fimToque);
window.addEventListener('keydown', e => { if ((e.key === 'v' || e.key === 'V') && jogo.estado !== 'menu') definirVista(!primeiraPessoa); });
// setas de olhar no teclado (primeira pessoa): Q/E viram
window.addEventListener('keydown', e => {
  if (!primeiraPessoa || jogo.modo !== 'batalha') return;
  if (e.key === 'q' || e.key === 'Q') fpYaw += 0.25;
  if (e.key === 'e' && !jogo.alvoExecucao) fpYaw -= 0.25;
});
