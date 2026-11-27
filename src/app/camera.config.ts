/**
 * Servidores que ajudam dois navegadores a se acharem pela internet (WebRTC).
 *
 * STUN (gratuito, do Google) resolve a maioria das redes. Em algumas redes mais fechadas (alguns 4G, empresas,
 * universidades) a câmera só passa por um servidor TURN, que retransmite o vídeo. Se alguém da mesa nunca
 * conectar, crie uma conta gratuita num serviço de TURN (ex.: Metered ou Cloudflare Calls) e acrescente aqui:
 *
 *   { urls: 'turn:<servidor>:443?transport=tcp', username: '<usuário>', credential: '<senha>' },
 */
export const SERVIDORES_ICE: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
];
