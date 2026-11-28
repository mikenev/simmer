import { Room } from './scenes/room.js';

// Boot reads Art Dev's manifest; the room draws placeholder shapes if it isn't there.
class Boot extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() { this.load.json('manifest', 'assets/manifest.json'); }
  create() { this.scene.start('room'); }
}
import { unlockAudio } from './sfx.js';

// Browsers only start audio after a user gesture.
window.addEventListener('pointerdown', unlockAudio);
window.addEventListener('pointerup', unlockAudio);
window.addEventListener('keydown', unlockAudio);

window.__simmerGame = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 960,
  height: 540,
  backgroundColor: '#1d1724',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [Boot, Room],
});
