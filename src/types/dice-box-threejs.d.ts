/** O que o site usa da biblioteca dos dados 3D (ela não traz tipos). */
declare module '@3d-dice/dice-box-threejs' {
  interface CorDosDados {
    name: string;
    foreground: string;
    background: string;
    outline: string;
    texture: string;
    material: string;
  }

  interface CorpoFisico {
    mass: number;
    velocity: { length(): number };
  }

  export default class DiceBox {
    constructor(seletor: string, opcoes: Record<string, unknown>);
    animstate: string;
    initialize(): Promise<void>;
    resizeWorld(): void;
    updateConfig(opcoes: { theme_customColorset: CorDosDados }): Promise<void>;
    roll(notacao: string): Promise<unknown>;
    clearDice(): void;
    /** Chamado a cada batida de um dado (o site troca pelo próprio som). */
    eventCollide(evento: { body: CorpoFisico; target: CorpoFisico }): void;
  }
}
