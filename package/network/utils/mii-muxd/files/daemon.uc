#!/usr/bin/ucode
// SPDX-License-Identifier: GPL-2.0-only
import { cursor } from 'uci';
import * as loop from 'uloop';
import { devices, snapshot, command, set_led } from 'mii_mux.control';
import { config, decide } from 'mii_mux.policy';

let state = {}, errors = {}, led_state = {};
// port_led entries are 'PORT:LED', e.g. '0:green:sfp'; the LED is lit while
// that port is the active route. Split at the first colon only.
function update_leds(d, raw, s) {
	let list = raw.port_led ?? [];
	if (type(list) != 'array') list = [ list ];
	for (let entry in list) {
		let i = index(entry, ':');
		if (i < 1) continue;
		let port = substr(entry, 0, i), led = substr(entry, i + 1);
		let on = '' + s.active == port, key = d + '/' + led;
		if (led_state[key] === on) continue;
		if (set_led(led, on)) led_state[key] = on;
		else error_once(d, `Cannot drive LED ${led}`);
	}
}
function error_once(d, msg) {
	if (errors[d] != msg) warn(`mii-muxd: ${d}: ${msg}\n`);
	errors[d] = msg;
}
function tick() {
	let sections = {}, alive = {};
	cursor().foreach('mii_mux', 'mux', s => {
		sections[s.device] = sections[s.device] ? { duplicate: true } : s;
	});
	if (!length(keys(sections))) { state = {}; return; }
	for (let d in devices()) {
		let raw = sections[d];
		if (!raw) continue; // leave unconfigured devices at their existing policy
		try {
			if (raw.duplicate) die('Duplicate controller sections');
			let s = snapshot(d);
			if (!s) continue;
			update_leds(d, raw, s);
			let c = config(d, raw, s.ports), sig = sprintf('%J', c), now = clock(true)[0];
			if (c.mode == 'health' && !s.observations_supported) die('Health observations unavailable');
			let h = state[d];
			if (!h || h.signature != sig) state[d] = h = { signature: sig };
			alive[d] = true;
			if (now < (h.retry ?? 0)) continue;
			let next = decide(c, s, h, now);
			if (next != null && !command(d, next)) {
				state[d] = { signature: sig, retry: now + c.cooldown_s };
				die('Command failed; see kernel route/restore/activation errors');
			}
			delete errors[d];
		} catch (e) { error_once(d, e.message); }
	}
	for (let d in keys(state)) if (!alive[d]) delete state[d];
}
let timer;
function poll() { try { tick(); } catch (e) { error_once('service', e.message); } timer.set(1000); }
loop.init(); timer = loop.timer(1, poll); loop.run();
