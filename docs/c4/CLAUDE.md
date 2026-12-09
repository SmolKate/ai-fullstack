# Rules for C4 diagrams

Rules for agents and people who create or edit the diagrams in this folder.

## Files

- Each C4 level is a separate numbered file: `01-context.puml`, `02-container.puml`, `03-component.puml`.
- If there are many scenarios and the level 3 diagram gets heavy, it may be split into files
  `03-component-<scenario file name>.puml`, one per file in `docs/use-cases/user/`
  (`uc-show-weather.puml` → `03-component-uc-show-weather.puml`). The single `03-component.puml` is then removed.
  Each such diagram shows the shared part (`index.ts`, `httpServer`, `telegramRouter`, `telegramApiClient`, Telegram)
  plus only this scenario's modules: its use case, its presenter and the external adapters it uses.
  The README links every file in a table "scenario → diagram".
- Deployment diagrams are a supplementary view, not a C4 level, but their files go after the levels with the `04-` prefix:
  one per environment, `04-deployment-<environment>.puml` (`04-deployment-local.puml`, `04-deployment-production.puml`).
- Next to them is `README.md`: for each level, a short explanation, a link to the file and a "Что важно" section.
  If a diagram changes in meaning, the README is updated along with it.
- Diagrams are written in [C4-PlantUML](https://github.com/plantuml-stdlib/C4-PlantUML).
- Previous versions are kept in `archive/vN/` (the `.puml` files and `README.md` as they were). They are not edited.
  Before a change in meaning, copy the current files into the next `archive/vN/`.

## `.puml` file structure

The blocks in a file always come in the same order:

```
@startuml C4_<Level>
!include https://raw.githubusercontent.com/plantuml-stdlib/C4-PlantUML/master/C4_<Level>.puml

LAYOUT_WITH_LEGEND()

title Level N. <Level> — <what is shown>

' 1. People and external systems
' 2. System / container boundary with elements inside
' 3. Relationships Rel...
' 4. Layout hints Lay_... (if needed) with a comment
@enduml
```

- The library `!include` matches the level: `C4_Context`, `C4_Container`, `C4_Component`, `C4_Deployment`.
- Always include `LAYOUT_WITH_LEGEND()` and a `title` of the form `Level N. <Level> — <what is shown>`
  (deployment: `Deployment — <what is shown> (<environment>)`).
- Indent 2 spaces inside boundaries.
- **A boundary's closing `}` always goes on its own line.** If it ends up at the end of an element's line
  (`Component(...)  }`), PlantUML can't tell where the boundary ends and fails with an error
  on the first relationship line, far from the real cause.

## Language

- Names, descriptions and arrow labels on diagrams are **in English**.
- Comments in `.puml` (`' ...`) and the README text are **in Russian**, short.

## What each level shows

**Level 1. Context** — the bot as a single system (`System`), the user (`Person`) and external services (`System_Ext`).
No technical details inside the bot.

**Level 2. Container** — the runnable parts inside a `System_Boundary`, **as in production** (Supabase).
Now it is two containers, the edge functions `telegram-bot` and `telegram-webhook`. Each container states its technology: `"Supabase Edge Function, Deno 2, TypeScript"`.
An `Operator` (`Person`) calls `telegram-webhook` once after a deploy: it registers the webhook in Telegram.
The ngrok tunnel is a local development tool: it is shown only on `04-deployment-local.puml`.

**Level 3. Component** — the application's modules inside a `Container_Boundary`:

- Layers are nested `Boundary(presentation | application | adapters, ...)`, ordered
  **presentation → application → adapters** from top to bottom, as in the project's architecture rules.
- `index.ts` is a separate component inside the container, outside the layers.
- A component is named the same as the object in code: `httpServer`, `telegramRouter`, `startBotUseCase`, `telegramApiClient`.
- The `application` layer has one component per user scenario file in `docs/use-cases/user/`
  (`uc-start-bot` → `startBotUseCase`), as in the code: each is a separate object with the `execute` method.
  The technology is `"Object, execute()"`, the description starts with the file name.
- A component's technology says what kind of module it is: `"Object, fetch"`, `"Entry point"`.
- The description says what the module does, or lists its methods: `"sendMessage, sendPhoto"`.
- External systems are `System_Ext`, with the API address in the description: `"api.telegram.org"`.
  The webhook arrow goes straight `telegram → httpServer`: the platform in front of the function (Supabase, ngrok)
  and the webhook registration belong to level 2 and the deployment diagrams.
- Pure helper functions (`helpers.ts`) are not shown on the diagram, to keep it uncluttered.

**Environment variables and `src/config.ts` are not shown on any diagram**: not as a container, not as a component,
and with no arrows to them. They are the application's settings, not a separate runnable part or module.

**Deployment** (supplementary, `C4_Deployment`) — where the containers from level 2 run in one environment:

- Title: `Deployment — Telegram bot (<environment>)`, no level number.
- One `Deployment_Node` per host (`Supabase`, `Developer machine`), with no nested nodes for the runtime or the service:
  the Deno version goes into the container's technology, plan and commands into the node's description.
  The application is a `Container` directly inside that node.
- The platform's internal proxy (Supabase) is not shown: Telegram → application directly.
  ngrok is shown on the local diagram (cloud and agent as `Deployment_Node`s): it is a separate tool we run ourselves.
- Third-party APIs are `System_Ext` outside all nodes.
- No Git repository, no CI/CD, no environment variables.

## Relationships

- **Relationships must match the code.** Before drawing an arrow, check in the code who actually calls whom.
  Example: Supabase calls the function's `fetch`, and only `httpServer.fetch` passes `POST` requests
  on to `telegramRouter.handle`. So the arrow goes `telegram → httpServer`, not `telegram → telegramRouter`.
- An arrow points from the caller to the callee.
- The label says what is passed or called: a method name (`sendMessage(chatId, text)`), an HTTP request
  (`GET /current.json`) or a short phrase. Keep labels short.
- The protocol goes in the fourth argument: `"HTTPS, JSON"`, `"HTTP"`. Omit it for in-process calls.

## Layout

- Set arrow direction with `Rel_D` / `Rel_R` / `Rel_L` / `Rel_U`. Use `Rel_D` between layers,
  so the layers stack on top of each other on their own.
- If that's not enough, line the layers up with hidden links between boundaries, with a comment:

  ```
  ' Слои друг под другом: presentation → application → adapters
  Lay_D(index, presentation)
  Lay_D(presentation, application)
  Lay_D(application, adapters)
  ```

- Don't add `Lay_*` for a pair of elements that already has a `Rel_*`: the direction is already set.
- The argument order in `Lay_L` / `Lay_R` is easy to mix up. After the change, check the preview:
  if the element moved the wrong way, swap the arguments.
- A labelled arrow between two elements **in the same row** arches over them:
  that's how Graphviz draws such links. Neither a shorter label nor `skinparam nodesep` fixes it.
  If the arrow must be straight, place the elements one above the other (`Rel_D`).
- Don't change the line shape: arrows stay curved, as by default.
  `skinparam linetype ortho` and `polyline` were tried and rejected.
- PlantUML doesn't let you set a label's position relative to its arrow (above, below).
- A boundary's height or width can't be set directly; only relationship directions and `Lay_*` affect the layout.

## Making changes

- One change, one check in the preview (WebStorm: the PlantUML Integration plugin). Don't make several
  layout changes at once: if the diagram breaks, you won't know which one caused it.
- If the preview shows an error, first look at the lines before it: usually it's a missing
  or misplaced `}` or a bracket in a macro.
- When removing an element, also remove all its relationships (`Rel`, `Lay`), then check that the boundary's `}`
  is still on its own line.
- If a change isn't wanted, revert exactly that change and leave the rest alone.
- Rendering needs internet access: the C4 library is pulled in with an `!include` by URL.
