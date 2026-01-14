import {
	Decoration,
	DecorationSet,
	EditorView,
	ViewPlugin,
	ViewUpdate,
	WidgetType,
} from '@codemirror/view';
import {RangeSetBuilder} from '@codemirror/state';
import {editorLivePreviewField} from 'obsidian';
import {parseTypedLinks} from './parser';
import {
	TypedLinksSettings,
	RelationType,
	RELATION_PRESETS,
} from './types';

// Get relation type definition by id
function getRelationType(
	typeId: string,
	settings: TypedLinksSettings
): RelationType | undefined {
	// Check custom types first
	const custom = settings.customTypes.find(t => t.id === typeId);
	if (custom) return custom;

	// Check enabled presets
	for (const category of RELATION_PRESETS) {
		if (!settings.enabledPresets.includes(category.name)) continue;
		const preset = category.types.find(t => t.id === typeId);
		if (preset) return preset;
	}

	return undefined;
}

// Widget for displaying relation type badge
class TypeBadgeWidget extends WidgetType {
	constructor(
		private type: string,
		private color: string,
		private label: string
	) {
		super();
	}

	toDOM(): HTMLElement {
		const badge = document.createElement('span');
		badge.className = 'typed-link-badge';
		badge.textContent = this.label;
		badge.style.setProperty('--badge-color', this.color);
		badge.setAttribute('data-type', this.type);
		return badge;
	}

	eq(other: TypeBadgeWidget): boolean {
		return this.type === other.type && this.color === other.color;
	}
}

// Safely check for live preview mode
function isInLivePreview(view: EditorView): boolean {
	try {
		return view.state.field(editorLivePreviewField, false);
	} catch {
		// Field not available, assume false
		return false;
	}
}

// Create decorations for typed links
function buildDecorations(
	view: EditorView,
	settings: TypedLinksSettings,
	resolveLink?: (target: string) => boolean
): DecorationSet {
	const builder = new RangeSetBuilder<Decoration>();

	// Check if we're in live preview mode
	const isLivePreview = isInLivePreview(view);

	for (const {from, to} of view.visibleRanges) {
		const text = view.state.doc.sliceString(from, to);
		const links = parseTypedLinks(text, from);

		for (const link of links) {
			const relationType = getRelationType(link.type, settings);
			const color = relationType?.color || settings.unknownTypeColor;
			const label = relationType?.label || link.type;
			const isBroken = resolveLink ? !resolveLink(link.target) : false;
			const brokenClass = isBroken ? ' typed-link-broken' : '';

			if (settings.displayMode === 'badge' && isLivePreview) {
				// Badge mode: show type as small badge before target
				// Find position after [[type::
				const typeEndPos = link.from + 2 + link.type.length + 2; // [[ + type + ::

				// Mark the type portion as hidden
				builder.add(
					link.from,
					typeEndPos,
					Decoration.replace({
						widget: new TypeBadgeWidget(link.type, color, label),
					})
				);

				// Style the rest of the link
				builder.add(
					typeEndPos,
					link.to,
					Decoration.mark({
						class: 'typed-link-target' + brokenClass,
						attributes: {
							'data-type': link.type,
							'style': `--type-color: ${color}`,
						},
					})
				);
			} else if (settings.displayMode === 'inline') {
				// Inline mode: style the entire link with type visible
				builder.add(
					link.from,
					link.to,
					Decoration.mark({
						class: 'typed-link typed-link-inline' + brokenClass,
						attributes: {
							'data-type': link.type,
							'style': `--type-color: ${color}`,
						},
					})
				);

				// Add subtle badge after type::
				const typeEndPos = link.from + 2 + link.type.length;
				builder.add(
					link.from + 2,
					typeEndPos,
					Decoration.mark({
						class: 'typed-link-type',
						attributes: {
							'style': `--type-color: ${color}`,
						},
					})
				);
			} else {
				// Hidden mode: just mark for hover info
				builder.add(
					link.from,
					link.to,
					Decoration.mark({
						class: 'typed-link typed-link-hidden' + brokenClass,
						attributes: {
							'data-type': link.type,
						},
					})
				);
			}
		}
	}

	return builder.finish();
}

// Create the editor extension
export function createTypedLinksExtension(
	settings: TypedLinksSettings,
	onLinkClick?: (target: string, type: string) => void,
	resolveLink?: (target: string) => boolean
) {
	return ViewPlugin.fromClass(
		class {
			decorations: DecorationSet;

			constructor(view: EditorView) {
				this.decorations = buildDecorations(view, settings, resolveLink);
			}

			update(update: ViewUpdate) {
				if (
					update.docChanged ||
					update.viewportChanged ||
					update.selectionSet
				) {
					this.decorations = buildDecorations(update.view, settings, resolveLink);
				}
			}
		},
		{
			decorations: (v) => v.decorations,
			eventHandlers: {
				click: (event: MouseEvent, view: EditorView) => {
					if (!onLinkClick) return false;

					// Check for Cmd/Ctrl+Click
					if (!event.metaKey && !event.ctrlKey) return false;

					const target = event.target as HTMLElement;
					const linkEl = target.closest('.typed-link, .typed-link-target');

					if (linkEl) {
						const pos = view.posAtDOM(linkEl);
						const line = view.state.doc.lineAt(pos);
						const links = parseTypedLinks(line.text, line.from);

						for (const link of links) {
							if (pos >= link.from && pos <= link.to) {
								event.preventDefault();
								event.stopPropagation();
								onLinkClick(link.target, link.type);
								return true;
							}
						}
					}

					return false;
				},
			},
		}
	);
}

// Tooltip extension for hover info
export function createTypedLinksTooltipExtension(settings: TypedLinksSettings) {
	return EditorView.domEventHandlers({
		mouseover: (event: MouseEvent, view: EditorView) => {
			const target = event.target as HTMLElement;
			const linkEl = target.closest('.typed-link, .typed-link-target, .typed-link-badge');

			if (linkEl) {
				const typeId = linkEl.getAttribute('data-type');
				if (typeId) {
					const relationType = getRelationType(typeId, settings);
					if (relationType?.description) {
						// Could show tooltip here
					}
				}
			}
		},
	});
}
