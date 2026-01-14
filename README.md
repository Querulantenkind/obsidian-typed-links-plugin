<div align="center">

# Typed Links

**Add semantic relationship types to links in Obsidian**

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=flat-square)](LICENSE)
[![Obsidian](https://img.shields.io/badge/Obsidian-1.5.0+-7C3AED?style=flat-square&logo=obsidian&logoColor=white)](https://obsidian.md)

*Build a knowledge graph with meaningful relationships*

</div>

---

## Quick Start

```markdown
[[extends::Base Concept]]
[[contradicts::Other Theory]]
[[requires::Dependency]]
```

Links now carry semantic meaning. The type appears before `::`, the target after.

---

## The Problem

Standard Obsidian links (`[[Target]]`) show *that* notes are connected, but not *how*. A link from "Theory A" to "Theory B" could mean:

- A extends B
- A contradicts B
- A requires B
- A is an example of B

Without relationship types, your knowledge graph is a web of undifferentiated connections.

## The Solution

Typed Links adds relationship semantics to Obsidian's link syntax:

```markdown
[[extends::Object-Oriented Programming]]
[[contradicts::Waterfall Methodology]]
[[supports::Agile Manifesto|the manifesto]]
```

Now your links carry meaning, and you can query, visualize, and navigate by relationship type.

---

## Features

### Syntax
```markdown
[[type::Target]]
[[type::Target|alias]]
```

- **type** — Relationship identifier (letters, numbers, hyphens)
- **Target** — Note name or path
- **alias** — Optional display text

### Display Modes

| Mode | Description |
|------|-------------|
| **Badge** | Colored tag before link (default) |
| **Inline** | Type shown as colored text |
| **Hidden** | Type parsed but not displayed |

### Typed Links Panel

Sidebar showing all typed links in the current note:
- **Outgoing** — Links from this note
- **Incoming** — Links to this note (backlinks)
- Grouped by relationship type
- Click to navigate

### Graph View

Interactive force-directed graph:
- Edges colored by relationship type
- Filter by specific types
- Double-click to open note
- Physics simulation toggle

### Autocomplete

Smart suggestions while typing:
- Relation types from presets and custom definitions
- Note names from vault
- Context-aware (after `[[` or after `::`)

### Query Search

Find typed links across your vault:
- Search by relation type
- Search by target note
- Results with context preview

---

## Relation Type Presets

### Zettelkasten
| Type | Description |
|------|-------------|
| `extends` | Builds upon or expands |
| `contradicts` | Opposes or challenges |
| `supports` | Provides evidence for |
| `synthesizes` | Combines multiple ideas |

### Technical
| Type | Description |
|------|-------------|
| `requires` | Depends on |
| `implements` | Realizes or executes |
| `deprecates` | Supersedes or replaces |
| `tests` | Validates or verifies |

### Fiction
| Type | Description |
|------|-------------|
| `foreshadows` | Hints at future events |
| `echoes` | References or parallels |
| `features` | Contains character/element |

### General
| Type | Description |
|------|-------------|
| `related` | General association |
| `parent` | Hierarchical parent |
| `child` | Hierarchical child |
| `see-also` | Cross-reference |

---

## Commands

| Command | Description |
|---------|-------------|
| `Insert typed link` | Start typing a typed link |
| `Convert to typed link` | Add type to existing link |
| `Search typed links` | Query vault by type/target |
| `Open typed links panel` | Show sidebar panel |
| `Open typed links graph` | Show graph visualization |

---

## Use Cases

### Academic Research
```markdown
## Literature Review

Smith (2023) [[supports::Hypothesis A]] with experimental data.

However, Johnson (2022) [[contradicts::Hypothesis A]] based on
longitudinal studies. See also [[synthesizes::Meta-Analysis 2024]].
```

### Software Documentation
```markdown
## Authentication Module

This module [[implements::OAuth 2.0 Spec]].
It [[requires::Token Storage]] and [[requires::HTTP Client]].

Note: [[deprecates::Legacy Auth]] as of v3.0.
```

### World Building
```markdown
## The Battle of Thornwood

This event [[foreshadows::The Fall of the Kingdom]].
Commander Aldric [[features::Battle of Thornwood|appears here]].
The tactics [[echoes::Battle of Greenfield|mirror]] an earlier conflict.
```

### Personal Knowledge Management
```markdown
## Atomic Habits

This book [[extends::Habit Formation Theory]].
Key insight: [[supports::Identity-Based Change]].
Compare with [[contradicts::Willpower Model]].
```

---

## Settings

| Setting | Description | Default |
|---------|-------------|---------|
| Display Mode | badge / inline / hidden | badge |
| Show in Reading View | Display types in preview | true |
| Enable Graph | Show graph view option | true |
| Enable Panel | Show backlinks panel | true |
| Enabled Presets | Which type categories | zettelkasten, general |
| Custom Types | Your own relation types | [] |
| Graph Physics | Enable force simulation | true |
| Edge Labels | Show type on graph edges | true |
| Unknown Type Color | Color for undefined types | #7c7c7c |

### Custom Types

Define your own relation types in settings:

```json
{
  "id": "inspires",
  "label": "Inspires",
  "color": "#ff6b6b",
  "description": "Source of inspiration",
  "bidirectional": false
}
```

---

## Installation

### Manual
1. Download latest release
2. Extract to `.obsidian/plugins/typed-links/`
3. Enable in Settings → Community plugins

### From Source
```bash
git clone https://github.com/username/obsidian-typed-links-plugin.git
cd obsidian-typed-links-plugin
npm install
npm run build
cp main.js manifest.json styles.css /path/to/vault/.obsidian/plugins/typed-links/
```

---

## FAQ

**Q: Do typed links work with regular backlinks?**
A: Yes. Obsidian still recognizes `[[type::Target]]` as a link to "Target". The type is additional metadata.

**Q: Can I use typed links with Dataview?**
A: Dataview sees the raw link syntax. Direct integration is planned for a future release.

**Q: What happens if I use an undefined type?**
A: It still works. Undefined types display in the "unknown type color" and can be queried.

**Q: Can types be bidirectional?**
A: Yes. Set `bidirectional: true` and optionally `reverseLabel` in custom types. The graph view will show both directions.

---

## Limitations

- Types must be single words (no spaces, use hyphens)
- No nested or compound types
- Dataview integration not yet available
- Graph performance may degrade with 1000+ nodes

---

## Related Plugins

- **Block Properties** — Add metadata to individual blocks
- **PDF Metadata** — Extract and manage PDF metadata
- **Dataview** — Query and display data

---

## License

[MIT](LICENSE)

---

## Credits

Developed with the help of Claude Code.
Graph visualization powered by [vis-network](https://visjs.github.io/vis-network/docs/network/).
