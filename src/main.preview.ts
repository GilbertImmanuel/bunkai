import { hydrate } from 'svelte'
import './lib/styles/preview-fonts.css'
import './lib/styles/tokens.css'
import './lib/styles/base.css'
import PreviewApp from './PreviewApp.svelte'

document.documentElement.dataset.theme = 'light'

const app = hydrate(PreviewApp, {
  target: document.getElementById('app')!,
})

export default app
