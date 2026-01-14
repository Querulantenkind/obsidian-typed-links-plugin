import {ItemView, TFile, WorkspaceLeaf} from 'obsidian';
import TypedLinksPlugin from './main';
import {TypedBacklink, RelationType, RELATION_PRESETS} from './types';

export const PANEL_VIEW_TYPE = 'typed-links-panel';

export class TypedLinksPanel extends ItemView {
	plugin: TypedLinksPlugin;
	private currentFile: TFile | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: TypedLinksPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return PANEL_VIEW_TYPE;
	}

	getDisplayText(): string {
		return 'Typed Links';
	}

	getIcon(): string {
		return 'link';
	}

	async onOpen(): Promise<void> {
		const {contentEl} = this;
		contentEl.empty();
		contentEl.addClass('typed-links-panel');

		// Subscribe to index updates
		this.plugin.getBacklinkIndex()?.on('index-updated', () => {
			if (this.currentFile) {
				this.updateForFile(this.currentFile);
			}
		});

		// Initial render
		const activeFile = this.app.workspace.getActiveFile();
		if (activeFile) {
			this.updateForFile(activeFile);
		} else {
			this.renderEmpty();
		}
	}

	async onClose(): Promise<void> {
		this.plugin.getBacklinkIndex()?.off('index-updated', () => {});
	}

	updateForFile(file: TFile | null): void {
		this.currentFile = file;
		const {contentEl} = this;
		contentEl.empty();

		if (!file) {
			this.renderEmpty();
			return;
		}

		const index = this.plugin.getBacklinkIndex();
		if (!index) {
			this.renderEmpty();
			return;
		}

		// Header
		const header = contentEl.createDiv('typed-links-panel-header');
		header.createEl('h4', {text: file.basename});

		// Outgoing links
		const outgoing = index.getOutgoingLinks(file.path);
		if (outgoing.length > 0) {
			const outSection = contentEl.createDiv('typed-links-section');
			outSection.createEl('h5', {text: 'Outgoing Links'});

			const outList = outSection.createEl('ul', {cls: 'typed-links-list'});
			for (const link of outgoing) {
				const li = outList.createEl('li', {cls: 'typed-link-item'});

				const badge = li.createSpan({cls: 'typed-link-badge'});
				const relationType = this.getRelationType(link.type);
				badge.textContent = relationType?.label || link.type;
				badge.style.setProperty('--badge-color', relationType?.color || '#7c7c7c');

				// Check if target exists
				const targetExists = this.app.metadataCache.getFirstLinkpathDest(
					link.target,
					this.currentFile?.path || ''
				);

				const targetLink = li.createEl('a', {
					cls: targetExists ? 'typed-link-target-link' : 'typed-link-target-link typed-link-broken',
					text: link.alias || link.target,
				});
				targetLink.addEventListener('click', (e) => {
					e.preventDefault();
					this.navigateToFile(link.target);
				});
			}
		}

		// Incoming links grouped by type
		const incoming = index.getIncomingLinksGrouped(file.path);
		if (incoming.size > 0) {
			const inSection = contentEl.createDiv('typed-links-section');
			inSection.createEl('h5', {text: 'Incoming Links'});

			for (const [type, backlinks] of incoming.entries()) {
				const typeGroup = inSection.createDiv('typed-links-type-group');

				const typeHeader = typeGroup.createDiv('typed-links-type-header');
				const relationType = this.getRelationType(type);

				const badge = typeHeader.createSpan({cls: 'typed-link-badge'});
				badge.textContent = relationType?.reverseLabel || relationType?.label || type;
				badge.style.setProperty('--badge-color', relationType?.color || '#7c7c7c');

				typeHeader.createSpan({
					cls: 'typed-links-count',
					text: `(${backlinks.length})`,
				});

				const list = typeGroup.createEl('ul', {cls: 'typed-links-list'});
				for (const bl of backlinks) {
					const li = list.createEl('li', {cls: 'typed-link-item'});

					const sourceLink = li.createEl('a', {
						cls: 'typed-link-source-link',
						text: bl.sourceFile,
					});
					sourceLink.addEventListener('click', (e) => {
						e.preventDefault();
						this.navigateToFile(bl.sourcePath, bl.line);
					});

					if (bl.context) {
						const context = li.createDiv({cls: 'typed-link-context'});
						context.textContent = bl.context;
					}
				}
			}
		}

		// Empty state
		if (outgoing.length === 0 && incoming.size === 0) {
			const empty = contentEl.createDiv('typed-links-empty');
			empty.createEl('p', {text: 'No typed links found.'});
			empty.createEl('p', {
				cls: 'typed-links-hint',
				text: 'Use [[type::Target]] syntax to create typed links.',
			});
		}
	}

	private renderEmpty(): void {
		const {contentEl} = this;
		contentEl.empty();

		const empty = contentEl.createDiv('typed-links-empty');
		empty.createEl('p', {text: 'No file selected.'});
	}

	private getRelationType(typeId: string): RelationType | undefined {
		// Check custom types
		const custom = this.plugin.settings.customTypes.find(t => t.id === typeId);
		if (custom) return custom;

		// Check presets
		for (const category of RELATION_PRESETS) {
			if (!this.plugin.settings.enabledPresets.includes(category.name)) continue;
			const preset = category.types.find(t => t.id === typeId);
			if (preset) return preset;
		}

		return undefined;
	}

	private async navigateToFile(pathOrName: string, line?: number): Promise<void> {
		const file = this.app.metadataCache.getFirstLinkpathDest(
			pathOrName,
			this.currentFile?.path || ''
		);

		if (!file) return;

		const leaf = this.app.workspace.getLeaf(false);
		await leaf.openFile(file);

		if (line !== undefined) {
			const view = leaf.view;
			if ('editor' in view && view.editor) {
				const editor = view.editor as {
					setCursor: (pos: {line: number; ch: number}) => void;
					scrollIntoView: (range: {from: {line: number; ch: number}; to: {line: number; ch: number}}) => void;
				};
				editor.setCursor({line: line - 1, ch: 0});
				editor.scrollIntoView({
					from: {line: line - 1, ch: 0},
					to: {line: line - 1, ch: 0},
				});
			}
		}
	}
}
