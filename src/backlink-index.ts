import {App, TFile, Events, debounce} from 'obsidian';
import {parseTypedLinks} from './parser';
import {TypedBacklink, TypedLink} from './types';

export class TypedBacklinkIndex extends Events {
	private app: App;
	private incoming: Map<string, TypedBacklink[]> = new Map();
	private outgoing: Map<string, TypedLink[]> = new Map();
	private fileEventRefs: ReturnType<typeof this.app.vault.on>[] = [];

	constructor(app: App) {
		super();
		this.app = app;
	}

	/**
	 * Build the complete index from scratch
	 */
	async buildIndex(): Promise<void> {
		this.incoming.clear();
		this.outgoing.clear();

		const files = this.app.vault.getMarkdownFiles();

		for (const file of files) {
			await this.indexFile(file);
		}

		this.trigger('index-updated');
	}

	/**
	 * Index a single file
	 */
	async indexFile(file: TFile): Promise<void> {
		const content = await this.app.vault.cachedRead(file);
		const links = parseTypedLinks(content);

		// Store outgoing links
		this.outgoing.set(file.path, links);

		// Build incoming links
		for (const link of links) {
			const targetPath = this.resolveTarget(link.target, file.path);
			if (!targetPath) continue;

			const backlink: TypedBacklink = {
				sourceFile: file.basename,
				sourcePath: file.path,
				relationType: link.type,
				line: this.getLineNumber(content, link.from),
				context: this.getContext(content, link.from),
			};

			const existing = this.incoming.get(targetPath) || [];
			existing.push(backlink);
			this.incoming.set(targetPath, existing);
		}
	}

	/**
	 * Remove a file from the index
	 */
	removeFile(path: string): void {
		// Remove outgoing links
		this.outgoing.delete(path);

		// Remove incoming links from this file
		for (const [target, backlinks] of this.incoming.entries()) {
			const filtered = backlinks.filter(bl => bl.sourcePath !== path);
			if (filtered.length === 0) {
				this.incoming.delete(target);
			} else {
				this.incoming.set(target, filtered);
			}
		}

		this.trigger('index-updated');
	}

	/**
	 * Update index for a modified file
	 */
	private debouncedUpdate = debounce(
		async (file: TFile) => {
			this.removeFile(file.path);
			await this.indexFile(file);
			this.trigger('index-updated');
		},
		500,
		true
	);

	/**
	 * Get all incoming typed links to a file
	 */
	getIncomingLinks(path: string): TypedBacklink[] {
		return this.incoming.get(path) || [];
	}

	/**
	 * Get incoming links grouped by relation type
	 */
	getIncomingLinksGrouped(path: string): Map<string, TypedBacklink[]> {
		const backlinks = this.getIncomingLinks(path);
		const grouped = new Map<string, TypedBacklink[]>();

		for (const bl of backlinks) {
			const existing = grouped.get(bl.relationType) || [];
			existing.push(bl);
			grouped.set(bl.relationType, existing);
		}

		return grouped;
	}

	/**
	 * Get all outgoing typed links from a file
	 */
	getOutgoingLinks(path: string): TypedLink[] {
		return this.outgoing.get(path) || [];
	}

	/**
	 * Get all typed links in vault (for graph)
	 */
	getAllLinks(): {source: string; links: TypedLink[]}[] {
		const results: {source: string; links: TypedLink[]}[] = [];

		for (const [path, links] of this.outgoing.entries()) {
			if (links.length > 0) {
				results.push({source: path, links});
			}
		}

		return results;
	}

	/**
	 * Register file event handlers
	 */
	registerFileEvents(): void {
		this.fileEventRefs.push(
			this.app.vault.on('modify', (file) => {
				if (file instanceof TFile && file.extension === 'md') {
					this.debouncedUpdate(file);
				}
			})
		);

		this.fileEventRefs.push(
			this.app.vault.on('delete', (file) => {
				if (file instanceof TFile) {
					this.removeFile(file.path);
				}
			})
		);

		this.fileEventRefs.push(
			this.app.vault.on('rename', (file, oldPath) => {
				if (file instanceof TFile && file.extension === 'md') {
					this.removeFile(oldPath);
					this.indexFile(file).then(() => {
						this.trigger('index-updated');
					});
				}
			})
		);

		this.fileEventRefs.push(
			this.app.vault.on('create', (file) => {
				if (file instanceof TFile && file.extension === 'md') {
					this.indexFile(file).then(() => {
						this.trigger('index-updated');
					});
				}
			})
		);
	}

	/**
	 * Unregister file event handlers
	 */
	unregisterFileEvents(): void {
		for (const ref of this.fileEventRefs) {
			this.app.vault.offref(ref);
		}
		this.fileEventRefs = [];
	}

	/**
	 * Resolve a link target to a file path
	 */
	private resolveTarget(target: string, fromPath: string): string | null {
		const file = this.app.metadataCache.getFirstLinkpathDest(target, fromPath);
		return file?.path || null;
	}

	/**
	 * Get line number for a position
	 */
	private getLineNumber(content: string, position: number): number {
		const lines = content.slice(0, position).split('\n');
		return lines.length;
	}

	/**
	 * Get context around a position (the containing line)
	 */
	private getContext(content: string, position: number): string {
		const lines = content.split('\n');
		const lineNumber = this.getLineNumber(content, position) - 1;
		const line = lines[lineNumber] || '';

		// Truncate if too long
		if (line.length > 100) {
			return line.slice(0, 100) + '...';
		}
		return line;
	}
}
