import {
	App,
	Editor,
	EditorPosition,
	EditorSuggest,
	EditorSuggestContext,
	EditorSuggestTriggerInfo,
	TFile,
} from 'obsidian';
import TypedLinksPlugin from './main';
import {RelationType, RELATION_PRESETS} from './types';
import {isTypingRelationType, extractPartialType} from './parser';

interface TypeSuggestion {
	type: 'relation';
	relationType: RelationType;
}

interface NoteSuggestion {
	type: 'note';
	file: TFile;
	relationType: string;
}

type Suggestion = TypeSuggestion | NoteSuggestion;

export class TypedLinksSuggest extends EditorSuggest<Suggestion> {
	plugin: TypedLinksPlugin;
	private currentRelationType: string | null = null;

	constructor(plugin: TypedLinksPlugin) {
		super(plugin.app);
		this.plugin = plugin;
	}

	onTrigger(
		cursor: EditorPosition,
		editor: Editor,
		file: TFile | null
	): EditorSuggestTriggerInfo | null {
		const line = editor.getLine(cursor.line);
		const beforeCursor = line.slice(0, cursor.ch);

		// Check if typing relation type after [[
		if (isTypingRelationType(beforeCursor, cursor.ch)) {
			const partial = extractPartialType(beforeCursor, cursor.ch);
			const startCh = partial
				? cursor.ch - partial.length
				: cursor.ch;

			return {
				start: {line: cursor.line, ch: startCh},
				end: cursor,
				query: partial || '',
			};
		}

		// Check if typing note after [[type::
		const typedLinkMatch = beforeCursor.match(/\[\[([a-zA-Z][\w-]*)::([^\]]*)$/);
		if (typedLinkMatch) {
			this.currentRelationType = typedLinkMatch[1];
			const noteQuery = typedLinkMatch[2];

			return {
				start: {line: cursor.line, ch: cursor.ch - noteQuery.length},
				end: cursor,
				query: noteQuery,
			};
		}

		this.currentRelationType = null;
		return null;
	}

	getSuggestions(context: EditorSuggestContext): Suggestion[] {
		const query = context.query.toLowerCase();

		// If we have a relation type, suggest notes
		if (this.currentRelationType) {
			return this.getNoteSuggestions(query);
		}

		// Otherwise suggest relation types
		return this.getTypeSuggestions(query);
	}

	private getTypeSuggestions(query: string): TypeSuggestion[] {
		const allTypes: RelationType[] = [...this.plugin.settings.customTypes];

		for (const category of RELATION_PRESETS) {
			if (this.plugin.settings.enabledPresets.includes(category.name)) {
				allTypes.push(...category.types);
			}
		}

		return allTypes
			.filter(
				(t) =>
					t.id.toLowerCase().includes(query) ||
					t.label.toLowerCase().includes(query)
			)
			.map((relationType) => ({type: 'relation' as const, relationType}));
	}

	private getNoteSuggestions(query: string): NoteSuggestion[] {
		const files = this.app.vault.getMarkdownFiles();

		return files
			.filter((f) => f.basename.toLowerCase().includes(query))
			.slice(0, 10)
			.map((file) => ({
				type: 'note' as const,
				file,
				relationType: this.currentRelationType!,
			}));
	}

	renderSuggestion(suggestion: Suggestion, el: HTMLElement): void {
		if (suggestion.type === 'relation') {
			const container = el.createDiv('typed-links-suggest-type');

			const badge = container.createSpan({cls: 'typed-link-badge'});
			badge.textContent = suggestion.relationType.label;
			badge.style.setProperty('--badge-color', suggestion.relationType.color);

			container.createSpan({
				cls: 'typed-links-suggest-id',
				text: suggestion.relationType.id,
			});

			if (suggestion.relationType.description) {
				container.createDiv({
					cls: 'typed-links-suggest-desc',
					text: suggestion.relationType.description,
				});
			}
		} else {
			const container = el.createDiv('typed-links-suggest-note');

			container.createSpan({
				cls: 'typed-links-suggest-note-name',
				text: suggestion.file.basename,
			});

			if (suggestion.file.parent && suggestion.file.parent.path !== '/') {
				container.createSpan({
					cls: 'typed-links-suggest-note-path',
					text: suggestion.file.parent.path,
				});
			}
		}
	}

	selectSuggestion(suggestion: Suggestion, evt: MouseEvent | KeyboardEvent): void {
		const {context} = this;
		if (!context) return;

		const editor = context.editor;

		if (suggestion.type === 'relation') {
			// Insert relation type with ::
			const replacement = `${suggestion.relationType.id}::`;
			editor.replaceRange(
				replacement,
				context.start,
				context.end
			);

			// Move cursor after ::
			const newCh = context.start.ch + replacement.length;
			editor.setCursor({line: context.start.line, ch: newCh});
		} else {
			// Insert note name and close brackets
			const replacement = `${suggestion.file.basename}]]`;
			editor.replaceRange(
				replacement,
				context.start,
				context.end
			);

			// Move cursor after ]]
			const newCh = context.start.ch + replacement.length;
			editor.setCursor({line: context.start.line, ch: newCh});
		}

		this.currentRelationType = null;
	}
}
