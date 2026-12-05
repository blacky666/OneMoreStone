// The test menu window: one row of buttons per group (port of SOMSCheatMenu). Clicking runs the command via callback.
import { CHEAT_GROUPS, type CheatCommand } from '../game/cheats';

export class CheatMenu {
  readonly el: HTMLElement;
  isOpen = false;

  constructor(onCheat: (command: CheatCommand, value: number) => void) {
    this.el = document.getElementById('cheats')!;
    const body = document.getElementById('cheatsBody')!;
    body.innerHTML = CHEAT_GROUPS.map(
      (g) =>
        `<h3>${g.title}</h3><div class="cheat-row">${g.entries
          .map((e) => `<button class="cheat" data-cmd="${e.command}" data-val="${e.value}">${e.caption}</button>`)
          .join('')}</div>`,
    ).join('');
    document.getElementById('cheatsClose')!.addEventListener('click', () => this.close());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) return this.close();
      const b = (e.target as HTMLElement).closest<HTMLElement>('[data-cmd]');
      if (b) onCheat(b.dataset.cmd as CheatCommand, Number(b.dataset.val));
    });
    for (const type of ['pointerdown', 'mousedown', 'wheel'] as const) this.el.addEventListener(type, (e) => e.stopPropagation());
  }

  open(): void {
    this.isOpen = true;
    this.el.classList.add('open');
  }

  close(): void {
    this.isOpen = false;
    this.el.classList.remove('open');
  }

  toggle(): void {
    if (this.isOpen) this.close();
    else this.open();
  }
}
