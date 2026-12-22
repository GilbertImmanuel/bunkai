import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { requestRecordedBreakdown } from '../src/lib/ai/breakdown.ts'
import { SYSTEM_PROMPT_HASH } from '../src/lib/ai/prompt.ts'
import { getAiProvider, isAiProviderId, type AiProviderId } from '../src/lib/ai/providers.ts'
import {
  OPENCODE_PLAN_PATHS,
  isOpenCodePlan,
  type OpenCodePlan,
} from '../src/lib/ai/bridgeProtocol.ts'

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

function hasOption(name: string): boolean {
  return process.argv.includes(`--${name}`)
}

function flag(name: string): boolean {
  return process.argv.includes(`--${name}`)
}

function usage(): void {
  console.log(`Usage:
  bun run preview:record -- --provider opencode --model deepseek-v4.1-flash --file tmp/preview-sentences.txt

Options:
  --provider <id>       openrouter | opencode | openai | claude (default: openrouter)
  --model <id>          provider model (default: provider default)
  --file <path>         one sentence per line
  --out <dir>           output directory (default: tmp/preview-runs)
  --proxy <url>         OpenAI-compatible proxy for OpenCode (default: http://127.0.0.1:8787/<plan>/v1)
  --plan <go|zen>       OpenCode lane for the built-in or standalone bridge (default: infer from proxy or go)
  --key-env <name>      env var holding the key
  --timeout <seconds>   per-request deadline (default: 180)
  --resume              skip runs whose JSON already exists
  --continue-on-error   record the rest after a failure
  --help                show this message`)
}

function slug(value: string): string {
  const normalized = value
    .normalize('NFKD')
    .replace(/[^\p{Letter}\p{Number}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
    .toLowerCase()
  return normalized.slice(0, 40) || 'run'
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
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
  if (flag('help')) {
    usage()
    return
  }

  const providerId = (option('provider') ?? 'openrouter') as AiProviderId
  if (!isAiProviderId(providerId)) {
    throw new Error(`Unknown provider "${providerId}". Use openrouter, opencode, openai or claude.`)
  }

  const timeoutSeconds = Number(option('timeout') ?? '180')
  if (!Number.isFinite(timeoutSeconds) || timeoutSeconds <= 0) {
    throw new Error('--timeout must be a positive number of seconds.')
  }

  const provider = getAiProvider(providerId)
  const model = option('model')?.trim() || provider.defaultModel
  const proxyOption = option('proxy')?.trim() || process.env.OPENCODE_PROXY?.trim() || undefined
  const planOption = option('plan')?.trim()
  if (hasOption('plan') && (!planOption || !isOpenCodePlan(planOption))) {
    throw new Error('--plan must be "go" or "zen".')
  }
  const opencodePlan: OpenCodePlan = isOpenCodePlan(planOption)
    ? planOption
    : proxyOption && /\/zen\/v1(?=\/|[?#]|$)/i.test(proxyOption)
      ? 'zen'
      : 'go'
  const proxyUrl =
    proxyOption ??
    (provider.requiresProxy ? `http://127.0.0.1:8787${OPENCODE_PLAN_PATHS[opencodePlan]}` : '')
  const keyEnv = option('key-env') ?? KEY_ENV[providerId]
  const key = process.env[keyEnv]?.trim()
  if (!key) {
    throw new Error(
      `Set ${keyEnv} in this shell, then run again. The key is never written to a file.`,
    )
  }

  const outDir = path.resolve(option('out') ?? 'tmp/preview-runs')
  const sentences = (await readSentences(option('file'))).slice(0, 10)
  if (sentences.length < 1) throw new Error('No sentences found.')

  const resume = flag('resume')
  const continueOnError = flag('continue-on-error')

  await mkdir(outDir, { recursive: true })

  console.log(`Recording ${sentences.length} run(s) with ${provider.label} (${model})`)
  if (provider.requiresProxy) console.log(`Plan ${opencodePlan}`)
  console.log(`Prompt hash ${SYSTEM_PROMPT_HASH}`)
  console.log(`Timeout ${timeoutSeconds}s${resume ? ' · resume' : ''}`)
  console.log(`Output ${outDir}\n`)

  const usedIds = new Set<string>()
  let recordedCount = 0
  let skippedCount = 0
  let failedCount = 0

  for (const [index, sentence] of sentences.entries()) {
    const base = `${String(index + 1).padStart(2, '0')}-${slug(sentence)}`
    let id = base
    let suffix = 2
    while (usedIds.has(id)) {
      id = `${base}-${suffix}`
      suffix += 1
    }
    usedIds.add(id)

    const file = path.join(outDir, `${id}.json`)

    if (resume && (await exists(file))) {
      skippedCount += 1
      console.log(`↷ skip ${id} (already recorded)`)
      continue
    }

    try {
      const now = new Date()
      const recorded = await requestRecordedBreakdown({
        providerId,
        model,
        key,
        proxyUrl: proxyUrl || undefined,
        opencodePlan,
        sentence,
        now,
        timeoutMs: timeoutSeconds * 1000,
      })

      if (!recorded.usage) {
        throw new Error(
          `${provider.label} did not return token usage for "${sentence}". Pick a model that returns usage, or extend the recorder before continuing.`,
        )
      }

      const run = {
        id,
        title: sentence,
        session: recorded.session,
        receipt: {
          provider: provider.id,
          model,
          promptHash: SYSTEM_PROMPT_HASH,
          generatedAt: now.toISOString(),
          latencyMs: recorded.latencyMs,
          inputTokens: recorded.usage.inputTokens,
          outputTokens: recorded.usage.outputTokens,
          validation: recorded.repairs.length ? ('repaired' as const) : ('passed' as const),
          repairs: recorded.repairs,
        },
        raw: recorded.raw,
      }

      await writeFile(file, `${JSON.stringify(run, null, 2)}\n`, 'utf8')
      recordedCount += 1
      console.log(
        `✓ ${id}  ${recorded.latencyMs}ms  ${recorded.usage.inputTokens}/${recorded.usage.outputTokens} tokens`,
      )
    } catch (error) {
      failedCount += 1
      console.error(`✗ ${id}: ${error instanceof Error ? error.message : error}`)
      if (!continueOnError) throw error
    }
  }

  console.log(
    `\nRecorded ${recordedCount}, skipped ${skippedCount}, failed ${failedCount}. Review ${outDir}.`,
  )
  if (failedCount > 0) process.exitCode = 1
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error)
  process.exitCode = 1
})
