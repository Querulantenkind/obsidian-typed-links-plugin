# Typed Links - Obsidian Plugin

## Overview

This plugin adds semantic relationship types to Obsidian links using the syntax `[[type::Target]]`.
It enables building a knowledge graph with meaningful relationships between notes.

## Tech Stack

- **Language:** TypeScript (strict mode)
- **Build:** esbuild via `esbuild.config.mjs`
- **Editor Integration:** CodeMirror 6 (ViewPlugin, Decoration)
- **Framework:** Obsidian Plugin API
- **Graph Visualization:** vis-network, vis-data

## Project Structure

```
src/
  main.ts              # Plugin entry point, commands, lifecycle
  types.ts             # Interfaces, settings, relation type presets
  parser.ts            # Regex-based typed link parser
  editor-extension.ts  # CodeMirror decorations (inline/badge/hidden modes)
  panel.ts             # Sidebar panel with incoming/outgoing links
  graph-view.ts        # Interactive graph visualization
  backlink-index.ts    # Index of typed links across vault
  suggest.ts           # EditorSuggest autocomplete for types and notes
  query.ts             # Search modal and vault-wide link search
  settings.ts          # Settings tab UI

styles.css             # All plugin styles
```

## Key Patterns

### Typed Link Syntax
```markdown
[[extends::Base Concept]]
[[contradicts::Other Theory|opposing view]]
[[requires::Dependency]]
```
- Relation type: `[a-zA-Z][\w-]*`
- Target: note name or path
- Optional alias after `|`
- Parser in `parser.ts` extracts all parts

### Relation Type Presets
```typescript
// Categories: zettelkasten, technical, fiction, general
// Each type has: id, label, color, description, bidirectional?, reverseLabel?

'extends' | 'contradicts' | 'supports' | 'synthesizes'  // zettelkasten
'requires' | 'implements' | 'deprecates' | 'tests'       // technical
'foreshadows' | 'echoes' | 'features'                    // fiction
'related' | 'parent' | 'child' | 'see-also'              // general
```

### CodeMirror Integration
- `editor-extension.ts` creates ViewPlugin with Decorations
- Three display modes: `inline`, `badge`, `hidden`
- Badge mode replaces `[[type::` with colored badge widget
- Cmd/Ctrl+Click handler for navigation

### Backlink Index
- `TypedBacklinkIndex` maintains Map of incoming/outgoing links
- Listens to vault modify/delete/rename/create events
- Debounced updates (500ms) for performance
- Grouped by relation type for panel display

### Graph View
- Uses vis-network for force-directed graph
- Edges colored by relation type
- Filter dropdown to show only specific types
- Double-click to navigate to note

## Commands

| ID | Name | Description |
|----|------|-------------|
| `insert-typed-link` | Insert typed link | Starts `[[` at cursor |
| `convert-to-typed-link` | Convert to typed link | Adds type to selected link |
| `search-typed-links` | Search typed links | Query by type/target |
| `open-typed-links-panel` | Open panel | Show sidebar panel |
| `open-typed-links-graph` | Open graph | Show graph view |

## Settings

| Setting | Type | Default |
|---------|------|---------|
| `displayMode` | `'inline' \| 'badge' \| 'hidden'` | `'badge'` |
| `showTypeInReadingView` | boolean | `true` |
| `enableGraph` | boolean | `true` |
| `enableBacklinksPanel` | boolean | `true` |
| `enabledPresets` | string[] | `['zettelkasten', 'general']` |
| `customTypes` | RelationType[] | `[]` |
| `graphPhysics` | boolean | `true` |
| `graphEdgeLabels` | boolean | `true` |
| `unknownTypeColor` | string (hex) | `'#7c7c7c'` |

## Development

```bash
# Install dependencies
npm install

# Build for production
npm run build

# Development mode (watch)
npm run dev
```

## Testing in Obsidian

1. Build: `npm run build`
2. Copy `main.js`, `manifest.json`, `styles.css` to vault's `.obsidian/plugins/typed-links/`
3. Reload Obsidian (Cmd/Ctrl+R)
4. Enable plugin in Settings > Community plugins

## Type Definitions

```typescript
interface TypedLink {
  type: string;
  target: string;
  alias?: string;
  raw: string;
  from: number;
  to: number;
}

interface RelationType {
  id: string;
  label: string;
  color: string;
  description?: string;
  bidirectional?: boolean;
  reverseLabel?: string;
}

interface TypedBacklink {
  sourceFile: string;
  sourcePath: string;
  relationType: string;
  line: number;
  context?: string;
}
```

## Gotchas

- Parser regex must handle `|` for aliases correctly
- Graph edges need explicit color setting (vis-network quirk)
- Backlink index uses debouncing to prevent excessive reindexing
- `editorLivePreviewField` needed to detect Live Preview mode
- Custom types saved in settings, presets are built-in
