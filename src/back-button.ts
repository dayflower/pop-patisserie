// Makes the back button of the device lead to the title screen first, and out of the game only from there.

type Pages = Pick<History, 'state' | 'pushState' | 'back'>;

/**
 * Keeps one extra history entry while any screen but the title is open, however many screens were passed.
 * On the title there is none, so the browser closes the app or leaves the page as usual.
 */
export class BackButton {
  private readonly pages: Pages;
  private inside = false;
  /** Removing the entry takes effect only with the next popstate, which is then not a press of the button. */
  private removing = false;

  constructor(pages: Pages) {
    this.pages = pages;
  }

  /** Call for every screen shown. */
  shown(title: boolean): void {
    this.inside = !title;
    this.sync();
  }

  /** Call on popstate. Returns whether the title screen should be shown now. */
  popped(): boolean {
    const pressed = !this.removing;
    this.removing = false;
    if (pressed && this.inside && !this.hasEntry()) return true;
    // Also undoes the forward button, and catches up with a game opened while the entry was being removed.
    this.sync();
    return false;
  }

  /** Read from the history itself, because the entry outlives a reload. */
  private hasEntry(): boolean {
    return this.pages.state?.inside === true;
  }

  private sync(): void {
    if (this.removing || this.inside === this.hasEntry()) return;
    if (this.inside) this.pages.pushState({ inside: true }, '');
    else {
      this.removing = true;
      this.pages.back();
    }
  }
}
