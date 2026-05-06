# ProShop MERN MCP Server

MCP-сервер (Model Context Protocol) для проекта ProShop MERN.

## Техническое решение

### Стек

| Компонент | Технология | Назначение |
|-----------|-----------|------------|
| Runtime | Node.js 20+ | Среда выполнения |
| Язык | TypeScript 5 | Типизация и компиляция |
| MCP SDK | `@modelcontextprotocol/sdk` | Реализация протокола MCP |
| Валидация | Zod | Описание и валидация схем инструментов |
| Транспорт | stdio | Коммуникация с MCP-клиентом |

### Архитектура

```
src/
└── index.ts          # Точка входа: создание сервера, регистрация tools/resources
```

Сервер использует **stdio-транспорт** — клиент (например, Claude Desktop, Copilot CLI) запускает процесс и общается с ним через stdin/stdout по протоколу JSON-RPC.

### Текущие возможности (заглушки)

- **Tool `ping`** — health-check, возвращает `"pong"`
- **Tool `echo`** — возвращает переданное сообщение (демонстрация Zod-валидации параметров)
- **Resource `server://status`** — JSON со статусом и uptime сервера

### Запуск

```bash
# Разработка (tsx, hot-reload не требуется)
npm run dev

# Сборка
npm run build

# Продакшн
npm start
```

### Подключение к MCP-клиенту

Пример конфигурации для Claude Desktop (`claude_desktop_config.json`):

```json
{
  "mcpServers": {
    "proshop": {
      "command": "node",
      "args": ["/absolute/path/to/dist/index.js"]
    }
  }
}
```

### Планы развития

- [ ] Добавить реальные tools для работы с данными ProShop (продукты, заказы, пользователи)
- [ ] Подключение к MongoDB через Mongoose
- [ ] Добавить prompts для типовых сценариев
- [ ] SSE/HTTP-транспорт как альтернатива stdio

## Лицензия

ISC
