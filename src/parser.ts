import {TypedLink} from './types';

// Re-export TypedLink for convenience
export type {TypedLink} from './types';

// Matches: [[type::Target]] or [[type::Target|alias]]
// Group 1: relation type
// Group 2: target note
// Group 3: optional alias (without the |)
const TYPED_LINK_REGEX = /\[\[([a-zA-Z][\w-]*)::((?:[^\]|]|\][^\]])+?)(?:\|([^\]]+))?\]\]/g;

// Matches standard links: [[Target]] or [[Target|alias]]
const STANDARD_LINK_REGEX = /\[\[((?:[^\]:|]|\][^\]])+?)(?:\|([^\]]+))?\]\]/g;

export interface ParseResult {
	typedLinks: TypedLink[];
	standardLinks: {target: string; alias?: string; from: number; to: number}[];
}

/**
 * Parse all typed links from text
 */
export function parseTypedLinks(text: string, offset = 0): TypedLink[] {
	const results: TypedLink[] = [];
	let match: RegExpExecArray | null;

	TYPED_LINK_REGEX.lastIndex = 0;

	while ((match = TYPED_LINK_REGEX.exec(text)) !== null) {
		const type = match[1];
		const target = match[2];
		const alias = match[3];

		if (!type || !target) continue;

		results.push({
			type: type.toLowerCase(),
			target: target.trim(),
			alias: alias?.trim(),
			raw: match[0],
			from: offset + match.index,
			to: offset + match.index + match[0].length,
		});
	}

	return results;
}

/**
 * Parse both typed and standard links from text
 */
export function parseAllLinks(text: string, offset = 0): ParseResult {
	const typedLinks = parseTypedLinks(text, offset);
	const typedRanges = new Set(typedLinks.map(l => `${l.from}-${l.to}`));

	const standardLinks: ParseResult['standardLinks'] = [];
	let match: RegExpExecArray | null;

	STANDARD_LINK_REGEX.lastIndex = 0;

	while ((match = STANDARD_LINK_REGEX.exec(text)) !== null) {
		const from = offset + match.index;
		const to = offset + match.index + match[0].length;

		// Skip if this overlaps with a typed link
		if (typedRanges.has(`${from}-${to}`)) continue;

		// Skip if target contains :: (it's a typed link that somehow wasn't matched)
		if (match[1].includes('::')) continue;

		standardLinks.push({
			target: match[1].trim(),
			alias: match[2]?.trim(),
			from,
			to,
		});
	}

	return {typedLinks, standardLinks};
}

/**
 * Check if a position is inside a typed link
 */
export function isInsideTypedLink(text: string, position: number): TypedLink | null {
	const links = parseTypedLinks(text);
	return links.find(l => position >= l.from && position <= l.to) || null;
}

/**
 * Get the relation type at a specific position (for autocomplete)
 */
export function getTypeAtPosition(text: string, position: number): string | null {
	const link = isInsideTypedLink(text, position);
	if (!link) return null;

	// Check if cursor is in the type portion
	const typeEnd = link.from + 2 + link.type.length; // [[ + type
	if (position <= typeEnd) {
		return link.type;
	}
	return null;
}

/**
 * Extract just the type from a partial typed link being written
 * e.g., "[[contra" -> "contra"
 */
export function extractPartialType(text: string, position: number): string | null {
	// Look backwards from position for [[
	const before = text.slice(Math.max(0, position - 50), position);
	const match = before.match(/\[\[([a-zA-Z][\w-]*)$/);
	if (match) {
		return match[1];
	}
	return null;
}

/**
 * Check if we're about to type a relation type (after [[)
 */
export function isTypingRelationType(text: string, position: number): boolean {
	const before = text.slice(Math.max(0, position - 50), position);
	// After [[ but before ::
	return /\[\[[a-zA-Z][\w-]*$/.test(before) || /\[\[$/.test(before);
}

/**
 * Format a typed link
 */
export function formatTypedLink(type: string, target: string, alias?: string): string {
	if (alias) {
		return `[[${type}::${target}|${alias}]]`;
	}
	return `[[${type}::${target}]]`;
}

/**
 * Convert a standard link to a typed link
 */
export function convertToTypedLink(standardLink: string, type: string): string {
	const match = standardLink.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/);
	if (!match) return standardLink;

	const target = match[1];
	const alias = match[2];

	return formatTypedLink(type, target, alias);
}

/**
 * Extract target path from typed link (handles paths with folders)
 */
export function getTargetPath(link: TypedLink): string {
	return link.target;
}

/**
 * Get display text for a typed link
 */
export function getDisplayText(link: TypedLink): string {
	if (link.alias) return link.alias;

	// Return just the note name without path
	const parts = link.target.split('/');
	return parts[parts.length - 1];
}
