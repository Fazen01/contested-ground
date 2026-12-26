import './ui/base.css';
import { ui } from './ui/index.ts';

const root = document.getElementById('app')!;
ui.startApp(root).catch((error: unknown) => {
  console.error(error);
  root.textContent = `The game could not start: ${error instanceof Error ? error.message : String(error)}`;
});
