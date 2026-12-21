import type { Locale } from "./types";

/**
 * Landing page copy for every supported locale.
 *
 * Availability wording is bound to verified product state: Sales Agent is
 * available, Instagram business messaging is in beta, everything else is
 * explicitly "coming soon". No metrics, customers or certifications appear
 * here because none are verified. The free trial amount (300 credits for 14
 * days, granted when the first channel is connected) mirrors the trial pack in
 * ydeck-main-cloud-server src/modules/commercial/defaultPlans.ts, and "a typical
 * reply uses 1 credit" mirrors the note on USAGE_PRICING in
 * src/modules/credits/creditPrices.ts (test chats are priced at 0 there); change
 * both together.
 */

export type LandingCopy = {
  nav: { product: string; how: string; agents: string; pricing: string };
  cta: { try: string; demo: string; signIn: string; console: string; rollout: string };
  a11y: { openMenu: string; closeMenu: string; language: string; skip: string };
  hero: { eyebrow: string; title: string[]; sub: string; note: string };
  demo: {
    title: string;
    label: string;
    channel: string;
    agentOn: string;
    agentPaused: string;
    humanControl: string;
    automation: string;
    automationOn: string;
    automationOff: string;
    source: string;
    lead: string;
    fields: { size: string; interest: string; status: string };
    values: { size: string; interest: string; status: string };
    customer: string;
    agentReply: string;
    roles: { customer: string; agent: string; human: string };
    takeOver: string;
    reset: string;
    replyPlaceholder: string;
    send: string;
    announceTakeover: string;
    announceReset: string;
    nav: { label: string; conversations: string; leads: string; channels: string; knowledge: string };
  };
  foundation: { knowledge: [string, string]; channels: [string, string]; oversight: [string, string] };
  how: { title: string; sub: string; stages: { title: string; text: string; fragTitle: string; fragText: string }[] };
  workspace: {
    eyebrow: string;
    title: string[];
    lead: string;
    cols: { title: string; items: string[] }[];
  };
  product: {
    title: string[];
    agent: { role: string; name: string; items: string[] };
    operator: { role: string; name: string; items: string[] };
  };
  channels: {
    title: string;
    sub: string;
    beta: string;
    soon: string;
    items: { name: string; text: string; live: boolean }[];
  };
  knowledge: {
    eyebrow: string;
    title: string;
    lead: string;
    points: { title: string; text: string }[];
    panelTitle: string;
    panelNote: string;
    rows: { title: string; text: string }[];
  };
  control: {
    title: string;
    sub: string;
    items: { title: string; text: string; value: string }[];
  };
  cases: { title: string; items: { title: string; text: string }[] };
  catalog: {
    title: string[];
    featured: { name: string; text: string; status: string };
    plannedLabel: string;
    soon: string;
    planned: { name: string; text: string }[];
  };
  start: { title: string; sub: string; steps: { title: string; text: string }[] };
  pricing: { eyebrow: string; title: string; lead: string; cta: string; factors: { title: string; text: string }[] };
  faq: { title: string; items: { q: string; a: string }[] };
  final: { title: string[]; sub: string; note: string };
  footer: {
    tagline: string;
    product: string;
    agentsChannels: string;
    company: string;
    links: { product: [string, string][]; agents: [string, string][]; company: [string, string][] };
    rights: string;
  };
};

const en: LandingCopy = {
  nav: { product: "Product", how: "How it works", agents: "Agents", pricing: "Pricing" },
  cta: { try: "Try Sales Agent", demo: "Book a demo", signIn: "Sign in", console: "Go to workspace", rollout: "Discuss your rollout" },
  a11y: { openMenu: "Open menu", closeMenu: "Close menu", language: "Language", skip: "Skip to content" },
  hero: {
    eyebrow: "AI agent workspace for companies",
    title: ["Your AI team.", "One company workspace."],
    sub: "AI agents powered by your company knowledge. Start with sales. Keep your team in control.",
    note: "Instagram beta available",
  },
  demo: {
    title: "Sales Operator",
    label: "Illustrative demo",
    channel: "Instagram",
    agentOn: "Sales Agent active",
    agentPaused: "Sales Agent paused",
    humanControl: "Human in control",
    automation: "Automated replies",
    automationOn: "On",
    automationOff: "Off",
    source: "Answered using approved company knowledge",
    lead: "Lead details",
    fields: { size: "Team size", interest: "Interest", status: "Status" },
    values: { size: "20 people", interest: "Sales automation", status: "Needs review" },
    customer: "Do you offer a plan for a team of 20?",
    agentReply: "Yes. I can help you find the right plan. What would your team like to automate?",
    roles: { customer: "Customer", agent: "Sales Agent", human: "Your team" },
    takeOver: "Take over",
    reset: "Reset demo",
    replyPlaceholder: "Write a reply…",
    send: "Send",
    announceTakeover: "You are now in control of this sample conversation. Agent replies are paused.",
    announceReset: "Sample conversation reset. Sales Agent is active again.",
    nav: { label: "Workspace", conversations: "Conversations", leads: "Leads", channels: "Channels", knowledge: "Knowledge" },
  },
  foundation: {
    knowledge: ["Company knowledge", "Answers come from information you approve."],
    channels: ["Connected channels", "Conversations arrive from channels you connect."],
    oversight: ["Human oversight", "Your team reviews and steps in at any point."],
  },
  how: {
    title: "From first message to the next step.",
    sub: "One agent handles the conversation. Your team guides the work.",
    stages: [
      {
        title: "Answer with context",
        text: "Use approved company information to answer customer questions.",
        fragTitle: "Customer asks",
        fragText: "“Do you offer a plan for a team of 20?”",
      },
      {
        title: "Find the opportunity",
        text: "Capture useful lead details and identify the next step.",
        fragTitle: "Captured",
        fragText: "Team size 20 · Interest: sales automation",
      },
      {
        title: "Bring your team in",
        text: "Review the conversation and take over when human attention is needed.",
        fragTitle: "Handoff",
        fragText: "Status set to “Needs review” for a person to continue.",
      },
    ],
  },
  workspace: {
    eyebrow: "One company. One workspace.",
    title: ["A home for your agents.", "A clear view for your team."],
    lead: "Agents work inside a single company workspace, using the context you give them and reporting back where your team can see it.",
    cols: [
      { title: "Company context", items: ["Approved product and service information", "Business tools you connect", "Customer channels you enable"] },
      { title: "Specialized agents", items: ["Sales Agent, available today", "Additional agents planned", "Each scoped to a defined workflow"] },
      { title: "People in control", items: ["Operators supervise live work", "Conversations stay reviewable", "Anyone can take over"] },
      { title: "Useful results", items: ["Conversations with context", "Lead information captured", "A clear next step"] },
    ],
  },
  product: {
    title: ["Sales Agent does the work.", "Sales Operator keeps it visible."],
    agent: {
      role: "The agent",
      name: "Sales Agent",
      items: [
        "Handles incoming customer conversations",
        "Answers approved product and service questions",
        "Understands intent and maintains context",
        "Collects useful qualification details",
        "Helps identify the next step",
      ],
    },
    operator: {
      role: "The workspace",
      name: "Sales Operator",
      items: [
        "Reviews conversations and lead context",
        "Shows channel connection status",
        "Provides automated reply controls",
        "Supports pausing automation and human intervention",
      ],
    },
  },
  channels: {
    title: "Meet customers where they already are.",
    sub: "Start with Instagram business messaging. More connections are on the way.",
    beta: "Beta available",
    soon: "Coming soon",
    items: [
      { name: "Instagram", text: "Connect an eligible Instagram professional account and let Sales Agent handle incoming messages.", live: true },
      { name: "Telegram", text: "Planned as a connected customer channel.", live: false },
      { name: "WhatsApp", text: "Planned as a connected customer channel.", live: false },
      { name: "Facebook Messenger", text: "Planned as a connected customer channel.", live: false },
    ],
  },
  knowledge: {
    eyebrow: "Built around your business",
    title: "Give your agents company context.",
    lead: "An agent is only as useful as what it knows about your business. You decide what it can draw on and where it can act.",
    points: [
      { title: "Business knowledge", text: "Product information and approved answers your team stands behind." },
      { title: "Tools and integrations", text: "Connections scoped to the workflow the agent is responsible for." },
      { title: "Team oversight", text: "People stay close to customer-facing work rather than reviewing it after the fact." },
    ],
    panelTitle: "Company knowledge",
    panelNote: "Illustrative",
    rows: [
      { title: "Products & services", text: "What you sell and how it is positioned" },
      { title: "Customer questions", text: "Approved answers to recurring questions" },
      { title: "Sales playbook", text: "How your team qualifies and follows up" },
    ],
  },
  control: {
    title: "Your team stays in control.",
    sub: "Review conversations, pause automation, and step in when it matters.",
    items: [
      { title: "Automated replies", text: "Off until you deliberately enable them for a channel.", value: "Off by default" },
      { title: "Human handoff", text: "Any conversation can be taken over by a person at any time.", value: "Available" },
      { title: "Channel status", text: "Connection state stays visible in Sales Operator.", value: "Connected in demo" },
    ],
  },
  cases: {
    title: "One operation. Different perspectives.",
    items: [
      { title: "Sales teams", text: "Review incoming opportunities and continue conversations that need attention." },
      { title: "Managers", text: "Understand agent activity and supervise customer-facing work." },
      { title: "Operations", text: "Coordinate channel connections, agent settings, and daily workflows." },
    ],
  },
  catalog: {
    title: ["Start with sales.", "Build toward more."],
    featured: {
      name: "Sales Agent",
      text: "Handles incoming customer conversations on connected channels, captures lead context, and hands work to your team when a person is needed.",
      status: "Available now",
    },
    plannedLabel: "Planned agents",
    soon: "Coming soon",
    planned: [
      { name: "Reporting Agent", text: "Business analysis and management reporting." },
      { name: "1C Agents", text: "Workflows connected to accounting and 1C systems." },
      { name: "SAP Agents", text: "Enterprise data and operational workflows." },
      { name: "Finance Agent", text: "Financial analysis, reviews, and recurring work." },
    ],
  },
  start: {
    title: "Make the first workflow count.",
    sub: "Begin with a clear use case. Review it with your team. Expand when you are ready.",
    steps: [
      { title: "Define the work", text: "Choose the conversations and questions the agent should handle." },
      { title: "Prepare the context", text: "Agree on company information, channel setup, and handoff expectations." },
      { title: "Test together", text: "Review sample conversations before enabling customer-facing automation." },
      { title: "Run and review", text: "Monitor the operation and refine the workflow." },
    ],
  },
  pricing: {
    eyebrow: "Pricing",
    title: "Start free. Grow when it works.",
    lead: "Every new workspace gets 300 free credits to try Sales Agent for 14 days. The trial starts when you connect your first channel.",
    cta: "Start free",
    factors: [
      { title: "Free trial", text: "300 credits for 14 days: up to about 300 typical Sales Agent replies to your customers. Test chats in your workspace are free." },
      { title: "Monthly plans", text: "Paid plans add a monthly credit allowance, billed in UZS." },
      { title: "Larger rollouts", text: "For several teams or channels, we scope the setup with you." },
    ],
  },
  faq: {
    title: "Questions",
    items: [
      { q: "What is YDeck?", a: "YDeck is an AI agent workspace for companies. Specialized agents work with your company knowledge and connected channels, and your team supervises the work from one shared workspace." },
      { q: "How are Sales Agent and Sales Operator different?", a: "Sales Agent is the agent that handles customer conversations. Sales Operator is the workspace where your team reviews those conversations, manages channel connections, controls automated replies, and takes over when a person is needed." },
      { q: "Which channels can I connect today?", a: "Instagram business messaging is available in beta. Telegram, WhatsApp and Facebook Messenger are planned and not yet available to connect." },
      { q: "Can a person take over a conversation?", a: "Yes. Sales Operator supports pausing automated replies and human intervention, so a member of your team can continue any conversation directly." },
      { q: "Are reporting, finance, 1C, and SAP agents available?", a: "Not yet. Reporting Agent, Finance Agent, 1C Agents and SAP Agents are planned. Sales Agent is the agent available today." },
      { q: "How much does YDeck cost?", a: "New workspaces get 300 free credits for 14 days, starting when the first channel is connected. A typical Sales Agent reply uses 1 credit, so the trial covers up to about 300 customer replies; longer replies and learning your company documents use more, and test chats are free. After that, paid plans add a monthly credit allowance billed in UZS. For larger rollouts, contact us." },
    ],
  },
  final: {
    title: ["Put AI to work.", "Keep your team in control."],
    sub: "Start with customer conversations. Build from one company workspace.",
    note: "Sales Agent available · Instagram beta",
  },
  footer: {
    tagline: "AI agent workspace for companies. Starting with sales.",
    product: "Product",
    agentsChannels: "Agents & channels",
    company: "Company",
    links: {
      product: [
        ["How it works", "#how-it-works"],
        ["Company workspace", "#workspace"],
        ["Company knowledge", "#knowledge"],
        ["Getting started", "#getting-started"],
      ],
      agents: [
        ["Sales Agent", "#agents"],
        ["Sales Operator", "#product"],
        ["Channels", "#channels"],
        ["Planned agents", "#agents"],
      ],
      company: [
        ["Pricing", "#pricing"],
        ["FAQ", "#faq"],
        ["Contact", "mailto:admin@globance.co"],
      ],
    },
    rights: "All rights reserved.",
  },
};

const ru: LandingCopy = {
  nav: { product: "Продукт", how: "Как это работает", agents: "Агенты", pricing: "Стоимость" },
  cta: { try: "Попробовать Sales Agent", demo: "Запросить демо", signIn: "Войти", console: "В рабочее пространство", rollout: "Обсудить внедрение" },
  a11y: { openMenu: "Открыть меню", closeMenu: "Закрыть меню", language: "Язык", skip: "Перейти к содержимому" },
  hero: {
    eyebrow: "Рабочее пространство ИИ-агентов для компаний",
    title: ["Ваша ИИ-команда.", "Одно рабочее пространство."],
    sub: "ИИ-агенты, которые опираются на знания вашей компании. Начните с продаж. Контроль остается у команды.",
    note: "Instagram доступен в бете",
  },
  demo: {
    title: "Sales Operator",
    label: "Демонстрация",
    channel: "Instagram",
    agentOn: "Sales Agent активен",
    agentPaused: "Sales Agent на паузе",
    humanControl: "Управляет человек",
    automation: "Автоответы",
    automationOn: "Включены",
    automationOff: "Выключены",
    source: "Ответ на основе утвержденных знаний компании",
    lead: "Данные лида",
    fields: { size: "Размер команды", interest: "Интерес", status: "Статус" },
    values: { size: "20 человек", interest: "Автоматизация продаж", status: "Нужна проверка" },
    customer: "У вас есть тариф для команды из 20 человек?",
    agentReply: "Да. Я помогу подобрать подходящий тариф. Что ваша команда хотела бы автоматизировать?",
    roles: { customer: "Клиент", agent: "Sales Agent", human: "Ваша команда" },
    takeOver: "Взять управление",
    reset: "Сбросить демо",
    replyPlaceholder: "Напишите ответ…",
    send: "Отправить",
    announceTakeover: "Вы управляете этим примером диалога. Ответы агента приостановлены.",
    announceReset: "Пример диалога сброшен. Sales Agent снова активен.",
    nav: { label: "Пространство", conversations: "Диалоги", leads: "Лиды", channels: "Каналы", knowledge: "Знания" },
  },
  foundation: {
    knowledge: ["Знания компании", "Ответы берутся из информации, которую вы утвердили."],
    channels: ["Подключенные каналы", "Диалоги приходят из каналов, которые вы подключили."],
    oversight: ["Контроль человека", "Команда проверяет и вмешивается в любой момент."],
  },
  how: {
    title: "От первого сообщения до следующего шага.",
    sub: "Агент ведет диалог. Ваша команда направляет работу.",
    stages: [
      { title: "Отвечать с контекстом", text: "Использовать утвержденную информацию компании для ответов клиентам.", fragTitle: "Вопрос клиента", fragText: "«У вас есть тариф для команды из 20 человек?»" },
      { title: "Находить возможность", text: "Фиксировать полезные данные лида и определять следующий шаг.", fragTitle: "Зафиксировано", fragText: "Команда 20 · Интерес: автоматизация продаж" },
      { title: "Подключать команду", text: "Просматривать диалог и брать управление, когда нужен человек.", fragTitle: "Передача", fragText: "Статус «Нужна проверка» — продолжает человек." },
    ],
  },
  workspace: {
    eyebrow: "Одна компания. Одно пространство.",
    title: ["Дом для ваших агентов.", "Понятная картина для команды."],
    lead: "Агенты работают в едином рабочем пространстве компании, используют заданный вами контекст и отчитываются там, где это видно команде.",
    cols: [
      { title: "Контекст компании", items: ["Утвержденная информация о продуктах и услугах", "Бизнес-инструменты, которые вы подключаете", "Клиентские каналы, которые вы включаете"] },
      { title: "Специализированные агенты", items: ["Sales Agent доступен сегодня", "Другие агенты запланированы", "Каждый отвечает за свой процесс"] },
      { title: "Люди у руля", items: ["Операторы наблюдают за работой", "Диалоги доступны для проверки", "Любой может взять управление"] },
      { title: "Полезный результат", items: ["Диалоги с контекстом", "Собранные данные лида", "Понятный следующий шаг"] },
    ],
  },
  product: {
    title: ["Sales Agent делает работу.", "Sales Operator держит ее на виду."],
    agent: {
      role: "Агент",
      name: "Sales Agent",
      items: ["Ведет входящие диалоги с клиентами", "Отвечает на утвержденные вопросы о продуктах и услугах", "Понимает намерение и держит контекст", "Собирает полезные квалификационные данные", "Помогает определить следующий шаг"],
    },
    operator: {
      role: "Рабочее пространство",
      name: "Sales Operator",
      items: ["Показывает диалоги и контекст лида", "Отражает статус подключения каналов", "Дает управление автоответами", "Позволяет ставить автоматизацию на паузу и вмешиваться"],
    },
  },
  channels: {
    title: "Будьте там, где уже есть ваши клиенты.",
    sub: "Начните с Instagram business messaging. Другие подключения в работе.",
    beta: "Доступно в бете",
    soon: "Скоро",
    items: [
      { name: "Instagram", text: "Подключите подходящий профессиональный аккаунт Instagram — Sales Agent возьмет входящие сообщения.", live: true },
      { name: "Telegram", text: "Запланирован как клиентский канал.", live: false },
      { name: "WhatsApp", text: "Запланирован как клиентский канал.", live: false },
      { name: "Facebook Messenger", text: "Запланирован как клиентский канал.", live: false },
    ],
  },
  knowledge: {
    eyebrow: "Вокруг вашего бизнеса",
    title: "Дайте агентам контекст компании.",
    lead: "Агент полезен ровно настолько, насколько знает ваш бизнес. Вы решаете, на что он опирается и где может действовать.",
    points: [
      { title: "Знания бизнеса", text: "Информация о продуктах и утвержденные ответы, за которые команда отвечает." },
      { title: "Инструменты и интеграции", text: "Подключения, ограниченные рамками процесса агента." },
      { title: "Контроль команды", text: "Люди остаются рядом с работой с клиентами, а не проверяют ее постфактум." },
    ],
    panelTitle: "Знания компании",
    panelNote: "Пример",
    rows: [
      { title: "Продукты и услуги", text: "Что вы продаете и как это позиционируется" },
      { title: "Вопросы клиентов", text: "Утвержденные ответы на повторяющиеся вопросы" },
      { title: "Плейбук продаж", text: "Как команда квалифицирует и ведет дальше" },
    ],
  },
  control: {
    title: "Контроль остается у команды.",
    sub: "Просматривайте диалоги, ставьте автоматизацию на паузу и вмешивайтесь, когда это важно.",
    items: [
      { title: "Автоответы", text: "Выключены, пока вы осознанно не включите их для канала.", value: "Выключены по умолчанию" },
      { title: "Передача человеку", text: "Любой диалог может перейти к человеку в любой момент.", value: "Доступно" },
      { title: "Статус канала", text: "Состояние подключения видно в Sales Operator.", value: "Подключено в демо" },
    ],
  },
  cases: {
    title: "Одна работа. Разные взгляды.",
    items: [
      { title: "Отделы продаж", text: "Просматривают входящие возможности и продолжают диалоги, которым нужно внимание." },
      { title: "Руководители", text: "Понимают активность агента и контролируют работу с клиентами." },
      { title: "Операционные команды", text: "Координируют подключения каналов, настройки агента и ежедневные процессы." },
    ],
  },
  catalog: {
    title: ["Начните с продаж.", "Развивайте дальше."],
    featured: { name: "Sales Agent", text: "Ведет входящие диалоги в подключенных каналах, собирает контекст лида и передает работу команде, когда нужен человек.", status: "Доступен сейчас" },
    plannedLabel: "Запланированные агенты",
    soon: "Скоро",
    planned: [
      { name: "Reporting Agent", text: "Бизнес-анализ и управленческая отчетность." },
      { name: "1C Agents", text: "Процессы, связанные с учетом и системами 1С." },
      { name: "SAP Agents", text: "Корпоративные данные и операционные процессы." },
      { name: "Finance Agent", text: "Финансовый анализ, проверки и регулярная работа." },
    ],
  },
  start: {
    title: "Сделайте первый процесс значимым.",
    sub: "Начните с понятного сценария. Обсудите его с командой. Расширяйте, когда будете готовы.",
    steps: [
      { title: "Определите работу", text: "Выберите диалоги и вопросы, которые должен вести агент." },
      { title: "Подготовьте контекст", text: "Согласуйте информацию компании, настройку каналов и правила передачи." },
      { title: "Протестируйте вместе", text: "Разберите примеры диалогов до включения автоматизации для клиентов." },
      { title: "Запустите и проверяйте", text: "Следите за работой и улучшайте процесс." },
    ],
  },
  pricing: {
    eyebrow: "Стоимость",
    title: "Начните бесплатно. Растите, когда это работает.",
    lead: "Каждое новое рабочее пространство получает 300 бесплатных кредитов, чтобы попробовать Sales Agent в течение 14 дней. Пробный период начинается, когда вы подключаете первый канал.",
    cta: "Начать бесплатно",
    factors: [
      { title: "Бесплатный период", text: "300 кредитов на 14 дней: примерно до 300 обычных ответов Sales Agent вашим клиентам. Тестовые чаты в рабочем пространстве бесплатны." },
      { title: "Ежемесячные тарифы", text: "Платные тарифы дают ежемесячный запас кредитов, оплата в сумах." },
      { title: "Крупное внедрение", text: "Для нескольких команд или каналов мы настраиваем всё вместе с вами." },
    ],
  },
  faq: {
    title: "Вопросы",
    items: [
      { q: "Что такое YDeck?", a: "YDeck — рабочее пространство ИИ-агентов для компаний. Специализированные агенты работают со знаниями вашей компании и подключенными каналами, а команда контролирует работу в одном общем пространстве." },
      { q: "Чем отличаются Sales Agent и Sales Operator?", a: "Sales Agent — агент, который ведет диалоги с клиентами. Sales Operator — рабочее пространство, где команда просматривает эти диалоги, управляет подключением каналов и автоответами и берет управление, когда нужен человек." },
      { q: "Какие каналы можно подключить сегодня?", a: "Instagram business messaging доступен в бете. Telegram, WhatsApp и Facebook Messenger запланированы и пока недоступны для подключения." },
      { q: "Может ли человек взять диалог на себя?", a: "Да. Sales Operator позволяет ставить автоответы на паузу и вмешиваться, чтобы сотрудник продолжил любой диалог напрямую." },
      { q: "Доступны ли агенты для отчетности, финансов, 1С и SAP?", a: "Пока нет. Reporting Agent, Finance Agent, 1C Agents и SAP Agents запланированы. Сегодня доступен Sales Agent." },
      { q: "Сколько стоит YDeck?", a: "Новые рабочие пространства получают 300 бесплатных кредитов на 14 дней с момента подключения первого канала. Обычный ответ Sales Agent стоит 1 кредит, поэтому пробного периода хватает примерно на 300 ответов клиентам; длинные ответы и изучение документов компании расходуют больше, а тестовые чаты бесплатны. Дальше платные тарифы дают ежемесячный запас кредитов с оплатой в сумах. Для крупного внедрения свяжитесь с нами." },
    ],
  },
  final: {
    title: ["Запустите ИИ в работу.", "Контроль оставьте команде."],
    sub: "Начните с диалогов с клиентами. Стройте на одном рабочем пространстве компании.",
    note: "Sales Agent доступен · Instagram в бете",
  },
  footer: {
    tagline: "Рабочее пространство ИИ-агентов для компаний. Начинаем с продаж.",
    product: "Продукт",
    agentsChannels: "Агенты и каналы",
    company: "Компания",
    links: {
      product: [["Как это работает", "#how-it-works"], ["Рабочее пространство", "#workspace"], ["Знания компании", "#knowledge"], ["С чего начать", "#getting-started"]],
      agents: [["Sales Agent", "#agents"], ["Sales Operator", "#product"], ["Каналы", "#channels"], ["Планируемые агенты", "#agents"]],
      company: [["Стоимость", "#pricing"], ["Вопросы", "#faq"], ["Контакты", "mailto:admin@globance.co"]],
    },
    rights: "Все права защищены.",
  },
};

const uz: LandingCopy = {
  nav: { product: "Mahsulot", how: "Qanday ishlaydi", agents: "Agentlar", pricing: "Narx" },
  cta: { try: "Sales Agent’ni sinab ko‘rish", demo: "Demo so‘rash", signIn: "Kirish", console: "Ish maydoniga", rollout: "Joriy etishni muhokama qilish" },
  a11y: { openMenu: "Menyuni ochish", closeMenu: "Menyuni yopish", language: "Til", skip: "Asosiy qismga o‘tish" },
  hero: {
    eyebrow: "Kompaniyalar uchun AI agentlar ish maydoni",
    title: ["Sizning AI jamoangiz.", "Bitta kompaniya ish maydoni."],
    sub: "Kompaniya bilimlariga tayanadigan AI agentlar. Savdodan boshlang. Nazorat jamoangizda qoladi.",
    note: "Instagram beta rejimida",
  },
  demo: {
    title: "Sales Operator",
    label: "Namoyish",
    channel: "Instagram",
    agentOn: "Sales Agent faol",
    agentPaused: "Sales Agent to‘xtatildi",
    humanControl: "Nazorat insonda",
    automation: "Avtomatik javoblar",
    automationOn: "Yoqilgan",
    automationOff: "O‘chirilgan",
    source: "Tasdiqlangan kompaniya bilimlari asosida javob berildi",
    lead: "Mijoz ma’lumotlari",
    fields: { size: "Jamoa hajmi", interest: "Qiziqish", status: "Holat" },
    values: { size: "20 kishi", interest: "Savdo avtomatlashtirish", status: "Ko‘rib chiqish kerak" },
    customer: "20 kishilik jamoa uchun tarifingiz bormi?",
    agentReply: "Ha. Mos tarifni tanlashga yordam beraman. Jamoangiz nimani avtomatlashtirmoqchi?",
    roles: { customer: "Mijoz", agent: "Sales Agent", human: "Jamoangiz" },
    takeOver: "Nazoratni olish",
    reset: "Demoni tiklash",
    replyPlaceholder: "Javob yozing…",
    send: "Yuborish",
    announceTakeover: "Siz ushbu namuna suhbatni boshqaryapsiz. Agent javoblari to‘xtatildi.",
    announceReset: "Namuna suhbat tiklandi. Sales Agent yana faol.",
    nav: { label: "Ish maydoni", conversations: "Suhbatlar", leads: "Mijozlar", channels: "Kanallar", knowledge: "Bilimlar" },
  },
  foundation: {
    knowledge: ["Kompaniya bilimlari", "Javoblar siz tasdiqlagan ma’lumotdan olinadi."],
    channels: ["Ulangan kanallar", "Suhbatlar siz ulagan kanallardan keladi."],
    oversight: ["Inson nazorati", "Jamoangiz istalgan paytda ko‘rib chiqadi va aralashadi."],
  },
  how: {
    title: "Birinchi xabardan keyingi qadamgacha.",
    sub: "Agent suhbatni olib boradi. Jamoangiz ishni yo‘naltiradi.",
    stages: [
      { title: "Kontekst bilan javob berish", text: "Mijoz savollariga tasdiqlangan kompaniya ma’lumoti bilan javob berish.", fragTitle: "Mijoz so‘raydi", fragText: "“20 kishilik jamoa uchun tarifingiz bormi?”" },
      { title: "Imkoniyatni topish", text: "Foydali mijoz ma’lumotlarini yig‘ish va keyingi qadamni aniqlash.", fragTitle: "Yozib olindi", fragText: "Jamoa 20 · Qiziqish: savdo avtomatlashtirish" },
      { title: "Jamoani jalb qilish", text: "Suhbatni ko‘rib chiqish va inson e’tibori kerak bo‘lganda nazoratni olish.", fragTitle: "Topshirish", fragText: "Holat “Ko‘rib chiqish kerak” — davomini inson olib boradi." },
    ],
  },
  workspace: {
    eyebrow: "Bitta kompaniya. Bitta ish maydoni.",
    title: ["Agentlaringiz uchun uy.", "Jamoangiz uchun aniq manzara."],
    lead: "Agentlar yagona kompaniya ish maydonida ishlaydi, siz bergan kontekstdan foydalanadi va natijani jamoangiz ko‘radigan joyda qaytaradi.",
    cols: [
      { title: "Kompaniya konteksti", items: ["Tasdiqlangan mahsulot va xizmat ma’lumoti", "Siz ulagan biznes vositalari", "Siz yoqgan mijoz kanallari"] },
      { title: "Maxsus agentlar", items: ["Sales Agent bugun mavjud", "Boshqa agentlar rejalashtirilgan", "Har biri aniq jarayonga mo‘ljallangan"] },
      { title: "Nazorat insonda", items: ["Operatorlar ishni kuzatadi", "Suhbatlarni ko‘rib chiqish mumkin", "Istalgan xodim nazoratni oladi"] },
      { title: "Foydali natija", items: ["Kontekstli suhbatlar", "Yig‘ilgan mijoz ma’lumoti", "Aniq keyingi qadam"] },
    ],
  },
  product: {
    title: ["Sales Agent ishni bajaradi.", "Sales Operator uni ko‘rinib turishini ta’minlaydi."],
    agent: {
      role: "Agent",
      name: "Sales Agent",
      items: ["Kiruvchi mijoz suhbatlarini olib boradi", "Tasdiqlangan mahsulot va xizmat savollariga javob beradi", "Niyatni tushunadi va kontekstni saqlaydi", "Foydali malaka ma’lumotlarini yig‘adi", "Keyingi qadamni aniqlashga yordam beradi"],
    },
    operator: {
      role: "Ish maydoni",
      name: "Sales Operator",
      items: ["Suhbatlar va mijoz kontekstini ko‘rsatadi", "Kanal ulanish holatini ko‘rsatadi", "Avtomatik javoblarni boshqarish imkonini beradi", "Avtomatikani to‘xtatish va aralashuvni qo‘llab-quvvatlaydi"],
    },
  },
  channels: {
    title: "Mijozlaringiz allaqachon bor joyda bo‘ling.",
    sub: "Instagram business messaging bilan boshlang. Boshqa ulanishlar yo‘lda.",
    beta: "Beta rejimida",
    soon: "Tez orada",
    items: [
      { name: "Instagram", text: "Mos Instagram professional akkauntini ulang — Sales Agent kiruvchi xabarlarni oladi.", live: true },
      { name: "Telegram", text: "Mijoz kanali sifatida rejalashtirilgan.", live: false },
      { name: "WhatsApp", text: "Mijoz kanali sifatida rejalashtirilgan.", live: false },
      { name: "Facebook Messenger", text: "Mijoz kanali sifatida rejalashtirilgan.", live: false },
    ],
  },
  knowledge: {
    eyebrow: "Biznesingiz atrofida",
    title: "Agentlarga kompaniya kontekstini bering.",
    lead: "Agent biznesingiz haqida nimani bilsa, shuncha foydali. Nimaga tayanishini va qayerda ish ko‘rishini siz hal qilasiz.",
    points: [
      { title: "Biznes bilimlari", text: "Jamoangiz javob beradigan mahsulot ma’lumoti va tasdiqlangan javoblar." },
      { title: "Vositalar va integratsiyalar", text: "Agent mas’ul bo‘lgan jarayon doirasidagi ulanishlar." },
      { title: "Jamoa nazorati", text: "Odamlar mijoz bilan ishga yaqin turadi, keyin tekshirmaydi." },
    ],
    panelTitle: "Kompaniya bilimlari",
    panelNote: "Namuna",
    rows: [
      { title: "Mahsulot va xizmatlar", text: "Nimani sotasiz va qanday taqdim etasiz" },
      { title: "Mijoz savollari", text: "Takrorlanadigan savollarga tasdiqlangan javoblar" },
      { title: "Savdo qo‘llanmasi", text: "Jamoangiz qanday malaka aniqlaydi va davom etadi" },
    ],
  },
  control: {
    title: "Nazorat jamoangizda qoladi.",
    sub: "Suhbatlarni ko‘rib chiqing, avtomatikani to‘xtating va kerak bo‘lganda aralashing.",
    items: [
      { title: "Avtomatik javoblar", text: "Kanal uchun ongli ravishda yoqmaguningizcha o‘chirilgan.", value: "Sukut bo‘yicha o‘chiq" },
      { title: "Insonga topshirish", text: "Istalgan suhbatni istalgan paytda inson olishi mumkin.", value: "Mavjud" },
      { title: "Kanal holati", text: "Ulanish holati Sales Operator’da ko‘rinib turadi.", value: "Demoda ulangan" },
    ],
  },
  cases: {
    title: "Bitta ish. Turli nuqtai nazarlar.",
    items: [
      { title: "Savdo jamoalari", text: "Kiruvchi imkoniyatlarni ko‘rib chiqadi va e’tibor kerak suhbatlarni davom ettiradi." },
      { title: "Rahbarlar", text: "Agent faoliyatini tushunadi va mijoz bilan ishni nazorat qiladi." },
      { title: "Operatsion jamoalar", text: "Kanal ulanishlari, agent sozlamalari va kundalik jarayonlarni muvofiqlashtiradi." },
    ],
  },
  catalog: {
    title: ["Savdodan boshlang.", "Keyin kengaytiring."],
    featured: { name: "Sales Agent", text: "Ulangan kanallarda kiruvchi suhbatlarni olib boradi, mijoz kontekstini yig‘adi va inson kerak bo‘lganda ishni jamoaga topshiradi.", status: "Hozir mavjud" },
    plannedLabel: "Rejalashtirilgan agentlar",
    soon: "Tez orada",
    planned: [
      { name: "Reporting Agent", text: "Biznes tahlili va boshqaruv hisoboti." },
      { name: "1C Agents", text: "Buxgalteriya va 1C tizimlari bilan bog‘liq jarayonlar." },
      { name: "SAP Agents", text: "Korporativ ma’lumot va operatsion jarayonlar." },
      { name: "Finance Agent", text: "Moliyaviy tahlil, tekshiruv va muntazam ish." },
    ],
  },
  start: {
    title: "Birinchi jarayonni ahamiyatli qiling.",
    sub: "Aniq ssenariydan boshlang. Jamoangiz bilan ko‘rib chiqing. Tayyor bo‘lganda kengaytiring.",
    steps: [
      { title: "Ishni aniqlang", text: "Agent olib boradigan suhbat va savollarni tanlang." },
      { title: "Kontekstni tayyorlang", text: "Kompaniya ma’lumoti, kanal sozlamasi va topshirish qoidalarini kelishing." },
      { title: "Birga sinang", text: "Mijozlarga avtomatikani yoqishdan oldin namuna suhbatlarni ko‘rib chiqing." },
      { title: "Ishga tushiring va kuzating", text: "Ishni kuzating va jarayonni yaxshilang." },
    ],
  },
  pricing: {
    eyebrow: "Narx",
    title: "Bepul boshlang. Natija bo‘lsa, kengaytiring.",
    lead: "Har bir yangi ish maydoni Sales Agent’ni 14 kun sinab ko‘rish uchun 300 ta bepul kredit oladi. Sinov muddati birinchi kanalni ulaganingizda boshlanadi.",
    cta: "Bepul boshlash",
    factors: [
      { title: "Bepul sinov", text: "14 kunga 300 kredit: mijozlaringizga Sales Agent’ning taxminan 300 tagacha oddiy javobi. Ish maydonidagi sinov suhbatlari bepul." },
      { title: "Oylik tariflar", text: "Pullik tariflar har oy kredit beradi, to‘lov so‘mda." },
      { title: "Katta joriy etish", text: "Bir nechta jamoa yoki kanal uchun sozlashni siz bilan birga belgilaymiz." },
    ],
  },
  faq: {
    title: "Savollar",
    items: [
      { q: "YDeck nima?", a: "YDeck — kompaniyalar uchun AI agentlar ish maydoni. Maxsus agentlar kompaniya bilimlari va ulangan kanallar bilan ishlaydi, jamoangiz esa ishni yagona umumiy maydondan nazorat qiladi." },
      { q: "Sales Agent va Sales Operator farqi nimada?", a: "Sales Agent — mijoz suhbatlarini olib boradigan agent. Sales Operator — jamoangiz shu suhbatlarni ko‘rib chiqadigan, kanal ulanishlari va avtomatik javoblarni boshqaradigan hamda inson kerak bo‘lganda nazoratni oladigan ish maydoni." },
      { q: "Bugun qaysi kanallarni ulash mumkin?", a: "Instagram business messaging beta rejimida mavjud. Telegram, WhatsApp va Facebook Messenger rejalashtirilgan va hali ulanmaydi." },
      { q: "Inson suhbatni o‘z qo‘liga olishi mumkinmi?", a: "Ha. Sales Operator avtomatik javoblarni to‘xtatish va aralashuvni qo‘llab-quvvatlaydi, shunda xodim istalgan suhbatni to‘g‘ridan-to‘g‘ri davom ettiradi." },
      { q: "Hisobot, moliya, 1C va SAP agentlari mavjudmi?", a: "Hali yo‘q. Reporting Agent, Finance Agent, 1C Agents va SAP Agents rejalashtirilgan. Bugun Sales Agent mavjud." },
      { q: "YDeck qancha turadi?", a: "Yangi ish maydonlari birinchi kanal ulangandan boshlab 14 kunga 300 ta bepul kredit oladi. Sales Agent’ning oddiy javobi 1 kredit turadi, shuning uchun sinov muddati taxminan 300 tagacha mijoz javobiga yetadi; uzun javoblar va kompaniya hujjatlarini o‘rganish ko‘proq sarflaydi, sinov suhbatlari esa bepul. Keyin pullik tariflar har oy kredit beradi, to‘lov so‘mda. Katta joriy etish uchun biz bilan bog‘laning." },
    ],
  },
  final: {
    title: ["AI’ni ishga soling.", "Nazoratni jamoangizda saqlang."],
    sub: "Mijoz suhbatlaridan boshlang. Bitta kompaniya ish maydonidan rivojlantiring.",
    note: "Sales Agent mavjud · Instagram beta",
  },
  footer: {
    tagline: "Kompaniyalar uchun AI agentlar ish maydoni. Savdodan boshlaymiz.",
    product: "Mahsulot",
    agentsChannels: "Agentlar va kanallar",
    company: "Kompaniya",
    links: {
      product: [["Qanday ishlaydi", "#how-it-works"], ["Ish maydoni", "#workspace"], ["Kompaniya bilimlari", "#knowledge"], ["Qayerdan boshlash", "#getting-started"]],
      agents: [["Sales Agent", "#agents"], ["Sales Operator", "#product"], ["Kanallar", "#channels"], ["Rejalashtirilgan agentlar", "#agents"]],
      company: [["Narx", "#pricing"], ["Savollar", "#faq"], ["Aloqa", "mailto:admin@globance.co"]],
    },
    rights: "Barcha huquqlar himoyalangan.",
  },
};

export const landingCopy: Record<Locale, LandingCopy> = { en, ru, uz };
