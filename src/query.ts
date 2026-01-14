import {App, Modal, TFile, Setting, SuggestModal} from 'obsidian';
import {parseTypedLinks, TypedLink} from './parser';
import {RelationType, RELATION_PRESETS, TypedLinksSettings} from './types';

export interface QueryResult {
	file: TFile;
	link: TypedLink;
	line: number;
	context: string;
}

/**
 * Search all typed links in vault
 */
export async function searchTypedLinks(
	app: App,
	relationType?: string,
	target?: string
): Promise<QueryResult[]> {
	const results: QueryResult[] = [];
	const files = app.vault.getMarkdownFiles();

	for (const file of files) {
		const content = await app.vault.cachedRead(file);
		const links = parseTypedLinks(content);

		for (const link of links) {
			// Filter by relation type
			if (relationType && link.type !== relationType) continue;

			// Filter by target
			if (target) {
				const normalizedTarget = target.toLowerCase();
				const normalizedLinkTarget = link.target.toLowerCase();
				if (!normalizedLinkTarget.includes(normalizedTarget)) continue;
			}

			const line = content.slice(0, link.from).split('\n').length;
			const lines = content.split('\n');
			const context = lines[line - 1] || '';

			results.push({
				file,
				link,
				line,
				context: context.length > 100 ? context.slice(0, 100) + '...' : context,
			});
		}
	}

	return results;
}

/**
 * Query modal for searching typed links
 */
export class QueryModal extends Modal {
	private onSubmit: (relationType: string | null, target: string | null) => void;
	private settings: TypedLinksSettings;

	constructor(
		app: App,
		settings: TypedLinksSettings,
		onSubmit: (relationType: string | null, target: string | null) => void
	) {
		super(app);
		this.settings = settings;
		this.onSubmit = onSubmit;
	}

	onOpen(): void {
		const {contentEl} = this;
		contentEl.empty();
		contentEl.addClass('typed-links-query-modal');

		contentEl.createEl('h2', {text: 'Search Typed Links'});

		let selectedType: string | null = null;
		let targetQuery: string | null = null;

		// Relation type dropdown
		new Setting(contentEl)
			.setName('Relation type')
			.setDesc('Filter by link type (optional)')
			.addDropdown((dropdown) => {
				dropdown.addOption('', 'Any type');

				// Add custom types
				for (const type of this.settings.customTypes) {
					dropdown.addOption(type.id, type.label);
				}

				// Add preset types
				for (const category of RELATION_PRESETS) {
					if (!this.settings.enabledPresets.includes(category.name)) continue;
					for (const type of category.types) {
						dropdown.addOption(type.id, `${type.label} (${category.name})`);
					}
				}

				dropdown.onChange((value) => {
					selectedType = value || null;
				});
			});

		// Target search
		new Setting(contentEl)
			.setName('Target contains')
			.setDesc('Search for links to notes containing this text')
			.addText((text) => {
				text.setPlaceholder('e.g., Project');
				text.onChange((value) => {
					targetQuery = value || null;
				});
			});

		// Search button
		new Setting(contentEl).addButton((button) =>
			button
				.setButtonText('Search')
				.setCta()
				.onClick(() => {
					this.close();
					this.onSubmit(selectedType, targetQuery);
				})
		);
	}

	onClose(): void {
		const {contentEl} = this;
		contentEl.empty();
	}
}

/**
 * Results modal for displaying search results
 */
export class ResultsModal extends Modal {
	private results: QueryResult[];
	private query: {relationType: string | null; target: string | null};

	constructor(
		app: App,
		results: QueryResult[],
		query: {relationType: string | null; target: string | null}
	) {
		super(app);
		this.results = results;
		this.query = query;
	}

	onOpen(): void {
		const {contentEl} = this;
		contentEl.empty();
		contentEl.addClass('typed-links-results-modal');

		// Header
		const header = contentEl.createEl('h2', {text: 'Search Results'});

		// Query summary
		const summary = contentEl.createDiv('typed-links-query-summary');
		if (this.query.relationType) {
			summary.createSpan({text: `Type: ${this.query.relationType}`});
		}
		if (this.query.target) {
			summary.createSpan({text: `Target: "${this.query.target}"`});
		}
		summary.createSpan({text: `Found: ${this.results.length} links`});

		if (this.results.length === 0) {
			contentEl.createEl('p', {
				text: 'No typed links found matching your query.',
				cls: 'typed-links-no-results',
			});
			return;
		}

		// Results list
		const list = contentEl.createEl('ul', {cls: 'typed-links-results-list'});

		for (const result of this.results) {
			const li = list.createEl('li', {cls: 'typed-links-result-item'});

			// File link
			const fileLink = li.createEl('a', {
				cls: 'typed-links-result-file',
				text: result.file.basename,
			});
			fileLink.addEventListener('click', (e) => {
				e.preventDefault();
				this.navigateToResult(result);
			});

			// Link info
			const info = li.createDiv('typed-links-result-info');

			const badge = info.createSpan({cls: 'typed-link-badge'});
			badge.textContent = result.link.type;

			info.createSpan({
				cls: 'typed-links-result-target',
				text: `→ ${result.link.target}`,
			});

			// Context
			if (result.context) {
				const context = li.createDiv('typed-links-result-context');
				context.textContent = result.context;
			}
		}
	}

	onClose(): void {
		const {contentEl} = this;
		contentEl.empty();
	}

	private async navigateToResult(result: QueryResult): Promise<void> {
		this.close();

		const leaf = this.app.workspace.getLeaf(false);
		await leaf.openFile(result.file);

		const view = leaf.view;
		if ('editor' in view && view.editor) {
			const editor = view.editor as {
				setCursor: (pos: {line: number; ch: number}) => void;
				scrollIntoView: (range: {from: {line: number; ch: number}; to: {line: number; ch: number}}) => void;
			};
			editor.setCursor({line: result.line - 1, ch: 0});
			editor.scrollIntoView({
				from: {line: result.line - 1, ch: 0},
				to: {line: result.line - 1, ch: 0},
			});
		}
	}
}

/**
 * Quick switcher for relation types
 */
export class RelationTypeSuggestModal extends SuggestModal<RelationType> {
	private settings: TypedLinksSettings;
	private onChoose: (type: RelationType) => void;

	constructor(
		app: App,
		settings: TypedLinksSettings,
		onChoose: (type: RelationType) => void
	) {
		super(app);
		this.settings = settings;
		this.onChoose = onChoose;
		this.setPlaceholder('Select relation type...');
	}

	getSuggestions(query: string): RelationType[] {
		const allTypes: RelationType[] = [...this.settings.customTypes];

		for (const category of RELATION_PRESETS) {
			if (this.settings.enabledPresets.includes(category.name)) {
				allTypes.push(...category.types);
			}
		}

		const lowerQuery = query.toLowerCase();
		return allTypes.filter(
			(t) =>
				t.id.toLowerCase().includes(lowerQuery) ||
				t.label.toLowerCase().includes(lowerQuery)
		);
	}

	renderSuggestion(type: RelationType, el: HTMLElement): void {
		const container = el.createDiv('typed-links-suggest-item');

		const badge = container.createSpan({cls: 'typed-link-badge'});
		badge.textContent = type.label;
		badge.style.setProperty('--badge-color', type.color);

		if (type.description) {
			container.createSpan({
				cls: 'typed-links-suggest-desc',
				text: type.description,
			});
		}
	}

	onChooseSuggestion(type: RelationType): void {
		this.onChoose(type);
	}
}
