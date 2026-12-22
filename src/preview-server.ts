import { render } from 'svelte/server'
import PreviewApp from './PreviewApp.svelte'

export const { body } = render(PreviewApp)
