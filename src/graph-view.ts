import {ItemView, TFile, WorkspaceLeaf} from 'obsidian';
import {DataSet} from 'vis-data';
import {Network} from 'vis-network';
import TypedLinksPlugin from './main';
import {GraphNode, GraphEdge, RelationType, RELATION_PRESETS} from './types';

// vis-network types are overly strict, use any for flexible options
type NetworkOptions = Record<string, unknown>;

export const GRAPH_VIEW_TYPE = 'typed-links-graph';

export class TypedLinksGraphView extends ItemView {
	plugin: TypedLinksPlugin;
	private network: Network | null = null;
	private nodes: DataSet<GraphNode> | null = null;
	private edges: DataSet<GraphEdge> | null = null;
	private container: HTMLElement | null = null;

	constructor(leaf: WorkspaceLeaf, plugin: TypedLinksPlugin) {
		super(leaf);
		this.plugin = plugin;
	}

	getViewType(): string {
		return GRAPH_VIEW_TYPE;
	}

	getDisplayText(): string {
		return 'Typed Links Graph';
	}

	getIcon(): string {
		return 'git-fork';
	}

	async onOpen(): Promise<void> {
		const {contentEl} = this;
		contentEl.empty();
		contentEl.addClass('typed-links-graph-view');

		// Controls bar
		const controls = contentEl.createDiv('typed-links-graph-controls');

		const refreshBtn = controls.createEl('button', {text: 'Refresh'});
		refreshBtn.addEventListener('click', () => this.buildGraph());

		const fitBtn = controls.createEl('button', {text: 'Fit'});
		fitBtn.addEventListener('click', () => this.network?.fit());

		// Filter by type
		const filterContainer = controls.createDiv('typed-links-graph-filter');
		filterContainer.createSpan({text: 'Filter: '});

		const filterSelect = filterContainer.createEl('select');
		filterSelect.createEl('option', {text: 'All types', value: ''});

		const allTypes = this.getAllRelationTypes();
		for (const type of allTypes) {
			filterSelect.createEl('option', {text: type.label, value: type.id});
		}

		filterSelect.addEventListener('change', () => {
			this.filterByType(filterSelect.value);
		});

		// Graph container
		this.container = contentEl.createDiv('typed-links-graph-container');

		// Build initial graph
		await this.buildGraph();

		// Subscribe to index updates
		this.plugin.getBacklinkIndex()?.on('index-updated', () => {
			this.buildGraph();
		});
	}

	async onClose(): Promise<void> {
		this.network?.destroy();
		this.network = null;
	}

	private async buildGraph(): Promise<void> {
		if (!this.container) return;

		const index = this.plugin.getBacklinkIndex();
		if (!index) return;

		const allLinks = index.getAllLinks();
		const nodesMap = new Map<string, GraphNode>();
		const edgesData: GraphEdge[] = [];

		let edgeId = 0;

		for (const {source, links} of allLinks) {
			// Add source node
			const sourceBasename = source.split('/').pop()?.replace('.md', '') || source;
			if (!nodesMap.has(source)) {
				nodesMap.set(source, {
					id: source,
					label: sourceBasename,
					file: source,
				});
			}

			for (const link of links) {
				// Resolve target
				const targetFile = this.app.metadataCache.getFirstLinkpathDest(
					link.target,
					source
				);
				const targetPath = targetFile?.path || link.target;
				const targetBasename = targetPath.split('/').pop()?.replace('.md', '') || link.target;

				// Add target node
				if (!nodesMap.has(targetPath)) {
					nodesMap.set(targetPath, {
						id: targetPath,
						label: targetBasename,
						file: targetPath,
						group: targetFile ? undefined : 'unresolved',
					});
				}

				// Get relation type info
				const relationType = this.getRelationType(link.type);
				const color = relationType?.color || this.plugin.settings.unknownTypeColor;

				// Add edge
				edgesData.push({
					id: `edge-${edgeId++}`,
					from: source,
					to: targetPath,
					label: this.plugin.settings.graphEdgeLabels
						? relationType?.label || link.type
						: '',
					relationType: link.type,
					color,
				});
			}
		}

		// Convert to DataSets
		this.nodes = new DataSet(Array.from(nodesMap.values()));
		this.edges = new DataSet(edgesData);

		// Detect dark mode
		const isDark = document.body.classList.contains('theme-dark');

		// Network options
		const options: NetworkOptions = {
			nodes: {
				shape: 'dot',
				size: 16,
				font: {
					size: 12,
					color: isDark ? '#dcddde' : '#1e1e1e',
				},
				borderWidth: 2,
				color: {
					border: isDark ? '#5c6166' : '#c0c0c0',
					background: isDark ? '#363a3f' : '#ffffff',
					highlight: {
						border: '#7c3aed',
						background: isDark ? '#4c4f54' : '#f0f0f0',
					},
				},
			},
			edges: {
				arrows: {
					to: {enabled: true, scaleFactor: 0.5},
				},
				font: {
					size: 10,
					align: 'middle',
					color: isDark ? '#a0a0a0' : '#606060',
				},
				smooth: {
					enabled: true,
					type: 'continuous',
				},
				color: {
					inherit: false,
				},
			},
			physics: {
				enabled: this.plugin.settings.graphPhysics,
				solver: 'forceAtlas2Based',
				forceAtlas2Based: {
					gravitationalConstant: -50,
					centralGravity: 0.01,
					springLength: 100,
					springConstant: 0.08,
				},
				stabilization: {
					enabled: true,
					iterations: 100,
				},
			},
			interaction: {
				hover: true,
				tooltipDelay: 200,
			},
			groups: {
				unresolved: {
					color: {
						border: '#f44336',
						background: isDark ? '#5c3a3a' : '#ffebee',
					},
				},
			},
		};

		// Destroy existing network
		this.network?.destroy();

		// Create network
		this.network = new Network(
			this.container,
			{nodes: this.nodes, edges: this.edges},
			options
		);

		// Apply edge colors
		this.edges.forEach((edge) => {
			this.edges?.update({
				id: edge.id,
				color: {color: edge.color, highlight: edge.color},
			} as unknown as GraphEdge);
		});

		// Double-click to navigate
		this.network.on('doubleClick', (params) => {
			if (params.nodes.length > 0) {
				const nodeId = params.nodes[0] as string;
				this.navigateToFile(nodeId);
			}
		});

		// Show tooltip with relation type on edge hover
		this.network.on('hoverEdge', (params) => {
			const edge = this.edges?.get(params.edge) as unknown as GraphEdge | null;
			if (edge) {
				this.container?.setAttribute('title', `${edge.label || edge.relationType}`);
			}
		});

		this.network.on('blurEdge', () => {
			this.container?.removeAttribute('title');
		});
	}

	private filterByType(typeId: string): void {
		if (!this.edges || !this.nodes) return;

		if (!typeId) {
			// Show all
			this.edges.forEach((edge) => {
				this.edges?.update({id: edge.id, hidden: false} as unknown as GraphEdge);
			});
			this.nodes.forEach((node) => {
				this.nodes?.update({id: node.id, hidden: false} as unknown as GraphNode);
			});
			return;
		}

		// Hide edges that don't match
		const visibleNodes = new Set<string>();
		this.edges.forEach((edge) => {
			const matches = edge.relationType === typeId;
			this.edges?.update({id: edge.id, hidden: !matches} as unknown as GraphEdge);
			if (matches) {
				visibleNodes.add(edge.from);
				visibleNodes.add(edge.to);
			}
		});

		// Hide nodes without visible edges
		this.nodes.forEach((node) => {
			this.nodes?.update({id: node.id, hidden: !visibleNodes.has(node.id)} as unknown as GraphNode);
		});
	}

	private getRelationType(typeId: string): RelationType | undefined {
		const custom = this.plugin.settings.customTypes.find(t => t.id === typeId);
		if (custom) return custom;

		for (const category of RELATION_PRESETS) {
			if (!this.plugin.settings.enabledPresets.includes(category.name)) continue;
			const preset = category.types.find(t => t.id === typeId);
			if (preset) return preset;
		}

		return undefined;
	}

	private getAllRelationTypes(): RelationType[] {
		const types: RelationType[] = [...this.plugin.settings.customTypes];

		for (const category of RELATION_PRESETS) {
			if (this.plugin.settings.enabledPresets.includes(category.name)) {
				types.push(...category.types);
			}
		}

		return types;
	}

	private async navigateToFile(path: string): Promise<void> {
		const file = this.app.vault.getAbstractFileByPath(path);
		if (file instanceof TFile) {
			const leaf = this.app.workspace.getLeaf(false);
			await leaf.openFile(file);
		}
	}
}
