# C4-диаграммы: Telegram-бот

Архитектура Telegram-бота на трёх уровнях модели C4:

1. **Context** — бот как единое целое, его пользователи и внешние системы.
2. **Container** — из каких запускаемых частей состоит система и как они связаны.
3. **Component** — из каких модулей состоит приложение бота.

Диаграммы написаны на [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML).
Каждая диаграмма лежит в отдельном файле `.puml` рядом с этим README. Как их посмотреть:

- в WebStorm / IntelliJ — плагин **PlantUML Integration** рендерит открытый `.puml`-файл;
- в VS Code — расширение **PlantUML** (`jebbs.plantuml`);
- онлайн — скопировать содержимое файла в <https://www.plantuml.com/plantuml>.

Библиотека C4 подключается через `!include` по URL, поэтому для рендера нужен интернет.

Диаграммы описывают целевое состояние по спецификациям [`01-currency-exchange.md`](../specs/01-currency-exchange.md),
[`02-weather.md`](../specs/02-weather.md), [`03-joke.md`](../specs/03-joke.md), [`04-dog.md`](../specs/04-dog.md) и пользовательским сценариям из [`docs/use-cases/user/`](../use-cases/user/).
Предыдущие версии — в [`archive/`](./archive/): `v1` — эхо-бот, конвертация только в рубли; `v2` — один общий presenter; `v3` — токен в `token.mjs`, настройки из `process.env`; `v4` — только локальный запуск через ngrok, конфигурация отдельным контейнером; `v5` — без `/joke` и `/dog`; `v6` — без `/joke_categories`; `v7` — Supabase Edge Functions вместо Node.js и Hono: две функции, установка вебхука отдельным endpoint, presentation на TypeScript.

Дополнительно к трём уровням есть **диаграммы развёртывания** — по одной на окружение: локальная разработка и продакшен в Supabase.

---

## Уровень 1. System Context

Кто пользуется ботом и с какими внешними системами он общается.

Диаграмма: [`01-context.puml`](./01-context.puml)

**Что важно:**

- Пользователь не обращается к боту напрямую — всё идёт через Telegram.
- Бот получает обновления по **вебхуку** (Telegram сам делает POST-запрос), а не опросом, как в шаге `03`.
- Бот больше не повторяет сообщения («эхо»): на всё непонятное он отвечает списком команд.
- Четыре внешних сервиса данных: Frankfurter (курсы, без ключа), WeatherAPI.com (погода, нужен персональный API-ключ), JokeAPI (шутки, без ключа) и Dog CEO (фото собак, без ключа).
- JokeAPI отдаёт ещё и список категорий: по нему `/joke_categories` подсказывает темы для `/joke`.
- Кроме текста, бот теперь присылает картинки: фото собаки приходит в чат изображением, а не ссылкой.

---

## Уровень 2. Container

Из каких частей состоит система в продакшене (хостинг Supabase).

Диаграмма: [`02-container.puml`](./02-container.puml)

**Что важно:**

- Система — две edge-функции в одном проекте Supabase: `telegram-bot` принимает вебхук и обрабатывает команды, `telegram-webhook` один раз регистрирует вебхук в Telegram. Обе — Supabase Edge Functions на Deno 2 и TypeScript.
- Telegram шлёт `POST` на `https://<project-ref>.supabase.co/functions/v1/telegram-bot`; секрет приходит в заголовке `X-Telegram-Bot-Api-Secret-Token`, запросы без него получают `404`.
- Вебхук регистрируется не при старте (у edge-функции нет старта), а вызовом `telegram-webhook`: адрес и секрет он берёт из секретов `TELEGRAM_WEBHOOK_URL` и `TELEGRAM_WEBHOOK_SECRET`, токен — из `TELEGRAM_BOT_TOKEN`.
- Туннель ngrok нужен только при локальной разработке, поэтому на этой диаграмме его нет (см. [`04-deployment-local.puml`](./04-deployment-local.puml)).
- Переменные окружения и секреты не показаны: это настройки функций, а не отдельная часть системы.
- Курс запрашивается сразу для пары валют: `GET /v2/rate/{из}/{в}`.
- Погода запрашивается с `lang=ru` и ключом `WEATHER_API_KEY`; ключ не попадает ни в репозиторий, ни в логи.
- Шутка запрашивается всегда в безопасном режиме: `GET /joke/{категория}?safe-mode`, без категории — `Any`. Неизвестную категорию сервис возвращает как `error: true` в теле — это ожидаемое «не найдено», а не сбой.
- Категории шуток запрашиваются отдельным запросом: `GET /categories`. Категорию `Dark` бот не показывает: в безопасном режиме шуток в ней нет, и `/joke dark` ничего не найдёт.
- Фото: бот берёт у Dog CEO адрес картинки (`GET /breeds/image/random`) и передаёт его в Telegram методом `sendPhoto`; скачивает картинку сам Telegram.

---

## Уровень 3. Component

Из каких модулей состоит функция `telegram-bot`. Модули сгруппированы по слоям чистой архитектуры;
зависимости (импорты) направлены сверху вниз: **presentation → application → adapters**.
Одно исключение — presenter'ы: тексты разбиты по сценариям (`xxxPresenter`), и каждый сценарий (`xxxUseCase`) сам импортирует свой presenter из presentation.
Тексты — часть презентации, а решение, какой ответ, кому и когда отправить, — бизнес-логика, завязанная на Telegram, поэтому она остаётся в application.
Сценарий берёт у presenter'а текст ответа и сам отправляет его через `telegramApiClient`. Других импортов из presentation у сценариев нет.

Общая диаграмма со всеми сценариями получалась слишком тяжёлой, поэтому уровень разбит на диаграммы по пользовательским сценариям.
Одна диаграмма — один файл из [`docs/use-cases/user/`](../use-cases/user/): `03-component-<имя файла сценария>.puml`.
На каждой — общая часть (`index.ts`, `httpServer`, `telegramRouter`, `telegramApiClient`, Telegram) и модули только этого сценария: use case, его presenter и нужный адаптер.
Вебхук на диаграммах идёт сразу от Telegram к `httpServer`; платформа (Supabase, ngrok) и регистрация вебхука — на диаграммах развёртывания и уровня 2.

| Пользовательский сценарий | Диаграмма |
| --- | --- |
| `uc-start-bot` | [`03-component-uc-start-bot.puml`](./03-component-uc-start-bot.puml) |
| `uc-convert-currency` | [`03-component-uc-convert-currency.puml`](./03-component-uc-convert-currency.puml) |
| `uc-show-weather` | [`03-component-uc-show-weather.puml`](./03-component-uc-show-weather.puml) |
| `uc-tell-joke` | [`03-component-uc-tell-joke.puml`](./03-component-uc-tell-joke.puml) |
| `uc-joke-categories` | [`03-component-uc-joke-categories.puml`](./03-component-uc-joke-categories.puml) |
| `uc-show-dog-photo` | [`03-component-uc-show-dog-photo.puml`](./03-component-uc-show-dog-photo.puml) |
| `uc-get-command-list` | [`03-component-uc-get-command-list.puml`](./03-component-uc-get-command-list.puml) |

**Как обрабатывается сообщение** (на примере `/weather Москва`):

1. Telegram присылает POST на `/functions/v1/telegram-bot` (в продакшене напрямую, локально — через ngrok).
2. `httpServer.fetch` на `GET` отвечает health-check'ом, на `POST` передаёт запрос в `telegramRouter`, на остальные методы — `405`.
3. `telegramRouter` сверяет секрет из заголовка с `config.telegram.webhookSecret`; при несовпадении — `404`.
4. Обновления без нового сообщения (например, отредактированное) пропускаются — без ответа пользователю.
5. Из первого слова выделяется команда: регистр не важен, суффикс `@имя_бота` отбрасывается. Город — весь текст после команды (`Нижний Новгород`). Вызывается `showWeatherUseCase.execute({ chatId, city })`.
6. `showWeatherUseCase.execute` проверяет город, запрашивает погоду через `weatherApiClient`, берёт нужный текст у `showWeatherPresenter` (`weather`, `noCity`, `notFound`, `serviceError`) и отправляет его через `telegramApiClient.sendMessage`.
7. Обработчик всегда возвращает Telegram `{ ok: true }`, чтобы сообщение не пришло повторно.

| Команда | Сценарий | Presenter и его тексты | Внешний сервис | Пользовательский сценарий |
| --- | --- | --- | --- | --- |
| `/start` | `startBotUseCase.execute({ chatId, firstName })` | `startBotPresenter`: `greeting(firstName)` — с именем или без | — | `uc-start-bot` |
| `/convert <сумма> <из> <в>` | `convertCurrencyUseCase.execute({ chatId, amount, from, to })` | `convertCurrencyPresenter`: `result`, `badFormat`, `notFound`, `serviceError` | Frankfurter API | `uc-convert-currency` |
| `/weather <город>` | `showWeatherUseCase.execute({ chatId, city })` | `showWeatherPresenter`: `weather`, `noCity`, `notFound`, `serviceError` | WeatherAPI.com | `uc-show-weather` |
| `/joke [категория]` | `tellJokeUseCase.execute({ chatId, args })` | `tellJokePresenter`: `joke(joke)` — одна часть или завязка + пустая строка + развязка, `badFormat`, `notFound(category)`, `serviceError`, `hint` | JokeAPI | `uc-tell-joke` |
| `/joke_categories` (слова после команды игнорируются) | `jokeCategoriesUseCase.execute({ chatId })` | `jokeCategoriesPresenter`: `categories(categories)` — список с подсказкой формата, `serviceError`, `hint` | JokeAPI | `uc-joke-categories` |
| `/dog` (слова после команды игнорируются) | `showDogPhotoUseCase.execute({ chatId })` | `showDogPhotoPresenter`: `serviceError`, `sendError` (у фото подписи нет) | Dog CEO API | `uc-show-dog-photo` |
| всё остальное: текст, `/foo`, стикер, фото | `getCommandListUseCase.execute({ chatId })` | `getCommandListPresenter`: `commandList` — `/convert`, `/weather`, `/joke`, `/joke_categories`, `/dog`, без `/start` | — | `uc-get-command-list` |

Все тексты ответов (на русском) лежат в presenter'ах (presentation), по одному на сценарий; они только строят текст. Отправляют ответ сценарии через Telegram Bot API: текст — `sendMessage`, фото — `sendPhoto`.
Текст шутки бот не переводит: он приходит из JokeAPI на английском и показывается как есть, presenter добавляет только `😄` и разбивку на завязку и развязку.

**Сценарий `/joke`:** роутер передаёт сценарию слова после команды; сам сценарий решает, что больше одного слова — неверный формат (`badFormat`). Категорию бот передаёт как есть: JokeAPI сам не различает регистр (`programming` = `Programming`).

**Сценарий `/joke_categories`:** `jokeCategoriesUseCase` получает у `jokeApiClient.getCategories()` список категорий JokeAPI, отбрасывает `Dark` (в безопасном режиме шуток в ней нет) и отдаёт остальные `jokeCategoriesPresenter.categories`. Названия не переводятся: их же передают команде `/joke`. Слова после команды игнорируются, в списке есть `Any` — шутка из любой категории.

**Сценарий `/dog`:** `showDogPhotoUseCase` получает адрес картинки у `dogApiClient` и отправляет её через `telegramApiClient.sendPhoto`. Ошибки различаются:
сервис фото не ответил — `serviceError`; адрес получен, но Telegram отклонил `sendPhoto` — `sendError`. Оба текста уходят через `sendMessage`.

**Настройки** на диаграммах не показаны. Значения берутся из переменных окружения: локально — из `supabase/.env` (передаётся в `functions serve` через `--env-file`), в облаке — из секретов проекта (`supabase secrets set ...`).
[`../../supabase/src/config.ts`](../../supabase/src/config.ts) читает `Deno.env` и экспортирует один объект `config` с группами по сервисам; каждый модуль импортирует его сам.
Обязательные переменные: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_URL`, `TELEGRAM_WEBHOOK_SECRET`, `WEATHER_API_KEY`; если какой-то нет, функция не стартует и пишет в лог, каких имён не хватает.
Для новых сервисов нужны группы `config.jokeApi` и `config.dogApi` с `apiUrl` — ключей у них нет, новых переменных не появляется.
Секрет вебхука не генерируется при запуске: он приходит из `TELEGRAM_WEBHOOK_SECRET`, и его же `telegram-webhook` передаёт в Telegram как `secret_token`, а `telegramRouter` сверяет с заголовком.

---

## Диаграммы развёртывания

Дополнительный вид, а не уровень C4: где запускаются функции из уровня 2 в каждом окружении.

| Окружение | Диаграмма |
| --- | --- |
| Локальная разработка | [`04-deployment-local.puml`](./04-deployment-local.puml) |
| Продакшен, Supabase | [`04-deployment-production.puml`](./04-deployment-production.puml) |

**Что важно — локально:**

- Всё вместе запускает `deno task dev`: проверяет стек и туннель, переиспользует уже запущенное, обновляет `supabase/.env`, поднимает функции и ставит вебхук; план без запуска — `deno task dev:check`.
- Функции запускаются на машине разработчика: `supabase start`, затем `supabase functions serve --env-file supabase/.env` (нужен Docker — edge runtime работает в контейнере), слушают `localhost:54321`.
- Telegram не может достучаться до `localhost`, поэтому рядом запущен ngrok (`ngrok http 54321 --log=stdout`, без TUI): публичный адрес `*.ngrok-free.dev` указывается в `TELEGRAM_WEBHOOK_URL` в `supabase/.env`.
- ngrok можно держать в отдельном терминале (`deno task tunnel:dev`): `deno task dev` найдёт туннель через API и не будет поднимать второй.
- Запрос идёт Telegram → ngrok cloud → ngrok agent → edge-функция на `localhost:54321`.
- Вебхук ставит `telegram-webhook`: один `GET` после запуска, адрес и секрет — из `supabase/.env`.

**Что важно — продакшен:**

- Две edge-функции в одном проекте Supabase (`telegram-bot`, `telegram-webhook`), рантайм Deno 2; платформа сама даёт HTTPS-адрес `<project-ref>.supabase.co/functions/v1/...` — он и есть `TELEGRAM_WEBHOOK_URL`.
- Код бота лежит в `supabase/src`, поэтому деплой идёт с локальным бандлингом в Docker (`supabase functions deploy telegram-bot telegram-webhook`); `--use-api` импорты из родительской папки не поддерживает.
- После деплоя один `GET` на `telegram-webhook` регистрирует вебхук; токен и секрет — в секретах проекта.
- Бесплатный план и засыпание инстансов к edge-функциям не относятся: это свойство Render из `archive/v7`, у Supabase другой хостинг.
- Репозиторий и автодеплой из GitHub на диаграмму не попадают: это доставка кода, а не то, что работает.

**Что изменилось относительно [`archive/v7`](./archive/v7/README.md):**

- Node.js 26 и Hono заменены на Supabase Edge Functions (Deno 2, TypeScript); Render в продакшене больше нет — функции живут в проекте Supabase.
- Точка входа: `index.mjs` с `httpServer.start()` → `index.ts`, который экспортирует `fetch` из `httpServer`.
- `httpServer` больше не запускает сервер и не ставит вебхук: он отвечает health-check'ом на `GET`, передаёт `POST` в роутер и возвращает `405` на остальные методы.
- `telegramRouter` работает как обработчик запроса, а не как набор маршрутов Hono; секрет берётся из общего конфига и проверяется всегда, а не генерируется в памяти при старте.
- Новая функция `telegram-webhook`: установка вебхука отдельным `GET` после деплоя, адрес и секрет — из секретов Supabase.
- Весь `supabase/src` переведён на TypeScript — presentation, application и adapters; настройки — `src/config.ts` на `Deno.env` вместо `src/config.mjs` и `process.env`.
- Диаграммы развёртывания: вместо Render — Supabase и локальный Supabase stack (Docker) с ngrok.
