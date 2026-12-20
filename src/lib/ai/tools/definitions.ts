import type { OpenAiToolDefinition } from "../api-types";
import { requiresWriteConfirmation } from "../nl-command/risk";

export const CANONICAL_TOOL_NAMES = [
  "query_tasks",
  "query_schedule",
  "query_projects",
  "query_habits",
  "query_weekly_metrics",
  "create_task",
  "schedule_task",
  "schedule_tasks",
  "update_task",
  "reschedule_task",
  "complete_task",
  "delete_task",
  "create_project",
  "update_project",
  "create_habit",
  "update_habit",
  "create_note",
  "get_projects",
  "get_tasks",
  "get_daily_schedule",
  "get_productivity_stats",
] as const;

export type LifeOsToolName = (typeof CANONICAL_TOOL_NAMES)[number];

const LEGACY_MAP: Record<string, LifeOsToolName> = {
  get_projects: "query_projects",
  get_tasks: "query_tasks",
  get_daily_schedule: "query_schedule",
};

export function normalizeToolName(name: string): LifeOsToolName | null {
  if ((CANONICAL_TOOL_NAMES as readonly string[]).includes(name)) return name as LifeOsToolName;
  const mapped = LEGACY_MAP[name];
  return mapped ?? null;
}

export const LIFE_OS_TOOL_NAMES = CANONICAL_TOOL_NAMES;

export const WRITE_TOOL_NAMES = new Set<LifeOsToolName>(
  CANONICAL_TOOL_NAMES.filter((n) => requiresWriteConfirmation(n)),
);

export const READ_TOOL_NAMES = new Set<LifeOsToolName>(
  CANONICAL_TOOL_NAMES.filter((n) => !requiresWriteConfirmation(n)),
);

const taskTimeProps = {
  startMinute: { type: "integer", minimum: 0, maximum: 1439 },
  hour: { type: "integer", minimum: 0, maximum: 23 },
  minute: { type: "integer", minimum: 0, maximum: 59 },
} as const;

const categoryProps = {
  categoryId: { type: "string" },
  category: { type: "string", enum: ["content", "dev", "skill", "health"] },
} as const;

const taskRefProps = {
  id: { type: "string", description: "Task id when known" },
  taskQuery: { type: "string", description: "Title search when id unknown" },
  date: { type: "string", description: "Narrow search to a day yyyy-MM-dd" },
} as const;

const PRIMARY_TOOLS: OpenAiToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "query_tasks",
      description: "List or filter tasks. Use overdue:true for overdue work. Read-only.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string" },
          done: { type: "boolean" },
          overdue: { type: "boolean" },
          titleContains: { type: "string" },
          categoryId: { type: "string" },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_schedule",
      description: "Daily schedule blocks for a date, sorted by time. Read-only.",
      parameters: {
        type: "object",
        properties: { date: { type: "string" } },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "query_projects",
      description: "List all projects. Read-only.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "query_habits",
      description: "List habits and streak context. Read-only.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "query_weekly_metrics",
      description: "ISO week productivity metrics computed in-app (authoritative numbers). Read-only.",
      parameters: {
        type: "object",
        properties: {
          weekKey: { type: "string", description: "yyyy-Www" },
          date: { type: "string", description: "Anchor date to infer week" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create one schedule block. Requires user confirmation. Provide startMinute or hour.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string" },
          title: { type: "string" },
          duration: { type: "integer", minimum: 15, maximum: 480 },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
          projectId: { type: "string" },
          ...taskTimeProps,
          ...categoryProps,
        },
        required: ["date", "title"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_task",
      description: "Alias of create_task for natural scheduling commands.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string" },
          title: { type: "string" },
          duration: { type: "integer", minimum: 15, maximum: 480 },
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
          ...taskTimeProps,
          ...categoryProps,
        },
        required: ["date", "title"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "schedule_tasks",
      description: "Create multiple blocks in one confirmed batch (e.g. workouts for the week).",
      parameters: {
        type: "object",
        properties: {
          tasks: {
            type: "array",
            items: {
              type: "object",
              properties: {
                date: { type: "string" },
                title: { type: "string" },
                duration: { type: "integer" },
                ...taskTimeProps,
                ...categoryProps,
              },
              required: ["date", "title"],
            },
          },
        },
        required: ["tasks"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task",
      description: "Update task fields by id or taskQuery. Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          ...taskRefProps,
          title: { type: "string" },
          date: { type: "string" },
          duration: { type: "integer" },
          done: { type: "boolean" },
          ...taskTimeProps,
          ...categoryProps,
          priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "reschedule_task",
      description: "Move a task to a new time (and optional date). Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          ...taskRefProps,
          date: { type: "string" },
          duration: { type: "integer" },
          ...taskTimeProps,
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_task",
      description: "Mark a task done by id or taskQuery. Requires confirmation.",
      parameters: {
        type: "object",
        properties: { ...taskRefProps },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "delete_task",
      description: "Permanently delete a task. Always requires explicit user confirmation.",
      parameters: {
        type: "object",
        properties: { ...taskRefProps },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_project",
      description: "Create a project. Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          description: { type: "string" },
          progress: { type: "integer", minimum: 0, maximum: 100 },
          ...categoryProps,
        },
        required: ["name"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_project",
      description: "Update a project by id or projectQuery. Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          projectQuery: { type: "string" },
          name: { type: "string" },
          description: { type: "string" },
          progress: { type: "integer" },
          ...categoryProps,
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_habit",
      description: "Create a habit. Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          icon: { type: "string", enum: ["languages", "guitar", "dumbbell", "book"] },
        },
        required: ["name"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_habit",
      description: "Rename or change habit icon. Requires confirmation.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          habitQuery: { type: "string" },
          name: { type: "string" },
          icon: { type: "string", enum: ["languages", "guitar", "dumbbell", "book"] },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_note",
      description: "Capture a brain-dump note (same pipeline as Brain Dump). Requires confirmation.",
      parameters: {
        type: "object",
        properties: { text: { type: "string" } },
        required: ["text"],
        additionalProperties: false,
      },
    },
  },
];

export const LIFE_OS_OPENAI_TOOLS: OpenAiToolDefinition[] = PRIMARY_TOOLS;