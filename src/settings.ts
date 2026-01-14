import {App, PluginSettingTab, Setting} from 'obsidian';
import TypedLinksPlugin from './main';
import {
	TypedLinksSettings,
	RelationType,
	RELATION_PRESETS,
} from './types';

export class TypedLinksSettingTab extends PluginSettingTab {
	plugin: TypedLinksPlugin;

	constructor(app: App, plugin: TypedLinksPlugin) {
		super(app, plugin);
		this.plugin = plugin;
	}

	display(): void {
		const {containerEl} = this;
		containerEl.empty();

		// Display settings
		containerEl.createEl('h2', {text: 'Display'});

		new Setting(containerEl)
			.setName('Display mode')
			.setDesc('How typed links appear in the editor')
			.addDropdown((dropdown) =>
				dropdown
					.addOption('badge', 'Badge (compact type indicator)')
					.addOption('inline', 'Inline (type visible in link)')
					.addOption('hidden', 'Hidden (standard link appearance)')
					.setValue(this.plugin.settings.displayMode)
					.onChange(async (value) => {
						this.plugin.settings.displayMode = value as TypedLinksSettings['displayMode'];
						await this.plugin.saveSettings();
						this.plugin.refreshEditorExtension();
					})
			);

		new Setting(containerEl)
			.setName('Show type in reading view')
			.setDesc('Display relation type when viewing notes')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.showTypeInReadingView)
					.onChange(async (value) => {
						this.plugin.settings.showTypeInReadingView = value;
						await this.plugin.saveSettings();
					})
			);

		// Relation type presets
		containerEl.createEl('h2', {text: 'Relation Types'});

		containerEl.createEl('p', {
			text: 'Enable preset categories of relation types',
			cls: 'setting-item-description',
		});

		for (const category of RELATION_PRESETS) {
			new Setting(containerEl)
				.setName(this.capitalize(category.name))
				.setDesc(category.types.map(t => t.label).join(', '))
				.addToggle((toggle) =>
					toggle
						.setValue(this.plugin.settings.enabledPresets.includes(category.name))
						.onChange(async (value) => {
							if (value) {
								this.plugin.settings.enabledPresets.push(category.name);
							} else {
								this.plugin.settings.enabledPresets =
									this.plugin.settings.enabledPresets.filter(
										(p) => p !== category.name
									);
							}
							await this.plugin.saveSettings();
							this.plugin.refreshEditorExtension();
						})
				);
		}

		// Custom types
		containerEl.createEl('h3', {text: 'Custom Relation Types'});

		const customTypesContainer = containerEl.createDiv('custom-types-container');
		this.renderCustomTypes(customTypesContainer);

		new Setting(containerEl)
			.addButton((button) =>
				button
					.setButtonText('Add custom type')
					.setCta()
					.onClick(() => {
						this.plugin.settings.customTypes.push({
							id: 'new-type',
							label: 'New Type',
							color: '#7c7c7c',
							description: '',
						});
						this.display();
					})
			);

		// Graph settings
		containerEl.createEl('h2', {text: 'Graph View'});

		new Setting(containerEl)
			.setName('Enable graph view')
			.setDesc('Show typed links in an interactive graph')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableGraph)
					.onChange(async (value) => {
						this.plugin.settings.enableGraph = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Physics simulation')
			.setDesc('Enable force-directed layout animation')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.graphPhysics)
					.onChange(async (value) => {
						this.plugin.settings.graphPhysics = value;
						await this.plugin.saveSettings();
					})
			);

		new Setting(containerEl)
			.setName('Show edge labels')
			.setDesc('Display relation type names on graph edges')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.graphEdgeLabels)
					.onChange(async (value) => {
						this.plugin.settings.graphEdgeLabels = value;
						await this.plugin.saveSettings();
					})
			);

		// Backlinks panel
		containerEl.createEl('h2', {text: 'Backlinks Panel'});

		new Setting(containerEl)
			.setName('Enable typed backlinks')
			.setDesc('Show incoming typed links grouped by relation type')
			.addToggle((toggle) =>
				toggle
					.setValue(this.plugin.settings.enableBacklinksPanel)
					.onChange(async (value) => {
						this.plugin.settings.enableBacklinksPanel = value;
						await this.plugin.saveSettings();
					})
			);

		// Colors
		containerEl.createEl('h2', {text: 'Colors'});

		new Setting(containerEl)
			.setName('Unknown type color')
			.setDesc('Color for relation types not defined in presets or custom types')
			.addColorPicker((picker) =>
				picker
					.setValue(this.plugin.settings.unknownTypeColor)
					.onChange(async (value) => {
						this.plugin.settings.unknownTypeColor = value;
						await this.plugin.saveSettings();
						this.plugin.refreshEditorExtension();
					})
			);
	}

	private renderCustomTypes(container: HTMLElement): void {
		container.empty();

		for (let i = 0; i < this.plugin.settings.customTypes.length; i++) {
			const type = this.plugin.settings.customTypes[i];
			const typeContainer = container.createDiv('custom-type-item');

			new Setting(typeContainer)
				.setName('ID')
				.addText((text) =>
					text
						.setValue(type.id)
						.setPlaceholder('e.g., my-type')
						.onChange(async (value) => {
							this.plugin.settings.customTypes[i].id = value
								.toLowerCase()
								.replace(/[^a-z0-9-]/g, '-');
							await this.plugin.saveSettings();
						})
				);

			new Setting(typeContainer)
				.setName('Label')
				.addText((text) =>
					text
						.setValue(type.label)
						.setPlaceholder('e.g., My Type')
						.onChange(async (value) => {
							this.plugin.settings.customTypes[i].label = value;
							await this.plugin.saveSettings();
						})
				);

			new Setting(typeContainer)
				.setName('Color')
				.addColorPicker((picker) =>
					picker.setValue(type.color).onChange(async (value) => {
						this.plugin.settings.customTypes[i].color = value;
						await this.plugin.saveSettings();
						this.plugin.refreshEditorExtension();
					})
				);

			new Setting(typeContainer)
				.setName('Description')
				.addText((text) =>
					text
						.setValue(type.description || '')
						.setPlaceholder('Optional description')
						.onChange(async (value) => {
							this.plugin.settings.customTypes[i].description = value;
							await this.plugin.saveSettings();
						})
				);

			new Setting(typeContainer).addButton((button) =>
				button
					.setButtonText('Remove')
					.setWarning()
					.onClick(async () => {
						this.plugin.settings.customTypes.splice(i, 1);
						await this.plugin.saveSettings();
						this.display();
					})
			);

			typeContainer.createEl('hr');
		}
	}

	private capitalize(str: string): string {
		return str.charAt(0).toUpperCase() + str.slice(1);
	}
}
