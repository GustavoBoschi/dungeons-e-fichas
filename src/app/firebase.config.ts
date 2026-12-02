import type { FirebaseOptions } from 'firebase/app';

/**
 * Configuração do app Web do projeto Firebase (Console → Configurações do projeto → Seus apps → SDK).
 * Esses valores não são segredo: quem protege os dados são as regras de `firestore.rules`.
 *
 * `null` = site só local, sem contas: as fichas ficam neste navegador e a visão do mestre avisa que falta o Firebase.
 * O passo a passo está no README, em "Mesa online (Firebase)".
 */
export const FIREBASE_CONFIG: FirebaseOptions | null = {
  apiKey: 'AIzaSyDchOu2B213Tiqgk9_hEcDcnUz5wHkIyVg',
  authDomain: 'dungeons-e-fichas.firebaseapp.com',
  projectId: 'dungeons-e-fichas',
  storageBucket: 'dungeons-e-fichas.firebasestorage.app',
  messagingSenderId: '563610296799',
  appId: '1:563610296799:web:852516b9edb2c9f03ee46a',
};
