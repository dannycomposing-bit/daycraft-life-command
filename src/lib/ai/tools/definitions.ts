import type { OpenAiToolDefinition } from "../api-types";

export const LIFE_OS_TOOL_NAMES = [
  "get_projects",
  "get_tasks",
  "get_daily_schedule",
  "get_productivity_stats",
  "create_task",
  "update_task",
  "complete_task",
  "create_project",
] as const;

export type LifeOsToolName = (typeof LIFE_OS_TOOL_NAMES)[number];

export const WRITE_TOOL_NAMES = new Set<LifeOsToolName>([
  "create_task",
  "update_task",
  "complete_task",
  "create_project",
]);

export const READ_TOOL_NAMES = new Set<LifeOsToolName>([
  "get_projects",
  "get_tasks",
  "get_daily_schedule",
  "get_productivity_stats",
]);

export const LIFE_OS_OPENAI_TOOLS: OpenAiToolDefinition[] = [
  {
    type: "function",
    function: {
      name: "get_projects",
      description: "List all projects with id, name, category, progress, and description.",
      parameters: { type: "object", properties: {}, additionalProperties: false },
    },
  },
  {
    type: "function",
    function: {
      name: "get_tasks",
      description: "List schedule tasks, optionally filtered by date (yyyy-MM-dd) and done status.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string", description: "Filter by date yyyy-MM-dd" },
          done: { type: "boolean", description: "Filter by completion" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_daily_schedule",
      description: "Hour-by-hour schedule blocks for a day, sorted by hour.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string", description: "Date yyyy-MM-dd, defaults to today" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "get_productivity_stats",
      description: "Day completion stats plus 7-day hours summary and today's pomodoro count.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string", description: "Anchor date yyyy-MM-dd, defaults to today" },
        },
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_task",
      description: "Create a new hour-block task on the schedule. Requires user approval before running.",
      parameters: {
        type: "object",
        properties: {
          date: { type: "string" },
          hour: { type: "integer", minimum: 6, maximum: 23 },
          title: { type: "string" },
          duration: { type: "integer", minimum: 15, maximum: 180 },
          category: { type: "string", enum: ["content", "dev", "skill", "health"] },
        },
        required: ["date", "hour", "title", "category"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "update_task",
      description: "Update an existing task by id. Requires user approval before running.",
      parameters: {
        type: "object",
        properties: {
          id: { type: "string" },
          title: { type: "string" },
          hour: { type: "integer", minimum: 6, maximum: 23 },
          duration: { type: "integer", minimum: 15, maximum: 180 },
          category: { type: "string", enum: ["content", "dev", "skill", "health"] },
          done: { type: "boolean" },
        },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "complete_task",
      description: "Mark a task as done by id. Requires user approval before running.",
      parameters: {
        type: "object",
        properties: { id: { type: "string" } },
        required: ["id"],
        additionalProperties: false,
      },
    },
  },
  {
    type: "function",
    function: {
      name: "create_project",
      description: "Create a new project. Requires user approval before running.",
      parameters: {
        type: "object",
        properties: {
          name: { type: "string" },
          category: { type: "string", enum: ["content", "dev", "skill", "health"] },
          description: { type: "string" },
          progress: { type: "integer", minimum: 0, maximum: 100 },
        },
        required: ["name", "category"],
        additionalProperties: false,
      },
    },
  },
];