// SPDX-License-Identifier: GPL-2.0-only
import { cursor } from 'uci';
import { devices, snapshot } from 'mii_mux.control';
import { config, defaults } from 'mii_mux.policy';

return { 'mii-mux': {
	status: { call: function() {
		let configured = {}, u = cursor();
		u.foreach('mii_mux', 'mux', s => { configured[s.device] = s; });
		return { devices: map(devices(), d => ({ device: d, status: snapshot(d), config: configured[d] ?? {} })), defaults };
	} },
	apply: { args: { device: '', netdev: '', mode: '', ports: [], down_s: 0, clear_s: 0, stable_s: 0, timeout_s: 0, cooldown_s: 0, standby_trial_s: 0 },
		call: function(req) {
			try {
				let a = req.args;
				if (index(devices(), a.device) < 0) die('Unknown controller');
				let s = snapshot(a.device);
				if (!s) die('Controller busy');
				let c = config(a.device, a, s.ports);
				if (c.mode == 'health' && !s.observations_supported) die('Health observations unavailable');
				let u = cursor(), ids = [];
				u.foreach('mii_mux', 'mux', row => { if (row.device == a.device) push(ids, row['.name']); });
				if (length(ids) > 1) die('Duplicate controller sections');
				let sid = ids[0] ?? u.add('mii_mux', 'mux');
				if (!sid) die('Cannot create UCI section');
				for (let k,v in c) {
					if (k == 'ports' && !length(v)) { u.delete('mii_mux', sid, k); continue; }
					if (!u.set('mii_mux', sid, k, k == 'ports' ? v : '' + v)) die('Cannot stage ' + k);
				}
				if (!u.commit('mii_mux')) die('UCI commit failed');
				return { ok: true, message: 'Configuration saved for daemon reconciliation' };
			} catch (e) { return { ok: false, message: e.message }; }
		} }
} };
