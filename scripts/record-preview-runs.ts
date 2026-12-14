import { createHash } from 'node:crypto'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { requestRecordedBreakdown, SYSTEM_PROMPT } from '../src/lib/ai/breakdown'
import { getAiProvider, isAiProviderId, type AiProviderId } from '../src/lib/ai/providers'

const DEFAULT_SENTENCES = [
  '猫が好きです。',
  '昨日は雨だったので、家で本を読んでいました。',
  '誰かに財布を盗まれた。',
  '先生がいらっしゃるので、少しお待ちください。',
  '田中さんは猫が好きだと聞きました。',
]

const KEY_ENV: Record<AiProviderId, string> = {
  openrouter: 'OPENROUTER_API_KEY',
  openai: 'OPENAI_API_KEY',
  claude: 'ANTHROPIC_API_KEY',
  opencode: 'OPENCODE_API_KEY',
}

function option(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`)
  return index >= 0 ? process.argv[index + 1] : undefined
}

function slug(value: string): string {
  const normalized = value
    .normalize('NFKD')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
  return normalized.slice(0, 40) || 'run'
}

async function readSentences(file: string | undefined): Promise<string[]> {
  if (!file) return DEFAULT_SENTENCES

  const text = await readFile(path.resolve(file), 'utf8')
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith('#'))
}

async function main(): Promise<void> {
  const providerId = (option('provider') ?? 'openrouter') as AiProviderId
  if (!isAiProviderId(providerId)) {
    throw new Error(`Unknown provider "${providerId}". Use openrouter, opencode, openai or claude.`)
  }

  const provider = getAiProvider(providerId)
  const model = option('model')?.trim() || provider.defaultModel
  const keyEnv = option('key-env') ?? KEY_ENV[providerId]
  const key = process.env[keyEnv]?.trim()
  if (!key) {
    throw new Error(
      `Set ${keyEnv} in this shell, then run again. The key is never written to a file.`,
    )
  }

  const proxyUrl = option('proxy') ?? process.env.OPENCODE_PROXY ?? ''
  if (provider.requiresProxy && !proxyUrl) {
    throw new Error('Pass --proxy or set OPENCODE_PROXY for the OpenCode provider.')
  }

  const outDir = path.resolve(option('out') ?? 'tmp/preview-runs')
  const sentences = (await readSentences(option('file'))).slice(0, 10)
  if (sentences.length < 1) throw new Error('No sentences found.')

  await mkdir(outDir, { recursive: true })
  const promptHash = createHash('sha256').update(SYSTEM_PROMPT).digest('hex')

  console.log(`Recording ${sentences.length} run(s) with ${provider.label} (${model})`)
  console.log(`Prompt hash ${promptHash}`)
  console.log(`Output ${outDir}\n`)

  const usedIds = new Set<string>()

  for (const [index, sentence] of sentences.entries()) {
    const now = new Date()
    const recorded = await requestRecordedBreakdown({
      providerId,
      model,
      key,
      proxyUrl: proxyUrl || undefined,
      sentence,
      now,
    })

    if (!recorded.usage) {
      throw new Error(
        `${provider.label} did not return token usage for "${sentence}". Pick a model that returns usage, or extend the recorder before continuing.`,
      )
    }

    const base = `${String(index + 1).padStart(2, '0')}-${slug(sentence)}`
    let id = base
    let suffix = 2
    while (usedIds.has(id)) {
      id = `${base}-${suffix}`
      suffix += 1
    }
    usedIds.add(id)

    const run = {
      id,
      title: sentence,
      session: recorded.session,
      receipt: {
        provider: provider.id,
        model,
        promptHash,
        generatedAt: now.toISOString(),
        latencyMs: recorded.latencyMs,
        inputTokens: recorded.usage.inputTokens,
        outputTokens: recorded.usage.outputTokens,
        validation: 'passed' as const,
        repairs: [],
      },
      raw: recorded.raw,
    }

    const file = path.join(outDir, `${id}.json`)
    await writeFile(file, `${JSON.stringify(run, null, 2)}\n`, 'utf8')
    console.log(
      `✓ ${id}  ${recorded.latencyMs}ms  ${recorded.usage.inputTokens}/${recorded.usage.outputTokens} tokens`,
    )
  }

  console.log(`\nDone. Review the JSON in ${outDir}, then move it to src/lib/data/preview/runs/.`)
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
