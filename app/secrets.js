'use strict';

// Event-rule password encryption using the OS keychain (Electron safeStorage).
// Main process only, and only after app 'ready'.

var safeStorage = require('electron').safeStorage;
var utils = require('./utils');
var log = require('./logger');

// 's' isn't a hex digit, so this can't collide with legacy "iv:ciphertext" hashes
var PREFIX = 'ss:';

var Secrets = {
	isAvailable: function() {
		// basic_text uses Chromium's built-in key, no better than legacy
		if( process.platform === 'linux' &&
			safeStorage.getSelectedStorageBackend() === 'basic_text' ) {
			return false;
		}
		return safeStorage.isEncryptionAvailable();
	},

	encrypt: function(text) {
		if( !Secrets.isAvailable() ) {
			log.warn("Secrets: no OS keychain, using legacy password encryption");
			return utils.encrypt(text);
		}
		return PREFIX + safeStorage.encryptString(text).toString('base64');
	},

	decrypt: function(hash) {
		if( !hash ) { return ''; }
		if( hash.startsWith(PREFIX) ) {
			return safeStorage.decryptString(Buffer.from(hash.slice(PREFIX.length), 'base64'));
		}
		return utils.decrypt(hash);
	},

	// re-encrypt legacy passwordHashes in rules, returns true if any changed
	upgradeRules: function(rules) {
		if( !rules || !Secrets.isAvailable() ) { return false; }
		var changed = false;
		rules.forEach( function(r) {
			if( !r.passwordHash || r.passwordHash.startsWith(PREFIX) ) { return; }
			try {
				r.passwordHash = Secrets.encrypt( utils.decrypt(r.passwordHash) );
				changed = true;
			} catch(err) {
				log.warn("Secrets: could not upgrade password for rule", r.name, err.message);
			}
		});
		return changed;
	},
};

module.exports = Secrets;
