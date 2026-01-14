// Typed link structure
export interface TypedLink {
	type: string;           // Relation type (e.g., "contradicts", "extends")
	target: string;         // Target note name or path
	alias?: string;         // Optional display alias
	raw: string;            // Original text: [[type::Target|alias]]
	from: number;           // Start position in text
	to: number;             // End position in text
}

// Relation type definition
export interface RelationType {
	id: string;             // Unique identifier (e.g., "contradicts")
	label: string;          // Display name (e.g., "Contradicts")
	color: string;          // Color for graph edges and badges
	description?: string;   // Optional description
	bidirectional?: boolean; // If true, creates reverse link
	reverseLabel?: string;  // Label for reverse direction
}

// Preset categories for relation types
export interface RelationCategory {
	name: string;
	types: RelationType[];
}

// Backlink entry with type information
export interface TypedBacklink {
	sourceFile: string;
	sourcePath: string;
	relationType: string;
	line: number;
	context?: string;       // Surrounding text for preview
}

// Index of all typed links in vault
export interface TypedLinkIndex {
	// Map from target path to incoming typed links
	incoming: Map<string, TypedBacklink[]>;
	// Map from source path to outgoing typed links
	outgoing: Map<string, TypedLink[]>;
}

// Graph node for visualization
export interface GraphNode {
	id: string;
	label: string;
	file: string;
	group?: string;
}

// Graph edge with relation type
export interface GraphEdge {
	id: string;
	from: string;
	to: string;
	label: string;
	relationType: string;
	color?: string;
}

// Display mode for typed links
export type DisplayMode = 'inline' | 'badge' | 'hidden';

// Settings
export interface TypedLinksSettings {
	displayMode: DisplayMode;
	showTypeInReadingView: boolean;
	showTypeInEditor: boolean;
	enableGraph: boolean;
	enableBacklinksPanel: boolean;
	// Relation types
	enabledPresets: string[];    // Which preset categories are enabled
	customTypes: RelationType[];
	// Graph settings
	graphPhysics: boolean;
	graphEdgeLabels: boolean;
	// Colors
	defaultTypeColor: string;
	unknownTypeColor: string;
}

export const DEFAULT_SETTINGS: TypedLinksSettings = {
	displayMode: 'badge',
	showTypeInReadingView: true,
	showTypeInEditor: true,
	enableGraph: true,
	enableBacklinksPanel: true,
	enabledPresets: ['zettelkasten', 'general'],
	customTypes: [],
	graphPhysics: true,
	graphEdgeLabels: true,
	defaultTypeColor: '#7c7c7c',
	unknownTypeColor: '#7c7c7c',
};

// Preset relation types
export const RELATION_PRESETS: RelationCategory[] = [
	{
		name: 'zettelkasten',
		types: [
			{
				id: 'extends',
				label: 'Extends',
				color: '#4caf50',
				description: 'Builds upon or elaborates the target',
				bidirectional: true,
				reverseLabel: 'Extended by',
			},
			{
				id: 'contradicts',
				label: 'Contradicts',
				color: '#f44336',
				description: 'Presents opposing view or evidence',
				bidirectional: true,
				reverseLabel: 'Contradicted by',
			},
			{
				id: 'supports',
				label: 'Supports',
				color: '#2196f3',
				description: 'Provides evidence or argument for',
				bidirectional: true,
				reverseLabel: 'Supported by',
			},
			{
				id: 'synthesizes',
				label: 'Synthesizes',
				color: '#9c27b0',
				description: 'Combines ideas from multiple sources',
			},
		],
	},
	{
		name: 'technical',
		types: [
			{
				id: 'requires',
				label: 'Requires',
				color: '#ff9800',
				description: 'Depends on the target',
				bidirectional: true,
				reverseLabel: 'Required by',
			},
			{
				id: 'implements',
				label: 'Implements',
				color: '#00bcd4',
				description: 'Implements or realizes the target',
				bidirectional: true,
				reverseLabel: 'Implemented by',
			},
			{
				id: 'deprecates',
				label: 'Deprecates',
				color: '#795548',
				description: 'Replaces or supersedes the target',
				bidirectional: true,
				reverseLabel: 'Deprecated by',
			},
			{
				id: 'tests',
				label: 'Tests',
				color: '#607d8b',
				description: 'Tests or validates the target',
				bidirectional: true,
				reverseLabel: 'Tested by',
			},
		],
	},
	{
		name: 'fiction',
		types: [
			{
				id: 'foreshadows',
				label: 'Foreshadows',
				color: '#673ab7',
				description: 'Hints at future events',
				bidirectional: true,
				reverseLabel: 'Foreshadowed by',
			},
			{
				id: 'echoes',
				label: 'Echoes',
				color: '#3f51b5',
				description: 'Mirrors or reflects themes',
				bidirectional: true,
				reverseLabel: 'Echoed by',
			},
			{
				id: 'features',
				label: 'Features',
				color: '#009688',
				description: 'Contains or features element',
				bidirectional: true,
				reverseLabel: 'Featured in',
			},
		],
	},
	{
		name: 'general',
		types: [
			{
				id: 'related',
				label: 'Related',
				color: '#9e9e9e',
				description: 'Generally related topic',
				bidirectional: true,
				reverseLabel: 'Related',
			},
			{
				id: 'parent',
				label: 'Parent',
				color: '#8bc34a',
				description: 'Parent or container concept',
				bidirectional: true,
				reverseLabel: 'Child',
			},
			{
				id: 'child',
				label: 'Child',
				color: '#cddc39',
				description: 'Child or contained concept',
				bidirectional: true,
				reverseLabel: 'Parent',
			},
			{
				id: 'see-also',
				label: 'See Also',
				color: '#03a9f4',
				description: 'Reference for more information',
			},
		],
	},
];
