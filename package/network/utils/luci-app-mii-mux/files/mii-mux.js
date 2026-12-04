'use strict';
'require view';
'require rpc';
'require poll';
'require ui';
'require uci';

const status = rpc.declare({ object: 'mii-mux', method: 'status' });
const timing = ['down_s', 'clear_s', 'stable_s', 'timeout_s', 'cooldown_s', 'standby_trial_s'];
const configName = 'mii_mux';

function value(value) {
	return value == null || value === '' ? _('Unknown') : '' + value;
}

function selected(value, id) {
	return value != null && value !== '-1' && '' + value === '' + id;
}

function portState(port) {
	if (!port) return { text: _('Unknown'), label: 'label' };
	if (port.los === 'asserted') return { text: _('Signal lost'), label: 'label warning' };
	if (port.carrier === 'down') return { text: _('Link down'), label: 'label warning' };
	if (port.carrier === 'up') return { text: _('Link up'), label: 'label success' };
	if (port.los === 'clear') return { text: _('Signal present'), label: 'label notice' };
	if (!port.available) return { text: _('Unavailable'), label: 'label warning' };
	return { text: _('No link data'), label: 'label' };
}

function displayDevice(device, config) {
	return device?.status?.netdev && device.status.netdev !== 'unknown' ? device.status.netdev : config?.netdev || device?.device || _('Unmapped');
}

function activeLink(device) {
	const s = device?.status;
	if (!s || s.active == null || s.active === '-1') return _('No active endpoint');
	return `${_('Port')} ${s.active} · ${portState(s.ports?.[s.active]).text}`;
}

function makeOverviewRow(device, panel) {
	const cfg = device.config || {}, s = device.status;
	const mode = cfg.mode || s?.mode;
	const modeTag = E('span', { 'class': 'label ' + (mode === 'auto' ? 'notice' : mode === 'health' ? 'important' : '') }, value(mode));
	const configure = E('button', { 'class': 'btn cbi-button cbi-button-action', click: () => {
		selectPanelTab(panel, 'mode');
		panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
	} }, _('Configure'));
	const row = E('div', { 'class': 'tr cbi-section-table-row' }, [
		E('div', { 'class': 'td', 'data-title': _('Network device') }, displayDevice(device, cfg)),
		E('div', { 'class': 'td', 'data-title': _('Controller ID') }, device.device),
		E('div', { 'class': 'td', 'data-title': _('Mode') }, modeTag),
		E('div', { 'class': 'td', 'data-title': _('Commanded') }, s?.commanded != null && s.commanded !== '-1' ? `${_('Port')} ${s.commanded}` : _('No route')),
		E('div', { 'class': 'td', 'data-title': _('Active endpoint / link') }, activeLink(device)),
		E('div', { 'class': 'td cbi-section-actions', 'data-title': _('Settings') }, configure)
	]);
	row.updateStatus = current => {
		const currentConfig = current?.config || {};
		row.children[0].textContent = displayDevice(current, currentConfig);
		row.children[2].replaceChildren(E('span', { 'class': 'label ' + (currentConfig.mode === 'auto' ? 'notice' : currentConfig.mode === 'health' ? 'important' : '') }, value(currentConfig.mode || current?.status?.mode)));
		row.children[3].textContent = current?.status?.commanded != null && current.status.commanded !== '-1' ? `${_('Port')} ${current.status.commanded}` : _('No route');
		row.children[4].textContent = activeLink(current);
	};
	return row;
}

function makePriorityRow(id, port, dragState) {
	const position = E('span', { 'data-priority-position': '' });
	const state = E('span', { 'class': portState(port).label }, portState(port).text);
	const observations = E('div', { 'class': 'port-observation' },
		`${_('Carrier')}: ${value(port?.carrier)} · LOS: ${value(port?.los)}`);
	const roleCell = E('td', { 'class': 'td', 'data-title': _('Route role') });
	const availabilityCell = E('td', { 'class': 'td', 'data-title': _('Availability') }, port?.available ? _('Available') : _('Unavailable'));
	const typeCell = E('td', { 'class': 'td', 'data-title': _('Type') }, (port?.kind || _('unknown')).toUpperCase());
	const commanded = E('span', { 'class': 'label notice' }, _('Commanded'));
	const active = E('span', { 'class': 'label success' }, _('Active'));
	let row;
	const handle = E('button', {
		'class': 'cbi-button drag-handle center',
		'data-priority-handle': '',
		'title': _('Drag to reorder'),
		'aria-label': _('Drag to reorder'),
		style: 'cursor: move; user-select: none; -webkit-user-select: none; display: inline-block;',
		draggable: !('ontouchstart' in window),
		'dragstart': ev => {
			dragState.row = row;
			dragState.target = dragState.rect = null;
			if (ev.dataTransfer) {
				ev.dataTransfer.setData('text', 'drag');
				ev.dataTransfer.effectAllowed = 'move';
			}
			row.style.opacity = '0.4';
		},
		'dragend': () => finishPriorityDrag(dragState),
		'touchstart': () => { dragState.row = row; },
		'touchmove': ev => {
			if (!dragState.row) return;
			const touch = ev.targetTouches[0];
			for (const other of row.parentNode.children) {
				if (other === dragState.row) continue;
				const rect = other.getBoundingClientRect();
				if (touch.clientY < rect.top || touch.clientY > rect.bottom) continue;
				dragState.target = other;
				dragState.rect = rect;
				other.classList.toggle('drag-over-above', touch.clientY <= rect.top + rect.height / 2);
				other.classList.toggle('drag-over-below', touch.clientY > rect.top + rect.height / 2);
				break;
			}
			ev.preventDefault();
		},
		'touchend': () => finishPriorityDrag(dragState)
	}, '☰');
	row = E('tr', {
		'class': 'tr cbi-section-table-row',
		'data-priority-port': id,
		dragenter: ev => {
			if (!dragState.row) return;
			dragState.target = row;
			dragState.rect = row.getBoundingClientRect();
			ev.preventDefault();
		},
		dragover: ev => {
			if (!dragState.row) return;
		dragState.target = row;
		dragState.rect = row.getBoundingClientRect();
			const before = ev.clientY <= dragState.rect.top + dragState.rect.height / 2;
			row.classList.toggle('drag-over-above', before);
			row.classList.toggle('drag-over-below', !before);
			ev.preventDefault();
			if (ev.dataTransfer) ev.dataTransfer.dropEffect = 'move';
		},
		dragleave: () => {
			row.classList.remove('drag-over-above', 'drag-over-below');
		},
		drop: ev => {
			ev.preventDefault();
			const dragged = dragState.row;
			if (!dragged || dragged === row) return;
			const before = !row.classList.contains('drag-over-below');
			row.parentNode.insertBefore(dragged, before ? row : row.nextElementSibling);
			finishPriorityDrag(dragState);
			updatePriorityPositions(row.parentNode);
		}
	}, [
		E('td', { 'class': 'td', 'data-title': _('Port') }, id),
		E('td', { 'class': 'td', 'data-title': _('Priority') }, position),
		typeCell,
		E('td', { 'class': 'td', 'data-title': _('Link status') }, [state, observations]),
		availabilityCell,
		roleCell,
		E('td', { 'class': 'td priority-handle-cell', 'data-title': '' }, handle)
	]);
	row.stateNode = state;
	row.observationsNode = observations;
	row.availabilityCell = availabilityCell;
	row.roleCell = roleCell;
	row.typeCell = typeCell;
	row.commandedNode = commanded;
	row.activeNode = active;
	return row;
}

function finishPriorityDrag(state) {
	const dragged = state.row;
	if (dragged) dragged.style.opacity = '';
	if (dragged && state.target && dragged !== state.target) {
		const before = !state.target.classList.contains('drag-over-below');
		state.target.parentNode.insertBefore(dragged, before ? state.target : state.target.nextElementSibling);
		updatePriorityPositions(state.target.parentNode);
		state.onchange?.();
	}
	if (dragged?.parentNode)
		for (const other of dragged.parentNode.children)
			other.classList.remove('drag-over-above', 'drag-over-below');
	state.row = state.target = state.rect = null;
}

function updatePriorityPositions(body) {
	const rows = [...body.children];
	rows.forEach((row, i) => {
		row.querySelector('[data-priority-position]').textContent = '' + (i + 1);
		row.classList.remove('drag-over-above', 'drag-over-below');
	});
}

function orderedPorts(body) {
	return [...body.children].map(row => row.getAttribute('data-priority-port'));
}

function selectPanelTab(panel, name) {
	for (const tab of panel.tabMenu.children) {
		const active = tab.getAttribute('data-tab') === name;
		tab.className = active ? 'cbi-tab' : 'cbi-tab-disabled';
		const content = panel.tabContent.querySelector(`[data-tab-content="${tab.getAttribute('data-tab')}"]`);
		content.classList.toggle('cbi-tab-active', active);
		content.classList.toggle('cbi-tab-disabled', !active);
		content.hidden = !active;
	}
}

function updatePriorityTable(panel, status) {
	const ports = status?.ports || {};
	for (const id of Object.keys(ports)) {
		let row = [...panel.priorityBody.children].find(item => item.getAttribute('data-priority-port') === id);
		if (!row) {
			row = makePriorityRow(id, ports[id], panel.priorityDrag);
			panel.priorityBody.appendChild(row);
		}
		const port = ports[id], state = portState(port);
		row.typeCell.textContent = (port?.kind || _('unknown')).toUpperCase();
		row.stateNode.className = state.label;
		row.stateNode.textContent = state.text;
		row.observationsNode.textContent = `${_('Carrier')}: ${value(port?.carrier)} · LOS: ${value(port?.los)}`;
		row.availabilityCell.textContent = port?.available ? _('Available') : _('Unavailable');
		row.roleCell.replaceChildren();
		if (selected(status?.commanded, id)) row.roleCell.appendChild(row.commandedNode);
		if (selected(status?.active, id)) row.roleCell.appendChild(row.activeNode);
		if (port?.preferred) row.roleCell.appendChild(E('span', { 'class': 'label' }, _('Preferred')));
		if (!row.roleCell.childNodes.length) row.roleCell.appendChild(E('span', { 'class': 'label' }, _('Standby')));
	}
	for (const row of [...panel.priorityBody.children]) {
		if (Object.prototype.hasOwnProperty.call(ports, row.getAttribute('data-priority-port')))
			continue;
		row.remove();
	}
	updatePriorityPositions(panel.priorityBody);
	panel.priorityTable.hidden = !panel.priorityBody.children.length;
	panel.priorityEmpty.hidden = !!panel.priorityBody.children.length;
}

function updatePanel(panel, s, config) {
	const mode = config?.mode || s?.mode;
	const networkDevice = s?.netdev && s.netdev !== 'unknown' ? s.netdev : config?.netdev;
	panel.titleNode.textContent = networkDevice || panel.device;
	panel.mode.className = 'label ' + (mode === 'auto' ? 'notice' : mode === 'health' ? 'important' : '');
	panel.mode.textContent = s ? value(mode) : _('Not ready');
	panel.controller.textContent = panel.device;
	if (config?.['.name'])
		panel.section = config['.name'];
	if (!panel.dirty) {
		panel.modeInput.value = config?.mode || 'auto';
		panel.netdevInput.value = config?.netdev || '';
		for (const key of timing)
			panel.timingInputs[key].value = config?.[key] ?? panel.defaults[key];
		panel.timingSection.hidden = panel.modeInput.value !== 'health';
		panel.defaults.ports = [].concat(config?.ports || []);
	}
	updatePriorityTable(panel, s);
	const errors = [['route_error', _('Route change')], ['restore_error', _('Route restore')], ['activation_error', _('Link activation')]]
		.filter(([key]) => s && s[key] != null && Number(s[key]) !== 0);
	panel.errors.replaceChildren();
	panel.errors.hidden = !errors.length;
	if (errors.length) {
		panel.errors.appendChild(E('strong', {}, _('Controller reported an error')));
		panel.errors.appendChild(E('ul', {}, errors.map(([key, label]) => E('li', {}, `${label}: ${s[key]}`))));
	}
}

function makePanel(view, d, defaults, anchor) {
	const cfg = d.config || {}, controls = {};
	const netdev = E('input', { type: 'text', maxlength: 15, value: cfg.netdev || '', placeholder: _('e.g. wan') });
	const mode = E('select', {}, ['auto', 'manual', 'health'].map(v => E('option', { value: v }, v[0].toUpperCase() + v.slice(1))));
	mode.value = cfg.mode || 'auto';
	const setting = (label, control, description) => E('div', { 'class': 'cbi-value' }, [
		E('label', { 'class': 'cbi-value-title' }, label),
		E('div', { 'class': 'cbi-value-field' }, [control, E('div', { 'class': 'cbi-value-description' }, description)])
	]);

	const fields = [
		setting(_('Policy mode'), mode, _('Auto follows kernel preference; manual pins one port; health tries ports in priority order.'))
	];
	const priorityBody = E('tbody', { 'class': 'tbody cbi-section-tbody' });
	const priorityDrag = { row: null, target: null, rect: null, onchange: null };
	const priorityTable = E('table', { 'class': 'table cbi-section-table' }, [
		E('thead', {}, E('tr', { 'class': 'tr cbi-section-table-titles' },
			[_('Port'), _('Priority'), _('Type'), _('Link status'), _('Availability'), _('Route role'), ''].map(label => E('th', { 'class': 'th' }, label)))),
		priorityBody
	]);
	const priorityEmpty = E('div', { 'class': 'alert-message warning', hidden: true }, _('No ports are currently reported.'));
	const portsTableContainer = E('div', {}, [priorityTable, priorityEmpty]);
	priorityDrag.onchange = () => {
		updatePriorityPositions(priorityBody);
		panel.dirty = true;
	};
	const priorityHelp = E('div', { 'class': 'cbi-section-descr' }, _('The rows below list each port’s type and current link state. Drag the handle at the right to choose the order used by Health mode. Manual mode selects the first port; Auto follows the kernel preference.'));
	const priorityControl = E('div', { 'class': 'cbi-section' }, [
		E('h4', {}, _('Ports and priority')),
		priorityHelp,
		portsTableContainer
	]);
	const timingFields = [];
	for (const key of timing) {
		controls[key] = E('input', { type: 'number', min: key === 'standby_trial_s' ? 0 : 1, max: 3600, value: cfg[key] ?? defaults[key] });
		timingFields.push(setting(_(key.replace(/_s$/, '').replace(/_/g, ' ')), controls[key], _('seconds')));
	}
	const timingSection = E('div', { 'class': 'cbi-section', 'data-role': 'health-timing' }, [
		E('h4', {}, _('Health mode timing')),
		...timingFields
	]);
	mode.addEventListener('change', () => {
		timingSection.hidden = mode.value !== 'health';
		panel.dirty = true;
	});
	netdev.addEventListener('input', () => { panel.dirty = true; });
	for (const control of Object.values(controls))
		control.addEventListener('input', () => { panel.dirty = true; });

	const tabMenu = E('ul', { 'class': 'cbi-tabmenu' }, [
		E('li', { 'class': 'cbi-tab', 'data-tab': 'ports', click: ev => { ev.preventDefault(); selectPanelTab(panel, 'ports'); } }, E('a', { href: `#${anchor}-ports` }, _('Ports'))),
		E('li', { 'class': 'cbi-tab-disabled', 'data-tab': 'mode', click: ev => { ev.preventDefault(); selectPanelTab(panel, 'mode'); } }, E('a', { href: `#${anchor}-mode` }, _('Mode')))
	]);
	const tabContent = E('div', { 'class': 'cbi-tabcontainer-content' }, [
		E('div', { 'class': 'cbi-tab cbi-tab-active', 'data-tab-content': 'ports', id: `${anchor}-ports` }, [
			priorityControl,
			E('div', { 'class': 'alert-message error', 'data-role': 'errors', hidden: true })
		]),
		E('div', { 'class': 'cbi-tab cbi-tab-disabled', 'data-tab-content': 'mode', id: `${anchor}-mode`, hidden: true }, [
			...fields,
			timingSection,
			E('p', { 'class': 'cbi-section-descr' }, _('A route change interrupts traffic.'))
		])
	]);
	const panel = E('div', { 'class': 'cbi-section', id: anchor }, [
		E('h3', {}, [
			_('Network device'), ': ', E('span', { 'class': 'ifacebadge', 'data-role': 'title' }), ' ',
			E('span', { 'class': 'label', 'data-role': 'mode' })
		]),
		E('div', { 'class': 'cbi-section-descr' }, [_('Controller ID'), ': ', E('code', { 'data-role': 'controller' })]),
		tabMenu,
		tabContent
	]);

	panel.mode = panel.querySelector('[data-role="mode"]');
	panel.device = d.device;
	panel.dirty = false;
	panel.defaults = { ...defaults };
	panel.titleNode = panel.querySelector('[data-role="title"]');
	panel.tabMenu = tabMenu;
	panel.tabContent = tabContent;
	panel.controller = panel.querySelector('[data-role="controller"]');
	panel.ports = panel.querySelector('[data-tab-content="ports"]');
	panel.priorityBody = priorityBody;
	panel.priorityDrag = priorityDrag;
	panel.priorityTable = priorityTable;
	panel.portsTableContainer = portsTableContainer;
	panel.priorityEmpty = priorityEmpty;
	panel.errors = panel.querySelector('[data-role="errors"]');
	panel.netdevInput = netdev;
	panel.modeInput = mode;
	panel.timingInputs = controls;
	panel.timingSection = timingSection;
	panel.section = cfg['.name'] || null;
	for (const id of [].concat(cfg.ports || [])) {
		if (d.status?.ports?.[id]) priorityBody.appendChild(makePriorityRow(id, d.status.ports[id], priorityDrag));
	}
	panel.timingSection.hidden = mode.value !== 'health';
	updatePanel(panel, d.status, cfg);
	return panel;
}

function stagePanel(panel) {
	if (!panel.dirty)
		return;

	const mode = panel.modeInput.value;
	const ordered = orderedPorts(panel.priorityBody);
	if (mode === 'manual' && !ordered.length)
		throw new Error(_('Manual mode requires a port.'));
	if (mode === 'health' && ordered.length < 2)
		throw new Error(_('Health mode requires at least two ports.'));

	const settings = {};
	if (mode === 'health') {
		for (const key of timing) {
			const field = panel.timingInputs[key];
			const number = Number(field.value);
			if (!Number.isInteger(number) || number < (key === 'standby_trial_s' ? 0 : 1) || number > 3600)
				throw new Error(_('Invalid value for %s.').format(key.replace(/_s$/, '').replace(/_/g, ' ')));
			settings[key] = '' + number;
		}
		if (Number(settings.timeout_s) <= Number(settings.stable_s))
			throw new Error(_('Health trial timeout must exceed carrier confirmation time.'));
	}
	const netdev = panel.netdevInput.value.trim();
	if (netdev && !/^[A-Za-z0-9_][A-Za-z0-9_.:-]{0,14}$/.test(netdev))
		throw new Error(_('Invalid network device label.'));

	let section = panel.section;
	if (!section)
		section = panel.section = uci.add(configName, 'mux');
	const values = {
		device: panel.device,
		mode,
		...settings
	};
	for (const [key, val] of Object.entries(values))
		uci.set(configName, section, key, val);
	if (netdev)
		uci.set(configName, section, 'netdev', netdev);
	else
		uci.unset(configName, section, 'netdev');
	const ports = mode === 'auto' ? [] : mode === 'manual' ? orderedPorts(panel.priorityBody).slice(0, 1) : orderedPorts(panel.priorityBody);
	if (ports.length)
		uci.set(configName, section, 'ports', ports);
	else
		uci.unset(configName, section, 'ports');
}

function savePanels(panels) {
	try {
		for (const panel of panels.values())
			stagePanel(panel);
	} catch (error) {
		ui.addNotification(null, E('p', {}, error.message), 'error');
		return Promise.reject(error);
	}
	return uci.save();
}

return view.extend({
	load: function() {
		const statusRequest = Promise.race([
			status(),
			new Promise((resolve, reject) => setTimeout(() => reject(new Error(_('Timed out while loading MII mux status.'))), 10000))
		]).catch(error => ({ devices: [], defaults: {}, error: error.message }));
		return Promise.all([statusRequest, uci.load(configName).then(() => null).catch(error => error.message)])
			.then(([data, uciError]) => Object.assign(data, { uciError }));
	},
	render: function(data) {
		const panels = new Map(), rows = new Map();
		this.panels = panels;
		const root = E('div', { 'class': 'cbi-section' }, [
			E('h2', {}, _('MII multiplexers')),
			E('div', { 'class': 'cbi-section-descr' }, _('Each controller has independent live status and configuration.'))
		]);
		if (data.error)
			root.appendChild(E('div', { 'class': 'alert-message error' }, data.error));
		if (data.uciError)
			root.appendChild(E('div', { 'class': 'alert-message error' }, _('Unable to load mux UCI configuration: %s').format(data.uciError)));
		const devices = data.devices || [];
		if (devices.length) {
			if (devices.length > 1) {
				root.appendChild(E('h3', {}, _('Mux overview')));
				const table = E('div', { 'class': 'table cbi-section-table' }, [
					E('div', { 'class': 'tr cbi-section-table-titles' }, [
						...[_('Network device'), _('Controller ID'), _('Mode'), _('Commanded'), _('Active endpoint / link'), _('Settings')].map(label => E('div', { 'class': 'th' }, label))
					])
				]);
				root.appendChild(table);
				for (let i = 0; i < devices.length; i++) {
					const d = devices[i], anchor = `mii-mux-detail-${i}`;
					const panel = makePanel(this, d, data.defaults || {}, anchor);
					const row = makeOverviewRow(d, panel);
					rows.set(d.device, row);
					table.appendChild(row);
					panels.set(d.device, panel);
					root.appendChild(panel);
				}
			} else for (let i = 0; i < devices.length; i++) {
				const d = devices[i];
				const panel = makePanel(this, d, data.defaults || {}, `mii-mux-detail-${i}`);
				panels.set(d.device, panel);
				root.appendChild(panel);
			}
		} else {
			root.appendChild(E('div', { 'class': 'alert-message warning' }, _('No bound MII multiplexer.')));
		}

		poll.add(async () => {
			try {
				const current = await status();
				for (const [name, panel] of panels) {
					const device = current.devices?.find(item => item.device === name);
					if (device?.config?.['.name'])
						panel.section = device.config['.name'];
					updatePanel(panel, device?.status || null, device?.config || {});
				}
				for (const [name, row] of rows)
					row.updateStatus(current.devices?.find(item => item.device === name) || null);
			} catch (e) {
				for (const panel of panels.values()) updatePanel(panel, null, {});
			}
		}, 5);

		return root;
	},
	handleSave: function(ev) {
		return savePanels(this.panels || new Map());
	},
	handleSaveApply: function(ev, mode) {
		return savePanels(this.panels || new Map()).then(() => ui.changes.apply(mode == '0'));
	},
	handleReset: function() {
		return ui.changes.revert();
	}
});
