import { mount } from 'svelte'
import './lib/styles/fonts.css'
import './lib/styles/tokens.css'
import './lib/styles/base.css'
import PreviewApp from './PreviewApp.svelte'

document.documentElement.dataset.theme = 'light'

const app = mount(PreviewApp, {
  target: document.getElementById('app')!,
})

export default app
