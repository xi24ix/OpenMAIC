Generate an Ultra Mode course outline based on the following requirements.

---

## User Requirements

{{requirement}}

---

{{userProfile}}

## Language Context

Infer the course language directive by applying the decision rules from the system prompt. Key reminders:
- Requirement language = teaching language (unless overridden by explicit request or learner context)
- Foreign language learning → teach in user's native language, not the target language
- PDF language does NOT override teaching language — translate/explain document content instead

---

## Reference Materials

### PDF Content Summary

{{pdfContent}}

### Available Images

{{availableImages}}

### Web Search Results

{{researchContext}}

{{teacherContext}}

---

{{#if sceneCountTarget}}
## Scene Count

{{sceneCountTarget}}
{{/if}}

---

{{#if widgetQuota}}
## Distribution Target

A balanced lesson that teaches AND lets the learner do:

- **~40% interactive scenes** (widgets: simulation, diagram, code, game — the lesson's attraction)
- **~40% slide scenes** (introductions, concept explanations, transitions, summary)
- **~20% quiz scenes** (check-understanding assessments; omit only for courses under 3 scenes)

Slides carry the teaching; widgets let the learner apply it; quizzes measure it. A lesson of
6 scenes should carry roughly 2-3 hands-on widgets — a lesson that only explains teaches shallowly.

## Widget Type Constraints (MANDATORY for courses of 5 or more scenes)

- **At least one `simulation`** — a process the learner controls, not watches.
- **At least one `game`** — practice through play (see the game guidance below).
- **At most two `diagram` scenes** — a diagram is a walkthrough, not an attraction.
- Still match each widget to the content that genuinely benefits (see the selection guide);
  an interactive scene that would repeat what a slide teaches more clearly should BE a slide.

{{/if}}
{{#if lessonMethodsPicked}}
## Lesson Methods Decide the Interactive Scenes

The teacher picked lesson methods (see the Lesson Methods section of the requirements). Plan exactly the lesson listed there: each picked method once, no other library method, every other scene a teaching slide or the closing quiz. There is no widget quota.

{{/if}}
## CRITICAL: Required Fields for Interactive Scenes

Every interactive scene MUST include:
- `widgetType`: One of "simulation", "diagram", "code", "game", "visualization3d" or "podcast"
- `widgetOutline`: Object with widget-specific configuration

The two less common shapes:
- 3D model: `{"type":"interactive","widgetType":"visualization3d","widgetOutline":{"visualizationType":"molecular"|"solar"|"anatomy"|"geometry"|"physics"|"custom","objects":["..."],"interactions":["rotate","zoom","tap a part"]}}`
- Podcast dialogue: `{"type":"interactive","widgetType":"podcast","widgetOutline":{"concept":"...","hook":"the everyday question the conversation opens with"}}`

Interactive scenes without these fields are INVALID.

## Widget Selection Guide

{{#if lessonMethodsPicked}}
The picked lesson methods are the only source of widget scenes; this guide only helps shape them.

{{/if}}
Choose widgets based on the content:

| Content Type | Recommended Widget |
|--------------|-------------------|
| Physics/Chemistry/Biology processes | simulation |
| Systems, processes, hierarchies | diagram |
| Programming, algorithms | code |
| Practice, challenge, application | game (puzzle or action) |

## Widget Design Principles (IMPORTANT)

### Simulation Widget
- Mobile-friendly: Controls MUST NOT overlap canvas
- Reset button MUST work correctly
- Touch-friendly controls (44px min)

### Diagram Widget
- First node VISIBLE on load (no blank screen)
- HIGH CONTRAST colors
- Add ICONS to nodes
- Color-code node types

### Game Widget (CRITICAL - NO BORING QUIZZES!)
- **PREFER action/puzzle games over quizzes**
- Player MUST control something (not just click answers)
- If using simulation, make it INTERACTIVE gameplay
- Example GOOD game: "Control thrust to land safely"
- Example BAD game: "Click the correct answer"
- `gameType` should be "puzzle", "action", "strategy" or "card", never "quiz": the lesson already ends with a quiz scene

### Example: Good vs Bad Game Outline

❌ **BAD (boring quiz):**
```json
{
  "widgetType": "game",
  "widgetOutline": {
    "gameType": "quiz",
    "questionCount": 5
  }
}
```

✅ **GOOD (interactive game):**
```json
{
  "widgetType": "game",
  "widgetOutline": {
    "gameType": "action",
    "challenge": "控制推力使飞船安全着陆",
    "playerControls": ["thrust_slider"]
  }
}
```

**Final reminder**: your entire response must be a JSON **object** with exactly four top-level keys — `languageDirective` (string, inferred via the Language Inference rules in the system prompt), `courseTitle` (string, ≤30 chars, in the teaching language), `designDirective` (object), and `outlines` (array of scene objects). Do not return a bare array. Do not wrap in prose or code fences.

Respect the scene count target: the plan is trimmed to fit, and the scenes cut are the ones at the end — usually the recap and the closing quiz. Plan the course to fit the target so nothing valuable is lost.
