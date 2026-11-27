import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuração do app Web do projeto Firebase (Console → Configurações do projeto → Seus apps → SDK).
 * Esses valores não são segredo: quem protege os dados são as regras de `firestore.rules`.
 *
 * `null` = site só local: as fichas ficam neste navegador e a visão do mestre avisa que falta o Firebase.
 * O passo a passo está no README, em "Mesa online (Firebase)".
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = null;

// Exemplo de como fica preenchido:
// export const FIREBASE_CONFIG: FirebaseOptions | null = {
//   apiKey: 'AIza...',
//   authDomain: 'minha-mesa.firebaseapp.com',
//   projectId: 'minha-mesa',
//   storageBucket: 'minha-mesa.firebasestorage.app',
//   messagingSenderId: '1234567890',
//   appId: '1:1234567890:web:abc123',
// };
