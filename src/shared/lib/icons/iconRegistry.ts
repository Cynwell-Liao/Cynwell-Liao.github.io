import { BsOpenai } from 'react-icons/bs'
import { DiMsqlServer } from 'react-icons/di'
import { FaAws, FaDatabase, FaDocker, FaJava } from 'react-icons/fa'
import {
  SiArgo,
  SiClaude,
  SiDjango,
  SiDocker,
  SiDotnet,
  SiElasticsearch,
  SiFastapi,
  SiFirebase,
  SiFlask,
  SiGo,
  SiGooglecloud,
  SiGooglegemini,
  SiGrafana,
  SiHtml5,
  SiHelm,
  SiHuggingface,
  SiJavascript,
  SiKubernetes,
  SiLangchain,
  SiLangchaincorporate,
  SiMongodb,
  SiMysql,
  SiNextdotjs,
  SiNodedotjs,
  SiOllama,
  SiOpentelemetry,
  SiPostgresql,
  SiPrometheus,
  SiPython,
  SiPytorch,
  SiReact,
  SiRedis,
  SiSplunk,
  SiSpringboot,
  SiTerraform,
  SiTemporal,
  SiTypescript,
} from 'react-icons/si'
import { TbBrandCSharp } from 'react-icons/tb'
import { VscAzure } from 'react-icons/vsc'

import type { IconKey } from './iconKeys'
import type { IconType } from 'react-icons'

/**
 * Flat registry mapping string keys to react-icons components.
 *
 * Skill content references icons by these keys (e.g. `"icon": "java"`).
 * Add new public keys to `iconKeys.ts`, then map the matching component here.
 */
const iconRegistry = {
  // ── Languages ──
  java: FaJava,
  csharp: TbBrandCSharp,
  go: SiGo,
  python: SiPython,
  typescript: SiTypescript,
  javascript: SiJavascript,
  sql: FaDatabase,
  html: SiHtml5,

  // ── Backend & Frontend ──
  springboot: SiSpringboot,
  dotnet: SiDotnet,
  django: SiDjango,
  fastapi: SiFastapi,
  flask: SiFlask,
  temporal: SiTemporal,
  nodejs: SiNodedotjs,
  nextjs: SiNextdotjs,
  react: SiReact,

  // ── ML & AI ──
  claude: SiClaude,
  gemini: SiGooglegemini,
  ollama: SiOllama,
  openai: BsOpenai,
  langchain: SiLangchain,
  huggingface: SiHuggingface,
  pytorch: SiPytorch,

  // ── Observability ──
  // LangSmith uses the corporate symbol, distinct from the LangChain framework.
  langsmith: SiLangchaincorporate,
  opentelemetry: SiOpentelemetry,
  prometheus: SiPrometheus,
  grafana: SiGrafana,
  splunk: SiSplunk,

  // ── Cloud & Kubernetes ──
  gcp: SiGooglecloud,
  aws: FaAws,
  azure: VscAzure,
  docker: SiDocker,
  'docker-alt': FaDocker,
  helm: SiHelm,
  kubernetes: SiKubernetes,
  argocd: SiArgo,
  terraform: SiTerraform,

  // ── Databases ──
  postgresql: SiPostgresql,
  mysql: SiMysql,
  mssql: DiMsqlServer,
  firestore: SiFirebase,
  mongodb: SiMongodb,
  redis: SiRedis,
  elasticsearch: SiElasticsearch,
} satisfies Record<IconKey, IconType>

export const resolveIcon = (key: IconKey | undefined): IconType | undefined =>
  key ? iconRegistry[key] : undefined
