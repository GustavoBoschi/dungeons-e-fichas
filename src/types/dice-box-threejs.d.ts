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

  /** Um corpo do cannon-es: os dados (com massa) e a mesa e as paredes (massa 0). */
  interface CorpoFisico {
    mass: number;
    velocity: { length(): number };
    linearDamping: number;
    angularDamping: number;
    sleepTimeLimit: number;
  }

  /** Um par de materiais do cannon-es: como dado e mesa (ou parede, ou outro dado) se tocam. */
  interface ContatoFisico {
    restitution: number;
    friction: number;
  }

  export default class DiceBox {
    constructor(seletor: string, opcoes: Record<string, unknown>);
    animstate: string;
    world: { contactmaterials: ContatoFisico[]; addBody(corpo: CorpoFisico): void };
    initialize(): Promise<void>;
    resizeWorld(): void;
    updateConfig(opcoes: { theme_customColorset: CorDosDados }): Promise<void>;
    roll(notacao: string): Promise<unknown>;
    clearDice(): void;
    /** Chamado a cada batida de um dado (o site troca pelo próprio som). */
    eventCollide(evento: { body: CorpoFisico; target: CorpoFisico }): void;
  }
}
