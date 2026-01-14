import {
	Editor,
	MarkdownPostProcessorContext,
	MarkdownView,
	Plugin,
	TFile,
} from 'obsidian';
import {Extension} from '@codemirror/state';
import {createTypedLinksExtension} from './editor-extension';
import {PANEL_VIEW_TYPE, TypedLinksPanel} from './panel';
import {GRAPH_VIEW_TYPE, TypedLinksGraphView} from './graph-view';
import {TypedLinksSettingTab} from './settings';
import {TypedLinksSuggest} from './suggest';
import {TypedBacklinkIndex} from './backlink-index';
import {QueryModal, ResultsModal, searchTypedLinks} from './query';
import {parseTypedLinks, formatTypedLink} from './parser';
import {
	TypedLinksSettings,
	DEFAULT_SETTINGS,
	RelationType,
	RELATION_PRESETS,
} from './types';

export default class TypedLinksPlugin extends Plugin {
	settings: TypedLinksSettings;
	private editorExtension: Extension[] = [];
	private suggest: TypedLinksSuggest | null = null;
	private backlinkIndex: TypedBacklinkIndex | null = null;

	async onload() {
		await this.loadSettings();

		// Create backlink index
		this.backlinkIndex = new TypedBacklinkIndex(this.app);
		this.backlinkIndex.registerFileEvents();

		// Register editor extension
		this.editorExtension = [
			createTypedLinksExtension(
				this.settings,
				(target, type) => {
					this.navigateToTarget(target, type);
				},
				(target) => this.linkExists(target)
			),
		];
		this.registerEditorExtension(this.editorExtension);

		// Register views
		this.registerView(PANEL_VIEW_TYPE, (leaf) => new TypedLinksPanel(leaf, this));
		this.registerView(GRAPH_VIEW_TYPE, (leaf) => new TypedLinksGraphView(leaf, this));

		// Register autocomplete
		this.suggest = new TypedLinksSuggest(this);
		this.registerEditorSuggest(this.suggest);

		// Add settings tab
		this.addSettingTab(new TypedLinksSettingTab(this.app, this));

		// Register reading view post processor
		this.registerMarkdownPostProcessor(this.postProcessor.bind(this));

		// Commands
		this.addCommand({
			id: 'insert-typed-link',
			name: 'Insert typed link',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				const cursor = editor.getCursor();
				editor.replaceRange('[[', cursor);
				editor.setCursor({line: cursor.line, ch: cursor.ch + 2});
			},
		});

		this.addCommand({
			id: 'convert-to-typed-link',
			name: 'Convert link to typed link',
			editorCallback: (editor: Editor, view: MarkdownView) => {
				const selection = editor.getSelection();
				const linkMatch = selection.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);

				if (linkMatch) {
					// Show type picker
					const target = linkMatch[1];
					const alias = linkMatch[2];

					// For now, insert with placeholder type
					const typed = formatTypedLink('related', target, alias);
					editor.replaceSelection(typed);
				}
			},
		});

		this.addCommand({
			id: 'search-typed-links',
			name: 'Search typed links',
			callback: () => {
				new QueryModal(this.app, this.settings, async (type, target) => {
					const results = await searchTypedLinks(
						this.app,
						type || undefined,
						target || undefined
					);
					new ResultsModal(this.app, results, {
						relationType: type,
						target,
					}).open();
				}).open();
			},
		});

		this.addCommand({
			id: 'open-typed-links-panel',
			name: 'Open typed links panel',
			callback: () => {
				this.activatePanel();
			},
		});

		this.addCommand({
			id: 'open-typed-links-graph',
			name: 'Open typed links graph',
			callback: () => {
				this.activateGraph();
			},
		});

		// Build index when workspace is ready
		this.app.workspace.onLayoutReady(() => {
			this.backlinkIndex?.buildIndex();
		});

		// Update panel on file change
		this.registerEvent(
			this.app.workspace.on('active-leaf-change', () => {
				this.updatePanel();
			})
		);

		this.registerEvent(
			this.app.workspace.on('editor-change', () => {
				this.updatePanel();
			})
		);
	}

	onunload() {
		this.backlinkIndex?.unregisterFileEvents();
	}

	async loadSettings() {
		this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
	}

	async saveSettings() {
		await this.saveData(this.settings);
	}

	getBacklinkIndex(): TypedBacklinkIndex | null {
		return this.backlinkIndex;
	}

	refreshEditorExtension() {
		const newExtension = createTypedLinksExtension(
			this.settings,
			(target, type) => {
				this.navigateToTarget(target, type);
			},
			(target) => this.linkExists(target)
		);
		this.editorExtension.length = 0;
		this.editorExtension.push(newExtension);
		this.app.workspace.updateOptions();
	}

	linkExists(target: string): boolean {
		const activeFile = this.app.workspace.getActiveFile();
		const file = this.app.metadataCache.getFirstLinkpathDest(
			target,
			activeFile?.path || ''
		);
		return file !== null;
	}

	private async activatePanel() {
		const existing = this.app.workspace.getLeavesOfType(PANEL_VIEW_TYPE);
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]);
			return;
		}

		const leaf = this.app.workspace.getRightLeaf(false);
		if (!leaf) return;

		await leaf.setViewState({type: PANEL_VIEW_TYPE, active: true});
		this.app.workspace.revealLeaf(leaf);
	}

	private async activateGraph() {
		const existing = this.app.workspace.getLeavesOfType(GRAPH_VIEW_TYPE);
		if (existing.length > 0) {
			this.app.workspace.revealLeaf(existing[0]);
			return;
		}

		const leaf = this.app.workspace.getLeaf('tab');
		await leaf.setViewState({type: GRAPH_VIEW_TYPE, active: true});
		this.app.workspace.revealLeaf(leaf);
	}

	private updatePanel() {
		const leaves = this.app.workspace.getLeavesOfType(PANEL_VIEW_TYPE);
		const activeFile = this.app.workspace.getActiveFile();

		for (const leaf of leaves) {
			const view = leaf.view as TypedLinksPanel;
			view.updateForFile(activeFile);
		}
	}

	private async navigateToTarget(target: string, type: string): Promise<void> {
		const activeFile = this.app.workspace.getActiveFile();
		const file = this.app.metadataCache.getFirstLinkpathDest(
			target,
			activeFile?.path || ''
		);

		if (file) {
			const leaf = this.app.workspace.getLeaf(false);
			await leaf.openFile(file);
		}
	}

	private postProcessor(el: HTMLElement, ctx: MarkdownPostProcessorContext) {
		if (!this.settings.showTypeInReadingView) return;

		// Strategy 1: Find typed links in text nodes (Source mode rendering)
		this.processTextNodes(el);

		// Strategy 2: Find and fix broken links that Obsidian created
		// Obsidian may render [[type::Target]] as a broken internal link
		this.processBrokenLinks(el);
	}

	private processTextNodes(el: HTMLElement): void {
		const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
		const nodesToProcess: {node: Text; links: ReturnType<typeof parseTypedLinks>}[] = [];

		let node: Text | null;
		while ((node = walker.nextNode() as Text | null)) {
			const text = node.textContent || '';
			const links = parseTypedLinks(text);
			if (links.length > 0) {
				nodesToProcess.push({node, links});
			}
		}

		for (const {node, links} of nodesToProcess.reverse()) {
			const text = node.textContent || '';

			for (const link of links.reverse()) {
				const beforeLink = text.slice(0, link.from);
				const afterLink = text.slice(link.to);

				const wrapper = this.createTypedLinkElement(link);

				const parent = node.parentNode;
				if (parent) {
					const beforeNode = document.createTextNode(beforeLink);
					const afterNode = document.createTextNode(afterLink);

					parent.insertBefore(beforeNode, node);
					parent.insertBefore(wrapper, node);
					parent.insertBefore(afterNode, node);
					parent.removeChild(node);
				}
			}
		}
	}

	private processBrokenLinks(el: HTMLElement): void {
		// Find internal links that contain :: (typed link syntax)
		const links = el.querySelectorAll('a.internal-link');

		for (const linkEl of Array.from(links)) {
			const href = linkEl.getAttribute('data-href') || linkEl.getAttribute('href') || '';
			const text = linkEl.textContent || '';

			// Check if this looks like a typed link
			// Pattern: "type::Target" in href or text
			const typedMatch = href.match(/^([a-zA-Z][\w-]*)::(.*)/);
			if (typedMatch) {
				const type = typedMatch[1].toLowerCase();
				const target = typedMatch[2];

				const wrapper = this.createTypedLinkElement({
					type,
					target,
					alias: text !== href ? text : undefined,
					raw: `[[${href}]]`,
					from: 0,
					to: 0,
				});

				linkEl.parentNode?.replaceChild(wrapper, linkEl);
			}
		}

		// Also check for unlinked text patterns (Obsidian might not create links for invalid syntax)
		// Look for [[type::target]] patterns that weren't converted to links
		const html = el.innerHTML;
		const typedLinkRegex = /\[\[([a-zA-Z][\w-]*)::((?:[^\]|]|\][^\]])+?)(?:\|([^\]]+))?\]\]/g;

		if (typedLinkRegex.test(html)) {
			// Reset regex
			typedLinkRegex.lastIndex = 0;

			el.innerHTML = html.replace(typedLinkRegex, (match, type, target, alias) => {
				const relationType = this.getRelationType(type.toLowerCase());
				const color = relationType?.color || '#7c7c7c';
				const label = relationType?.label || type;
				const displayText = alias || target;

				return `<span class="typed-link-reading"><span class="typed-link-badge" style="--badge-color: ${color}">${label}</span><a class="internal-link typed-link-target" data-href="${target}" href="${target}">${displayText}</a></span>`;
			});

			// Re-attach click handlers to newly created links
			const newLinks = el.querySelectorAll('.typed-link-reading .typed-link-target');
			for (const link of Array.from(newLinks)) {
				link.addEventListener('click', (e) => {
					e.preventDefault();
					const target = link.getAttribute('data-href') || '';
					this.navigateToTarget(target, '');
				});
			}
		}
	}

	private createTypedLinkElement(link: {type: string; target: string; alias?: string}): HTMLSpanElement {
		const wrapper = document.createElement('span');
		wrapper.className = 'typed-link-reading';

		// Check if link target exists
		const isBroken = !this.linkExists(link.target);
		if (isBroken) {
			wrapper.classList.add('typed-link-broken');
		}

		const badge = document.createElement('span');
		badge.className = 'typed-link-badge';
		const relationType = this.getRelationType(link.type);
		badge.textContent = relationType?.label || link.type;
		badge.style.setProperty('--badge-color', relationType?.color || '#7c7c7c');
		wrapper.appendChild(badge);

		const targetLink = document.createElement('a');
		targetLink.className = 'internal-link typed-link-target';
		targetLink.textContent = link.alias || link.target;
		targetLink.setAttribute('href', link.target);
		targetLink.setAttribute('data-href', link.target);
		targetLink.addEventListener('click', (e) => {
			e.preventDefault();
			this.navigateToTarget(link.target, link.type);
		});
		wrapper.appendChild(targetLink);

		return wrapper;
	}

	private getRelationType(typeId: string): RelationType | undefined {
		const custom = this.settings.customTypes.find((t) => t.id === typeId);
		if (custom) return custom;

		for (const category of RELATION_PRESETS) {
			if (!this.settings.enabledPresets.includes(category.name)) continue;
			const preset = category.types.find((t) => t.id === typeId);
			if (preset) return preset;
		}

		return undefined;
	}
}
