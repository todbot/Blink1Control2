"use strict";

// Fast styled tooltips for any element with a `title`, in place of the
// slow native ones. The title is moved to `data-tip` on hover so the
// native tooltip never shows.

var DELAY_MILLIS = 300;

var tip = document.createElement('div');
tip.style.cssText = 'position:fixed; z-index:2000; display:none; pointer-events:none;' +
    'max-width:280px; padding:4px 8px; border-radius:4px; background:rgba(0,0,0,0.85);' +
    'color:#fff; font-size:12px; line-height:1.4;';
document.body.appendChild(tip);

var current = null;
var timer = null;
var mouseX = 0, mouseY = 0;

function hide() {
    clearTimeout(timer);
    tip.style.display = 'none';
    current = null;
}

function show(el) {
    tip.textContent = el.getAttribute('data-tip');
    tip.style.display = 'block';
    var top = mouseY + 18;
    if (top + tip.offsetHeight > window.innerHeight) { top = mouseY - tip.offsetHeight - 8; }
    var left = Math.min(mouseX, window.innerWidth - tip.offsetWidth - 4);
    tip.style.top = Math.max(4, top) + 'px';
    tip.style.left = Math.max(4, left) + 'px';
}

document.addEventListener('mousemove', function(e) { mouseX = e.clientX; mouseY = e.clientY; });

document.addEventListener('mouseover', function(e) {
    var el = e.target.closest ? e.target.closest('[title],[data-tip]') : null;
    // React sets `title` again if the prop changes, so re-check each hover
    if (el && el.hasAttribute('title')) {
        el.setAttribute('data-tip', el.getAttribute('title'));
        el.removeAttribute('title');
    }
    if (el === current) { return; }
    hide();
    if (!el || !el.getAttribute('data-tip')) { return; }
    current = el;
    timer = setTimeout(function() { show(el); }, DELAY_MILLIS);
});

document.addEventListener('mouseout', function(e) {
    if (current && !current.contains(e.relatedTarget)) { hide(); }
});
document.addEventListener('mousedown', hide);
document.addEventListener('scroll', hide, true);
