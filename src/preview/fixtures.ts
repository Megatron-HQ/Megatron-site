import type {
  AllowedPathRow,
  EffortBucket,
  LintFindingRow,
  PluginComponent,
  PluginInstall,
  PluginRow,
  ProjectFolder,
  SkillFile,
  SkillRow,
  TokenCounts,
  UsageDayDetails,
  HistoryCoverage,
  TriggerType,
  WorktreeLink
} from '../../vendor/megatron/src/shared/ipc'

// The app shows native Windows paths, so the sample uses backslash separators.
export function windowsPath(...segments: string[]): string {
  return segments.join('\\')
}

// Like a typical installation, the sample grants parent folders; the app labels
// their repositories relative to the folder (`web-app` under `Dev`).
export const SAMPLE_PARENT = windowsPath('C:', 'Dev')
export const SAMPLE_PROJECT = windowsPath(SAMPLE_PARENT, 'web-app')
export const ARCHIVED_PROJECT = windowsPath('C:', 'Archive', 'web-app')
export const PREVIOUS_NAME_PROJECT = windowsPath(
  'C:',
  'Archive',
  'previous-web'
)
export const API_PROJECT = windowsPath(SAMPLE_PARENT, 'api')
export const MONOREPO_PROJECT = windowsPath(SAMPLE_PARENT, 'monorepo')
export const NESTED_PROJECT = windowsPath(MONOREPO_PROJECT, 'tools', 'cli')
export const EMPTY_PROJECT = windowsPath(SAMPLE_PARENT, 'empty-lab')
export const ADDITIONAL_PARENT = windowsPath('C:', 'Clients')
export const ADDITIONAL_PROJECT = windowsPath(ADDITIONAL_PARENT, 'docs-site')
export const SAMPLE_HOME = windowsPath('C:', 'Users', 'demo')
export const SAMPLE_WORKTREE: WorktreeLink = {
  path: windowsPath(SAMPLE_PARENT, 'web-app-review'),
  canonical: SAMPLE_PROJECT
}
export const SAMPLE_LINKED_SKILL = {
  name: 'synced-brief',
  target: windowsPath(SAMPLE_HOME, '.agents', 'skills', 'synced-brief')
}
// A folderless Claude desktop chat runs in
// <Claude app data>/scratch-workspaces/<id>/<id>/scratch-YYYY-MM-DD-<hex>.
// The app folds these into one "Claude app chats" row and names each by its
// title, else its start date; the path is never shown.
const CLAUDE_APP_SCRATCH_ROOT = windowsPath(
  SAMPLE_HOME,
  'AppData',
  'Roaming',
  'Claude',
  'scratch-workspaces'
)
function claudeAppChatPath(workspace: string, folder: string): string {
  return windowsPath(CLAUDE_APP_SCRATCH_ROOT, workspace, workspace, folder)
}
export const SAMPLE_CLAUDE_APP_CHATS: readonly {
  path: string
  title: string | null
}[] = [
  {
    path: claudeAppChatPath('a41c09', 'scratch-2026-09-22-3f8a1c'),
    title: 'Draft the Q4 planning memo'
  },
  {
    path: claudeAppChatPath('7be2d4', 'scratch-2026-10-01-9c04e7'),
    title: 'Explain this stack trace'
  },
  {
    path: claudeAppChatPath('c90f31', 'scratch-2026-10-06-0f5802'),
    title: null
  },
  {
    path: claudeAppChatPath('5d7a28', 'scratch-2026-10-10-b1d9a4'),
    title: 'REST / GraphQL trade-offs'
  },
  {
    path: claudeAppChatPath('e3b615', 'scratch-2026-10-14-6a2e3f'),
    title: 'Summarize the meeting notes'
  }
]
// Chats take the slots of folders that own no skills, so the rotation keeps
// its length and every skill-owning project keeps the same sessions.
const [CHAT_A, CHAT_B, CHAT_C, CHAT_D, CHAT_E] = SAMPLE_CLAUDE_APP_CHATS.map(
  (chat) => chat.path
)
const SAMPLE_ACTIVITY_PROJECTS = [
  SAMPLE_PROJECT,
  API_PROJECT,
  MONOREPO_PROJECT,
  windowsPath(SAMPLE_PARENT, 'design-system'),
  CHAT_A,
  CHAT_B,
  CHAT_C,
  CHAT_D,
  ADDITIONAL_PROJECT,
  CHAT_E,
  ARCHIVED_PROJECT,
  PREVIOUS_NAME_PROJECT,
  SAMPLE_PARENT
]
const USER_CLAUDE_ROOT = windowsPath(SAMPLE_HOME, '.claude')
// claude.ai syncs skills into one `<organizationUuid>_<accountUuid>` bucket per
// signed-in account, and Claude Code calls them `anthropic-skills:<name>`.
const SAMPLE_SYNC_BUCKET =
  '00000000-0000-4000-8000-00000000c1a0_00000000-0000-4000-8000-0000000000a1'
export const SAMPLE_SYNCED_BUCKET_SKILL = 'anthropic-skills:meeting-notes'
const SAMPLE_SYNCED_BUCKET_SKILL_PATH = windowsPath(
  USER_CLAUDE_ROOT,
  'skills',
  'synced',
  SAMPLE_SYNC_BUCKET,
  'meeting-notes'
)
const PLUGIN_CACHE_ROOT = windowsPath(USER_CLAUDE_ROOT, 'plugins', 'cache')
const TOKEN_ONLY_SAMPLE_OUTPUT = 9000
export const CONTEXT_LIMIT = 2666
export const HOUR_MS = 60 * 60 * 1000
export const DAY_MS = 24 * HOUR_MS
const SAMPLE_TRANSCRIPT_COVERAGE_DAYS = 45

export function sampleTranscriptCoverage(now: Date): string {
  return new Date(
    now.getTime() - SAMPLE_TRANSCRIPT_COVERAGE_DAYS * DAY_MS
  ).toISOString()
}

export function samplePluginInstallPath(
  name: string,
  marketplace: string,
  version: string
): string {
  return windowsPath(PLUGIN_CACHE_ROOT, marketplace, name, version)
}

type SampleComponent = Omit<PluginComponent, 'install_path' | 'source_path'> & {
  file: string[]
}

// Desktop MCP details keep only the transport and the URL host or command
// basename, never arguments, environment, headers, or URL paths.
const SAMPLE_PLUGIN_COMPONENTS: Record<string, SampleComponent[]> = {
  'frontend@team-tools': [
    {
      kind: 'mcp',
      name: 'figma',
      detail: 'http · mcp.figma.com',
      file: ['.mcp.json']
    },
    {
      kind: 'mcp',
      name: 'playwright',
      detail: 'stdio · npx',
      file: ['.mcp.json']
    },
    {
      kind: 'agent',
      name: 'accessibility-reviewer',
      detail: 'Review components for keyboard and screen reader access.',
      file: ['agents', 'accessibility-reviewer.md']
    },
    {
      kind: 'command',
      name: 'audit',
      detail: 'Run a responsive and contrast audit on the current page.',
      file: ['commands', 'audit.md']
    },
    {
      kind: 'lsp',
      name: 'css',
      detail: '.css .scss',
      file: ['.lsp.json']
    }
  ],
  'commit@team-tools': [
    {
      kind: 'command',
      name: 'push-pr',
      detail: 'Commit, push, and open a pull request.',
      file: ['commands', 'push-pr.md']
    },
    {
      kind: 'hook',
      name: 'PreToolUse',
      detail: null,
      file: ['hooks', 'hooks.json']
    }
  ],
  'docs@community': [
    {
      kind: 'agent',
      name: 'docs-writer',
      detail: 'Draft and revise documentation in the project’s voice.',
      file: ['agents', 'docs-writer.md']
    },
    {
      kind: 'command',
      name: 'changelog',
      detail: 'Summarize merged changes for the next release.',
      file: ['commands', 'changelog.md']
    }
  ],
  'workflow@claude-plugins-official': [
    {
      kind: 'agent',
      name: 'review:security',
      detail: 'Check changes for common security issues.',
      file: ['agents', 'review', 'security.md']
    },
    {
      kind: 'hook',
      name: 'SessionStart',
      detail: null,
      file: ['hooks', 'hooks.json']
    },
    {
      kind: 'hook',
      name: 'Stop',
      detail: null,
      file: ['hooks', 'hooks.json']
    },
    {
      kind: 'mcp',
      name: 'github',
      detail: 'http · api.githubcopilot.com',
      file: ['.mcp.json']
    }
  ]
}

/**
 * Mirrors getPluginDetail: one row per install path that declares a component,
 * ordered by kind, name, then install path. The renderer's scopePluginDetail
 * keeps the installs in view and lists each kind and name once, so a plugin
 * installed at two versions shows each shared component a single time.
 */
export function samplePluginComponents(plugin: PluginRow): PluginComponent[] {
  const declared =
    SAMPLE_PLUGIN_COMPONENTS[`${plugin.name}@${plugin.marketplace}`] ?? []
  const installPaths = [
    ...new Set(plugin.installs.map((install) => install.install_path))
  ]
  return installPaths
    .flatMap((installPath) =>
      declared.map(({ file, ...component }) => ({
        ...component,
        install_path: installPath,
        source_path: windowsPath(installPath, ...file)
      }))
    )
    .toSorted(
      (a, b) =>
        a.kind.localeCompare(b.kind) ||
        a.name.localeCompare(b.name) ||
        a.install_path.localeCompare(b.install_path)
    )
}

export interface SampleEvent {
  at: string
  sessionId: string
  project: string
  prompt: string
  bareSlash: boolean
  skillName: string | null
  trigger: TriggerType
  model: string
  effort: EffortBucket
  outputTokens: number
  tokens: TokenCounts | null
  costCents: number | null
  // Set when this session's fork lineage lost a shared ancestor, so its cost
  // is the head's own counter rather than the exact branch sum.
  costEstimated?: boolean
  transcriptPruned?: true
  // The "Base directory for this skill" folder Claude Code recorded. It
  // outranks every name rule when it matches a listed skill's source_path.
  skillPath?: string
}

export interface SampleState {
  now: string
  skills: SkillRow[]
  plugins: PluginRow[]
  folders: AllowedPathRow[]
  hiddenProjects: string[]
  projects: ProjectFolder[]
  events: SampleEvent[]
  archivedInvocations: SampleEvent[]
  history: UsageDayDetails[]
  prompts?: SamplePrompt[]
  promptCoverage?: HistoryCoverage
  worktrees?: WorktreeLink[]
  claudeSkillUsage?: SampleClaudeSkillUsage[]
}

// Claude Code's own lifetime counter (.claude.json skillUsage). It is keyed by
// name alone and outlives transcript pruning.
export interface SampleClaudeSkillUsage {
  skillName: string
  usageCount: number
  lastUsedAt: string
}

export interface SamplePrompt {
  at: string
  sessionId: string
  project: string
  bareSlash: boolean
  copies: number
}

function sampleTokens(output: number, seed: number): TokenCounts {
  const input = 200 + (seed % 800)
  const cacheRead = output * 14
  const cacheWrite = output * 3
  return {
    input,
    output,
    cacheRead,
    cacheWrite,
    total: input + output + cacheRead + cacheWrite
  }
}

function sampleHistory(now: Date): UsageDayDetails[] {
  const cursor = new Date(now.getFullYear() - 2, 6, 1)
  const end = new Date(now.getTime() - 30 * DAY_MS)
  end.setHours(0, 0, 0, 0)
  const history: UsageDayDetails[] = []
  let index = 0
  while (cursor < end) {
    const next = new Date(cursor)
    next.setDate(next.getDate() + 1)
    const weekday = cursor.getDay()
    const unavailable = index % 97 === 0
    const count =
      unavailable || weekday === 0 || weekday === 6 ? 0 : 5 + ((index * 7) % 28)
    const primaryCount = Math.ceil(count * 0.7)
    const secondaryProject =
      SAMPLE_ACTIVITY_PROJECTS[
        1 +
          ((cursor.getFullYear() +
            cursor.getMonth() * 3 +
            Math.floor(cursor.getDate() / 7)) %
            (SAMPLE_ACTIVITY_PROJECTS.length - 1))
      ]
    history.push({
      date: `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}-${String(cursor.getDate()).padStart(2, '0')}`,
      weekday,
      startAt: cursor.toISOString(),
      endAt: next.toISOString(),
      partial: false,
      count,
      sessions: Math.ceil(count / 4),
      slashCommands: Math.floor(count / 9),
      byProject:
        count === 0
          ? []
          : [
              { project: SAMPLE_PROJECT, count: primaryCount },
              { project: secondaryProject, count: count - primaryCount }
            ].filter((row) => row.count > 0),
      coverage: unavailable
        ? 'unavailable'
        : index % 83 === 0
          ? 'partial'
          : 'available',
      tokens:
        unavailable && index % 2 === 0
          ? sampleTokens(TOKEN_ONLY_SAMPLE_OUTPUT, index)
          : count === 0
            ? null
            : sampleTokens(count * 1800, index)
    })
    cursor.setDate(cursor.getDate() + 1)
    index++
  }
  return history
}

export function createSampleState(now: Date): SampleState {
  const timestamp = now.toISOString()
  const skill = (
    id: number,
    name: string,
    source_type: SkillRow['source_type'],
    description: string | null,
    extra: Partial<SkillRow> = {}
  ): SkillRow => ({
    id,
    name,
    source_type,
    description,
    source_path:
      source_type === 'global'
        ? windowsPath(USER_CLAUDE_ROOT, 'skills', name)
        : source_type === 'project'
          ? windowsPath(SAMPLE_PROJECT, '.claude', 'skills', name)
          : windowsPath(PLUGIN_CACHE_ROOT, ...name.split(':')),
    plugin_name: null,
    project_root: source_type === 'project' ? SAMPLE_PROJECT : null,
    last_scanned_at: timestamp,
    modified_at: new Date(now.getTime() - 2 * DAY_MS).toISOString(),
    metadata_json: null,
    est_listing_tokens: 120,
    est_body_tokens: 840,
    is_synced: 0,
    hook_events: null,
    disabled_reason: null,
    model_invocable: 1,
    total_invocations: 0,
    last_invoked_at: null,
    claude_usage_count: null,
    claude_last_used_at: null,
    shadowed_by_skill_id: null,
    lint_status: 'clean',
    error_count: 0,
    warning_count: 0,
    ...extra
  })
  const skills = [
    skill(
      1,
      'code-review',
      'global',
      'Review code for correctness, clarity, and maintainability.',
      {
        est_listing_tokens: 220,
        est_body_tokens: 1240,
        metadata_json: JSON.stringify({
          author: 'Megatron',
          version: '1.2.0',
          tags: ['quality', 'review']
        })
      }
    ),
    skill(
      2,
      'grill-me',
      'global',
      'Ask focused questions to sharpen a plan before implementation.',
      { est_listing_tokens: 94 }
    ),
    skill(
      3,
      'refactor',
      'global',
      'Make focused structural improvements while preserving behavior.',
      { est_listing_tokens: 186 }
    ),
    skill(
      4,
      'release-check',
      'project',
      'Prepare and verify a production deployment.'
    ),
    skill(
      5,
      'design-system',
      'project',
      'Inspect interface design using the project’s Figma tools.',
      { lint_status: 'warning', warning_count: 1, est_listing_tokens: 167 }
    ),
    skill(
      6,
      'manual-plan',
      'global',
      'Plan work when explicitly invoked with /manual-plan.',
      { model_invocable: 0, est_listing_tokens: 140 }
    ),
    skill(
      7,
      'legacy-deploy',
      'global',
      'Maintain the previous deployment workflow.',
      { disabled_reason: 'override', est_listing_tokens: 190 }
    ),
    skill(
      8,
      'synced-brief',
      'global',
      'Turn a request into a concise project brief.',
      {
        is_synced: 1,
        source_path: windowsPath(
          USER_CLAUDE_ROOT,
          'skills',
          'synced',
          'synced-brief'
        ),
        est_listing_tokens: 84
      }
    ),
    skill(9, 'code-review', 'project', 'A project-specific review workflow.', {
      shadowed_by_skill_id: 1,
      lint_status: 'warning',
      warning_count: 1
    }),
    skill(
      10,
      'frontend:ui-audit',
      'plugin',
      'Check responsive layouts, keyboard controls, and contrast.',
      {
        plugin_name: 'frontend@team-tools',
        source_path: windowsPath(
          samplePluginInstallPath('frontend', 'team-tools', '1.4.0'),
          'skills',
          'ui-audit'
        ),
        est_listing_tokens: 218,
        modified_at: null
      }
    ),
    skill(
      11,
      'frontend:design',
      'plugin',
      'Apply the project’s interface design conventions.',
      {
        plugin_name: 'frontend@team-tools',
        source_path: windowsPath(
          samplePluginInstallPath('frontend', 'team-tools', '1.2.0'),
          'skills',
          'design'
        ),
        est_listing_tokens: 167,
        modified_at: null
      }
    ),
    skill(
      12,
      'commit:commit',
      'plugin',
      'Create a clear commit from the current changes.',
      {
        plugin_name: 'commit@team-tools',
        source_path: windowsPath(
          samplePluginInstallPath('commit', 'team-tools', '1.2.0'),
          'skills',
          'commit'
        ),
        modified_at: null
      }
    ),
    skill(
      13,
      'docs:docs',
      'plugin',
      'Write and maintain project documentation.',
      {
        plugin_name: 'docs@community',
        source_path: windowsPath(
          samplePluginInstallPath('docs', 'community', '2.0.1'),
          'skills',
          'docs'
        ),
        est_listing_tokens: 88,
        modified_at: null,
        lint_status: 'warning',
        warning_count: 1
      }
    ),
    skill(
      14,
      'workflow:auto-review',
      'plugin',
      'Load project review guidance at session start.',
      {
        plugin_name: 'workflow@claude-plugins-official',
        source_path: windowsPath(
          samplePluginInstallPath(
            'workflow',
            'claude-plugins-official',
            '1.3.0'
          ),
          'skills',
          'auto-review'
        ),
        hook_events: '["SessionStart"]',
        disabled_reason: 'plugin',
        est_listing_tokens: 35,
        modified_at: null
      }
    ),
    skill(15, 'deploy', 'project', 'Deploy the web application.'),
    skill(16, 'deploy', 'project', 'Deploy the API service.', {
      project_root: API_PROJECT,
      source_path: windowsPath(API_PROJECT, '.claude', 'skills', 'deploy')
    }),
    skill(17, 'apps/web:deploy', 'project', 'Deploy the nested web package.', {
      project_root: MONOREPO_PROJECT,
      source_path: windowsPath(
        MONOREPO_PROJECT,
        'apps',
        'web',
        '.claude',
        'skills',
        'deploy'
      )
    }),
    skill(18, 'security-review', 'global', null, {
      lint_status: 'error',
      error_count: 1,
      est_listing_tokens: 40
    }),
    skill(
      19,
      'data-report',
      'global',
      'Summarize local project data in a reproducible report.',
      { est_listing_tokens: 260 }
    ),
    skill(
      20,
      'qa-audit',
      'global',
      'Inspect changes and verify their behavior end to end.',
      { est_listing_tokens: 210 }
    ),
    skill(
      21,
      SAMPLE_SYNCED_BUCKET_SKILL,
      'global',
      'Turn meeting notes into decisions, owners, and follow-ups.',
      {
        is_synced: 1,
        source_path: SAMPLE_SYNCED_BUCKET_SKILL_PATH,
        est_listing_tokens: 96
      }
    )
  ]
  const install = (
    scope: PluginInstall['scope'],
    version: string,
    project: string | null = null,
    extra: Partial<PluginInstall> = {}
  ): Omit<PluginInstall, 'install_path'> => ({
    scope,
    project_path: project,
    installed_version: version,
    available_version: version,
    disabled_reason: null,
    enablement_known: project === null || project === SAMPLE_PROJECT,
    project_missing: false,
    installed_at: new Date(now.getTime() - 20 * DAY_MS).toISOString(),
    last_updated: new Date(now.getTime() - 3 * DAY_MS).toISOString(),
    git_commit_sha: null,
    ...extra
  })
  const plugin = (
    name: string,
    marketplace: string,
    installs: Omit<PluginInstall, 'install_path'>[]
  ): PluginRow => ({
    name,
    marketplace,
    marketplace_repo: null,
    installed_version: installs[0].installed_version,
    available_version: installs[0].available_version,
    disabled_reason: installs.every((row) => row.disabled_reason !== null)
      ? 'plugin'
      : null,
    skill_count: skills.filter(
      (row) => row.plugin_name === `${name}@${marketplace}`
    ).length,
    installs: installs.map((row) => ({
      ...row,
      install_path: samplePluginInstallPath(
        name,
        marketplace,
        row.installed_version
      )
    }))
  })
  const plugins = [
    plugin('frontend', 'team-tools', [
      install('user', '1.4.0', null, { available_version: '1.5.0' }),
      install('project', '1.2.0', SAMPLE_PROJECT, {
        available_version: '1.5.0'
      })
    ]),
    plugin('commit', 'team-tools', [install('user', '1.2.0')]),
    plugin('docs', 'community', [
      install('local', '2.0.1', ADDITIONAL_PROJECT, {
        available_version: '2.1.0',
        enablement_known: false
      }),
      install('project', '2.0.1', null, { enablement_known: false })
    ]),
    plugin('workflow', 'claude-plugins-official', [
      install('user', '1.3.0', null, { disabled_reason: 'plugin' })
    ]),
    plugin('frontend', 'community', [
      install('user', '0.9.0', null, { available_version: null })
    ])
  ]
  const projects = SAMPLE_ACTIVITY_PROJECTS
  const names = [
    'code-review',
    'commit:commit',
    'refactor',
    'grill-me',
    'frontend:ui-audit',
    'design-system',
    'deploy',
    'docs:docs',
    'manual-plan',
    'synced-brief',
    'apps/web:deploy',
    'removed:assistant'
  ]
  const models = [
    'claude-sonnet-5-5',
    'claude-opus-5-5',
    'claude-sonnet-5',
    'claude-haiku-4-5',
    'claude-fable-5-1'
  ]
  const efforts: EffortBucket[] = [
    'high',
    'xhigh',
    'medium',
    'low',
    'not_recorded'
  ]
  const events: SampleEvent[] = Array.from({ length: 360 }, (_, index) => {
    const image = index % 29 <= 1
    const baseTime = now.getTime() - (360 - index) * 2 * HOUR_MS
    const at =
      image && index % 29 === 1
        ? baseTime - 2 * HOUR_MS + 8 * 60 * 1000
        : baseTime
    const cycledName = names[index % names.length]
    const skillName = image
      ? 'code-review'
      : index % 5 === 0
        ? null
        : // Alternate the synced slot between a root synced skill and a
          // claude.ai bucket skill, keeping every other skill's uses.
          cycledName === 'synced-brief' &&
            Math.floor(index / names.length) % 2 === 1
          ? SAMPLE_SYNCED_BUCKET_SKILL
          : cycledName
    const trigger: TriggerType = image
      ? 'autonomous'
      : skillName === 'manual-plan'
        ? 'user_invoked'
        : (['user_invoked', 'autonomous', 'subagent'][index % 3] as TriggerType)
    return {
      at: new Date(at).toISOString(),
      sessionId: `sample-session-${Math.floor(index / 4)}`,
      project: projects[Math.floor(index / 4) % projects.length],
      prompt: image
        ? '[Image: original 1440x1000]'
        : trigger === 'user_invoked' && skillName
          ? `/${skillName} Review the latest changes and explain any issues.`
          : 'Review the latest changes, preserve project conventions, and verify the result.',
      bareSlash: !image && index % 17 === 0,
      skillName,
      trigger,
      model: models[index % models.length],
      effort: efforts[Math.floor(index / 3) % efforts.length],
      outputTokens: 400 + ((index * 137) % 4600),
      tokens:
        index % 37 === 0
          ? null
          : sampleTokens(400 + ((index * 137) % 4600), index),
      costCents: index % 31 === 0 ? null : 18 + ((index * 23) % 145)
    }
  })
  return {
    now: timestamp,
    skills,
    plugins,
    events,
    archivedInvocations: [
      {
        at: new Date(now.getTime() - 3 * DAY_MS).toISOString(),
        sessionId: 'archived-review',
        project: SAMPLE_PROJECT,
        prompt: '',
        bareSlash: false,
        skillName: 'code-review',
        trigger: 'user_invoked',
        model: '',
        effort: 'not_recorded',
        outputTokens: 0,
        tokens: null,
        costCents: null,
        transcriptPruned: true
      },
      // A session started in the parent folder records a sibling repository's
      // skill as `<dir>:<name>`. Its recorded folder credits the project
      // skill, even though a global skill shadows that name inside the repo.
      {
        at: new Date(now.getTime() - 4 * DAY_MS).toISOString(),
        sessionId: 'archived-parent-review',
        project: SAMPLE_PARENT,
        prompt: '',
        bareSlash: false,
        skillName: 'web-app:code-review',
        skillPath: windowsPath(
          SAMPLE_PROJECT,
          '.claude',
          'skills',
          'code-review'
        ),
        trigger: 'user_invoked',
        model: '',
        effort: 'not_recorded',
        outputTokens: 0,
        tokens: null,
        costCents: null,
        transcriptPruned: true
      }
    ],
    history: sampleHistory(now),
    claudeSkillUsage: [
      // Used only before the sample's transcript coverage begins.
      {
        skillName: 'release-check',
        usageCount: 14,
        lastUsedAt: new Date(
          now.getTime() - (SAMPLE_TRANSCRIPT_COVERAGE_DAYS + 12) * DAY_MS
        ).toISOString()
      },
      {
        skillName: 'grill-me',
        usageCount: 38,
        lastUsedAt: new Date(now.getTime() - DAY_MS).toISOString()
      },
      // Two rows share this name, so the counter can't speak for either.
      {
        skillName: 'code-review',
        usageCount: 212,
        lastUsedAt: new Date(now.getTime() - DAY_MS).toISOString()
      }
    ],
    folders: [{ path: SAMPLE_PARENT, granted_at: timestamp }],
    hiddenProjects: [],
    projects: [
      { path: SAMPLE_PARENT, kind: 'folder', status: 'available' },
      { path: SAMPLE_PROJECT, kind: 'repository', status: 'available' },
      { path: API_PROJECT, kind: 'repository', status: 'available' },
      { path: MONOREPO_PROJECT, kind: 'repository', status: 'available' },
      // The app hides an empty Git repository nested inside another one; this
      // sample nested repository is listed because it has its own .claude
      // settings, while still holding no skills.
      { path: NESTED_PROJECT, kind: 'repository', status: 'available' },
      { path: EMPTY_PROJECT, kind: 'repository', status: 'available' }
    ]
  }
}

export function sampleFindings(skill: SkillRow): LintFindingRow[] {
  const base = {
    skill_id: skill.id,
    detected_at: skill.last_scanned_at,
    detail: null,
    file_path: 'SKILL.md',
    line_number: 1
  }
  if (skill.id === 5)
    return [
      {
        ...base,
        id: 1,
        rule_id: 'missing-mcp-server',
        severity: 'warning',
        message: 'Referenced MCP server “figma” is not configured.',
        line_number:
          sampleDocument(skill)
            .split('\n')
            .findIndex((line) => line.includes('mcp__figma__')) + 1
      }
    ]
  if (skill.shadowed_by_skill_id !== null)
    return [
      {
        ...base,
        id: 2,
        rule_id: 'name-collision',
        severity: 'warning',
        message: 'A global skill with this name always takes precedence.'
      }
    ]
  if (skill.name === 'docs:docs')
    return [
      {
        ...base,
        id: 3,
        rule_id: 'broken-file-paths',
        severity: 'warning',
        message: 'Referenced file “references/style-guide.md” was not found.',
        line_number:
          sampleDocument(skill)
            .split('\n')
            .findIndex((line) => line.includes('references/style-guide.md')) + 1
      }
    ]
  if (skill.id === 18)
    return [
      {
        ...base,
        id: 4,
        rule_id: 'missing-description',
        severity: 'error',
        message: 'No non-empty description was found in the frontmatter.',
        line_number: 3
      }
    ]
  return []
}

function sampleDocument(skill: SkillRow): string {
  const frontmatter = [
    '---',
    `name: ${skill.name}`,
    `description: ${skill.description === null ? '' : JSON.stringify(skill.description)}`,
    ...(skill.model_invocable === 0 ? ['disable-model-invocation: true'] : []),
    ...(skill.metadata_json ? [`metadata: ${skill.metadata_json}`] : []),
    'allowed-tools: Read, Bash',
    '---'
  ].join('\n')
  const exampleReference =
    skill.id === 5
      ? 'Use `mcp__figma__get_design_context` to inspect the design.\n\n'
      : skill.name === 'docs:docs'
        ? 'Read the [style guide](references/style-guide.md) before writing.\n\n'
        : ''
  return `${frontmatter}\n\n# ${skill.name}\n\n${skill.description ?? 'Document the skill’s trigger and purpose.'}\n\n${exampleReference}## Workflow\n\n1. Read the relevant code and project conventions.\n2. Identify changes that improve correctness and clarity.\n3. Verify the result and explain any remaining issues.\n\nSee the [review checklist](references/checklist.md) before finishing.\n\n## Output\n\n| Field | Description |\n| --- | --- |\n| Finding | A concrete issue and its impact |\n| Evidence | File, line, and reproducible behavior |\n\nUse \`scripts/check.ts\` for the local check.\n`
}

export function sampleFiles(skill: SkillRow): SkillFile[] {
  const content = sampleDocument(skill)
  return [
    { relativePath: 'SKILL.md', content, status: 'ok' },
    {
      relativePath: 'references/checklist.md',
      content:
        '# Review checklist\n\n- Check the intended behavior.\n- Exercise keyboard and pointer interactions.\n- Verify responsive layouts.\n\nReturn to [SKILL.md](../SKILL.md).',
      status: 'ok'
    },
    {
      relativePath: 'scripts/check.ts',
      content:
        'export function validateChanges(files: string[]): boolean {\n  return files.length > 0 && files.every((file) => file.trim().length > 0)\n}\n',
      status: 'ok'
    },
    ...Array.from({ length: 24 }, (_, index): SkillFile => ({
      relativePath: `references/examples/example-${String(index + 1).padStart(2, '0')}.md`,
      content: `# Example ${index + 1}\n\nA small, reproducible review scenario.`,
      status: 'ok'
    })),
    { relativePath: 'assets/icon.png', content: null, status: 'unreadable' },
    {
      relativePath: 'data/large-report.json',
      content: null,
      status: 'too_large'
    },
    {
      relativePath: 'data/archived-log.txt',
      content: null,
      status: 'preview_limit'
    }
  ]
}
